import { execute, query, queryOne } from '../mysql.js';
import { decryptSecret } from '../utils/crypto.js';

export const DEFAULT_SMS_RECIPIENTS = '+353892541111, +353871133490';
export const DEFAULT_SMS_API_URL = 'https://rest.sendmode.com/v2/send';
export const DEFAULT_SMS_SENDER_ID = 'Sendmode';

export interface SmsConfig {
  is_enabled: boolean;
  api_url: string;
  api_key: string;
  sender_id: string;
  notify_on_serialized_sale: boolean;
  sale_recipient_phones: string;
  notify_on_eod_save: boolean;
  eod_recipient_phones: string;
}

export function parseRecipients(raw?: string | null): string[] {
  if (!raw) return [];
  const parts = String(raw)
    .split(/[,;\n\r]+/)
    .map(p => p.trim().replace(/[\s()-]/g, ''))
    .filter(p => p.length >= 7);
  return Array.from(new Set(parts));
}

export async function getSmsConfig(businessId: number): Promise<SmsConfig> {
  const envKey = process.env.SMS_API_KEY?.trim() || '';
  const row: any = await queryOne(
    'SELECT * FROM sms_settings WHERE business_id = ? LIMIT 1',
    [businessId]
  ).catch(() => null);

  if (!row) {
    return {
      is_enabled: Boolean(envKey),
      api_url: DEFAULT_SMS_API_URL,
      api_key: envKey,
      sender_id: DEFAULT_SMS_SENDER_ID,
      notify_on_serialized_sale: true,
      sale_recipient_phones: DEFAULT_SMS_RECIPIENTS,
      notify_on_eod_save: true,
      eod_recipient_phones: DEFAULT_SMS_RECIPIENTS
    };
  }

  let decryptedKey = '';
  if (row.api_key) {
    try {
      decryptedKey = decryptSecret(String(row.api_key));
    } catch {
      decryptedKey = String(row.api_key);
    }
  }

  return {
    is_enabled: Boolean(row.is_enabled),
    api_url: row.api_url?.trim() || DEFAULT_SMS_API_URL,
    api_key: decryptedKey || envKey,
    sender_id: (row.sender_id?.trim() || DEFAULT_SMS_SENDER_ID).slice(0, 11),
    notify_on_serialized_sale: row.notify_on_serialized_sale !== 0,
    sale_recipient_phones: row.sale_recipient_phones ?? DEFAULT_SMS_RECIPIENTS,
    notify_on_eod_save: row.notify_on_eod_save !== 0,
    eod_recipient_phones: row.eod_recipient_phones ?? DEFAULT_SMS_RECIPIENTS
  };
}

export interface SendSmsOptions {
  businessId: number;
  branchId?: number | null;
  recipients: string[];
  message: string;
  eventType: 'serialized_sale' | 'eod_save' | 'test';
  referenceType?: string | null;
  referenceId?: number | null;
  overrideConfig?: Partial<SmsConfig>;
}

