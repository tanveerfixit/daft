import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { encryptSecret } from './utils/crypto.js';

dotenv.config();
try {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
} catch {}

// Normalize DB host: in Linux/Hostinger, 'localhost' attempts UNIX socket at /tmp/mysql.sock which fails.
// '127.0.0.1' forces TCP connection on port 3306.
const resolveDbHost = () => {
  const host = process.env.DB_HOST?.trim();
  if (!host || host.toLowerCase() === 'localhost') return '127.0.0.1';
  return host;
};

// SECURITY: Credentials must come from environment variables (FINDING-001)
if (process.env.DB_PASS === undefined && process.env.DB_PASSWORD === undefined) {
  throw new Error('[SECURITY FATAL] DB_PASS or DB_PASSWORD is not set in the .env file. Refusing to start with insecure credentials.');
}

/**
 * Resolves any timezone string (IANA identifier, legacy descriptive label, or offset)
 * into a verified IANA timezone and its current exact UTC offset (e.g. "+01:00" for Dublin in summer).
 * Handles Daylight Saving Time (DST) transitions automatically.
 */
export function resolveTimezoneOffset(tzInput?: string): { ianaTz: string; offset: string } {
  let ianaTz = 'Europe/Dublin';
  if (tzInput) {
    const trimmed = tzInput.trim();
    if (trimmed.includes('Europe/Dublin') || trimmed.toLowerCase().includes('dublin') || trimmed.toLowerCase().includes('ireland')) {
      ianaTz = 'Europe/Dublin';
    } else if (trimmed.includes('Europe/London') || trimmed.toLowerCase().includes('london')) {
      ianaTz = 'Europe/London';
    } else if (trimmed.includes('Europe/Paris') || trimmed.toLowerCase().includes('paris')) {
      ianaTz = 'Europe/Paris';
    } else if (trimmed === 'UTC' || trimmed === 'GMT') {
      ianaTz = 'UTC';
    } else if (trimmed.includes('America/New_York') || trimmed.toLowerCase().includes('new_york')) {
      ianaTz = 'America/New_York';
    } else {
      const match = trimmed.match(/[A-Za-z_]+\/[A-Za-z_]+/);
      if (match) {
        ianaTz = match[0];
      } else {
        try {
          Intl.DateTimeFormat(undefined, { timeZone: trimmed });
          ianaTz = trimmed;
        } catch {
          ianaTz = 'Europe/Dublin';
        }
      }
    }
  }

  try {
    const now = new Date();
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(now.toLocaleString('en-US', { timeZone: ianaTz }));
    const diffMinutes = Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
    const sign = diffMinutes >= 0 ? '+' : '-';
    const absMin = Math.abs(diffMinutes);
    const hours = String(Math.floor(absMin / 60)).padStart(2, '0');
    const mins = String(absMin % 60).padStart(2, '0');
    return { ianaTz, offset: `${sign}${hours}:${mins}` };
  } catch {
    return { ianaTz: 'Europe/Dublin', offset: '+01:00' };
  }
}

// Active session timezone cache
let currentSessionOffset = '+00:00';
const businessTzCache = new Map<number, { ianaTz: string; offset: string; raw: string }>();

