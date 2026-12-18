import { Router } from 'express';
import { pool, query, queryOne, execute, syncBusinessTimezone, resolveTimezoneOffset } from '../mysql.js';
import { z } from 'zod';
import { encryptSecret } from '../utils/crypto.js';
import {
  DEFAULT_SMS_API_URL,
  DEFAULT_SMS_RECIPIENTS,
  DEFAULT_SMS_SENDER_ID,
  getRecentSmsLogs,
  getSmsConfig,
  parseRecipients,
  sendSendmodeSms
} from '../services/smsService.js';

const router = Router();

// ─── Settings ────────────────────────────────────────────────────────────────

router.get('/settings', async (req: any, res, next) => {
  try {
    let s = await queryOne('SELECT * FROM settings WHERE business_id=?', [req.user.business_id]);
    if (!s) {
      await execute('INSERT INTO settings (business_id) VALUES (?)', [req.user.business_id]);
      s = await queryOne('SELECT * FROM settings WHERE business_id=?', [req.user.business_id]);
    }

    const tzInfo = await syncBusinessTimezone(req.user.business_id, s?.timezone);
    const timeRows = await query('SELECT NOW() as mysql_now, @@session.time_zone as session_tz');
    const timeRow = timeRows?.[0] as any;

    res.json({
      ...(s || {}),
      active_offset: tzInfo.offset,
      active_iana: tzInfo.ianaTz,
      mysql_now: timeRow?.mysql_now,
      session_tz: timeRow?.session_tz
    });
  } catch (e: any) { next(e); }
});

const settingsSchema = z.object({
  currency: z.string().nullable().optional(),
  timezone: z.string().nullable().optional(),
  date_format: z.string().nullable().optional(),
  time_format: z.string().nullable().optional(),
  language: z.string().nullable().optional(),
  startup_cash_popup: z.boolean().nullable().optional(),
  low_stock_popup: z.boolean().nullable().optional(),
  announcements_popup: z.boolean().nullable().optional(),
  sound_notifications: z.boolean().nullable().optional(),
  daily_eod_popup: z.boolean().nullable().optional(),
});

router.post('/settings', async (req: any, res, next) => {
  try {
    const data = settingsSchema.parse(req.body);
    const { currency, timezone, date_format, time_format, language, startup_cash_popup, low_stock_popup, announcements_popup, sound_notifications, daily_eod_popup } = data;
    let s = await queryOne('SELECT id FROM settings WHERE business_id=?', [req.user.business_id]);
    if (!s) {
      await execute('INSERT INTO settings (business_id) VALUES (?)', [req.user.business_id]);
    }
    await execute(`
      UPDATE settings SET 
        currency = COALESCE(?, currency),
        timezone = COALESCE(?, timezone),
        date_format = COALESCE(?, date_format),
        time_format = COALESCE(?, time_format),
        language = COALESCE(?, language),
        startup_cash_popup = COALESCE(?, startup_cash_popup),
        low_stock_popup = COALESCE(?, low_stock_popup),
        announcements_popup = COALESCE(?, announcements_popup),
        sound_notifications = COALESCE(?, sound_notifications),
        daily_eod_popup = COALESCE(?, daily_eod_popup)
      WHERE business_id = ?
    `, [
      currency || '€, Euro', timezone ?? null, date_format ?? null, time_format ?? null, language ?? null,
      startup_cash_popup !== undefined && startup_cash_popup !== null ? (startup_cash_popup ? 1 : 0) : null,
      low_stock_popup !== undefined && low_stock_popup !== null ? (low_stock_popup ? 1 : 0) : null,
      announcements_popup !== undefined && announcements_popup !== null ? (announcements_popup ? 1 : 0) : null,
      sound_notifications !== undefined && sound_notifications !== null ? (sound_notifications ? 1 : 0) : null,
      daily_eod_popup !== undefined && daily_eod_popup !== null ? (daily_eod_popup ? 1 : 0) : null,
      req.user.business_id
    ]);

    let tzInfo = { ianaTz: 'Europe/Dublin', offset: '+01:00' };
    if (timezone) {
      tzInfo = await syncBusinessTimezone(req.user.business_id, timezone);
    }

    res.json({ success: true, ...tzInfo });
  } catch (e: any) { next(e); }
});

const popupSettingsSchema = z.object({
  startup_cash_popup: z.boolean().nullable().optional(),
  low_stock_popup: z.boolean().nullable().optional(),
  announcements_popup: z.boolean().nullable().optional(),
  sound_notifications: z.boolean().nullable().optional(),
  daily_eod_popup: z.boolean().nullable().optional(),
});

router.post('/settings/popups', async (req: any, res, next) => {
  try {
    const data = popupSettingsSchema.parse(req.body);
    let s = await queryOne('SELECT id FROM settings WHERE business_id=?', [req.user.business_id]);
    if (!s) {
      await execute('INSERT INTO settings (business_id) VALUES (?)', [req.user.business_id]);
    }
    await execute(`
      UPDATE settings SET 
        startup_cash_popup = COALESCE(?, startup_cash_popup),
        low_stock_popup = COALESCE(?, low_stock_popup),
        announcements_popup = COALESCE(?, announcements_popup),
        sound_notifications = COALESCE(?, sound_notifications),
        daily_eod_popup = COALESCE(?, daily_eod_popup)
      WHERE business_id = ?
    `, [
      data.startup_cash_popup !== undefined && data.startup_cash_popup !== null ? (data.startup_cash_popup ? 1 : 0) : null,
      data.low_stock_popup !== undefined && data.low_stock_popup !== null ? (data.low_stock_popup ? 1 : 0) : null,
      data.announcements_popup !== undefined && data.announcements_popup !== null ? (data.announcements_popup ? 1 : 0) : null,
      data.sound_notifications !== undefined && data.sound_notifications !== null ? (data.sound_notifications ? 1 : 0) : null,
      data.daily_eod_popup !== undefined && data.daily_eod_popup !== null ? (data.daily_eod_popup ? 1 : 0) : null,
      req.user.business_id
    ]);
    res.json({ success: true });
  } catch (e: any) { next(e); }
});