export async function sendSendmodeSms(opts: SendSmsOptions): Promise<{
  success: boolean;
  status: number;
  responseText: string;
  error?: string;
}> {
  const cfg = { ...(await getSmsConfig(opts.businessId)), ...(opts.overrideConfig || {}) };
  const cleanRecipients = Array.from(
    new Set(opts.recipients.map(r => r.trim().replace(/[\s()-]/g, '')).filter(r => r.length >= 7))
  );

  if (!cfg.api_key) {
    const err = 'SMS API key is not configured';
    await logSmsAttempt(opts, cleanRecipients, 'failed', null, err);
    return { success: false, status: 0, responseText: '', error: err };
  }

  if (cleanRecipients.length === 0) {
    const err = 'No valid recipient phone numbers configured';
    await logSmsAttempt(opts, ['none'], 'failed', null, err);
    return { success: false, status: 0, responseText: '', error: err };
  }

  const payloadObj = {
    messagetext: opts.message,
    senderid: cfg.sender_id || DEFAULT_SMS_SENDER_ID,
    recipients: cleanRecipients
  };

  const formBody = new URLSearchParams({
    message: JSON.stringify(payloadObj)
  }).toString();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(cfg.api_url || DEFAULT_SMS_API_URL, {
      method: 'POST',
      headers: {
        Authorization: cfg.api_key,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formBody,
      signal: controller.signal
    });

    const responseText = await resp.text().catch(() => '');
    const ok = resp.ok;
    await logSmsAttempt(
      opts,
      cleanRecipients,
      ok ? 'sent' : 'failed',
      responseText,
      ok ? null : `HTTP ${resp.status}: ${responseText.slice(0, 300)}`
    );

    return {
      success: ok,
      status: resp.status,
      responseText,
      error: ok ? undefined : `Gateway returned HTTP ${resp.status}`
    };
  } catch (err: any) {
    const errMsg = err?.name === 'AbortError' ? 'SMS gateway request timed out (8s)' : (err?.message || 'Unknown SMS error');
    await logSmsAttempt(opts, cleanRecipients, 'failed', null, errMsg);
    return { success: false, status: 0, responseText: '', error: errMsg };
  } finally {
    clearTimeout(timeout);
  }
}