function createPoolWithHost(host: string) {
  const p = mysql.createPool({
    host,
    port: Number(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASS ?? process.env.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 15,
    maxIdle: Number(process.env.DB_MAX_IDLE) || 10,
    idleTimeout: Number(process.env.DB_IDLE_TIMEOUT) || 60000,
    queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 0,
    connectTimeout: 20000,
    decimalNumbers: true,
    timezone: 'Z',
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    charset: 'utf8mb4'
  });

  p.on('connection', (conn: any) => {
    try {
      if (typeof conn.query === 'function') {
        conn.query('SET time_zone = "+00:00"', (err: any) => {
          if (err) {
            console.warn('[MySQL] Failed to set session time_zone on new connection:', err?.message);
          }
        });
      }
    } catch {}
  });

  return p;
}

let currentHost = resolveDbHost();
let activePool = createPoolWithHost(currentHost);

export const pool = new Proxy({} as mysql.Pool, {
  get(_target, prop) {
    const val = (activePool as any)[prop];
    return typeof val === 'function' ? val.bind(activePool) : val;
  }
});

let connectionChecked = false;
export async function ensureConnectedPool(): Promise<void> {
  if (connectionChecked) return;
  try {
    const conn = await activePool.getConnection();
    conn.release();
    connectionChecked = true;
    return;
  } catch (err: any) {
    console.warn(`[MySQL] Connection to ${currentHost} failed (${err?.code || err?.message}). Testing fallback host...`);
    const fallbackHost = (currentHost === '127.0.0.1')
      ? (process.env.DB_HOST && process.env.DB_HOST !== '127.0.0.1' ? process.env.DB_HOST : 'srv2113.hstgr.io')
      : '127.0.0.1';

    if (fallbackHost && fallbackHost !== currentHost) {
      try {
        const testPool = createPoolWithHost(fallbackHost);
        const conn = await testPool.getConnection();
        conn.release();
        console.log(`[MySQL] Fallback connection to ${fallbackHost} succeeded! Switching active pool.`);
        const oldPool = activePool;
        activePool = testPool;
        currentHost = fallbackHost;
        connectionChecked = true;
        try { oldPool.end(); } catch {}
        return;
      } catch (fallbackErr: any) {
        console.error(`[MySQL] Fallback connection to ${fallbackHost} also failed:`, fallbackErr?.message);
      }
    }
    throw err;
  }
}

/**
 * Synchronizes and resolves the business timezone for client/reporting purposes without double-shifting server UTC timestamps.
 */
export async function syncBusinessTimezone(businessId?: number, tzInput?: string): Promise<{ ianaTz: string; offset: string }> {
  let targetTz = tzInput;

  if (!targetTz && businessId) {
    const cached = businessTzCache.get(businessId);
    if (cached) {
      return cached;
    }

    try {
      const row = await queryOne<{ timezone: string }>('SELECT timezone FROM settings WHERE business_id = ? LIMIT 1', [businessId]);
      if (row?.timezone) {
        targetTz = row.timezone;
      }
    } catch (err: any) {
      console.warn('[MySQL] Could not fetch business timezone setting:', err?.message);
    }
  }

  const { ianaTz, offset } = resolveTimezoneOffset(targetTz);
  if (businessId) {
    businessTzCache.set(businessId, { ianaTz, offset, raw: targetTz || ianaTz });
  }

  return { ianaTz, offset };
}

// Convenience wrapper
export async function query<T = any>(sql: string, params?: any[]): Promise<T[]> {
  const [rows] = await pool.execute(sql, params);
  return rows as T[];
}

export async function queryOne<T = any>(sql: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(sql: string, params?: any[]): Promise<mysql.ResultSetHeader> {
  const [result] = await pool.execute(sql, params);
  return result as mysql.ResultSetHeader;
}

/**
 * Generate a clean 3-character branch abbreviation code for SKUs.
 * E.g., "Phone Lab" -> "PHL", "FIXD GORT" -> "FIG", "iPear Ennis" -> "IPE", "Phone Shop Loughrea" -> "PSL"
 */
export async function getBranchPrefix(branchId?: number | null, fallback = 'SKU'): Promise<string> {
  if (!branchId) return fallback;
  try {
    const row = await queryOne<{ name: string }>('SELECT name FROM branches WHERE id = ? LIMIT 1', [branchId]);
    if (!row?.name) return fallback;
    const name = row.name.trim();
    const words = name.split(/\s+/).filter(w => !['in', '&', 'and', 'the', 'of', 'at'].includes(w.toLowerCase()));
    if (words.length >= 3) {
      return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
    }
    if (words.length === 2) {
      const w0 = words[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const w1 = words[1].replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      return (w0.slice(0, 2) + w1.slice(0, 1)).slice(0, 3);
    }
    const clean = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    return clean.slice(0, 3).padEnd(3, 'X');
  } catch {
    return fallback;
  }
}

// ─── Schema Initialisation ───────────────────────────────────────────────────

export const CURRENT_SCHEMA_VERSION = '2026_12_SMS_SERVICE_V1';

async function ensureIndex(conn: any, tableName: string, indexName: string, columns: string) {
  try {
    const [rows] = await conn.query(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
      [tableName, indexName]
    );
    if ((rows as any[]).length === 0) {
      await conn.query(`CREATE INDEX \`${indexName}\` ON \`${tableName}\` (${columns})`);
      console.log(`[MySQL] Index applied: ${tableName}.${indexName}`);
    }
  } catch (e: any) {
    // Non-fatal if table doesn't exist yet or index already exists
  }
}

export async function initSchema() {
  await ensureConnectedPool();
  const conn = await pool.getConnection();
  try {
    // Fast path: Check if schema is already up-to-date to avoid 65+ DDL queries on every server start
    await conn.query(`
      CREATE TABLE IF NOT EXISTS _schema_meta (
        key_name VARCHAR(100) PRIMARY KEY,
        value VARCHAR(255) NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    const [metaRows] = await conn.query(`SELECT value FROM _schema_meta WHERE key_name = 'schema_version' LIMIT 1`);
    const currentVersion = (metaRows as any[])[0]?.value;

    if (currentVersion === CURRENT_SCHEMA_VERSION) {
      console.log('[MySQL] Schema is cached and up-to-date. Skipping redundant DDL checks.');
      await syncBusinessTimezone();
      return;
    }

    // Disable FK checks during setup
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    await conn.query(`
      CREATE TABLE IF NOT EXISTS businesses (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        slug VARCHAR(255) UNIQUE,
        email VARCHAR(255),
        phone VARCHAR(100),
        subdomain VARCHAR(100),
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        zip_code VARCHAR(50),
        country VARCHAR(100),
        vat_number VARCHAR(100),
        status VARCHAR(50) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL
      )
    `);

    // Migration: add slug to businesses if missing
    try {
      await conn.query('ALTER TABLE businesses ADD COLUMN slug VARCHAR(255) UNIQUE AFTER name');
      console.log('[MySQL] Migration: added slug to businesses');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    // Migration: add vat_number to businesses if missing
    try {
      await conn.query('ALTER TABLE businesses ADD COLUMN vat_number VARCHAR(100) AFTER zip_code');
      console.log('[MySQL] Migration: added vat_number to businesses');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS branches (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        name VARCHAR(255) NOT NULL,
        address TEXT,
        phone VARCHAR(100),
        vat_number VARCHAR(100),
        status VARCHAR(50) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    // Migration: add vat_number to branches if missing
    try {
      await conn.query('ALTER TABLE branches ADD COLUMN vat_number VARCHAR(100) AFTER address');
      console.log('[MySQL] Migration: added vat_number to branches');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NOT NULL,
        name VARCHAR(255),
        email VARCHAR(255) UNIQUE,
        password VARCHAR(255) NOT NULL DEFAULT '',
        password_hash VARCHAR(255),
        role VARCHAR(50) DEFAULT 'staff',
        status VARCHAR(50) DEFAULT 'pending',
        last_login TIMESTAMP NULL,
        last_generated_password VARCHAR(255),
        reset_token VARCHAR(255),
        reset_token_expires TIMESTAMP NULL,
        otp_code VARCHAR(6),
        otp_expires TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS roles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS permissions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id INT,
        permission_id INT,
        PRIMARY KEY(role_id, permission_id),
        FOREIGN KEY(role_id) REFERENCES roles(id) ON DELETE CASCADE,
        FOREIGN KEY(permission_id) REFERENCES permissions(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_roles (
        user_id INT,
        role_id INT,
        PRIMARY KEY(user_id, role_id),
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY(role_id) REFERENCES roles(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        parent_id INT NULL,
        name VARCHAR(255),
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS manufacturers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        name VARCHAR(255),
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS tax_classes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        name VARCHAR(255),
        rate DECIMAL(10,4) DEFAULT 0.0000,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        category_id INT NULL,
        manufacturer_id INT NULL,
        supplier_id INT NULL,
        tax_class_id INT NULL,
        name VARCHAR(255) NOT NULL,
        product_type VARCHAR(50) DEFAULT 'stock',
        description TEXT,
        allow_overselling TINYINT(1) DEFAULT 1,
        min_stock_level INT DEFAULT 0,
        is_taxable TINYINT(1) DEFAULT 1,
        require_note TINYINT(1) DEFAULT 0,
        min_sales_price DECIMAL(10,2) DEFAULT 0,
        additional_description TEXT NULL,
        alert_message TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
        FOREIGN KEY (manufacturer_id) REFERENCES manufacturers(id) ON DELETE SET NULL,
        FOREIGN KEY (tax_class_id) REFERENCES tax_classes(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS variant_attributes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        name VARCHAR(255) NOT NULL,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS variant_attribute_values (
        id INT AUTO_INCREMENT PRIMARY KEY,
        attribute_id INT NOT NULL,
        value VARCHAR(255) NOT NULL,
        FOREIGN KEY (attribute_id) REFERENCES variant_attributes(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_skus (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        sku_code VARCHAR(255) UNIQUE,
        barcode VARCHAR(255),
        cost_price DECIMAL(10,2),
        selling_price DECIMAL(10,2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS sku_attribute_values (
        sku_id INT,
        attribute_value_id INT,
        PRIMARY KEY(sku_id, attribute_value_id),
        FOREIGN KEY (sku_id) REFERENCES product_skus(id) ON DELETE CASCADE,
        FOREIGN KEY (attribute_value_id) REFERENCES variant_attribute_values(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS branch_stock (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sku_id INT NOT NULL,
        branch_id INT NOT NULL,
        quantity INT DEFAULT 0,
        UNIQUE KEY unique_sku_branch (sku_id, branch_id),
        FOREIGN KEY (sku_id) REFERENCES product_skus(id) ON DELETE CASCADE,
        FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS devices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NOT NULL,
        user_id INT NULL,
        sku_id INT NOT NULL,
        imei VARCHAR(255),
        cost_price DECIMAL(10,2),
        selling_price DECIMAL(10,2),
        color VARCHAR(100),
        gb VARCHAR(50),
        ram VARCHAR(50),
        \`condition\` VARCHAR(100),
        po_number VARCHAR(100),
        status VARCHAR(50) DEFAULT 'in_stock',
        unlocked VARCHAR(100) DEFAULT 'Unknown',
        imei_status VARCHAR(100) DEFAULT 'Clean',
        carrier VARCHAR(100) DEFAULT 'Unlocked',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (sku_id) REFERENCES product_skus(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS inventory_movements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NOT NULL,
        sku_id INT NULL,
        device_id INT NULL,
        movement_type VARCHAR(100),
        quantity INT,
        unit_cost DECIMAL(10,2),
        reference_type VARCHAR(100),
        reference_id INT,
        created_by INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        name VARCHAR(255),
        phone VARCHAR(100),
        email VARCHAR(255),
        address TEXT,
        first_name VARCHAR(255),
        last_name VARCHAR(255),
        secondary_phone VARCHAR(100),
        fax VARCHAR(100),
        offers_email TINYINT(1) DEFAULT 0,
        company VARCHAR(255),
        customer_type VARCHAR(50),
        address_line1 TEXT,
        address_line2 TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        zip_code VARCHAR(50),
        country VARCHAR(100),
        website VARCHAR(255),
        alert_message TEXT,
        wallet_balance DECIMAL(10,2) DEFAULT 0,
        deleted_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NOT NULL,
        user_id INT NULL,
        customer_id INT NULL,
        invoice_number VARCHAR(100),
        parent_invoice_id INT NULL,
        type VARCHAR(50) DEFAULT 'sale',
        subtotal DECIMAL(10,2),
        tax_total DECIMAL(10,2),
        tax_rate DECIMAL(5,2) DEFAULT 0,
        tax_type VARCHAR(20) DEFAULT 'excluded',
        discount_total DECIMAL(10,2),
        grand_total DECIMAL(10,2),
        paid_amount DECIMAL(10,2) DEFAULT 0,
        due_amount DECIMAL(10,2) DEFAULT 0,
        cost_total DECIMAL(10,2),
        profit_total DECIMAL(10,2),
        status VARCHAR(50) DEFAULT 'paid',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id),
        FOREIGN KEY (branch_id) REFERENCES branches(id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS credit_notes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NOT NULL,
        credit_note_number VARCHAR(100) NOT NULL,
        original_invoice_id INT NOT NULL,
        refund_invoice_id INT NULL,
        customer_id INT NULL,
        total_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        remaining_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        reason TEXT NULL,
        status VARCHAR(50) DEFAULT 'active',
        created_by INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (original_invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
        INDEX idx_cn_biz_number (business_id, credit_note_number),
        INDEX idx_cn_orig_inv (original_invoice_id),
        INDEX idx_cn_customer (customer_id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        invoice_id INT NOT NULL,
        sku_id INT NOT NULL,
        device_id INT NULL,
        quantity INT NOT NULL,
        price DECIMAL(10,2),
        cost DECIMAL(10,2),
        discount DECIMAL(10,2),
        total DECIMAL(10,2),
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        FOREIGN KEY (sku_id) REFERENCES product_skus(id),
        FOREIGN KEY (device_id) REFERENCES devices(id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        customer_id INT,
        invoice_id INT,
        type VARCHAR(50),
        method VARCHAR(100),
        amount DECIMAL(10,2),
        paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS invoice_activity (
        id INT AUTO_INCREMENT PRIMARY KEY,
        invoice_id INT NOT NULL,
        user_id INT,
        activity VARCHAR(255) NOT NULL,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS customer_activity (
        id INT AUTO_INCREMENT PRIMARY KEY,
        customer_id INT NOT NULL,
        user_id INT,
        activity VARCHAR(255) NOT NULL,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_activity (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sku_id INT NOT NULL,
        user_id INT,
        activity VARCHAR(255) NOT NULL,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sku_id) REFERENCES product_skus(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS device_activity (
        id INT AUTO_INCREMENT PRIMARY KEY,
        device_id INT NOT NULL,
        user_id INT,
        activity VARCHAR(255) NOT NULL,
        details TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        currency VARCHAR(100) DEFAULT '€, Euro',
        timezone VARCHAR(100) DEFAULT 'UTC/GMT +00:00 - Europe/London',
        date_format VARCHAR(50) DEFAULT 'DD-MM-YY',
        time_format VARCHAR(50) DEFAULT '12 hour',
        language VARCHAR(50) DEFAULT 'English',
        allow_signup TINYINT(1) DEFAULT 1,
        allow_signin TINYINT(1) DEFAULT 1,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS payment_methods (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        name VARCHAR(100) NOT NULL,
        display_order INT DEFAULT 0,
        is_active TINYINT(1) DEFAULT 1,
        is_default TINYINT(1) DEFAULT 0,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS printer_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        label_size VARCHAR(255) DEFAULT '2.25\\" (57mm) x 1.25\\" (32mm) Dymo 30334',
        barcode_length INT DEFAULT 20,
        margin_top INT DEFAULT 5,
        margin_left INT DEFAULT 3,
        margin_bottom INT DEFAULT 3,
        margin_right INT DEFAULT 3,
        orientation VARCHAR(50) DEFAULT 'Landscape',
        font_size VARCHAR(50) DEFAULT 'Regular',
        font_family VARCHAR(100) DEFAULT 'Arial',
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS thermal_printer_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NULL,
        font_family VARCHAR(100) DEFAULT 'monospace',
        font_size VARCHAR(50) DEFAULT '14px',
        show_logo TINYINT(1) DEFAULT 1,
        show_business_name TINYINT(1) DEFAULT 1,
        show_business_address TINYINT(1) DEFAULT 1,
        show_business_phone TINYINT(1) DEFAULT 1,
        show_business_email TINYINT(1) DEFAULT 1,
        show_customer_info TINYINT(1) DEFAULT 1,
        show_invoice_number TINYINT(1) DEFAULT 1,
        show_date TINYINT(1) DEFAULT 1,
        show_items_table TINYINT(1) DEFAULT 1,
        show_totals TINYINT(1) DEFAULT 1,
        show_footer TINYINT(1) DEFAULT 1,
        show_powered_by TINYINT(1) DEFAULT 1,
        show_vat_number TINYINT(1) DEFAULT 1,
        eod_show_cash_summary TINYINT(1) DEFAULT 1,
        eod_show_payment_type TINYINT(1) DEFAULT 1,
        eod_show_total_cash TINYINT(1) DEFAULT 1,
        eod_show_total_card_sale TINYINT(1) DEFAULT 1,
        eod_show_total TINYINT(1) DEFAULT 1,
        eod_show_cash_drawer TINYINT(1) DEFAULT 1,
        eod_footer_type VARCHAR(50) DEFAULT 'branch',
        eod_footer_custom_text TEXT,
        footer_text TEXT,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE,
        UNIQUE KEY idx_business_branch (business_id, branch_id)
      )
    `);

    // Migration: add show_powered_by to thermal_printer_settings if missing
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN show_powered_by TINYINT(1) DEFAULT 1 AFTER show_footer');
      console.log('[MySQL] Migration: added show_powered_by to thermal_printer_settings');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    // Migration: add show_vat_number to thermal_printer_settings if missing
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN show_vat_number TINYINT(1) DEFAULT 1 AFTER show_powered_by');
      console.log('[MySQL] Migration: added show_vat_number to thermal_printer_settings');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    // Migration: add EOD customization columns to thermal_printer_settings if missing
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_cash_summary TINYINT(1) DEFAULT 1 AFTER show_powered_by');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_payment_type TINYINT(1) DEFAULT 1 AFTER eod_show_cash_summary');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_total_cash TINYINT(1) DEFAULT 1 AFTER eod_show_payment_type');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_total_card_sale TINYINT(1) DEFAULT 1 AFTER eod_show_total_cash');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_total TINYINT(1) DEFAULT 1 AFTER eod_show_total_card_sale');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_cash_drawer TINYINT(1) DEFAULT 1 AFTER eod_show_total');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_footer_type VARCHAR(50) DEFAULT \'branch\' AFTER eod_show_total');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE thermal_printer_settings ADD COLUMN eod_footer_custom_text TEXT AFTER eod_footer_type');
      console.log('[MySQL] Migration: added EOD customization columns to thermal_printer_settings');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }


    await conn.query(`
      CREATE TABLE IF NOT EXISTS drawers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        branch_id INT NOT NULL,
        opened_by INT,
        opening_balance DECIMAL(10,2),
        closing_balance DECIMAL(10,2),
        status VARCHAR(50) DEFAULT 'open',
        opened_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        closed_at TIMESTAMP NULL,
        FOREIGN KEY (branch_id) REFERENCES branches(id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS drawer_transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        drawer_id INT NOT NULL,
        amount DECIMAL(10,2),
        type VARCHAR(50),
        reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (drawer_id) REFERENCES drawers(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT,
        name VARCHAR(255),
        phone VARCHAR(100),
        email VARCHAR(255),
        contact_person VARCHAR(255),
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS purchase_orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NOT NULL,
        supplier_id INT,
        po_number VARCHAR(100),
        lot_ref_no VARCHAR(100),
        sales_tax DECIMAL(10,2) DEFAULT 0,
        shipping_cost DECIMAL(10,2) DEFAULT 0,
        total DECIMAL(10,2) DEFAULT 0,
        expected_at TIMESTAMP NULL,
        status VARCHAR(50) DEFAULT 'draft',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS purchase_order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        po_id INT NOT NULL,
        product_id INT,
        description TEXT,
        ordered_qty INT DEFAULT 0,
        received_qty INT DEFAULT 0,
        unit_cost DECIMAL(10,2) DEFAULT 0,
        total DECIMAL(10,2) DEFAULT 0,
        FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS jobs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT,
        branch_id INT,
        customer_id INT,
        device_model VARCHAR(255),
        issue TEXT,
        status VARCHAR(50),
        total_quote DECIMAL(10,2) DEFAULT 0,
        deposit_paid DECIMAL(10,2) DEFAULT 0,
        remaining_balance DECIMAL(10,2) DEFAULT 0,
        payment_method VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS device_transfers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        from_branch_id INT NOT NULL,
        to_branch_id INT NOT NULL,
        device_id INT,
        sku_id INT,
        quantity INT DEFAULT 1,
        status VARCHAR(50) DEFAULT 'pending',
        initiated_by INT,
        notes TEXT,
        product_name VARCHAR(255) NULL,
        sku_code VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP NULL,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (from_branch_id) REFERENCES branches(id),
        FOREIGN KEY (to_branch_id) REFERENCES branches(id),
        FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL,
        FOREIGN KEY (sku_id) REFERENCES product_skus(id) ON DELETE SET NULL,
        FOREIGN KEY (initiated_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS smtp_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL UNIQUE,
        host VARCHAR(255) DEFAULT 'smtp.hostinger.com',
        port INT DEFAULT 465,
        secure TINYINT(1) DEFAULT 1,
        \`user\` VARCHAR(255),
        pass VARCHAR(255),
        from_name VARCHAR(255) DEFAULT 'EPOS System',
        from_email VARCHAR(255),
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS sms_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL UNIQUE,
        is_enabled TINYINT(1) DEFAULT 0,
        api_url VARCHAR(255) DEFAULT 'https://rest.sendmode.com/v2/send',
        api_key TEXT,
        sender_id VARCHAR(20) DEFAULT 'Sendmode',
        notify_on_serialized_sale TINYINT(1) DEFAULT 1,
        sale_recipient_phones TEXT,
        notify_on_eod_save TINYINT(1) DEFAULT 1,
        eod_recipient_phones TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS sms_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        branch_id INT NULL,
        event_type VARCHAR(50) NOT NULL,
        reference_type VARCHAR(50) NULL,
        reference_id INT NULL,
        recipient_phone VARCHAR(40) NOT NULL,
        message_body TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'sent',
        provider_response TEXT NULL,
        error_message TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_sms_logs_biz_created (business_id, created_at),
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100),
        price DECIMAL(10,2),
        max_branches INT,
        max_users INT
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT,
        plan_id INT,
        starts_at DATE,
        ends_at DATE,
        status VARCHAR(50) DEFAULT 'active'
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS closing_reports (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL DEFAULT 0,
        branch_id INT NOT NULL,
        user_id INT NOT NULL,
        report_date DATE NOT NULL,
        starting_balance DECIMAL(10,2) DEFAULT 0,
        cash_counted DECIMAL(10,2) DEFAULT 0,
        calculated_cash DECIMAL(10,2) DEFAULT 0,
        difference DECIMAL(10,2) DEFAULT 0,
        total_sales DECIMAL(10,2) DEFAULT 0,
        total_deposits DECIMAL(10,2) DEFAULT 0,
        total_cash_in_drawer DECIMAL(10,2) DEFAULT 0,
        comments TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (branch_id) REFERENCES branches(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Migration: add business_id to closing_reports if missing (FINDING-016)
    try {
      await conn.query('ALTER TABLE closing_reports ADD COLUMN business_id INT NOT NULL DEFAULT 0 AFTER id');
      console.log('[MySQL] Migration: added business_id to closing_reports');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS closing_report_payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        report_id INT NOT NULL,
        payment_type VARCHAR(100) NOT NULL,
        calculated DECIMAL(10,2) DEFAULT 0,
        counted DECIMAL(10,2) DEFAULT 0,
        difference DECIMAL(10,2) DEFAULT 0,
        FOREIGN KEY (report_id) REFERENCES closing_reports(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS user_read_announcements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        announcement_id VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_user_announcement (user_id, announcement_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Migration: add financial fields to jobs if missing
    try {
      await conn.query('ALTER TABLE jobs ADD COLUMN total_quote DECIMAL(10,2) DEFAULT 0 AFTER status');
      await conn.query('ALTER TABLE jobs ADD COLUMN deposit_paid DECIMAL(10,2) DEFAULT 0 AFTER total_quote');
      await conn.query('ALTER TABLE jobs ADD COLUMN remaining_balance DECIMAL(10,2) DEFAULT 0 AFTER deposit_paid');
      await conn.query('ALTER TABLE jobs ADD COLUMN payment_method VARCHAR(100) AFTER remaining_balance');
      console.log('[MySQL] Migration: added financial columns to jobs');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    // Migration: add notes column to jobs if missing
    try {
      await conn.query('ALTER TABLE jobs ADD COLUMN notes TEXT NULL AFTER payment_method');
      console.log('[MySQL] Migration: added notes column to jobs');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    // 1. Ensure requested tables exist
    await conn.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT,
        device_id INT,
        activity_type VARCHAR(50) NOT NULL,
        description TEXT,
        reference_link VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
        FOREIGN KEY (device_id) REFERENCES devices(id) ON DELETE SET NULL,
        INDEX idx_log_product (product_id),
        INDEX idx_log_device (device_id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS pos_sales (
        id INT AUTO_INCREMENT PRIMARY KEY,
        transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        total_amount DECIMAL(10, 2)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS pos_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sale_id INT,
        device_id INT,
        final_price DECIMAL(10, 2),
        FOREIGN KEY (sale_id) REFERENCES pos_sales(id),
        FOREIGN KEY (device_id) REFERENCES devices(id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS speed_grid_categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        sort_order INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        INDEX idx_speed_cat_biz (business_id, sort_order)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS speed_grid_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        business_id INT NOT NULL,
        category_id INT NOT NULL,
        product_id INT NOT NULL,
        sku_id INT NOT NULL,
        custom_label VARCHAR(100) NULL,
        sort_order INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NULL ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES speed_grid_categories(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        FOREIGN KEY (sku_id) REFERENCES product_skus(id) ON DELETE CASCADE,
        INDEX idx_speed_item_cat (category_id, sort_order),
        INDEX idx_speed_item_biz (business_id)
      )
    `);

    // 2. Ensure existing products table has all required columns
    const productAlterQueries = [
      'ALTER TABLE products ADD COLUMN sku_barcode VARCHAR(50) UNIQUE AFTER id',
      'ALTER TABLE products ADD COLUMN base_unit_price DECIMAL(10, 2) DEFAULT 0.00 AFTER name',
      'ALTER TABLE products ADD COLUMN cost_price DECIMAL(10, 2) DEFAULT 0.00 AFTER base_unit_price',
      'ALTER TABLE products ADD COLUMN category VARCHAR(100) AFTER cost_price',
      'ALTER TABLE products ADD COLUMN min_stock_level INT DEFAULT 0 AFTER allow_overselling',
      'ALTER TABLE products ADD COLUMN is_taxable TINYINT(1) DEFAULT 1 AFTER min_stock_level',
      'ALTER TABLE products ADD COLUMN require_note TINYINT(1) DEFAULT 0 AFTER is_taxable',
      'ALTER TABLE products ADD COLUMN min_sales_price DECIMAL(10,2) DEFAULT 0 AFTER require_note',
      'ALTER TABLE products ADD COLUMN additional_description TEXT NULL AFTER min_sales_price',
      'ALTER TABLE products ADD COLUMN alert_message TEXT NULL AFTER additional_description',
      'ALTER TABLE products ADD COLUMN supplier_id INT NULL AFTER manufacturer_id'
    ];
    for (const sql of productAlterQueries) {
      try {
        await conn.query(sql);
      } catch (e: any) {
        if (!e.message?.includes('Duplicate column') && !e.message?.includes('Duplicate key')) {
          // Non-fatal warning
        }
      }
    }

    // 3. Ensure existing devices table has requested fields
    try {
      await conn.query('ALTER TABLE devices ADD COLUMN product_id INT AFTER id');
    } catch (e) {}
    try {
      await conn.query('ALTER TABLE devices ADD COLUMN imei_serial VARCHAR(50) UNIQUE AFTER product_id');
    } catch (e) {}
    try {
      await conn.query('ALTER TABLE devices ADD COLUMN date_added TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER carrier');
    } catch (e) {}
    try {
      await conn.query('ALTER TABLE devices ADD CONSTRAINT fk_devices_product_id FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE');
    } catch (e) {}

    // 4. Ensure invoice_items has notes, discount_type, and refunded_quantity columns
    try {
      await conn.query('ALTER TABLE invoice_items ADD COLUMN notes TEXT NULL AFTER total');
    } catch (e: any) {}
    try {
      await conn.query("ALTER TABLE invoice_items ADD COLUMN discount_type VARCHAR(20) DEFAULT 'percentage' AFTER discount");
    } catch (e: any) {}
    try {
      await conn.query("ALTER TABLE invoice_items ADD COLUMN refunded_quantity INT DEFAULT 0 AFTER quantity");
    } catch (e: any) {}

    // 5. Ensure device_transfers has product_name, sku_code, and completed_at columns
    try {
      await conn.query('ALTER TABLE device_transfers ADD COLUMN product_name VARCHAR(255) NULL AFTER notes');
      console.log('[MySQL] Migration: added product_name to device_transfers');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE device_transfers ADD COLUMN sku_code VARCHAR(255) NULL AFTER product_name');
      console.log('[MySQL] Migration: added sku_code to device_transfers');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }
    try {
      await conn.query('ALTER TABLE device_transfers ADD COLUMN completed_at TIMESTAMP NULL AFTER created_at');
      console.log('[MySQL] Migration: added completed_at to device_transfers');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    // 6. Ensure product_skus does not have an overly strict global unique constraint on sku_code across businesses
    try {
      await conn.query('ALTER TABLE product_skus DROP INDEX sku_code');
      console.log('[MySQL] Migration: dropped global unique constraint on product_skus.sku_code');
    } catch (e: any) {}

    // 7. Ensure activity_logs has multi-tenant & audit columns (business_id, branch_id, user_name, ip_address, user_agent, metadata, reference fields)
    try { await conn.query('ALTER TABLE activity_logs MODIFY COLUMN user_id INT NULL'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN business_id INT NULL AFTER id'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN branch_id INT NULL AFTER business_id'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN user_name VARCHAR(100) NULL AFTER user_id'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN reference_type VARCHAR(50) NULL AFTER description'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN reference_id INT NULL AFTER reference_type'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN ip_address VARCHAR(50) NULL AFTER reference_link'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN user_agent VARCHAR(500) NULL AFTER ip_address'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE activity_logs ADD COLUMN metadata JSON NULL AFTER user_agent'); } catch (e: any) {}

    // Backfill historical activity_logs business_id from user, device, or product
    try {
      await conn.query(`
        UPDATE activity_logs al
        JOIN users u ON al.user_id = u.id
        SET al.business_id = u.business_id
        WHERE al.business_id IS NULL AND u.business_id IS NOT NULL
      `);
      await conn.query(`
        UPDATE activity_logs al
        JOIN devices d ON al.device_id = d.id
        SET al.business_id = d.business_id
        WHERE al.business_id IS NULL AND d.business_id IS NOT NULL
      `);
      await conn.query(`
        UPDATE activity_logs al
        JOIN products p ON al.product_id = p.id
        SET al.business_id = p.business_id
        WHERE al.business_id IS NULL AND p.business_id IS NOT NULL
      `);
    } catch (e: any) {}

    // 8. Ensure invoices table has tax_rate, tax_type, and parent_invoice_id columns
    try { await conn.query('ALTER TABLE invoices ADD COLUMN tax_rate DECIMAL(5,2) DEFAULT 0 AFTER tax_total'); } catch (e: any) {}
    try { await conn.query("ALTER TABLE invoices ADD COLUMN tax_type VARCHAR(20) DEFAULT 'excluded' AFTER tax_rate"); } catch (e: any) {}
    try { await conn.query('ALTER TABLE invoices ADD COLUMN parent_invoice_id INT NULL AFTER invoice_number'); } catch (e: any) {}

    // 9. Ensure settings table has popups and notification configuration columns (startup_cash_popup default 0 / disabled)
    try { await conn.query('ALTER TABLE settings ADD COLUMN startup_cash_popup TINYINT(1) DEFAULT 0'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE settings ALTER COLUMN startup_cash_popup SET DEFAULT 0'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE settings ADD COLUMN low_stock_popup TINYINT(1) DEFAULT 1'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE settings ADD COLUMN announcements_popup TINYINT(1) DEFAULT 1'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE settings ADD COLUMN sound_notifications TINYINT(1) DEFAULT 1'); } catch (e: any) {}
    try { await conn.query('ALTER TABLE settings ADD COLUMN daily_eod_popup TINYINT(1) DEFAULT 1'); } catch (e: any) {}

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    // Migration: Clean up customer names containing literal "null" string
    try {
      // 1. Fix names that end with " null" (e.g. "Khan null" → "Khan")
      await conn.query(`
        UPDATE customers 
        SET name = TRIM(REPLACE(name, 'null', ''))
        WHERE name LIKE '%null%'
      `);
      // 2. Fix last_name fields that are literally "null"
      await conn.query(`
        UPDATE customers 
        SET last_name = NULL 
        WHERE last_name = 'null'
      `);
      // 3. Fix first_name fields that are literally "null"
      await conn.query(`
        UPDATE customers 
        SET first_name = NULL 
        WHERE first_name = 'null'
      `);
      // 4. Rebuild name from first_name + last_name where name is now empty
      await conn.query(`
        UPDATE customers 
        SET name = TRIM(CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')))
        WHERE (name IS NULL OR name = '' OR name = ' ')
          AND (first_name IS NOT NULL OR last_name IS NOT NULL)
      `);
      console.log('[MySQL] Migration: cleaned up customer names containing "null"');
    } catch (e: any) {
      console.warn('[MySQL] Customer name cleanup migration warning:', e.message);
    }

    // Migration: Add user_id to devices table & ensure business/user-scoped constraints
    try {
      await conn.query('ALTER TABLE devices ADD COLUMN user_id INT NULL AFTER branch_id');
      console.log('[MySQL] Migration: added user_id to devices');
    } catch (e: any) {
      if (!e.message?.includes('Duplicate column')) throw e;
    }

    try {
      await conn.query('ALTER TABLE devices ADD CONSTRAINT fk_devices_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL');
    } catch (e: any) {}

    // Multi-tenant Isolation: Drop global unique constraints on devices.imei and devices.imei_serial
    try {
      await conn.query('ALTER TABLE devices DROP INDEX imei');
      console.log('[MySQL] Migration: dropped global unique constraint on devices.imei');
    } catch (e: any) {}

    try {
      await conn.query('ALTER TABLE devices DROP INDEX imei_serial');
      console.log('[MySQL] Migration: dropped global unique constraint on devices.imei_serial');
    } catch (e: any) {}

    // Safe Backfill: Preserve 100% of historical devices by attributing them to creating users from activity logs
    try {
      await conn.query(`
        UPDATE devices d
        JOIN (
          SELECT device_id, user_id FROM device_activity WHERE user_id IS NOT NULL GROUP BY device_id
        ) da ON d.id = da.device_id
        SET d.user_id = da.user_id
        WHERE d.user_id IS NULL
      `);
      await conn.query(`
        UPDATE devices d
        JOIN (
          SELECT business_id, branch_id, MIN(id) as default_user_id 
          FROM users 
          WHERE status = 'active' OR role IN ('admin', 'owner', 'manager', 'staff')
          GROUP BY business_id, branch_id
        ) u ON d.business_id = u.business_id AND d.branch_id = u.branch_id
        SET d.user_id = u.default_user_id
        WHERE d.user_id IS NULL
      `);
      await conn.query(`
        UPDATE devices d
        JOIN (
          SELECT business_id, MIN(id) as default_user_id FROM users GROUP BY business_id
        ) u ON d.business_id = u.business_id
        SET d.user_id = u.default_user_id
        WHERE d.user_id IS NULL
      `);
      console.log('[MySQL] Migration: safely backfilled devices user_id with 0 data loss');
    } catch (e: any) {
      console.warn('[MySQL] Device user_id backfill warning:', e.message);
    }

    // Auto-Heal Legacy Devices: Ensure all devices have valid business_id and branch_id
    try {
      await conn.query(`
        UPDATE devices d
        JOIN product_skus s ON d.sku_id = s.id
        JOIN products p ON s.product_id = p.id
        SET d.business_id = p.business_id
        WHERE d.business_id IS NULL OR d.business_id = 0
      `);
      await conn.query(`
        UPDATE devices d
        JOIN products p ON d.product_id = p.id
        SET d.business_id = p.business_id
        WHERE d.business_id IS NULL OR d.business_id = 0
      `);
      await conn.query(`
        UPDATE devices d
        JOIN users u ON d.user_id = u.id
        SET d.business_id = u.business_id
        WHERE d.business_id IS NULL OR d.business_id = 0
      `);
      await conn.query(`
        UPDATE devices d
        JOIN users u ON d.user_id = u.id
        SET d.branch_id = u.branch_id
        WHERE (d.branch_id IS NULL OR d.branch_id = 0) AND u.branch_id IS NOT NULL
      `);
      await conn.query(`
        UPDATE devices d
        JOIN (
          SELECT business_id, MIN(id) AS first_branch_id 
          FROM branches 
          GROUP BY business_id
        ) b ON d.business_id = b.business_id
        SET d.branch_id = b.first_branch_id
        WHERE d.branch_id IS NULL OR d.branch_id = 0
      `);
      console.log('[MySQL] Migration: auto-healed legacy devices business_id and branch_id');
    } catch (e: any) {
      console.warn('[MySQL] Device business/branch auto-heal warning:', e.message);
    }

    // Ensure all performance composite indexes exist
    await ensureIndex(conn, 'invoices', 'idx_invoices_biz_branch_date', 'business_id, branch_id, created_at');
    await ensureIndex(conn, 'invoices', 'idx_invoices_number', 'invoice_number');
    await ensureIndex(conn, 'invoices', 'idx_invoices_biz_date', 'business_id, created_at');
    await ensureIndex(conn, 'invoice_items', 'idx_inv_items_inv_prod', 'invoice_id, product_id');
    await ensureIndex(conn, 'jobs', 'idx_jobs_biz_branch_status', 'business_id, branch_id, status');
    await ensureIndex(conn, 'jobs', 'idx_jobs_biz_date', 'business_id, created_at');
    await ensureIndex(conn, 'jobs', 'idx_jobs_customer', 'customer_id');
    await ensureIndex(conn, 'products', 'idx_products_biz_del_date', 'business_id, deleted_at, created_at');
    await ensureIndex(conn, 'products', 'idx_products_biz_name', 'business_id, name');
    await ensureIndex(conn, 'product_skus', 'idx_skus_barcode', 'barcode');
    await ensureIndex(conn, 'product_skus', 'idx_skus_prod_sku', 'product_id, sku_code');
    await ensureIndex(conn, 'branch_stock', 'idx_branch_stock_sku_branch', 'sku_id, branch_id, quantity');
    await ensureIndex(conn, 'devices', 'idx_devices_biz_branch_status', 'business_id, branch_id, status');
    await ensureIndex(conn, 'devices', 'idx_devices_sku_status', 'sku_id, status, business_id');
    await ensureIndex(conn, 'devices', 'idx_devices_biz_branch_user', 'business_id, branch_id, user_id');
    await ensureIndex(conn, 'devices', 'idx_devices_sku_user_status', 'sku_id, user_id, status');
    await ensureIndex(conn, 'devices', 'idx_devices_biz_imei', 'business_id, imei');
    await ensureIndex(conn, 'customers', 'idx_customers_biz_branch_del', 'business_id, branch_id, deleted_at');
    await ensureIndex(conn, 'customers', 'idx_customers_biz_phone', 'business_id, phone');
    await ensureIndex(conn, 'payments', 'idx_payments_invoice_paid', 'invoice_id, paid_at');
    await ensureIndex(conn, 'payments', 'idx_payments_customer_paid', 'customer_id, paid_at');
    await ensureIndex(conn, 'closing_reports', 'idx_closing_biz_branch_date', 'business_id, branch_id, report_date');
    await ensureIndex(conn, 'inventory_movements', 'idx_inv_mov_biz_branch_type_date', 'business_id, branch_id, movement_type, created_at');
    await ensureIndex(conn, 'activity_logs', 'idx_activity_logs_biz_created', 'business_id, created_at');
    await ensureIndex(conn, 'activity_logs', 'idx_activity_logs_biz_branch_created', 'business_id, branch_id, created_at');
    await ensureIndex(conn, 'activity_logs', 'idx_activity_logs_biz_type_created', 'business_id, activity_type, created_at');
    await ensureIndex(conn, 'activity_logs', 'idx_activity_logs_biz_user_created', 'business_id, user_id, created_at');
    await ensureIndex(conn, 'invoice_activity', 'idx_inv_activity_inv_created', 'invoice_id, created_at');
    await ensureIndex(conn, 'product_activity', 'idx_prod_activity_sku_created', 'sku_id, created_at');
    await ensureIndex(conn, 'device_activity', 'idx_dev_activity_dev_created', 'device_id, created_at');
    await ensureIndex(conn, 'customer_activity', 'idx_cust_activity_cust_created', 'customer_id, created_at');

    // Backfill devices stuck in 'in_stock' despite having an active (non-refunded) sale invoice item (never removes any device/IMEI/stock)
    try {
      const [healedRes]: any = await conn.query(`
        UPDATE devices d
        SET d.status = 'sold'
        WHERE d.status IN ('in_stock', 'available')
          AND EXISTS (
            SELECT 1
            FROM invoice_items ii
            JOIN invoices inv ON ii.invoice_id = inv.id
            WHERE ii.device_id = d.id
              AND inv.status != 'refunded'
              AND COALESCE(inv.type, 'sale') != 'credit_note'
              AND COALESCE(ii.refunded_quantity, 0) < ii.quantity
          )
      `);
      if (healedRes?.affectedRows > 0) {
        console.log(`[MySQL] Migration: marked ${healedRes.affectedRows} already-sold device(s) as 'sold'`);
      }
    } catch (e: any) {}

    // Update cached schema version
    await conn.query(
      `INSERT INTO _schema_meta (key_name, value) VALUES ('schema_version', ?) 
       ON DUPLICATE KEY UPDATE value = ?`,
      [CURRENT_SCHEMA_VERSION, CURRENT_SCHEMA_VERSION]
    );

    console.log('[MySQL] Schema initialised and cached successfully');
  } finally {
    conn.release();
  }

  // Ensure 100% password encryption across all database records
  await migrateAllPasswordsToHash();
  // Ensure 100% AES-256-GCM encryption for SMTP settings at rest
  await migrateSmtpSettingsEncryption();
  // Ensure MySQL session timezone matches business settings
  await syncBusinessTimezone();
}

