import { Router } from 'express';
import { pool, query, queryOne, execute } from '../mysql.js';
import { z } from 'zod';
import { sanitizeCsvCell } from '../middleware/security.js';
import { ACTIVITY_TYPES, STANDARD_ACTIVITY_TYPES, recordAudit } from '../utils/activityLogger.js';
import { dispatchEodSavedSms } from '../services/smsService.js';

const router = Router();

router.get('/dashboard-stats', async (req: any, res, next) => {
  const { startDate, endDate } = req.query;
  if (!startDate || !endDate) return res.status(400).json({ error: 'startDate and endDate are required' });
  try {
    const isDeveloper = req.user.role === 'developer';
    const branchId = req.user.branch_id;
    const businessId = req.user.business_id;

    const startDateTime = String(startDate).includes(' ') ? String(startDate) : `${startDate} 00:00:00`;
    const endDateTime = String(endDate).includes(' ') ? String(endDate) : `${endDate} 23:59:59`;

    // 1. SALES KPI:
    // Total (count of earned sales in range, excluding credit notes and unearned wallet deposits), Total Sales (sum of grand_total in range)
    let salesSql = `
      SELECT COUNT(id) as count, COALESCE(SUM(grand_total), 0) as total 
      FROM invoices 
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const salesParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const salesKpi = await queryOne(salesSql, salesParams) as any;

    // 2. REPAIRS KPI:
    // - Open: running total of non-collected repairs (excluding collected, cancelled, and returned unfixed)
    let openRepairsSql = `
      SELECT COUNT(id) as count FROM jobs 
      WHERE business_id=? AND status NOT IN ('collected', 'cancelled', 'collected_unfixed')
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const openRepairsParams = (!isDeveloper && branchId) ? [businessId, branchId] : [businessId];
    const openRepairsKpi = await queryOne(openRepairsSql, openRepairsParams) as any;

    // - Added: repairs created inside the date range
    let addedRepairsSql = `
      SELECT COUNT(id) as count FROM jobs 
      WHERE business_id=? AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const addedRepairsParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const addedRepairsKpi = await queryOne(addedRepairsSql, addedRepairsParams) as any;

    // - Invoiced: repairs collected inside the date range
    let invoicedRepairsSql = `
      SELECT COUNT(id) as count FROM jobs 
      WHERE business_id=? AND status='collected' AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const invoicedRepairsParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const invoicedRepairsKpi = await queryOne(invoicedRepairsSql, invoicedRepairsParams) as any;

    // 3. CUSTOMERS KPI:
    // - Added: customers created in the date range
    let addedCustomersSql = `
      SELECT COUNT(id) as count FROM customers 
      WHERE business_id=? AND created_at >= ? AND created_at <= ? AND deleted_at IS NULL
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const addedCustomersParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const addedCustomersKpi = await queryOne(addedCustomersSql, addedCustomersParams) as any;

    // - Purchased: unique customers with sales/repair invoices in range
    let purchasedCustomersSql = `
      SELECT COUNT(DISTINCT customer_id) as count FROM invoices
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const purchasedCustomersParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const purchasedCustomersKpi = await queryOne(purchasedCustomersSql, purchasedCustomersParams) as any;

    // 4. Payments summaries (Payment Type and Total)
    let paymentsSql = `
      SELECT p.method as payment_type, COALESCE(SUM(p.amount), 0) as total 
      FROM payments p
      LEFT JOIN invoices i ON p.invoice_id=i.id
      WHERE i.business_id=? AND p.paid_at >= ? AND p.paid_at <= ?
        AND NOT (i.type = 'credit_note' AND p.type = 'credit_note_issued')
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
      GROUP BY p.method
    `;
    const paymentsParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const paymentRows = await query(paymentsSql, paymentsParams) as any[];

    // 5. Category Reporting
    const categoryRows = await query(`SELECT id, name FROM categories WHERE business_id=?`, [businessId]) as any[];
    
    let purchasedSql = `
      SELECT p.category_id, COALESCE(SUM(m.quantity), 0) as qty, COALESCE(SUM(m.quantity * m.unit_cost), 0) as cost
      FROM inventory_movements m
      JOIN product_skus s ON m.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      WHERE m.business_id=? AND m.movement_type='purchase' AND m.created_at >= ? AND m.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND m.branch_id=?' : ''}
      GROUP BY p.category_id
    `;
    const purchasedParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const purchasedRows = await query(purchasedSql, purchasedParams) as any[];
    const purchasedMap = new Map(purchasedRows.map(r => [r.category_id, r]));

    let soldSql = `
      SELECT p.category_id, COALESCE(SUM(ii.quantity), 0) as qty, COALESCE(SUM(ii.quantity * ii.price), 0) as sales
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id=i.id
      JOIN product_skus s ON ii.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet')
        AND COALESCE(s.sku_code, '') NOT IN ('DEPOSIT', 'SYS-DEPOSIT')
        AND i.created_at >= ? AND i.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
      GROUP BY p.category_id
    `;
    const soldParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const soldRows = await query(soldSql, soldParams) as any[];
    const soldMap = new Map(soldRows.map(r => [r.category_id, r]));

    const categoriesReport = categoryRows.map(cat => {
      const p = purchasedMap.get(cat.id) || { qty: 0, cost: 0 };
      const s = soldMap.get(cat.id) || { qty: 0, sales: 0 };
      return {
        name: cat.name,
        qtyPurchased: p.qty,
        totalCost: p.cost,
        qtySold: s.qty,
        totalSales: s.sales
      };
    });

    // 6. Daily Sales Trend
    let dailyTrendSql = `
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') as date,
             COUNT(id) as count,
             COALESCE(SUM(grand_total), 0) as total
      FROM invoices
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
      GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
      ORDER BY date ASC
    `;
    const dailyTrendParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const dailyTrendRows = await query(dailyTrendSql, dailyTrendParams) as any[];

    // 7. Hourly Peak Trading Trend (0 to 23)
    let hourlyTrendSql = `
      SELECT HOUR(created_at) as hour,
             COUNT(id) as count,
             COALESCE(SUM(grand_total), 0) as total
      FROM invoices
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
      GROUP BY HOUR(created_at)
      ORDER BY hour ASC
    `;
    const hourlyTrendParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const hourlyTrendRows = await query(hourlyTrendSql, hourlyTrendParams) as any[];

    const hourlyMap = new Map(hourlyTrendRows.map(r => [Number(r.hour), r]));
    const hourlyTrend = Array.from({ length: 24 }, (_, h) => {
      const row = hourlyMap.get(h);
      const displayHour = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`;
      return {
        hour: h,
        label: displayHour,
        count: row ? Number(row.count || 0) : 0,
        total: row ? Number(row.total || 0) : 0
      };
    });

    // 8. Executive Financial Metrics (COGS, Net Profit, Margin %, Tax)
    let profitSql = `
      SELECT 
        COALESCE(SUM(i.grand_total), 0) as grand_total,
        COALESCE(SUM(i.tax_total), 0) as tax_total,
        COALESCE(SUM(i.discount_total), 0) as discount_total,
        COALESCE(SUM(ii.quantity * COALESCE(ii.cost, s.cost_price, 0)), 0) as cogs
      FROM invoices i
      LEFT JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN product_skus s ON ii.sku_id = s.id
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND i.created_at >= ? AND i.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
    `;
    const profitParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const profitRow = await queryOne(profitSql, profitParams) as any;

    const grossRevenue = Number(salesKpi.total || 0);
    const cogs = Number(profitRow?.cogs || 0);
    const grossProfit = Math.max(0, grossRevenue - cogs);
    const marginPercent = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;
    const aov = salesKpi.count > 0 ? (grossRevenue / salesKpi.count) : 0;
    const taxTotal = Number(profitRow?.tax_total || 0);

    // 9. Top Profit Drivers ("Money Makers")
    let topProfitSql = `
      SELECT 
        COALESCE(p.name, 'Product') as name,
        p.id as product_id,
        SUM(ii.quantity) as qty_sold,
        COALESCE(SUM(ii.total), 0) as revenue,
        COALESCE(SUM(ii.quantity * COALESCE(ii.cost, s.cost_price, 0)), 0) as cost,
        COALESCE(SUM(ii.total - (ii.quantity * COALESCE(ii.cost, s.cost_price, 0))), 0) as profit,
        COALESCE(bs.quantity, 0) as current_stock
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      LEFT JOIN product_skus s ON ii.sku_id = s.id
      LEFT JOIN products p ON s.product_id = p.id
      LEFT JOIN branch_stock bs ON (bs.sku_id = s.id AND bs.branch_id = i.branch_id)
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet')
        AND COALESCE(s.sku_code, '') NOT IN ('DEPOSIT', 'SYS-DEPOSIT')
        AND i.created_at >= ? AND i.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
      GROUP BY p.name, p.id, bs.quantity
      ORDER BY profit DESC
      LIMIT 10
    `;
    const topProfitParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const topProfitRows = await query(topProfitSql, topProfitParams) as any[];

    const topProfitDrivers = topProfitRows.map(r => {
      const rev = Number(r.revenue || 0);
      const prof = Number(r.profit || 0);
      const margin = rev > 0 ? (prof / rev) * 100 : 0;
      return {
        name: r.name,
        qtySold: Number(r.qty_sold || 0),
        revenue: rev,
        profit: prof,
        marginPercent: margin,
        currentStock: Number(r.current_stock || 0)
      };
    });

    // 10. Growth & Upselling Levers (Attachment Rate, Revenue Split, Repeat Customers)
    let multiItemSql = `
      SELECT 
        COUNT(DISTINCT i.id) as total_invoices,
        COUNT(DISTINCT CASE WHEN item_counts.item_cnt > 1 THEN i.id END) as multi_item_invoices
      FROM invoices i
      JOIN (
        SELECT invoice_id, SUM(quantity) as item_cnt 
        FROM invoice_items 
        GROUP BY invoice_id
      ) item_counts ON item_counts.invoice_id = i.id
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND i.created_at >= ? AND i.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
    `;
    const multiItemParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const multiItemRow = await queryOne(multiItemSql, multiItemParams) as any;

    const totalInv = Number(multiItemRow?.total_invoices || salesKpi.count || 0);
    const multiInv = Number(multiItemRow?.multi_item_invoices || 0);
    const attachmentRate = totalInv > 0 ? (multiInv / totalInv) * 100 : 0;

    let splitSql = `
      SELECT 
        COALESCE(SUM(CASE WHEN p.product_type = 'service' OR ii.device_id IS NOT NULL THEN ii.total ELSE 0 END), 0) as repair_revenue,
        COALESCE(SUM(CASE WHEN p.product_type != 'service' AND ii.device_id IS NULL THEN ii.total ELSE 0 END), 0) as retail_revenue
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      LEFT JOIN product_skus s ON ii.sku_id = s.id
      LEFT JOIN products p ON s.product_id = p.id
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet')
        AND COALESCE(s.sku_code, '') NOT IN ('DEPOSIT', 'SYS-DEPOSIT')
        AND i.created_at >= ? AND i.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
    `;
    const splitParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const splitRow = await queryOne(splitSql, splitParams) as any;
    const repairRev = Number(splitRow?.repair_revenue || 0);
    const retailRev = Number(splitRow?.retail_revenue || 0);
    const splitTotal = repairRev + retailRev || 1;
    const repairPercent = (repairRev / splitTotal) * 100;
    const retailPercent = (retailRev / splitTotal) * 100;

    let repeatCustSql = `
      SELECT 
        COUNT(DISTINCT i.customer_id) as total_customers,
        COUNT(DISTINCT CASE WHEN cust_orders.order_cnt > 1 THEN i.customer_id END) as repeat_customers
      FROM invoices i
      JOIN (
        SELECT customer_id, COUNT(id) as order_cnt 
        FROM invoices 
        WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet')
        GROUP BY customer_id
      ) cust_orders ON cust_orders.customer_id = i.customer_id
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND i.customer_id IS NOT NULL AND i.created_at >= ? AND i.created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND i.branch_id=?' : ''}
    `;
    const repeatCustParams = (!isDeveloper && branchId) ? [businessId, businessId, startDateTime, endDateTime, branchId] : [businessId, businessId, startDateTime, endDateTime];
    const repeatCustRow = await queryOne(repeatCustSql, repeatCustParams) as any;
    const totalActiveCust = Number(repeatCustRow?.total_customers || 0);
    const repeatActiveCust = Number(repeatCustRow?.repeat_customers || 0);
    const repeatCustomerRate = totalActiveCust > 0 ? (repeatActiveCust / totalActiveCust) * 100 : 0;

    let lowStockSql = `
      SELECT p.name, COALESCE(bs.quantity, 0) as stock, s.cost_price, s.selling_price as retail_price
      FROM products p
      JOIN product_skus s ON s.product_id = p.id
      JOIN branch_stock bs ON bs.sku_id = s.id
      WHERE p.business_id=? AND bs.quantity <= 3 AND p.deleted_at IS NULL
      ${(!isDeveloper && branchId) ? 'AND bs.branch_id=?' : ''}
      ORDER BY bs.quantity ASC
      LIMIT 4
    `;
    const lowStockParams = (!isDeveloper && branchId) ? [businessId, branchId] : [businessId];
    const lowStockRows = await query(lowStockSql, lowStockParams) as any[];

    let fixRateSql = `
      SELECT 
        COUNT(CASE WHEN status IN ('completed', 'collected') THEN 1 END) as fixed_count,
        COUNT(CASE WHEN status IN ('unrepairable', 'cancelled') THEN 1 END) as unfixed_count,
        COUNT(id) as total_jobs
      FROM jobs
      WHERE business_id=? AND created_at >= ? AND created_at <= ?
      ${(!isDeveloper && branchId) ? 'AND branch_id=?' : ''}
    `;
    const fixRateParams = (!isDeveloper && branchId) ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
    const fixRateRow = await queryOne(fixRateSql, fixRateParams) as any;
    const fixedCount = Number(fixRateRow?.fixed_count || 0);
    const unfixedCount = Number(fixRateRow?.unfixed_count || 0);
    const closedJobs = fixedCount + unfixedCount;
    const fixRate = closedJobs > 0 ? (fixedCount / closedJobs) * 100 : 100;

    res.json({
      sales: {
        total: salesKpi.total || 0,
        count: salesKpi.count || 0
      },
      repairs: {
        open: openRepairsKpi.count || 0,
        added: addedRepairsKpi.count || 0,
        invoiced: invoicedRepairsKpi.count || 0,
        fixRate
      },
      customers: {
        added: addedCustomersKpi.count || 0,
        purchased: purchasedCustomersKpi.count || 0
      },
      financials: {
        grossRevenue,
        cogs,
        grossProfit,
        marginPercent,
        aov,
        taxTotal
      },
      topProfitDrivers,
      growthLevers: {
        attachmentRate,
        repairRevenue: repairRev,
        retailRevenue: retailRev,
        repairPercent,
        retailPercent,
        repeatCustomerRate,
        reorderAlerts: lowStockRows.map(r => ({
          name: r.name,
          stock: Number(r.stock || 0),
          costPrice: Number(r.cost_price || 0),
          retailPrice: Number(r.retail_price || 0)
        }))
      },
      payments: paymentRows,
      categories: categoriesReport,
      dailyTrend: dailyTrendRows.map(r => ({
        date: r.date,
        count: Number(r.count || 0),
        total: Number(r.total || 0)
      })),
      hourlyTrend
    });
  } catch (e: any) { next(e); }
});

// ─── End of Day accounting helpers ───────────────────────────────────────────
const getLocalDateStr = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseReportDate = (raw?: unknown): string => {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return getLocalDateStr();
};

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

const classifyPaymentMethod = (method?: string, type?: string): 'Cash' | 'Card' | 'Wallet' | 'CreditNoteIssued' | 'Other' => {
  const t = String(type || '').toLowerCase();
  const m = String(method || '').toLowerCase();
  if (t === 'credit_note_issued') {
    return 'CreditNoteIssued';
  }
  if (t === 'wallet_use' || t === 'credit_note_redeemed' || m.includes('wallet') || m.includes('store credit') || m.includes('credit note')) {
    return 'Wallet';
  }
  if (m.includes('cash')) return 'Cash';
  if (m.includes('card') || m.includes('debit') || m.includes('credit')) return 'Card';
  return 'Other';
};

const isDepositRow = (p: any): boolean => {
  const t = String(p?.type || '').toLowerCase();
  const invType = String(p?.invoice_type || '').toLowerCase();
  return t === 'deposit' || t === 'wallet_deposit' || invType === 'deposit' || invType === 'wallet';
};

// Resolve branch scope consistently across EOD read and write routes.
// Superadmins/developers may pass an explicit branch_id; regular users are pinned to req.user.branch_id.
const resolveEodBranchId = (req: any): number | null => {
  const isSuper = req.user.role === 'superadmin' || req.user.role === 'developer';
  if (isSuper) {
    const requested = Number(req.query?.branch_id ?? req.body?.branch_id);
    if (Number.isInteger(requested) && requested > 0) return requested;
    return req.user.branch_id ? Number(req.user.branch_id) : null;
  }
  return req.user.branch_id ? Number(req.user.branch_id) : null;
};

// GET /api/reports/eod-data
router.get('/eod-data', async (req: any, res, next) => {
  const date = parseReportDate(req.query.date);
  try {
    const branchId = resolveEodBranchId(req);
    const startDateTime = `${date} 00:00:00`;

    const invoicePayments = await query(`
      SELECT p.*, u.name as user_name, i.invoice_number, i.type as invoice_type, i.status as invoice_status, c.name as customer_name,
        COALESCE(
          (
            SELECT GROUP_CONCAT(
              CONCAT(
                IF(ii.quantity > 1, CONCAT(ii.quantity, 'x '), ''),
                COALESCE(pr.name, ii.notes, 'Item'),
                IF(d.imei IS NOT NULL AND d.imei != '', CONCAT(' (', d.imei, ')'), '')
              ) SEPARATOR ', '
            )
            FROM invoice_items ii
            LEFT JOIN product_skus s ON ii.sku_id = s.id
            LEFT JOIN products pr ON s.product_id = pr.id
            LEFT JOIN devices d ON ii.device_id = d.id
            WHERE ii.invoice_id = i.id
          ),
          IF(i.type IN ('deposit', 'wallet') OR p.type IN ('deposit', 'wallet_deposit'), 'Wallet Deposit', 'Sale')
        ) as products_summary
      FROM payments p
      LEFT JOIN invoices i ON p.invoice_id=i.id
      LEFT JOIN users u ON i.user_id=u.id
      LEFT JOIN customers c ON p.customer_id=c.id
      WHERE p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY) AND i.business_id=? 
        AND NOT (i.type = 'credit_note' AND p.type = 'credit_note_issued')
      ${branchId ? 'AND (i.branch_id=? OR i.branch_id IS NULL)' : ''}
      ORDER BY p.id ASC
    `, branchId ? [startDateTime, startDateTime, req.user.business_id, branchId] : [startDateTime, startDateTime, req.user.business_id]);

    const otherMovements = await query(`
      SELECT p.*, 'System' as user_name, c.name as customer_name,
        COALESCE(p.type, 'Customer Deposit') as products_summary
      FROM payments p
      JOIN customers c ON p.customer_id=c.id
      WHERE p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY) AND p.invoice_id IS NULL AND c.business_id=?
      ${branchId ? 'AND (c.branch_id=? OR c.branch_id IS NULL)' : ''}
      ORDER BY p.id ASC
    `, branchId ? [startDateTime, startDateTime, req.user.business_id, branchId] : [startDateTime, startDateTime, req.user.business_id]);

    const summary = await query(`
      SELECT p.method, p.type, SUM(p.amount) as total 
      FROM payments p
      LEFT JOIN invoices i ON p.invoice_id=i.id
      LEFT JOIN customers c ON p.customer_id=c.id
      WHERE p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY) 
        AND NOT (i.type = 'credit_note' AND p.type = 'credit_note_issued')
        AND ((p.invoice_id IS NOT NULL AND i.business_id=?) OR (p.invoice_id IS NULL AND c.business_id=?))
      ${branchId ? 'AND ((p.invoice_id IS NOT NULL AND (i.branch_id=? OR i.branch_id IS NULL)) OR (p.invoice_id IS NULL AND (c.branch_id=? OR c.branch_id IS NULL)))' : ''}
      GROUP BY p.method, p.type
      ORDER BY p.method ASC
    `, branchId ? [startDateTime, startDateTime, req.user.business_id, req.user.business_id, branchId, branchId] : [startDateTime, startDateTime, req.user.business_id, req.user.business_id]);

    const existingReport = await queryOne(`
      SELECT id, starting_balance, comments, cash_counted, difference 
      FROM closing_reports 
      WHERE report_date=? AND business_id=? ${branchId ? 'AND (branch_id=? OR branch_id IS NULL)' : ''}
      ORDER BY id DESC LIMIT 1
    `, branchId ? [date, req.user.business_id, branchId] : [date, req.user.business_id]) as any;

    let savedPayments: any[] = [];
    if (existingReport?.id) {
      savedPayments = await query(
        'SELECT payment_type, calculated, counted, difference FROM closing_report_payments WHERE report_id=?',
        [existingReport.id]
      ) as any[];
    }

    res.json({ 
      invoicePayments, 
      otherMovements, 
      summary, 
      date,
      startingBalance: existingReport ? Number(existingReport.starting_balance) : null,
      cashCounted: existingReport?.cash_counted != null ? Number(existingReport.cash_counted) : null,
      comments: existingReport?.comments || '',
      savedPayments
    });
  } catch (e: any) { next(e); }
});

// GET /api/reports/starting-cash
router.get('/starting-cash', async (req: any, res, next) => {
  try {
    const date = parseReportDate(req.query.date);
    const branchId = resolveEodBranchId(req);

    const report = await queryOne(`
      SELECT id, starting_balance, created_at 
      FROM closing_reports 
      WHERE report_date=? AND business_id=? ${branchId ? 'AND (branch_id=? OR branch_id IS NULL)' : ''}
      ORDER BY id DESC LIMIT 1
    `, branchId ? [date, req.user.business_id, branchId] : [date, req.user.business_id]) as any;

    const hasStartingCash = report !== null && report.starting_balance !== null && report.starting_balance !== undefined;
    res.json({
      hasStartingCash: !!hasStartingCash,
      startingBalance: hasStartingCash ? Number(report.starting_balance) : 0,
      reportId: report?.id || null
    });
  } catch (e: any) { next(e); }
});

// POST /api/reports/starting-cash
router.post('/starting-cash', async (req: any, res, next) => {
  try {
    const { starting_balance, report_date } = req.body;
    const date = parseReportDate(report_date);
    const rawAmount = Number(starting_balance);
    if (!Number.isFinite(rawAmount) || rawAmount < 0) {
      return res.status(400).json({ error: 'Starting cash must be a non-negative number.' });
    }
    const amount = round2(rawAmount);
    const branchId = resolveEodBranchId(req) || 1;

    const existing = await queryOne(`
      SELECT id, starting_balance FROM closing_reports 
      WHERE report_date=? AND business_id=? AND branch_id=?
      ORDER BY id DESC LIMIT 1
    `, [date, req.user.business_id, branchId]) as any;

    if (existing) {
      await execute(
        'UPDATE closing_reports SET starting_balance=? WHERE id=?',
        [amount, existing.id]
      );
      res.json({ success: true, message: 'Starting cash updated', id: existing.id, starting_balance: amount });
    } else {
      const r = await execute(
        `INSERT INTO closing_reports 
         (business_id, branch_id, user_id, report_date, starting_balance, cash_counted, calculated_cash, difference, total_sales, total_deposits, total_cash_in_drawer, comments)
         VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, '')`,
        [req.user.business_id, branchId, req.userId, date, amount]
      );
      res.json({ success: true, message: 'Starting cash recorded', id: r.insertId, starting_balance: amount });
    }
  } catch (e: any) { next(e); }
});

const endOfDaySchema = z.object({
  report_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'report_date must be YYYY-MM-DD').optional(),
  branch_id: z.coerce.number().int().positive().optional(),
  starting_balance: z.coerce.number().finite().min(0).default(0),
  cash_counted: z.coerce.number().finite().min(0).default(0),
  calculated_cash: z.coerce.number().finite().optional(),
  difference: z.coerce.number().finite().optional(),
  total_sales: z.coerce.number().finite().optional(),
  total_deposits: z.coerce.number().finite().optional(),
  total_cash_in_drawer: z.coerce.number().finite().optional(),
  comments: z.string().max(2000).default(''),
  payment_summaries: z.array(z.object({
    payment_type: z.string().optional(),
    calculated: z.coerce.number().finite().optional(),
    counted: z.coerce.number().finite().optional(),
    difference: z.coerce.number().finite().optional()
  })).default([])
});

// POST /api/reports/eod
// Authoritatively recalculates Net Sales, Wallet Deposits, Cash/Card/Other inflows, and drawer
// variances from the payments table inside the transaction instead of trusting client totals.
router.post('/eod', async (req: any, res, next) => {
  let data: z.infer<typeof endOfDaySchema>;
  try { data = endOfDaySchema.parse(req.body); } catch (e) { return next(e); }
  const reportDate = parseReportDate(data.report_date);
  const startingBalance = round2(data.starting_balance);
  const cashCounted = round2(data.cash_counted);
  const comments = data.comments || '';
  const targetBranchId = resolveEodBranchId(req) || 1;
  const startDateTime = `${reportDate} 00:00:00`;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Authoritatively fetch all payments for this business/branch/day
    const [invPayRows] = await conn.execute(`
      SELECT p.amount, p.method, p.type, i.type as invoice_type
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      WHERE p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY)
        AND i.business_id = ?
        AND (i.branch_id = ? OR i.branch_id IS NULL)
        AND NOT (i.type = 'credit_note' AND p.type = 'credit_note_issued')
    `, [startDateTime, startDateTime, req.user.business_id, targetBranchId]);

    const [otherPayRows] = await conn.execute(`
      SELECT p.amount, p.method, p.type, NULL as invoice_type
      FROM payments p
      JOIN customers c ON p.customer_id = c.id
      WHERE p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY)
        AND p.invoice_id IS NULL
        AND c.business_id = ?
        AND (c.branch_id = ? OR c.branch_id IS NULL)
    `, [startDateTime, startDateTime, req.user.business_id, targetBranchId]);

    const allDayPayments = [...(invPayRows as any[]), ...(otherPayRows as any[])];

    let serverTotalSales = 0;
    let serverTotalDeposits = 0;
    let serverTotalCash = 0;
    let serverTotalCard = 0;
    let serverTotalWallet = 0;
    let serverTotalOther = 0;

    for (const p of allDayPayments) {
      const amt = Number(p.amount) || 0;
      if (isDepositRow(p)) {
        serverTotalDeposits += amt;
      } else {
        serverTotalSales += amt;
      }
      const bucket = classifyPaymentMethod(p.method, p.type);
      if (bucket === 'Cash') serverTotalCash += amt;
      else if (bucket === 'Card') serverTotalCard += amt;
      else if (bucket === 'Wallet') serverTotalWallet += amt;
      else if (bucket === 'Other') serverTotalOther += amt;
    }

    serverTotalSales = round2(serverTotalSales);
    serverTotalDeposits = round2(serverTotalDeposits);
    serverTotalCash = round2(serverTotalCash);
    serverTotalCard = round2(serverTotalCard);
    serverTotalWallet = round2(serverTotalWallet);
    serverTotalOther = round2(serverTotalOther);

    const countedCashNet = round2(cashCounted - startingBalance);
    const serverCashDiff = round2(countedCashNet - serverTotalCash);

    // Extract physical counts supplied by cashier for Card and Other
    const cardSummaryIn = data.payment_summaries.find(s => s.payment_type === 'Card' || s.payment_type === 'Debit Card');
    const otherSummaryIn = data.payment_summaries.find(s => s.payment_type === 'Other');
    const cardCounted = round2(Number(cardSummaryIn?.counted) || 0);
    const otherCounted = round2(Number(otherSummaryIn?.counted) || 0);

    const serverSummaries: Array<{ payment_type: string; calculated: number; counted: number; difference: number }> = [
      { payment_type: 'Cash', calculated: serverTotalCash, counted: countedCashNet, difference: serverCashDiff },
      { payment_type: 'Card', calculated: serverTotalCard, counted: cardCounted, difference: round2(cardCounted - serverTotalCard) }
    ];
    if (serverTotalWallet !== 0) {
      serverSummaries.push({ payment_type: 'Wallet', calculated: serverTotalWallet, counted: serverTotalWallet, difference: 0 });
    }
    if (serverTotalOther !== 0 || otherCounted !== 0) {
      serverSummaries.push({ payment_type: 'Other', calculated: serverTotalOther, counted: otherCounted, difference: round2(otherCounted - serverTotalOther) });
    }

    const [existingRows] = await conn.execute(
      'SELECT id, starting_balance, cash_counted, difference FROM closing_reports WHERE business_id=? AND branch_id=? AND report_date=? ORDER BY id DESC LIMIT 1 FOR UPDATE',
      [req.user.business_id, targetBranchId, reportDate]
    );
    let reportId: number;
    const prevReport = (existingRows as any[])[0] || null;
    if (prevReport) {
      reportId = prevReport.id;
      await conn.execute(`
        UPDATE closing_reports 
        SET user_id=?, starting_balance=?, cash_counted=?, calculated_cash=?, difference=?,
            total_sales=?, total_deposits=?, total_cash_in_drawer=?, comments=?
        WHERE id=?
      `, [req.userId, startingBalance, cashCounted, serverTotalCash, serverCashDiff,
          serverTotalSales, serverTotalDeposits, cashCounted, comments, reportId]);

      await conn.execute('DELETE FROM closing_report_payments WHERE report_id=?', [reportId]);
    } else {
      const [r] = await conn.execute(`
        INSERT INTO closing_reports
          (business_id,branch_id,user_id,report_date,starting_balance,cash_counted,calculated_cash,difference,
           total_sales,total_deposits,total_cash_in_drawer,comments)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [req.user.business_id, targetBranchId, req.userId, reportDate, startingBalance, cashCounted, serverTotalCash, serverCashDiff,
         serverTotalSales, serverTotalDeposits, cashCounted, comments]);
      reportId = (r as any).insertId;
    }

    for (const s of serverSummaries) {
      await conn.execute(
        'INSERT INTO closing_report_payments (report_id,payment_type,calculated,counted,difference) VALUES (?,?,?,?,?)',
        [reportId, s.payment_type, s.calculated, s.counted, s.difference]
      );
    }

    // Write audit trail entry so every EOD save/re-save is traceable
    const actionLabel = prevReport ? ACTIVITY_TYPES.EOD_REPORT_UPDATED : ACTIVITY_TYPES.EOD_REPORT_SAVED;
    const auditDetails = `Date: ${reportDate} | Net Sales: €${serverTotalSales.toFixed(2)} | Deposits: €${serverTotalDeposits.toFixed(2)} | Cash Counted: €${cashCounted.toFixed(2)} (Float: €${startingBalance.toFixed(2)}, Diff: €${serverCashDiff.toFixed(2)})`;
    await recordAudit(req, {
      conn,
      branch_id: targetBranchId,
      activity_type: actionLabel,
      description: auditDetails,
      reference_type: 'closing_report',
      reference_id: reportId,
      metadata: {
        report_date: reportDate,
        total_sales: serverTotalSales,
        total_deposits: serverTotalDeposits,
        cash_counted: cashCounted,
        difference: serverCashDiff
      },
      strict: true
    });

    await conn.commit();

    void dispatchEodSavedSms({
      businessId: req.user.business_id,
      branchId: targetBranchId,
      reportId,
      reportDate,
      totalSales: serverTotalSales,
      totalDeposits: serverTotalDeposits,
      totalCash: serverTotalCash,
      totalCard: serverTotalCard,
      totalOther: serverTotalOther,
      totalWallet: serverTotalWallet,
      startingBalance,
      cashCounted,
      cashDiff: serverCashDiff,
      cardCounted,
      comments,
      savedBy: req.user?.name || 'Staff',
      isUpdate: Boolean(prevReport)
    });

    res.json({
      success: true,
      id: reportId,
      calculated: {
        total_sales: serverTotalSales,
        total_deposits: serverTotalDeposits,
        calculated_cash: serverTotalCash,
        difference: serverCashDiff
      }
    });
  } catch (e: any) { await conn.rollback(); next(e); }
  finally { conn.release(); }
});