async function logSmsAttempt(
  opts: SendSmsOptions,
  recipients: string[],
  status: 'sent' | 'failed',
  providerResponse: string | null,
  errorMessage: string | null
) {
  try {
    for (const phone of recipients) {
      await execute(
        `INSERT INTO sms_logs
         (business_id, branch_id, event_type, reference_type, reference_id, recipient_phone, message_body, status, provider_response, error_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          opts.businessId,
          opts.branchId ?? null,
          opts.eventType,
          opts.referenceType ?? null,
          opts.referenceId ?? null,
          phone,
          opts.message,
          status,
          providerResponse ? providerResponse.slice(0, 1000) : null,
          errorMessage ? errorMessage.slice(0, 500) : null
        ]
      );
    }
  } catch (logErr: any) {
    console.warn('[SMS] Failed to write sms_logs:', logErr?.message);
  }
}

async function resolveBranchLabel(branchId?: number | null): Promise<string> {
  if (!branchId) return 'Store';
  try {
    const row: any = await queryOne('SELECT name FROM branches WHERE id = ? LIMIT 1', [branchId]);
    return row?.name || 'Store';
  } catch {
    return 'Store';
  }
}

export async function dispatchSerializedSaleSms(params: {
  businessId: number;
  branchId: number;
  invoiceId: number;
  invoiceNumber: string;
  cashierName: string;
  devices: Array<{ product_name: string; imei?: string | null; device_id: number; total: number }>;
}): Promise<void> {
  try {
    if (!params.devices || params.devices.length === 0) return;
    const cfg = await getSmsConfig(params.businessId);
    if (!cfg.is_enabled || !cfg.notify_on_serialized_sale) return;

    const recipients = parseRecipients(cfg.sale_recipient_phones);
    if (recipients.length === 0) return;

    const branchName = await resolveBranchLabel(params.branchId);
    let msg: string;
    if (params.devices.length === 1) {
      const d = params.devices[0];
      const imeiLabel = d.imei ? `IMEI: ${d.imei}` : `Device #${d.device_id}`;
      msg = `[${branchName}] Sold: ${d.product_name} (${imeiLabel}) for €${Number(d.total || 0).toFixed(2)} on ${params.invoiceNumber} by ${params.cashierName}.`;
    } else {
      const totalAmt = params.devices.reduce((s, d) => s + Number(d.total || 0), 0);
      const summary = params.devices
        .map(d => `${d.product_name} [${d.imei || `#${d.device_id}`}]`)
        .join(', ');
      msg = `[${branchName}] Sold ${params.devices.length} devices (€${totalAmt.toFixed(2)}) on ${params.invoiceNumber} by ${params.cashierName}: ${summary}`.slice(0, 320);
    }

    await sendSendmodeSms({
      businessId: params.businessId,
      branchId: params.branchId,
      recipients,
      message: msg,
      eventType: 'serialized_sale',
      referenceType: 'invoice',
      referenceId: params.invoiceId
    });
  } catch (err: any) {
    console.warn('[SMS] dispatchSerializedSaleSms failed:', err?.message);
  }
}

export async function dispatchEodSavedSms(params: {
  businessId: number;
  branchId: number;
  reportId: number;
  reportDate: string;
  totalSales: number;
  totalDeposits: number;
  totalCash?: number;
  totalCard?: number;
  totalOther?: number;
  totalWallet?: number;
  startingBalance?: number;
  cashCounted: number;
  cashDiff: number;
  cardCounted?: number;
  comments?: string;
  savedBy: string;
  isUpdate: boolean;
}): Promise<void> {
  try {
    const cfg = await getSmsConfig(params.businessId);
    if (!cfg.is_enabled || !cfg.notify_on_eod_save) return;

    const recipients = parseRecipients(cfg.eod_recipient_phones);
    if (recipients.length === 0) return;

    const branchName = await resolveBranchLabel(params.branchId);
    const totalCash = Number(params.totalCash ?? 0);
    const totalCard = Number(params.totalCard ?? 0);
    const totalOther = Number(params.totalOther ?? 0);
    const totalWallet = Number(params.totalWallet ?? 0);
    const totalRealMoneyIn = totalCash + totalCard + totalOther;
    const fmt = (n: number) => `€${n.toFixed(2)}`;

    const lines: string[] = [
      `END OF DAY REPORT${params.isUpdate ? ' (UPDATED)' : ''}`,
      `${branchName} | ${params.reportDate}`,
      `--------------------`,
      `TODAY'S SALES`
    ];
    if (totalWallet > 0.005) {
      lines.push(`Cash & Card: ${fmt(params.totalSales - totalWallet)}`);
      lines.push(`Paid by Wallet: ${fmt(totalWallet)}`);
    }
    lines.push(`Total Today Sales: ${fmt(params.totalSales)}`);

    if (Math.abs(params.totalDeposits) > 0.005) {
      lines.push(`--------------------`);
      lines.push(params.totalDeposits < -0.005 ? `DEPOSIT REFUNDS` : `NEW DEPOSITS`);
      lines.push(`Wallet Deposits: ${fmt(params.totalDeposits)}`);
    }

    lines.push(`--------------------`);
    lines.push(`REAL MONEY IN`);
    lines.push(`Cash: ${fmt(totalCash)}`);
    lines.push(`Card: ${fmt(totalCard)}`);
    if (Math.abs(totalOther) > 0.005) {
      lines.push(`Other: ${fmt(totalOther)}`);
    }
    lines.push(`${Math.abs(totalOther) > 0.005 ? 'Total Money In' : 'Total Cash & Card'}: ${fmt(totalRealMoneyIn)}`);

    if (params.comments && params.comments.trim()) {
      lines.push(`--------------------`);
      lines.push(`Notes: ${params.comments.trim()}`);
    }

    lines.push(`--------------------`);
    lines.push(`Saved by: ${params.savedBy}`);

    const msg = lines.join('\n');

    await sendSendmodeSms({
      businessId: params.businessId,
      branchId: params.branchId,
      recipients,
      message: msg,
      eventType: 'eod_save',
      referenceType: 'closing_report',
      referenceId: params.reportId
    });
  } catch (err: any) {
    console.warn('[SMS] dispatchEodSavedSms failed:', err?.message);
  }
}

export async function getRecentSmsLogs(businessId: number, limit = 30) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  return await query(
    `SELECT l.*, b.name as branch_name
     FROM sms_logs l
     LEFT JOIN branches b ON l.branch_id = b.id
     WHERE l.business_id = ?
     ORDER BY l.created_at DESC
     LIMIT ${safeLimit}`,
    [businessId]
  );
}