// ─── 100% Password Encryption Migration ───────────────────────────────────────

export async function migrateAllPasswordsToHash() {
  const conn = await pool.getConnection();
  try {
    const bcrypt = await import('bcryptjs');
    // Find any user with non-empty plaintext password or null/empty password_hash
    const [rows] = await conn.query(
      "SELECT id, password, password_hash FROM users WHERE (password IS NOT NULL AND password != '') OR password_hash IS NULL OR password_hash = ''"
    );
    const usersToMigrate = rows as any[];
    if (usersToMigrate.length > 0) {
      console.log(`[MySQL Security] Migrating ${usersToMigrate.length} user password(s) to 100% bcrypt hash...`);
      for (const u of usersToMigrate) {
        let hash = u.password_hash;
        if (!hash || hash.trim() === '') {
          const raw = u.password && u.password.trim() !== '' ? u.password : 'Admin123';
          hash = await bcrypt.hash(raw, 10);
        }
        await conn.execute(
          "UPDATE users SET password_hash = ?, password = '', last_generated_password = NULL WHERE id = ?",
          [hash, u.id]
        );
      }
      console.log('[MySQL Security] All user passwords successfully hashed and plaintext passwords purged.');
    }
    // Purge any residual last_generated_password plaintext across the entire users table
    await conn.query("UPDATE users SET password = '', last_generated_password = NULL WHERE password != '' OR last_generated_password IS NOT NULL");
  } catch (e: any) {
    console.error('[MySQL Security] Password migration error:', e.message);
  } finally {
    conn.release();
  }
}