// GET /api/reports/eod-list
router.get('/eod-list', async (req: any, res, next) => {
  try {
    const branchId = resolveEodBranchId(req);
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
    const sql = `
      SELECT r.*, DATE_FORMAT(r.report_date, '%Y-%m-%d') as report_date, COALESCE(u.name, 'Staff') as user_name
      FROM closing_reports r
      LEFT JOIN users u ON r.user_id = u.id 
      WHERE r.business_id = ? ${branchId ? 'AND (r.branch_id = ? OR r.branch_id IS NULL)' : ''}
      ORDER BY r.report_date DESC, r.id DESC
      LIMIT ?
    `;
    const params = branchId ? [req.user.business_id, branchId, limit] : [req.user.business_id, limit];
    res.json(await query(sql, params));
  } catch (e: any) { next(e); }
});

function buildActivityLogsQuery(req: any) {
  const businessId = req.user.business_id;
  const isSuper = req.user.role === 'superadmin' || req.user.role === 'developer';
  const effectiveBranchId = isSuper
    ? (req.query.branch_id && req.query.branch_id !== 'all' ? Number(req.query.branch_id) : null)
    : (req.user.branch_id ? Number(req.user.branch_id) : null);

  const { activity_type, user_id, start_date, end_date, search, all_dates } = req.query;
  const todayStr = new Date().toISOString().slice(0, 10);
  const effectiveStart = start_date || (!end_date && all_dates !== '1' ? todayStr : null);
  const dateStart = effectiveStart ? (String(effectiveStart).includes(' ') ? String(effectiveStart) : `${effectiveStart} 00:00:00`) : null;
  const dateEnd = end_date ? (String(end_date).includes(' ') ? String(end_date) : `${end_date} 23:59:59`) : null;

  const buildSubquery = (table: 'al' | 'ia' | 'ca' | 'pa' | 'da'): { sql: string; params: any[] } => {
    const p: any[] = [];
    let sql = '';
    if (table === 'al') {
      let where = '(al.business_id = ? OR (al.business_id IS NULL AND u.business_id = ?))';
      p.push(businessId, businessId);
      if (effectiveBranchId) { where += ' AND (al.branch_id = ? OR al.branch_id IS NULL)'; p.push(effectiveBranchId); }
      if (dateStart) { where += ' AND al.created_at >= ?'; p.push(dateStart); }
      if (dateEnd) { where += ' AND al.created_at <= ?'; p.push(dateEnd); }
      if (user_id && user_id !== 'all') { where += ' AND al.user_id = ?'; p.push(Number(user_id)); }
      sql = `
        SELECT 
          CONCAT('al_', al.id) as log_id,
          COALESCE(al.business_id, u.business_id) as business_id,
          al.branch_id,
          al.user_id,
          COALESCE(NULLIF(NULLIF(TRIM(al.user_name), ''), 'null'), u.name, 'System') as user_name,
          COALESCE(NULLIF(TRIM(al.activity_type), ''), 'General Activity') as activity_type,
          COALESCE(al.description, '') as details,
          COALESCE(al.reference_type, IF(al.device_id IS NOT NULL, 'device', IF(al.product_id IS NOT NULL, 'product', NULL))) as reference_type,
          COALESCE(al.reference_id, al.device_id, al.product_id) as reference_id,
          COALESCE(al.reference_link, IF(al.device_id IS NOT NULL, CONCAT('/devices/', al.device_id), IF(al.product_id IS NOT NULL, CONCAT('/products/', al.product_id), NULL))) as reference_link,
          al.ip_address,
          al.metadata,
          al.created_at
        FROM activity_logs al
        LEFT JOIN users u ON al.user_id = u.id
        WHERE ${where}
      `;
    } else if (table === 'ia') {
      let where = 'i.business_id = ?';
      p.push(businessId);
      if (effectiveBranchId) { where += ' AND i.branch_id = ?'; p.push(effectiveBranchId); }
      if (dateStart) { where += ' AND ia.created_at >= ?'; p.push(dateStart); }
      if (dateEnd) { where += ' AND ia.created_at <= ?'; p.push(dateEnd); }
      if (user_id && user_id !== 'all') { where += ' AND ia.user_id = ?'; p.push(Number(user_id)); }
      sql = `
        SELECT 
          CONCAT('inv_', ia.id) as log_id,
          i.business_id as business_id,
          i.branch_id,
          ia.user_id,
          COALESCE(u.name, 'System') as user_name,
          COALESCE(NULLIF(TRIM(ia.activity), ''), 'Invoice Activity') as activity_type,
          COALESCE(ia.details, '') as details,
          'invoice' as reference_type,
          ia.invoice_id as reference_id,
          CONCAT('/invoices/', ia.invoice_id) as reference_link,
          NULL as ip_address,
          NULL as metadata,
          ia.created_at
        FROM invoice_activity ia
        JOIN invoices i ON ia.invoice_id = i.id
        LEFT JOIN users u ON ia.user_id = u.id
        WHERE ${where}
      `;
    } else if (table === 'ca') {
      let where = 'c.business_id = ?';
      p.push(businessId);
      if (effectiveBranchId) { where += ' AND (c.branch_id = ? OR c.branch_id IS NULL)'; p.push(effectiveBranchId); }
      if (dateStart) { where += ' AND ca.created_at >= ?'; p.push(dateStart); }
      if (dateEnd) { where += ' AND ca.created_at <= ?'; p.push(dateEnd); }
      if (user_id && user_id !== 'all') { where += ' AND ca.user_id = ?'; p.push(Number(user_id)); }
      sql = `
        SELECT 
          CONCAT('cust_', ca.id) as log_id,
          c.business_id as business_id,
          c.branch_id,
          ca.user_id,
          COALESCE(u.name, 'System') as user_name,
          COALESCE(NULLIF(TRIM(ca.activity), ''), 'Customer Activity') as activity_type,
          COALESCE(ca.details, '') as details,
          'customer' as reference_type,
          ca.customer_id as reference_id,
          CONCAT('/customers/', ca.customer_id) as reference_link,
          NULL as ip_address,
          NULL as metadata,
          ca.created_at
        FROM customer_activity ca
        JOIN customers c ON ca.customer_id = c.id
        LEFT JOIN users u ON ca.user_id = u.id
        WHERE ${where}
      `;
    } else if (table === 'pa') {
      let where = '(p.business_id = ? OR (p.business_id IS NULL AND u.business_id = ?))';
      p.push(businessId, businessId);
      if (dateStart) { where += ' AND pa.created_at >= ?'; p.push(dateStart); }
      if (dateEnd) { where += ' AND pa.created_at <= ?'; p.push(dateEnd); }
      if (user_id && user_id !== 'all') { where += ' AND pa.user_id = ?'; p.push(Number(user_id)); }
      where += ` AND NOT EXISTS (
        SELECT 1 FROM activity_logs al2
        WHERE al2.business_id = ?
          AND (al2.product_id = p.id OR al2.product_id = ps.product_id)
          AND al2.activity_type = pa.activity
          AND ABS(TIMESTAMPDIFF(SECOND, al2.created_at, pa.created_at)) <= 2
      )`;
      p.push(businessId);
      sql = `
        SELECT 
          CONCAT('prod_', pa.id) as log_id,
          COALESCE(p.business_id, u.business_id) as business_id,
          NULL as branch_id,
          pa.user_id,
          COALESCE(u.name, 'System') as user_name,
          COALESCE(NULLIF(TRIM(pa.activity), ''), 'Product Activity') as activity_type,
          COALESCE(pa.details, '') as details,
          'product' as reference_type,
          COALESCE(p.id, pa.sku_id) as reference_id,
          CONCAT('/products/', COALESCE(p.id, pa.sku_id)) as reference_link,
          NULL as ip_address,
          NULL as metadata,
          pa.created_at
        FROM product_activity pa
        LEFT JOIN product_skus ps ON pa.sku_id = ps.id
        LEFT JOIN products p ON ps.product_id = p.id
        LEFT JOIN users u ON pa.user_id = u.id
        WHERE ${where}
      `;
    } else {
      let where = 'd.business_id = ?';
      p.push(businessId);
      if (effectiveBranchId) { where += ' AND d.branch_id = ?'; p.push(effectiveBranchId); }
      if (dateStart) { where += ' AND da.created_at >= ?'; p.push(dateStart); }
      if (dateEnd) { where += ' AND da.created_at <= ?'; p.push(dateEnd); }
      if (user_id && user_id !== 'all') { where += ' AND da.user_id = ?'; p.push(Number(user_id)); }
      where += ` AND NOT EXISTS (
        SELECT 1 FROM activity_logs al3
        WHERE al3.business_id = ?
          AND al3.device_id = da.device_id
          AND al3.activity_type = da.activity
          AND ABS(TIMESTAMPDIFF(SECOND, al3.created_at, da.created_at)) <= 2
      )`;
      p.push(businessId);
      sql = `
        SELECT 
          CONCAT('dev_', da.id) as log_id,
          d.business_id as business_id,
          d.branch_id,
          da.user_id,
          COALESCE(u.name, 'System') as user_name,
          COALESCE(NULLIF(TRIM(da.activity), ''), 'Device Activity') as activity_type,
          COALESCE(da.details, '') as details,
          'device' as reference_type,
          d.id as reference_id,
          CONCAT('/devices/', d.id) as reference_link,
          NULL as ip_address,
          NULL as metadata,
          da.created_at
        FROM device_activity da
        JOIN devices d ON da.device_id = d.id
        LEFT JOIN users u ON da.user_id = u.id
        WHERE ${where}
      `;
    }
    return { sql, params: p };
  };

  const qAL = buildSubquery('al');
  const qIA = buildSubquery('ia');
  const qCA = buildSubquery('ca');
  const qPA = buildSubquery('pa');
  const qDA = buildSubquery('da');

  const unifiedSql = `
    ${qAL.sql}
    UNION ALL
    ${qIA.sql}
    UNION ALL
    ${qCA.sql}
    UNION ALL
    ${qPA.sql}
    UNION ALL
    ${qDA.sql}
  `;
  const subParams = [...qAL.params, ...qIA.params, ...qCA.params, ...qPA.params, ...qDA.params];

  const filterClauses: string[] = [];
  const filterParams: any[] = [];

  if (activity_type && activity_type !== 'all') {
    filterClauses.push('feed.activity_type = ?');
    filterParams.push(activity_type);
  }
  if (search) {
    filterClauses.push('(feed.details LIKE ? OR feed.activity_type LIKE ? OR feed.user_name LIKE ?)');
    filterParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereSql = filterClauses.length > 0 ? `WHERE ${filterClauses.join(' AND ')}` : '';
  return { businessId, unifiedSql, subParams, filterParams, whereSql };
}

// GET /api/reports/activity-logs
router.get('/activity-logs', async (req: any, res, next) => {
  try {
    const { page = 1, limit = 50, include_meta } = req.query;
    const limitNum = Math.min(200, Math.max(1, Number(limit)));
    const pageNum = Math.max(1, Number(page));
    const offset = (pageNum - 1) * limitNum;
    const shouldIncludeMeta = include_meta !== '0';

    const { businessId, unifiedSql, subParams, filterParams, whereSql } = buildActivityLogsQuery(req);

    // Only load filter dropdown metadata on initial load (include_meta !== '0') to avoid redundant queries
    let users: any[] | undefined;
    let activityTypes: string[] | undefined;
    if (shouldIncludeMeta) {
      const [userRows, typeRows] = await Promise.all([
        query('SELECT id, name FROM users WHERE business_id=? AND deleted_at IS NULL ORDER BY name ASC', [businessId]),
        query(`SELECT DISTINCT activity_type FROM activity_logs WHERE business_id=? AND activity_type IS NOT NULL AND activity_type != '' ORDER BY activity_type ASC`, [businessId])
      ]);
      users = userRows as any[];
      const customTypes = (typeRows as any[]).map(r => r.activity_type).filter(Boolean);
      activityTypes = Array.from(new Set([...customTypes, ...STANDARD_ACTIVITY_TYPES])).sort();
    }

    // Total Count & Paginated Rows in parallel
    const countSql = `SELECT COUNT(*) as total FROM (${unifiedSql}) feed ${whereSql}`;
    const dataSql = `
      SELECT feed.* FROM (${unifiedSql}) feed 
      ${whereSql}
      ORDER BY feed.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const [countResult, logs] = await Promise.all([
      queryOne(countSql, [...subParams, ...filterParams]) as Promise<any>,
      query(dataSql, [...subParams, ...filterParams, limitNum, offset])
    ]);
    const total = countResult?.total || 0;

    res.json({
      logs,
      total,
      page: pageNum,
      limit: limitNum,
      ...(users !== undefined ? { users } : {}),
      ...(activityTypes !== undefined ? { activityTypes } : {})
    });
  } catch (e: any) {
    next(e);
  }
});

// GET /api/reports/activity-logs/export (Full filtered CSV export, capped at 10,000 rows)
router.get('/activity-logs/export', async (req: any, res, next) => {
  try {
    const { unifiedSql, subParams, filterParams, whereSql } = buildActivityLogsQuery(req);
    const exportSql = `
      SELECT feed.* FROM (${unifiedSql}) feed
      ${whereSql}
      ORDER BY feed.created_at DESC
      LIMIT 10000
    `;
    const rows = (await query(exportSql, [...subParams, ...filterParams])) as any[];

    const headers = ['DateTime', 'User', 'Activity', 'Details', 'Reference', 'IP Address'];
    const csvRows = rows.map(r => [
      sanitizeCsvCell(r.created_at ? new Date(r.created_at).toISOString() : ''),
      sanitizeCsvCell(r.user_name || 'System'),
      sanitizeCsvCell(r.activity_type || 'General Activity'),
      sanitizeCsvCell(r.details || ''),
      sanitizeCsvCell(r.reference_link || ''),
      sanitizeCsvCell(r.ip_address || '')
    ]);

    const csv = [headers.join(','), ...csvRows.map(cols => cols.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="Activity_Report_${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  } catch (e: any) {
    next(e);
  }
});

export default router;