// ─── Auth Settings (admin) ────────────────────────────────────────────────────

const authSettingsSchema = z.object({
  allow_signup: z.boolean().optional(),
  allow_signin: z.boolean().optional()
});

router.post('/settings/auth', async (req: any, res, next) => {
  try {
    if (!['admin', 'superadmin', 'developer'].includes(req.user?.role)) {
      return res.status(403).json({ error: 'Admin privileges required to modify authentication settings' });
    }
    const data = authSettingsSchema.parse(req.body);
    const { allow_signup, allow_signin } = data;
    await execute('UPDATE settings SET allow_signup=?,allow_signin=? WHERE business_id=?',
      [allow_signup ? 1 : 0, allow_signin ? 1 : 0, req.user.business_id]);
    res.json({ success: true });
  } catch (e: any) { next(e); }
});

// ─── Company ─────────────────────────────────────────────────────────────────

router.get('/company', async (req: any, res, next) => {
  try {
    const businessId = req.user?.business_id;
    if (!businessId) {
      return res.json({
        name: '', email: '', phone: '', subdomain: '',
        address: '', city: '', state: '', zip_code: '', country: 'Ireland', vat_number: ''
      });
    }
    const business: any = await queryOne('SELECT * FROM businesses WHERE id=?', [businessId]);
    const branchId = req.user?.branch_id;
    let branch: any = null;
    if (branchId) {
      try {
        branch = await queryOne('SELECT * FROM branches WHERE id=? AND business_id=?', [branchId, businessId]);
      } catch (err) {
        console.warn('[GET /company] branch query fallback:', err);
      }
    }

    const merged = {
      name: branch?.name || business?.name || '',
      email: branch?.email || business?.email || '',
      phone: branch?.phone || business?.phone || '',
      subdomain: business?.subdomain || '',
      address: branch?.address || business?.address || '',
      city: business?.city || '',
      state: business?.state || '',
      zip_code: business?.zip_code || '',
      country: business?.country || 'Ireland',
      vat_number: branch?.vat_number || business?.vat_number || ''
    };
    res.json(merged);
  } catch (e: any) { next(e); }
});


const companySchema = z.object({
  name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  subdomain: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  zip_code: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  vat_number: z.string().nullable().optional()
});

router.post('/company', async (req: any, res, next) => {
  try {
    const businessId = req.user?.business_id;
    if (!businessId) {
      return res.status(400).json({ error: 'No business associated with this account.' });
    }

    const data = companySchema.parse(req.body);
    const { name, email, phone, subdomain, address, city, state, zip_code, country, vat_number } = data;
    const nonEmpty = (v?: string | null) => (v && v.trim() ? v.trim() : null);
    const safeName = nonEmpty(name);
    const safeEmail = nonEmpty(email);
    const safePhone = nonEmpty(phone);
    const safeSubdomain = nonEmpty(subdomain);
    const safeAddress = nonEmpty(address);
    const safeCity = nonEmpty(city);
    const safeState = nonEmpty(state);
    const safeZip = nonEmpty(zip_code);
    const safeCountry = nonEmpty(country);
    const safeVat = nonEmpty(vat_number);
    const branchId = req.user?.branch_id;

    if (branchId) {
      try {
        await execute(
          'UPDATE branches SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), address=COALESCE(?, address), vat_number=COALESCE(?, vat_number) WHERE id=? AND business_id=?',
          [safeName, safeEmail, safePhone, safeAddress, safeVat, branchId, businessId]
        );
      } catch {
        await execute(
          'UPDATE branches SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), address=COALESCE(?, address) WHERE id=? AND business_id=?',
          [safeName, safeEmail, safePhone, safeAddress, branchId, businessId]
        );
      }
    }

    try {
      await execute(
        'UPDATE businesses SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), subdomain=COALESCE(?, subdomain), address=COALESCE(?, address), city=COALESCE(?, city), state=COALESCE(?, state), zip_code=COALESCE(?, zip_code), country=COALESCE(?, country), vat_number=COALESCE(?, vat_number) WHERE id=?',
        [safeName, safeEmail, safePhone, safeSubdomain, safeAddress, safeCity, safeState, safeZip, safeCountry, safeVat, businessId]
      );
    } catch (busErr: any) {
      if (busErr?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'This subdomain is already in use by another business.' });
      }
      await execute(
        'UPDATE businesses SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), address=COALESCE(?, address) WHERE id=?',
        [safeName, safeEmail, safePhone, safeAddress, businessId]
      );
    }

    res.json({ success: true });
  } catch (e: any) {
    console.error('[POST /company] error:', e);
    next(e);
  }
});

// ─── Payment Methods ──────────────────────────────────────────────────────────