// ─── 100% AES-256-GCM SMTP Settings Encryption Migration ──────────────────────

export async function migrateSmtpSettingsEncryption() {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      "SELECT id, pass FROM smtp_settings WHERE pass IS NOT NULL AND pass != ''"
    );
    const smtpRows = rows as any[];
    for (const row of smtpRows) {
      if (row.pass && !row.pass.startsWith('enc_v1:')) {
        const encrypted = encryptSecret(row.pass);
        await conn.execute("UPDATE smtp_settings SET pass = ? WHERE id = ?", [encrypted, row.id]);
        console.log(`[MySQL Security] Encrypted plaintext SMTP password for record #${row.id} with AES-256-GCM`);
      }
    }
  } catch (e: any) {
    console.error('[MySQL Security] SMTP encryption migration error:', e.message);
  } finally {
    conn.release();
  }
}

// ─── Seed Initial Data ────────────────────────────────────────────────────────

export async function seedData() {
  // If ANY business already exists, do NOT seed or modify existing data
  const [existing] = await pool.execute("SELECT id FROM businesses LIMIT 1");
  if ((existing as any[]).length > 0) return;

  const conn = await pool.getConnection();
  try {
    console.log('[MySQL] No businesses found. Seeding initial baseline data...');
    
    // Disable FK checks during initial insert
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    // Insert Main Business
    const [bizResult] = await conn.execute(
      'INSERT INTO businesses (name, email, slug, status) VALUES (?, ?, ?, ?)',
      ['Phone Management System', 'support@techinbox.ie', 'phone-management-system', 'active']
    );
    const businessId = (bizResult as mysql.ResultSetHeader).insertId;

    const bcrypt = await import('bcryptjs');
    const adminHash = await bcrypt.hash('Admin123', 10);

    const branchesData = [
      {
        name: 'Phone Lab',
        email: 'phone.lab.ennis@gmail.com',
        address: "32 O'Connell Street, Clonroad Beg, Ennis, Co. Clare, V95 EW74",
        phone: '(065) 672 4192'
      },
      {
        name: 'FIXD GORT',
        email: 'fixd.gort@gmail.com',
        address: '1 Bridge St, Ballyhugh, Gort, Co. Galway, H91 FRC8',
        phone: '(089) 981 5157'
      },
      {
        name: 'Gadget Reapir & Vape shop',
        email: 'istoreirl@gmail.com',
        address: 'Apartment 1, Unit 1, Millennium house, Loughrea, Co. Galway, H62 H573',
        phone: '(089) 961 7473'
      },
      {
        name: 'iPear Ennis',
        email: 'ipear.ennis@gmail.com',
        address: '6 Parnell St, Clonroad Beg, Ennis, Co. Clare, V95 X073',
        phone: '(065) 682 2900'
      },
      {
        name: 'iPear in Tesco',
        email: 'ipear.clare@gmail.com',
        address: 'Unit 20, Francis St, Clonroad Beg, Ennis, Co. Clare, V95 EP8K',
        phone: '(065) 672 4446'
      }
    ];

    let firstBranchId: number | null = null;

    for (const b of branchesData) {
      const [brResult] = await conn.execute(
        'INSERT INTO branches (business_id, name, address, phone, status) VALUES (?, ?, ?, ?, ?)',
        [businessId, b.name, b.address, b.phone, 'active']
      );
      const branchId = (brResult as mysql.ResultSetHeader).insertId;
      if (!firstBranchId) firstBranchId = branchId;

      // Create Admin for each branch with secure password_hash
      await conn.execute(
        `INSERT INTO users (business_id, branch_id, name, email, password, password_hash, role, status)
         VALUES (?, ?, ?, ?, '', ?, 'superadmin', 'approved')`,
        [businessId, branchId, b.name + ' Admin', b.email, adminHash]
      );
    }

    // Developer Panel user with secure password_hash
    const devHash = await bcrypt.hash(process.env.DEV_PASS || 'admin123', 10);
    await conn.execute(
      `INSERT INTO users (business_id, branch_id, name, email, password, password_hash, role, status)
       VALUES (?, ?, ?, ?, '', ?, 'developer', 'approved')`,
      [businessId, firstBranchId, 'Developer Panel', 'support@techinbox.ie', devHash]
    );

    // Global settings & defaults
    await conn.execute('INSERT INTO settings (business_id) VALUES (?)', [businessId]);
    await conn.execute('INSERT INTO customers (business_id, name) VALUES (?, ?)', [businessId, 'Walk-in Customer']);

    const methods = ['Debit Card', 'Cash', 'Other'];
    for (let i = 0; i < methods.length; i++) {
      await conn.execute('INSERT INTO payment_methods (business_id, name, display_order) VALUES (?, ?, ?)', [businessId, methods[i], i + 1]);
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();
    console.log('[MySQL] Reset and Seeding completed.');
  } catch (e: any) {
    await conn.rollback();
    console.error('[MySQL] Seeding failed:', e.message);
  } finally {
    conn.release();
  }
}

// ─── Ensure Superadmin Exists ─────────────────────────────────────────────────

export async function ensureSuperAdmin() {
  const [rows] = await pool.execute("SELECT id FROM businesses WHERE name='Phone Management System' LIMIT 1");
  const businesses = rows as any[];
  if (businesses.length === 0) return;
  const businessId = businesses[0].id;

  const [branches] = await pool.execute('SELECT id FROM branches WHERE business_id = ? LIMIT 1', [businessId]);
  const branchList = branches as any[];
  if (branchList.length === 0) return;
  const branchId = branchList[0].id;

  const bcrypt = await import('bcryptjs');
  const hash = await bcrypt.hash('Admin123', 10);

  await pool.execute(
    `INSERT INTO users (business_id, branch_id, name, email, password, password_hash, role, status)
     VALUES (?, ?, 'Super Admin', 'tanveerfixit@gmail.com', '', ?, 'superadmin', 'approved')
     ON DUPLICATE KEY UPDATE role='superadmin', status='approved', password='', password_hash=COALESCE(NULLIF(password_hash, ''), ?), business_id=?, branch_id=?`,
    [businessId, branchId, hash, hash, businessId, branchId]
  );

  // ─── Migrate Developer Panel user to role='developer' (FINDING-002) ──────
  await pool.execute(
    `UPDATE users SET role='developer', password=''
     WHERE (email='admin@icover.ie' OR email='support@techinbox.ie') AND role IN ('admin','developer')`,
    []
  );

  console.log('[MySQL] Superadmin and developer roles ensured.');
}

// ─── Universal Activity Logger ────────────────────────────────────────────────

export interface LogActivityParams {
  conn?: any;
  business_id?: number | null;
  branch_id?: number | null;
  device_id?: number | null;
  product_id?: number | null;
  user_id?: number | null;
  user_name?: string | null;
  activity_type: string;
  description: string;
  reference_type?: string | null;
  reference_id?: number | null;
  reference_link?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  metadata?: Record<string, any> | null;
  strict?: boolean;
}

export async function logActivity({
  conn,
  business_id,
  branch_id,
  device_id,
  product_id,
  user_id,
  user_name,
  activity_type,
  description,
  reference_type,
  reference_id,
  reference_link,
  ip_address,
  user_agent,
  metadata,
  strict = false
}: LogActivityParams) {
  try {
    const cleanType = (activity_type && String(activity_type).trim()) || 'General Activity';
    const cleanDesc = description !== undefined && description !== null ? String(description).trim() : '';
    const cleanUser = user_name && String(user_name).trim() && String(user_name).trim().toLowerCase() !== 'null'
      ? String(user_name).trim()
      : null;
    const cleanUa = user_agent ? String(user_agent).slice(0, 500) : null;
    const metaJson = metadata ? JSON.stringify(metadata) : null;

    const sql = `INSERT INTO activity_logs 
        (business_id, branch_id, device_id, product_id, user_id, user_name, activity_type, description, reference_type, reference_id, reference_link, ip_address, user_agent, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`;
    const params = [
      business_id ?? null,
      branch_id ?? null,
      device_id ?? null,
      product_id ?? null,
      user_id ?? null,
      cleanUser,
      cleanType,
      cleanDesc,
      reference_type ?? null,
      reference_id ?? null,
      reference_link ?? null,
      ip_address ?? null,
      cleanUa,
      metaJson
    ];

    if (conn) {
      await conn.execute(sql, params);
    } else {
      await execute(sql, params);
    }
  } catch (err: any) {
    console.error('[ActivityLog] Failed to record activity:', err.message);
    if (strict) throw err;
  }
}