router.get('/payment-methods', async (req: any, res, next) => {
  try {
    res.json(await query('SELECT * FROM payment_methods WHERE business_id=? AND is_active=1 ORDER BY display_order ASC', [req.user.business_id]));
  } catch (e: any) { next(e); }
});

const paymentMethodsSchema = z.object({
  methods: z.array(z.object({
    id: z.number().nullable().optional(),
    name: z.string()
  })).default([])
});

router.post('/payment-methods', async (req: any, res, next) => {
  let conn: any;
  try {
    const data = paymentMethodsSchema.parse(req.body);
    const { methods } = data;
    conn = await pool.getConnection();
    await conn.beginTransaction();
    await conn.execute('UPDATE payment_methods SET is_active=0 WHERE business_id=?', [req.user.business_id]);
    for (let i = 0; i < methods.length; i++) {
      const m = methods[i];
      if (m.id) {
        await conn.execute('UPDATE payment_methods SET name=?,display_order=?,is_active=1 WHERE id=? AND business_id=?',
          [m.name, i+1, m.id, req.user.business_id]);
      } else {
        await conn.execute('INSERT INTO payment_methods (business_id,name,display_order,is_active) VALUES (?,?,?,1)',
          [req.user.business_id, m.name, i+1]);
      }
    }
    await conn.commit();
    res.json({ success: true });
  } catch (e: any) {
    if (conn) await conn.rollback().catch(() => {});
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

// ─── Printer Settings ─────────────────────────────────────────────────────────

router.get('/printer-settings', async (req: any, res, next) => {
  try {
    const branchId = req.user?.branch_id ?? null;
    let s = await queryOne(
      'SELECT * FROM printer_settings WHERE business_id=? AND (branch_id = ? OR (branch_id IS NULL AND ? IS NULL)) ORDER BY id DESC LIMIT 1',
      [req.user.business_id, branchId, branchId]
    );
    if (!s && branchId !== null) {
      s = await queryOne('SELECT * FROM printer_settings WHERE business_id=? AND branch_id IS NULL ORDER BY id DESC LIMIT 1', [req.user.business_id]);
    }
    if (!s) {
      await execute('INSERT INTO printer_settings (business_id, branch_id) VALUES (?, ?)', [req.user.business_id, branchId]);
      s = await queryOne(
        'SELECT * FROM printer_settings WHERE business_id=? AND (branch_id = ? OR (branch_id IS NULL AND ? IS NULL)) ORDER BY id DESC LIMIT 1',
        [req.user.business_id, branchId, branchId]
      );
    }
    res.json(s || {});
  } catch (e: any) { next(e); }
});

const printerSettingsSchema = z.object({
  label_size: z.string().nullable().optional(),
  barcode_length: z.number().or(z.string().transform(Number)).nullable().optional(),
  margin_top: z.number().or(z.string().transform(Number)).nullable().optional(),
  margin_left: z.number().or(z.string().transform(Number)).nullable().optional(),
  margin_bottom: z.number().or(z.string().transform(Number)).nullable().optional(),
  margin_right: z.number().or(z.string().transform(Number)).nullable().optional(),
  orientation: z.string().nullable().optional(),
  font_size: z.string().nullable().optional(),
  font_family: z.string().nullable().optional()
});

router.post('/printer-settings', async (req: any, res, next) => {
  try {
    const branchId = req.user?.branch_id ?? null;
    const data = printerSettingsSchema.parse(req.body);
    const label_size = data.label_size ?? '2.25" (57mm) x 1.25" (32mm) Dymo 11354 / 30334';
    const barcode_length = data.barcode_length ?? 20;
    const margin_top = data.margin_top ?? 2;
    const margin_left = data.margin_left ?? 2;
    const margin_bottom = data.margin_bottom ?? 2;
    const margin_right = data.margin_right ?? 2;
    const orientation = data.orientation ?? 'Landscape';
    const font_size = data.font_size ?? 'Medium';
    const font_family = data.font_family ?? 'Arial';

    const existing = await queryOne(
      'SELECT id FROM printer_settings WHERE business_id=? AND (branch_id = ? OR (branch_id IS NULL AND ? IS NULL)) ORDER BY id DESC LIMIT 1',
      [req.user.business_id, branchId, branchId]
    );

    if (existing) {
      await execute(
        'UPDATE printer_settings SET label_size=?, barcode_length=?, margin_top=?, margin_left=?, margin_bottom=?, margin_right=?, orientation=?, font_size=?, font_family=? WHERE id=?',
        [label_size, barcode_length, margin_top, margin_left, margin_bottom, margin_right, orientation, font_size, font_family, existing.id]
      );
    } else {
      await execute(
        'INSERT INTO printer_settings (business_id, branch_id, label_size, barcode_length, margin_top, margin_left, margin_bottom, margin_right, orientation, font_size, font_family) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [req.user.business_id, branchId, label_size, barcode_length, margin_top, margin_left, margin_bottom, margin_right, orientation, font_size, font_family]
      );
    }
    res.json({ success: true });
  } catch (e: any) { next(e); }
});

// ─── Thermal Printer Settings ─────────────────────────────────────────────────

async function resolveValidBranchId(businessId: number, rawBranchId: any): Promise<number | null> {
  const numBranchId = rawBranchId ? Number(rawBranchId) : null;
  if (!numBranchId || Number.isNaN(numBranchId)) return null;
  try {
    const validBranch = await queryOne('SELECT id FROM branches WHERE id=? AND business_id=?', [numBranchId, businessId]);
    return validBranch ? numBranchId : null;
  } catch {
    return null;
  }
}

router.get('/thermal-printer-settings', async (req: any, res, next) => {
  try {
    const branchId = await resolveValidBranchId(req.user.business_id, req.user?.branch_id);
    let s: any;
    if (branchId) {
      s = await queryOne('SELECT * FROM thermal_printer_settings WHERE business_id=? AND branch_id=? ORDER BY id DESC LIMIT 1', [req.user.business_id, branchId]);
      if (!s) {
        s = await queryOne('SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0) ORDER BY id DESC LIMIT 1', [req.user.business_id]);
      }
    } else {
      s = await queryOne('SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0) ORDER BY id DESC LIMIT 1', [req.user.business_id]);
    }

    if (!s) {
      await execute(
        'INSERT INTO thermal_printer_settings (business_id,branch_id,font_family,font_size,eod_footer_type,eod_footer_custom_text,footer_text) VALUES (?,?,?,?,?,?,?)',
        [req.user.business_id, branchId, 'Arial', '14px', 'branch', '', 'Thank you for your business!']
      );
      s = await queryOne('SELECT * FROM thermal_printer_settings WHERE business_id=? ORDER BY id DESC LIMIT 1', [req.user.business_id]);
    }

    res.json({
      ...(s || {}),
      font_family: s?.font_family || 'Arial',
      font_size: s?.font_size || '14px',
      eod_footer_type: s?.eod_footer_type || 'branch',
      eod_footer_custom_text: s?.eod_footer_custom_text ?? '',
      footer_text: s?.footer_text ?? 'Thank you for your business!'
    });
  } catch (e: any) { next(e); }
});

const thermalPrinterSettingsSchema = z.object({
  font_family: z.string().nullable().optional(),
  font_size: z.string().nullable().optional(),
  show_logo: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_business_name: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_business_address: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_business_phone: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_business_email: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_customer_info: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_invoice_number: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_date: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_items_table: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_totals: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_footer: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_powered_by: z.union([z.boolean(), z.number()]).nullable().optional(),
  show_vat_number: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_show_cash_summary: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_show_payment_type: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_show_total_cash: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_show_total_card_sale: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_show_total: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_show_cash_drawer: z.union([z.boolean(), z.number()]).nullable().optional(),
  eod_footer_type: z.string().nullable().optional(),
  eod_footer_custom_text: z.string().nullable().optional(),
  footer_text: z.string().nullable().optional()
});

router.post('/thermal-printer-settings', async (req: any, res, next) => {
  try {
    const branchId = await resolveValidBranchId(req.user.business_id, req.user?.branch_id);
    const m = thermalPrinterSettingsSchema.parse(req.body);

    const existing = branchId
      ? await queryOne('SELECT id FROM thermal_printer_settings WHERE business_id=? AND branch_id=? ORDER BY id DESC LIMIT 1', [req.user.business_id, branchId])
      : await queryOne('SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0) ORDER BY id DESC LIMIT 1', [req.user.business_id]);

    const commonValuesWithVat = [
      m.font_family || 'Arial',
      m.font_size || '14px',
      m.show_logo ? 1 : 0,
      m.show_business_name ? 1 : 0,
      m.show_business_address ? 1 : 0,
      m.show_business_phone ? 1 : 0,
      m.show_business_email ? 1 : 0,
      m.show_customer_info ? 1 : 0,
      m.show_invoice_number ? 1 : 0,
      m.show_date ? 1 : 0,
      m.show_items_table ? 1 : 0,
      m.show_totals ? 1 : 0,
      m.show_footer ? 1 : 0,
      m.show_powered_by ? 1 : 0,
      m.show_vat_number !== false && m.show_vat_number !== 0 ? 1 : 0,
      m.eod_show_cash_summary ? 1 : 0,
      m.eod_show_payment_type ? 1 : 0,
      m.eod_show_total_cash ? 1 : 0,
      m.eod_show_total_card_sale ? 1 : 0,
      m.eod_show_total ? 1 : 0,
      m.eod_show_cash_drawer !== false && m.eod_show_cash_drawer !== 0 ? 1 : 0,
      m.eod_footer_type || 'branch',
      m.eod_footer_custom_text || '',
      m.footer_text || 'Thank you for your business!'
    ];

    const commonValuesWithoutVat = [
      m.font_family || 'Arial',
      m.font_size || '14px',
      m.show_logo ? 1 : 0,
      m.show_business_name ? 1 : 0,
      m.show_business_address ? 1 : 0,
      m.show_business_phone ? 1 : 0,
      m.show_business_email ? 1 : 0,
      m.show_customer_info ? 1 : 0,
      m.show_invoice_number ? 1 : 0,
      m.show_date ? 1 : 0,
      m.show_items_table ? 1 : 0,
      m.show_totals ? 1 : 0,
      m.show_footer ? 1 : 0,
      m.show_powered_by ? 1 : 0,
      m.eod_show_cash_summary ? 1 : 0,
      m.eod_show_payment_type ? 1 : 0,
      m.eod_show_total_cash ? 1 : 0,
      m.eod_show_total_card_sale ? 1 : 0,
      m.eod_show_total ? 1 : 0,
      m.eod_show_cash_drawer !== false && m.eod_show_cash_drawer !== 0 ? 1 : 0,
      m.eod_footer_type || 'branch',
      m.eod_footer_custom_text || '',
      m.footer_text || 'Thank you for your business!'
    ];

    const runSave = async () => {
      if (existing?.id) {
        try {
          await execute(
            `UPDATE thermal_printer_settings SET
              font_family=?, font_size=?, show_logo=?, show_business_name=?, show_business_address=?,
              show_business_phone=?, show_business_email=?, show_customer_info=?, show_invoice_number=?, show_date=?,
              show_items_table=?, show_totals=?, show_footer=?, show_powered_by=?, show_vat_number=?,
              eod_show_cash_summary=?, eod_show_payment_type=?, eod_show_total_cash=?, eod_show_total_card_sale=?, eod_show_total=?,
              eod_show_cash_drawer=?, eod_footer_type=?, eod_footer_custom_text=?, footer_text=?
            WHERE id=? AND business_id=?`,
            [...commonValuesWithVat, existing.id, req.user.business_id]
          );
        } catch (err: any) {
          if (err?.message?.includes('eod_show_cash_drawer')) throw err;
          await execute(
            `UPDATE thermal_printer_settings SET
              font_family=?, font_size=?, show_logo=?, show_business_name=?, show_business_address=?,
              show_business_phone=?, show_business_email=?, show_customer_info=?, show_invoice_number=?, show_date=?,
              show_items_table=?, show_totals=?, show_footer=?, show_powered_by=?,
              eod_show_cash_summary=?, eod_show_payment_type=?, eod_show_total_cash=?, eod_show_total_card_sale=?, eod_show_total=?,
              eod_show_cash_drawer=?, eod_footer_type=?, eod_footer_custom_text=?, footer_text=?
            WHERE id=? AND business_id=?`,
            [...commonValuesWithoutVat, existing.id, req.user.business_id]
          );
        }
      } else {
        try {
          await execute(`
            INSERT INTO thermal_printer_settings
              (business_id,branch_id,font_family,font_size,show_logo,show_business_name,show_business_address,
               show_business_phone,show_business_email,show_customer_info,show_invoice_number,show_date,
               show_items_table,show_totals,show_footer,show_powered_by,show_vat_number,
               eod_show_cash_summary,eod_show_payment_type,eod_show_total_cash,eod_show_total_card_sale,eod_show_total,
               eod_show_cash_drawer,eod_footer_type,eod_footer_custom_text,
               footer_text)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ON DUPLICATE KEY UPDATE
              branch_id=VALUES(branch_id),font_family=VALUES(font_family),font_size=VALUES(font_size),
              show_logo=VALUES(show_logo),show_business_name=VALUES(show_business_name),
              show_business_address=VALUES(show_business_address),show_business_phone=VALUES(show_business_phone),
              show_business_email=VALUES(show_business_email),show_customer_info=VALUES(show_customer_info),
              show_invoice_number=VALUES(show_invoice_number),show_date=VALUES(show_date),
              show_items_table=VALUES(show_items_table),show_totals=VALUES(show_totals),
              show_footer=VALUES(show_footer),show_powered_by=VALUES(show_powered_by),show_vat_number=VALUES(show_vat_number),
              eod_show_cash_summary=VALUES(eod_show_cash_summary),eod_show_payment_type=VALUES(eod_show_payment_type),
              eod_show_total_cash=VALUES(eod_show_total_cash),eod_show_total_card_sale=VALUES(eod_show_total_card_sale),
              eod_show_total=VALUES(eod_show_total),eod_show_cash_drawer=VALUES(eod_show_cash_drawer),
              eod_footer_type=VALUES(eod_footer_type),eod_footer_custom_text=VALUES(eod_footer_custom_text),
              footer_text=VALUES(footer_text)`,
            [req.user.business_id, branchId, ...commonValuesWithVat]
          );
        } catch (err: any) {
          if (err?.message?.includes('eod_show_cash_drawer')) throw err;
          await execute(`
            INSERT INTO thermal_printer_settings
              (business_id,branch_id,font_family,font_size,show_logo,show_business_name,show_business_address,
               show_business_phone,show_business_email,show_customer_info,show_invoice_number,show_date,
               show_items_table,show_totals,show_footer,show_powered_by,
               eod_show_cash_summary,eod_show_payment_type,eod_show_total_cash,eod_show_total_card_sale,eod_show_total,
               eod_show_cash_drawer,eod_footer_type,eod_footer_custom_text,
               footer_text)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ON DUPLICATE KEY UPDATE
              branch_id=VALUES(branch_id),font_family=VALUES(font_family),font_size=VALUES(font_size),
              show_logo=VALUES(show_logo),show_business_name=VALUES(show_business_name),
              show_business_address=VALUES(show_business_address),show_business_phone=VALUES(show_business_phone),
              show_business_email=VALUES(show_business_email),show_customer_info=VALUES(show_customer_info),
              show_invoice_number=VALUES(show_invoice_number),show_date=VALUES(show_date),
              show_items_table=VALUES(show_items_table),show_totals=VALUES(show_totals),
              show_footer=VALUES(show_footer),show_powered_by=VALUES(show_powered_by),
              eod_show_cash_summary=VALUES(eod_show_cash_summary),eod_show_payment_type=VALUES(eod_show_payment_type),
              eod_show_total_cash=VALUES(eod_show_total_cash),eod_show_total_card_sale=VALUES(eod_show_total_card_sale),
              eod_show_total=VALUES(eod_show_total),eod_show_cash_drawer=VALUES(eod_show_cash_drawer),
              eod_footer_type=VALUES(eod_footer_type),eod_footer_custom_text=VALUES(eod_footer_custom_text),
              footer_text=VALUES(footer_text)`,
            [req.user.business_id, branchId, ...commonValuesWithoutVat]
          );
        }
      }
    };

    try {
      await runSave();
    } catch (err: any) {
      if (err?.message?.includes('eod_show_cash_drawer')) {
        try {
          await execute('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_cash_drawer TINYINT(1) DEFAULT 1 AFTER eod_show_total');
        } catch {}
        await runSave();
      } else {
        throw err;
      }
    }
    res.json({ success: true });
  } catch (e: any) { next(e); }
});


// ─── Categories / Manufacturers ───────────────────────────────────────────────

router.get('/categories', async (req: any, res, next) => {
  try { res.json(await query('SELECT * FROM categories WHERE business_id=?', [req.user.business_id])); }
  catch (e: any) { next(e); }
});

const categoryManufacturerSchema = z.object({
  name: z.string().min(1, "Name is required")
});

router.post('/categories', async (req: any, res, next) => {
  try {
    const data = categoryManufacturerSchema.parse(req.body);
    const { name } = data;
    const r = await execute('INSERT INTO categories (business_id,name) VALUES (?,?)', [req.user.business_id, name]);
    res.json({ id: r.insertId, name });
  } catch (e: any) { next(e); }
});

router.get('/manufacturers', async (req: any, res, next) => {
  try { res.json(await query('SELECT * FROM manufacturers WHERE business_id=?', [req.user.business_id])); }
  catch (e: any) { next(e); }
});

router.post('/manufacturers', async (req: any, res, next) => {
  try {
    const data = categoryManufacturerSchema.parse(req.body);
    const { name } = data;
    const r = await execute('INSERT INTO manufacturers (business_id,name) VALUES (?,?)', [req.user.business_id, name]);
    res.json({ id: r.insertId, name });
  } catch (e: any) { next(e); }
});

// ─── Suppliers ────────────────────────────────────────────────────────────────

router.get('/suppliers', async (req: any, res, next) => {
  try { res.json(await query('SELECT * FROM suppliers WHERE business_id=?', [req.user.business_id])); }
  catch (e: any) { 
    console.error('GET /suppliers error:', e);
    next(e); 
  }
});

const supplierSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  contact_person: z.string().nullable().optional()
});

router.post('/suppliers', async (req: any, res, next) => {
  try {
    const data = supplierSchema.parse(req.body);
    const { name, phone, email, contact_person } = data;
    const r = await execute('INSERT INTO suppliers (business_id,name,phone,email,contact_person) VALUES (?,?,?,?,?)',
      [req.user.business_id, name, phone ?? null, email ?? null, contact_person ?? null]);
    res.json({ id: r.insertId, name, phone, email, contact_person });
  } catch (e: any) { next(e); }
});

router.delete('/suppliers/:id', async (req: any, res, next) => {
  try {
    await execute('DELETE FROM suppliers WHERE id=? AND business_id=?', [req.params.id, req.user.business_id]);
    res.json({ success: true });
  } catch (e: any) { next(e); }
});

// ─── Branches ─────────────────────────────────────────────────────────────────

router.get('/branches', async (req: any, res, next) => {
  try { res.json(await query('SELECT * FROM branches WHERE business_id=?', [req.user.business_id])); }
  catch (e: any) { next(e); }
});

// ─── Speed Grid ──────────────────────────────────────────────────────────────

const DEFAULT_SPEED_GRID_CATEGORIES = [
  'Accessories',
  'Device',
  'Vape',
  'Screen Protectors',
  'Cables & Chargers',
  'Cases & Covers',
  'Repairs & Services',
  'Trending'
];

async function ensureDefaultSpeedGridCategories(businessId: number) {
  const existing = await query<any>('SELECT id FROM speed_grid_categories WHERE business_id=? ORDER BY sort_order ASC', [businessId]);
  if (existing.length === 0) {
    for (let i = 0; i < DEFAULT_SPEED_GRID_CATEGORIES.length; i++) {
      await execute('INSERT INTO speed_grid_categories (business_id, name, sort_order) VALUES (?, ?, ?)', [
        businessId,
        DEFAULT_SPEED_GRID_CATEGORIES[i],
        i + 1
      ]);
    }
  }
}

router.get('/speed-grid', async (req: any, res, next) => {
  const businessId = req.user.business_id;
  const branchId = req.user.branch_id || 0;

  try {
    await ensureDefaultSpeedGridCategories(businessId);

    const categories = await query<any>(
      'SELECT id, name, sort_order FROM speed_grid_categories WHERE business_id=? ORDER BY sort_order ASC LIMIT 8',
      [businessId]
    );

    if (categories.length === 0) {
      return res.json({ categories: [] });
    }

    const categoryIds = categories.map(c => c.id);
    const placeholders = categoryIds.map(() => '?').join(',');

    const items = await query<any>(`
      SELECT 
        sgi.id,
        sgi.category_id,
        sgi.product_id,
        sgi.sku_id,
        sgi.custom_label,
        sgi.sort_order,
        p.name AS product_name,
        p.product_type,
        p.allow_overselling,
        p.alert_message,
        ps.sku_code,
        ps.selling_price,
        ps.cost_price,
        COALESCE(bs.quantity, 0) AS stock_quantity
      FROM speed_grid_items sgi
      JOIN products p ON sgi.product_id = p.id
      JOIN product_skus ps ON sgi.sku_id = ps.id
      LEFT JOIN branch_stock bs ON ps.id = bs.sku_id AND bs.branch_id = ?
      WHERE sgi.business_id = ? AND sgi.category_id IN (${placeholders})
        AND p.deleted_at IS NULL
      ORDER BY sgi.sort_order ASC
    `, [branchId, businessId, ...categoryIds]);

    const result = categories.map(cat => ({
      ...cat,
      items: items.filter(item => item.category_id === cat.id)
    }));

    res.json({ categories: result });
  } catch (e: any) { next(e); }
});

router.post('/speed-grid/save-all', async (req: any, res, next) => {
  const businessId = req.user.business_id;
  const { categories } = req.body;

  if (!Array.isArray(categories)) {
    return res.status(400).json({ error: 'Categories array is required' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (let i = 0; i < Math.min(categories.length, 8); i++) {
      const cat = categories[i];
      let catId = cat.id;

      if (catId) {
        await conn.execute(
          'UPDATE speed_grid_categories SET name=?, sort_order=? WHERE id=? AND business_id=?',
          [cat.name || `Category ${i + 1}`, i + 1, catId, businessId]
        );
      } else {
        const [res] = await conn.execute(
          'INSERT INTO speed_grid_categories (business_id, name, sort_order) VALUES (?, ?, ?)',
          [businessId, cat.name || `Category ${i + 1}`, i + 1]
        );
        catId = (res as any).insertId;
      }

      // Clear existing items for this category to ensure clean replacement
      await conn.execute(
        'DELETE FROM speed_grid_items WHERE category_id=? AND business_id=?',
        [catId, businessId]
      );

      if (Array.isArray(cat.items)) {
        for (let j = 0; j < Math.min(cat.items.length, 20); j++) {
          const item = cat.items[j];
          if (item && item.product_id && item.sku_id) {
            await conn.execute(
              'INSERT INTO speed_grid_items (business_id, category_id, product_id, sku_id, custom_label, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
              [
                businessId,
                catId,
                item.product_id,
                item.sku_id,
                item.custom_label ? item.custom_label.trim() : null,
                j + 1
              ]
            );
          }
        }
      }
    }

    await conn.commit();
    res.json({ success: true });
  } catch (e: any) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

router.get('/speed-grid/top-sellers', async (req: any, res, next) => {
  const businessId = req.user.business_id;
  const branchId = req.user.branch_id || 0;
  const days = Math.min(Math.max(parseInt(req.query.days as string) || 30, 1), 365);
  const categoryId = req.query.category_id ? parseInt(req.query.category_id as string) : null;

  try {
    let sql = `
      SELECT 
        p.id AS product_id,
        ps.id AS sku_id,
        p.name AS product_name,
        p.product_type,
        p.category_id,
        c.name AS category_name,
        ps.sku_code,
        ps.selling_price,
        ps.cost_price,
        COALESCE(bs.quantity, 0) AS stock_quantity,
        SUM(ii.quantity) AS units_sold
      FROM invoice_items ii
      JOIN invoices inv ON ii.invoice_id = inv.id
      JOIN product_skus ps ON ii.sku_id = ps.id
      JOIN products p ON ps.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN branch_stock bs ON ps.id = bs.sku_id AND bs.branch_id = ?
      WHERE inv.business_id = ?
        AND inv.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        AND p.product_type != 'serialized'
        AND ii.device_id IS NULL
        AND p.deleted_at IS NULL
    `;

    const params: any[] = [branchId, businessId, days];

    if (categoryId) {
      sql += ' AND p.category_id = ?';
      params.push(categoryId);
    }

    sql += `
      GROUP BY p.id, ps.id, p.name, p.product_type, p.category_id, c.name, ps.sku_code, ps.selling_price, ps.cost_price, bs.quantity
      ORDER BY units_sold DESC
      LIMIT 20
    `;

    const rows = await query<any>(sql, params);
    res.json(rows);
  } catch (e: any) { next(e); }
});

router.get('/speed-grid/search-products', async (req: any, res, next) => {
  const businessId = req.user.business_id;
  const branchId = req.user.branch_id || 0;
  const q = (req.query.q as string || '').trim();

  try {
    let sql = `
      SELECT 
        p.id AS product_id,
        ps.id AS sku_id,
        p.name AS product_name,
        p.product_type,
        p.allow_overselling,
        p.alert_message,
        c.name AS category_name,
        ps.sku_code,
        ps.selling_price,
        ps.cost_price,
        COALESCE(bs.quantity, 0) AS stock_quantity
      FROM products p
      JOIN product_skus ps ON p.id = ps.product_id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN branch_stock bs ON ps.id = bs.sku_id AND bs.branch_id = ?
      WHERE p.business_id = ?
        AND p.deleted_at IS NULL
    `;
    const params: any[] = [branchId, businessId];

    if (q) {
      sql += ' AND (p.name LIKE ? OR ps.sku_code LIKE ? OR ps.barcode LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    sql += ' ORDER BY p.name ASC LIMIT 30';

    const rows = await query<any>(sql, params);
    res.json(rows);
  } catch (e: any) { next(e); }
});

// ─── SMS Settings & Logs ──────────────────────────────────────────────────────

router.get('/sms-settings', async (req: any, res, next) => {
  try {
    const businessId = req.user?.business_id;
    if (!businessId) return res.status(400).json({ error: 'Business context missing' });

    const cfg = await getSmsConfig(businessId);
    const maskedKey = cfg.api_key
      ? `${'*'.repeat(Math.max(4, cfg.api_key.length - 4))}${cfg.api_key.slice(-4)}`
      : '';

    res.json({
      is_enabled: cfg.is_enabled,
      api_url: cfg.api_url,
      api_key_masked: maskedKey,
      has_api_key: Boolean(cfg.api_key),
      sender_id: cfg.sender_id,
      notify_on_serialized_sale: cfg.notify_on_serialized_sale,
      sale_recipient_phones: cfg.sale_recipient_phones,
      notify_on_eod_save: cfg.notify_on_eod_save,
      eod_recipient_phones: cfg.eod_recipient_phones
    });
  } catch (e: any) { next(e); }
});

const smsSettingsSchema = z.object({
  is_enabled: z.boolean().optional(),
  api_url: z.string().trim().max(255).optional(),
  api_key: z.string().trim().max(500).optional(),
  sender_id: z.string().trim().max(20).optional(),
  notify_on_serialized_sale: z.boolean().optional(),
  sale_recipient_phones: z.string().max(1000).optional(),
  notify_on_eod_save: z.boolean().optional(),
  eod_recipient_phones: z.string().max(1000).optional()
});

router.post('/sms-settings', async (req: any, res, next) => {
  try {
    const businessId = req.user?.business_id;
    if (!businessId) return res.status(400).json({ error: 'Business context missing' });

    const data = smsSettingsSchema.parse(req.body);
    const existing: any = await queryOne('SELECT * FROM sms_settings WHERE business_id = ? LIMIT 1', [businessId]);

    const rawKey = data.api_key?.trim() || '';
    const isMaskedPlaceholder = rawKey.startsWith('****');
    let nextEncryptedKey = existing?.api_key || null;
    if (rawKey && !isMaskedPlaceholder) {
      nextEncryptedKey = encryptSecret(rawKey);
    }

    const isEnabled = data.is_enabled !== undefined ? (data.is_enabled ? 1 : 0) : (existing?.is_enabled ? 1 : 0);
    const apiUrl = data.api_url || existing?.api_url || DEFAULT_SMS_API_URL;
    const senderId = (data.sender_id || existing?.sender_id || DEFAULT_SMS_SENDER_ID).slice(0, 11);
    const notifySale = data.notify_on_serialized_sale !== undefined ? (data.notify_on_serialized_sale ? 1 : 0) : (existing?.notify_on_serialized_sale ?? 1);
    const salePhones = data.sale_recipient_phones !== undefined ? data.sale_recipient_phones : (existing?.sale_recipient_phones ?? DEFAULT_SMS_RECIPIENTS);
    const notifyEod = data.notify_on_eod_save !== undefined ? (data.notify_on_eod_save ? 1 : 0) : (existing?.notify_on_eod_save ?? 1);
    const eodPhones = data.eod_recipient_phones !== undefined ? data.eod_recipient_phones : (existing?.eod_recipient_phones ?? DEFAULT_SMS_RECIPIENTS);

    await execute(
      `INSERT INTO sms_settings
        (business_id, is_enabled, api_url, api_key, sender_id, notify_on_serialized_sale, sale_recipient_phones, notify_on_eod_save, eod_recipient_phones)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        is_enabled = VALUES(is_enabled),
        api_url = VALUES(api_url),
        api_key = VALUES(api_key),
        sender_id = VALUES(sender_id),
        notify_on_serialized_sale = VALUES(notify_on_serialized_sale),
        sale_recipient_phones = VALUES(sale_recipient_phones),
        notify_on_eod_save = VALUES(notify_on_eod_save),
        eod_recipient_phones = VALUES(eod_recipient_phones)`,
      [businessId, isEnabled, apiUrl, nextEncryptedKey, senderId, notifySale, salePhones, notifyEod, eodPhones]
    );

    res.json({ success: true });
  } catch (e: any) { next(e); }
});

router.post('/sms-settings/test', async (req: any, res, next) => {
  try {
    const businessId = req.user?.business_id;
    if (!businessId) return res.status(400).json({ error: 'Business context missing' });

    const { phone, message } = z.object({
      phone: z.string().trim().min(7, 'Phone number is required'),
      message: z.string().trim().min(1).max(320).optional()
    }).parse(req.body);

    const recipients = parseRecipients(phone);
    const result = await sendSendmodeSms({
      businessId,
      branchId: req.user?.branch_id ?? null,
      recipients,
      message: message || 'EPOS SMS test message from Phone Lab.',
      eventType: 'test'
    });

    if (!result.success) {
      return res.status(400).json({ error: result.error || 'Failed to send test SMS', response: result.responseText });
    }
    res.json({ success: true, response: result.responseText });
  } catch (e: any) { next(e); }
});

router.get('/sms-logs', async (req: any, res, next) => {
  try {
    const businessId = req.user?.business_id;
    if (!businessId) return res.status(400).json({ error: 'Business context missing' });
    const logs = await getRecentSmsLogs(businessId, Number(req.query.limit) || 30);
    res.json(logs);
  } catch (e: any) { next(e); }
});

export default router;
