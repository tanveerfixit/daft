var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/config/env.ts
import dotenv from "dotenv";
import path from "path";
import crypto from "crypto";
import { z } from "zod";
function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`[ENV VALIDATION FATAL] Invalid environment configuration: ${formatted}`);
  }
  const data = parsed.data;
  const resolvedDbPass = data.DB_PASS ?? data.DB_PASSWORD;
  if (resolvedDbPass === void 0) {
    throw new Error("[ENV VALIDATION FATAL] Invalid environment configuration: DB_PASS or DB_PASSWORD must be defined in environment");
  }
  const fallbackJwtSeed = `epos:${data.DB_USER}:${data.DB_NAME}:${resolvedDbPass}:jwt_v1`;
  const derivedJwtSecret = crypto.createHash("sha256").update(fallbackJwtSeed).digest("hex");
  const resolvedJwtSecret = data.JWT_SECRET || derivedJwtSecret;
  const resolvedEncryptionKey = data.ENCRYPTION_KEY || data.JWT_SECRET || crypto.createHash("sha256").update(`epos:${data.DB_USER}:${resolvedDbPass}:aes_gcm_v1`).digest("hex");
  return {
    ...data,
    DB_PASS: resolvedDbPass,
    RESOLVED_JWT_SECRET: resolvedJwtSecret,
    RESOLVED_ENCRYPTION_KEY: resolvedEncryptionKey
  };
}
var envSchema, env;
var init_env = __esm({
  "src/config/env.ts"() {
    dotenv.config();
    try {
      dotenv.config({ path: path.resolve(process.cwd(), ".env") });
    } catch {
    }
    envSchema = z.object({
      NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
      PORT: z.coerce.number().int().positive().default(3e3),
      DB_HOST: z.string().trim().min(1).default("127.0.0.1"),
      DB_PORT: z.coerce.number().int().positive().default(3306),
      DB_NAME: z.string().trim().min(1, "DB_NAME is required"),
      DB_USER: z.string().trim().min(1, "DB_USER is required"),
      DB_PASS: z.string().optional(),
      DB_PASSWORD: z.string().optional(),
      DB_CONNECTION_LIMIT: z.coerce.number().int().positive().default(15),
      DB_MAX_IDLE: z.coerce.number().int().positive().default(10),
      DB_IDLE_TIMEOUT: z.coerce.number().int().positive().default(6e4),
      DB_QUEUE_LIMIT: z.coerce.number().int().nonnegative().default(0),
      JWT_SECRET: z.string().min(16).optional(),
      ENCRYPTION_KEY: z.string().min(16).optional(),
      SMTP_HOST: z.string().trim().default("smtp.hostinger.com"),
      SMTP_PORT: z.coerce.number().int().positive().default(465),
      SMTP_SECURE: z.string().optional().default("true"),
      SMTP_USER: z.string().trim().optional(),
      SMTP_PASS: z.string().optional(),
      SMTP_FROM_NAME: z.string().trim().default("PhoneLab EPOS"),
      SMTP_FROM_EMAIL: z.string().trim().optional(),
      DEV_PASS: z.string().optional()
    });
    env = loadEnv();
  }
});

// src/utils/crypto.ts
import crypto2 from "crypto";
function deriveKey(secret) {
  return crypto2.createHash("sha256").update(secret).digest();
}
function getPrimaryKey() {
  return deriveKey(env.RESOLVED_ENCRYPTION_KEY);
}
function decryptWithKey(key, iv, authTag, encryptedHex) {
  const decipher = crypto2.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encryptedHex, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
function encryptSecret(plainText) {
  if (!plainText || plainText.trim() === "") return "";
  if (plainText.startsWith(PREFIX)) return plainText;
  const key = getPrimaryKey();
  const iv = crypto2.randomBytes(IV_LENGTH);
  const cipher = crypto2.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plainText, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${PREFIX}${iv.toString("hex")}:${authTag}:${encrypted}`;
}
function decryptSecret(cipherText) {
  if (!cipherText || typeof cipherText !== "string" || !cipherText.startsWith(PREFIX)) {
    return cipherText || "";
  }
  const parts = cipherText.slice(PREFIX.length).split(":");
  if (parts.length !== 3) return cipherText;
  const [ivHex, authTagHex, encryptedHex] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  try {
    return decryptWithKey(getPrimaryKey(), iv, authTag, encryptedHex);
  } catch {
    try {
      return decryptWithKey(deriveKey(LEGACY_DEFAULT_KEY), iv, authTag, encryptedHex);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[Crypto] Decryption error:", msg);
      return "";
    }
  }
}
var ALGORITHM, IV_LENGTH, PREFIX, LEGACY_DEFAULT_KEY;
var init_crypto = __esm({
  "src/utils/crypto.ts"() {
    init_env();
    ALGORITHM = "aes-256-gcm";
    IV_LENGTH = 12;
    PREFIX = "enc_v1:";
    LEGACY_DEFAULT_KEY = "epos_secure_system_key_2026_default";
  }
});

// src/mysql.ts
var mysql_exports = {};
__export(mysql_exports, {
  CURRENT_SCHEMA_VERSION: () => CURRENT_SCHEMA_VERSION,
  ensureConnectedPool: () => ensureConnectedPool,
  ensureSuperAdmin: () => ensureSuperAdmin,
  execute: () => execute,
  getBranchPrefix: () => getBranchPrefix,
  initSchema: () => initSchema,
  logActivity: () => logActivity,
  migrateAllPasswordsToHash: () => migrateAllPasswordsToHash,
  migrateSmtpSettingsEncryption: () => migrateSmtpSettingsEncryption,
  pool: () => pool,
  query: () => query,
  queryOne: () => queryOne,
  resolveTimezoneOffset: () => resolveTimezoneOffset,
  seedData: () => seedData,
  syncBusinessTimezone: () => syncBusinessTimezone
});
import mysql from "mysql2/promise";
import dotenv2 from "dotenv";
import path2 from "path";
function resolveTimezoneOffset(tzInput) {
  let ianaTz = "Europe/Dublin";
  if (tzInput) {
    const trimmed = tzInput.trim();
    if (trimmed.includes("Europe/Dublin") || trimmed.toLowerCase().includes("dublin") || trimmed.toLowerCase().includes("ireland")) {
      ianaTz = "Europe/Dublin";
    } else if (trimmed.includes("Europe/London") || trimmed.toLowerCase().includes("london")) {
      ianaTz = "Europe/London";
    } else if (trimmed.includes("Europe/Paris") || trimmed.toLowerCase().includes("paris")) {
      ianaTz = "Europe/Paris";
    } else if (trimmed === "UTC" || trimmed === "GMT") {
      ianaTz = "UTC";
    } else if (trimmed.includes("America/New_York") || trimmed.toLowerCase().includes("new_york")) {
      ianaTz = "America/New_York";
    } else {
      const match = trimmed.match(/[A-Za-z_]+\/[A-Za-z_]+/);
      if (match) {
        ianaTz = match[0];
      } else {
        try {
          Intl.DateTimeFormat(void 0, { timeZone: trimmed });
          ianaTz = trimmed;
        } catch {
          ianaTz = "Europe/Dublin";
        }
      }
    }
  }
  try {
    const now = /* @__PURE__ */ new Date();
    const utcDate = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
    const tzDate = new Date(now.toLocaleString("en-US", { timeZone: ianaTz }));
    const diffMinutes = Math.round((tzDate.getTime() - utcDate.getTime()) / 6e4);
    const sign = diffMinutes >= 0 ? "+" : "-";
    const absMin = Math.abs(diffMinutes);
    const hours = String(Math.floor(absMin / 60)).padStart(2, "0");
    const mins = String(absMin % 60).padStart(2, "0");
    return { ianaTz, offset: `${sign}${hours}:${mins}` };
  } catch {
    return { ianaTz: "Europe/Dublin", offset: "+01:00" };
  }
}
function createPoolWithHost(host) {
  const p = mysql.createPool({
    host,
    port: Number(process.env.DB_PORT) || 3306,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASS ?? process.env.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 15,
    maxIdle: Number(process.env.DB_MAX_IDLE) || 10,
    idleTimeout: Number(process.env.DB_IDLE_TIMEOUT) || 6e4,
    queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 0,
    connectTimeout: 2e4,
    decimalNumbers: true,
    timezone: "Z",
    enableKeepAlive: true,
    keepAliveInitialDelay: 1e4,
    charset: "utf8mb4"
  });
  p.on("connection", (conn) => {
    try {
      if (typeof conn.query === "function") {
        conn.query('SET time_zone = "+00:00"', (err) => {
          if (err) {
            console.warn("[MySQL] Failed to set session time_zone on new connection:", err?.message);
          }
        });
      }
    } catch {
    }
  });
  return p;
}
async function ensureConnectedPool() {
  if (connectionChecked) return;
  try {
    const conn = await activePool.getConnection();
    conn.release();
    connectionChecked = true;
    return;
  } catch (err) {
    console.warn(`[MySQL] Connection to ${currentHost} failed (${err?.code || err?.message}). Testing fallback host...`);
    const fallbackHost = currentHost === "127.0.0.1" ? process.env.DB_HOST && process.env.DB_HOST !== "127.0.0.1" ? process.env.DB_HOST : "srv2113.hstgr.io" : "127.0.0.1";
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
        try {
          oldPool.end();
        } catch {
        }
        return;
      } catch (fallbackErr) {
        console.error(`[MySQL] Fallback connection to ${fallbackHost} also failed:`, fallbackErr?.message);
      }
    }
    throw err;
  }
}
async function syncBusinessTimezone(businessId, tzInput) {
  let targetTz = tzInput;
  if (!targetTz && businessId) {
    const cached = businessTzCache.get(businessId);
    if (cached) {
      return cached;
    }
    try {
      const row = await queryOne("SELECT timezone FROM settings WHERE business_id = ? LIMIT 1", [businessId]);
      if (row?.timezone) {
        targetTz = row.timezone;
      }
    } catch (err) {
      console.warn("[MySQL] Could not fetch business timezone setting:", err?.message);
    }
  }
  const { ianaTz, offset } = resolveTimezoneOffset(targetTz);
  if (businessId) {
    businessTzCache.set(businessId, { ianaTz, offset, raw: targetTz || ianaTz });
  }
  return { ianaTz, offset };
}
async function query(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}
async function queryOne(sql, params) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}
async function execute(sql, params) {
  const [result] = await pool.execute(sql, params);
  return result;
}
async function getBranchPrefix(branchId, fallback = "SKU") {
  if (!branchId) return fallback;
  try {
    const row = await queryOne("SELECT name FROM branches WHERE id = ? LIMIT 1", [branchId]);
    if (!row?.name) return fallback;
    const name = row.name.trim();
    const words = name.split(/\s+/).filter((w) => !["in", "&", "and", "the", "of", "at"].includes(w.toLowerCase()));
    if (words.length >= 3) {
      return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
    }
    if (words.length === 2) {
      const w0 = words[0].replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      const w1 = words[1].replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      return (w0.slice(0, 2) + w1.slice(0, 1)).slice(0, 3);
    }
    const clean = name.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    return clean.slice(0, 3).padEnd(3, "X");
  } catch {
    return fallback;
  }
}
async function ensureIndex(conn, tableName, indexName, columns) {
  try {
    const [rows] = await conn.query(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
      [tableName, indexName]
    );
    if (rows.length === 0) {
      await conn.query(`CREATE INDEX \`${indexName}\` ON \`${tableName}\` (${columns})`);
      console.log(`[MySQL] Index applied: ${tableName}.${indexName}`);
    }
  } catch (e) {
  }
}
async function initSchema() {
  await ensureConnectedPool();
  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS _schema_meta (
        key_name VARCHAR(100) PRIMARY KEY,
        value VARCHAR(255) NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    const [metaRows] = await conn.query(`SELECT value FROM _schema_meta WHERE key_name = 'schema_version' LIMIT 1`);
    const currentVersion = metaRows[0]?.value;
    if (currentVersion === CURRENT_SCHEMA_VERSION) {
      console.log("[MySQL] Schema is cached and up-to-date. Skipping redundant DDL checks.");
      await syncBusinessTimezone();
      return;
    }
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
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
    try {
      await conn.query("ALTER TABLE businesses ADD COLUMN slug VARCHAR(255) UNIQUE AFTER name");
      console.log("[MySQL] Migration: added slug to businesses");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE businesses ADD COLUMN vat_number VARCHAR(100) AFTER zip_code");
      console.log("[MySQL] Migration: added vat_number to businesses");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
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
    try {
      await conn.query("ALTER TABLE branches ADD COLUMN vat_number VARCHAR(100) AFTER address");
      console.log("[MySQL] Migration: added vat_number to branches");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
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
        currency VARCHAR(100) DEFAULT '\u20AC, Euro',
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
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN show_powered_by TINYINT(1) DEFAULT 1 AFTER show_footer");
      console.log("[MySQL] Migration: added show_powered_by to thermal_printer_settings");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN show_vat_number TINYINT(1) DEFAULT 1 AFTER show_powered_by");
      console.log("[MySQL] Migration: added show_vat_number to thermal_printer_settings");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_cash_summary TINYINT(1) DEFAULT 1 AFTER show_powered_by");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_payment_type TINYINT(1) DEFAULT 1 AFTER eod_show_cash_summary");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_total_cash TINYINT(1) DEFAULT 1 AFTER eod_show_payment_type");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_total_card_sale TINYINT(1) DEFAULT 1 AFTER eod_show_total_cash");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_total TINYINT(1) DEFAULT 1 AFTER eod_show_total_card_sale");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_cash_drawer TINYINT(1) DEFAULT 1 AFTER eod_show_total");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_footer_type VARCHAR(50) DEFAULT 'branch' AFTER eod_show_total");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE thermal_printer_settings ADD COLUMN eod_footer_custom_text TEXT AFTER eod_footer_type");
      console.log("[MySQL] Migration: added EOD customization columns to thermal_printer_settings");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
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
    try {
      await conn.query("ALTER TABLE closing_reports ADD COLUMN business_id INT NOT NULL DEFAULT 0 AFTER id");
      console.log("[MySQL] Migration: added business_id to closing_reports");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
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
    try {
      await conn.query("ALTER TABLE jobs ADD COLUMN total_quote DECIMAL(10,2) DEFAULT 0 AFTER status");
      await conn.query("ALTER TABLE jobs ADD COLUMN deposit_paid DECIMAL(10,2) DEFAULT 0 AFTER total_quote");
      await conn.query("ALTER TABLE jobs ADD COLUMN remaining_balance DECIMAL(10,2) DEFAULT 0 AFTER deposit_paid");
      await conn.query("ALTER TABLE jobs ADD COLUMN payment_method VARCHAR(100) AFTER remaining_balance");
      console.log("[MySQL] Migration: added financial columns to jobs");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE jobs ADD COLUMN notes TEXT NULL AFTER payment_method");
      console.log("[MySQL] Migration: added notes column to jobs");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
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
    const productAlterQueries = [
      "ALTER TABLE products ADD COLUMN sku_barcode VARCHAR(50) UNIQUE AFTER id",
      "ALTER TABLE products ADD COLUMN base_unit_price DECIMAL(10, 2) DEFAULT 0.00 AFTER name",
      "ALTER TABLE products ADD COLUMN cost_price DECIMAL(10, 2) DEFAULT 0.00 AFTER base_unit_price",
      "ALTER TABLE products ADD COLUMN category VARCHAR(100) AFTER cost_price",
      "ALTER TABLE products ADD COLUMN min_stock_level INT DEFAULT 0 AFTER allow_overselling",
      "ALTER TABLE products ADD COLUMN is_taxable TINYINT(1) DEFAULT 1 AFTER min_stock_level",
      "ALTER TABLE products ADD COLUMN require_note TINYINT(1) DEFAULT 0 AFTER is_taxable",
      "ALTER TABLE products ADD COLUMN min_sales_price DECIMAL(10,2) DEFAULT 0 AFTER require_note",
      "ALTER TABLE products ADD COLUMN additional_description TEXT NULL AFTER min_sales_price",
      "ALTER TABLE products ADD COLUMN alert_message TEXT NULL AFTER additional_description",
      "ALTER TABLE products ADD COLUMN supplier_id INT NULL AFTER manufacturer_id"
    ];
    for (const sql of productAlterQueries) {
      try {
        await conn.query(sql);
      } catch (e) {
        if (!e.message?.includes("Duplicate column") && !e.message?.includes("Duplicate key")) {
        }
      }
    }
    try {
      await conn.query("ALTER TABLE devices ADD COLUMN product_id INT AFTER id");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE devices ADD COLUMN imei_serial VARCHAR(50) UNIQUE AFTER product_id");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE devices ADD COLUMN date_added TIMESTAMP DEFAULT CURRENT_TIMESTAMP AFTER carrier");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE devices ADD CONSTRAINT fk_devices_product_id FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE invoice_items ADD COLUMN notes TEXT NULL AFTER total");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE invoice_items ADD COLUMN discount_type VARCHAR(20) DEFAULT 'percentage' AFTER discount");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE invoice_items ADD COLUMN refunded_quantity INT DEFAULT 0 AFTER quantity");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE device_transfers ADD COLUMN product_name VARCHAR(255) NULL AFTER notes");
      console.log("[MySQL] Migration: added product_name to device_transfers");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE device_transfers ADD COLUMN sku_code VARCHAR(255) NULL AFTER product_name");
      console.log("[MySQL] Migration: added sku_code to device_transfers");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE device_transfers ADD COLUMN completed_at TIMESTAMP NULL AFTER created_at");
      console.log("[MySQL] Migration: added completed_at to device_transfers");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE product_skus DROP INDEX sku_code");
      console.log("[MySQL] Migration: dropped global unique constraint on product_skus.sku_code");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs MODIFY COLUMN user_id INT NULL");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN business_id INT NULL AFTER id");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN branch_id INT NULL AFTER business_id");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN user_name VARCHAR(100) NULL AFTER user_id");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN reference_type VARCHAR(50) NULL AFTER description");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN reference_id INT NULL AFTER reference_type");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN ip_address VARCHAR(50) NULL AFTER reference_link");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN user_agent VARCHAR(500) NULL AFTER ip_address");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE activity_logs ADD COLUMN metadata JSON NULL AFTER user_agent");
    } catch (e) {
    }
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
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE invoices ADD COLUMN tax_rate DECIMAL(5,2) DEFAULT 0 AFTER tax_total");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE invoices ADD COLUMN tax_type VARCHAR(20) DEFAULT 'excluded' AFTER tax_rate");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE invoices ADD COLUMN parent_invoice_id INT NULL AFTER invoice_number");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE settings ADD COLUMN startup_cash_popup TINYINT(1) DEFAULT 0");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE settings ALTER COLUMN startup_cash_popup SET DEFAULT 0");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE settings ADD COLUMN low_stock_popup TINYINT(1) DEFAULT 1");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE settings ADD COLUMN announcements_popup TINYINT(1) DEFAULT 1");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE settings ADD COLUMN sound_notifications TINYINT(1) DEFAULT 1");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE settings ADD COLUMN daily_eod_popup TINYINT(1) DEFAULT 1");
    } catch (e) {
    }
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    try {
      await conn.query(`
        UPDATE customers 
        SET name = TRIM(REPLACE(name, 'null', ''))
        WHERE name LIKE '%null%'
      `);
      await conn.query(`
        UPDATE customers 
        SET last_name = NULL 
        WHERE last_name = 'null'
      `);
      await conn.query(`
        UPDATE customers 
        SET first_name = NULL 
        WHERE first_name = 'null'
      `);
      await conn.query(`
        UPDATE customers 
        SET name = TRIM(CONCAT(COALESCE(first_name, ''), ' ', COALESCE(last_name, '')))
        WHERE (name IS NULL OR name = '' OR name = ' ')
          AND (first_name IS NOT NULL OR last_name IS NOT NULL)
      `);
      console.log('[MySQL] Migration: cleaned up customer names containing "null"');
    } catch (e) {
      console.warn("[MySQL] Customer name cleanup migration warning:", e.message);
    }
    try {
      await conn.query("ALTER TABLE devices ADD COLUMN user_id INT NULL AFTER branch_id");
      console.log("[MySQL] Migration: added user_id to devices");
    } catch (e) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.query("ALTER TABLE devices ADD CONSTRAINT fk_devices_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE devices DROP INDEX imei");
      console.log("[MySQL] Migration: dropped global unique constraint on devices.imei");
    } catch (e) {
    }
    try {
      await conn.query("ALTER TABLE devices DROP INDEX imei_serial");
      console.log("[MySQL] Migration: dropped global unique constraint on devices.imei_serial");
    } catch (e) {
    }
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
      console.log("[MySQL] Migration: safely backfilled devices user_id with 0 data loss");
    } catch (e) {
      console.warn("[MySQL] Device user_id backfill warning:", e.message);
    }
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
      console.log("[MySQL] Migration: auto-healed legacy devices business_id and branch_id");
    } catch (e) {
      console.warn("[MySQL] Device business/branch auto-heal warning:", e.message);
    }
    await ensureIndex(conn, "invoices", "idx_invoices_biz_branch_date", "business_id, branch_id, created_at");
    await ensureIndex(conn, "invoices", "idx_invoices_number", "invoice_number");
    await ensureIndex(conn, "invoices", "idx_invoices_biz_date", "business_id, created_at");
    await ensureIndex(conn, "invoice_items", "idx_inv_items_inv_prod", "invoice_id, product_id");
    await ensureIndex(conn, "jobs", "idx_jobs_biz_branch_status", "business_id, branch_id, status");
    await ensureIndex(conn, "jobs", "idx_jobs_biz_date", "business_id, created_at");
    await ensureIndex(conn, "jobs", "idx_jobs_customer", "customer_id");
    await ensureIndex(conn, "products", "idx_products_biz_del_date", "business_id, deleted_at, created_at");
    await ensureIndex(conn, "products", "idx_products_biz_name", "business_id, name");
    await ensureIndex(conn, "product_skus", "idx_skus_barcode", "barcode");
    await ensureIndex(conn, "product_skus", "idx_skus_prod_sku", "product_id, sku_code");
    await ensureIndex(conn, "branch_stock", "idx_branch_stock_sku_branch", "sku_id, branch_id, quantity");
    await ensureIndex(conn, "devices", "idx_devices_biz_branch_status", "business_id, branch_id, status");
    await ensureIndex(conn, "devices", "idx_devices_sku_status", "sku_id, status, business_id");
    await ensureIndex(conn, "devices", "idx_devices_biz_branch_user", "business_id, branch_id, user_id");
    await ensureIndex(conn, "devices", "idx_devices_sku_user_status", "sku_id, user_id, status");
    await ensureIndex(conn, "devices", "idx_devices_biz_imei", "business_id, imei");
    await ensureIndex(conn, "customers", "idx_customers_biz_branch_del", "business_id, branch_id, deleted_at");
    await ensureIndex(conn, "customers", "idx_customers_biz_phone", "business_id, phone");
    await ensureIndex(conn, "payments", "idx_payments_invoice_paid", "invoice_id, paid_at");
    await ensureIndex(conn, "payments", "idx_payments_customer_paid", "customer_id, paid_at");
    await ensureIndex(conn, "closing_reports", "idx_closing_biz_branch_date", "business_id, branch_id, report_date");
    await ensureIndex(conn, "inventory_movements", "idx_inv_mov_biz_branch_type_date", "business_id, branch_id, movement_type, created_at");
    await ensureIndex(conn, "activity_logs", "idx_activity_logs_biz_created", "business_id, created_at");
    await ensureIndex(conn, "activity_logs", "idx_activity_logs_biz_branch_created", "business_id, branch_id, created_at");
    await ensureIndex(conn, "activity_logs", "idx_activity_logs_biz_type_created", "business_id, activity_type, created_at");
    await ensureIndex(conn, "activity_logs", "idx_activity_logs_biz_user_created", "business_id, user_id, created_at");
    await ensureIndex(conn, "invoice_activity", "idx_inv_activity_inv_created", "invoice_id, created_at");
    await ensureIndex(conn, "product_activity", "idx_prod_activity_sku_created", "sku_id, created_at");
    await ensureIndex(conn, "device_activity", "idx_dev_activity_dev_created", "device_id, created_at");
    await ensureIndex(conn, "customer_activity", "idx_cust_activity_cust_created", "customer_id, created_at");
    try {
      const [healedRes] = await conn.query(`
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
    } catch (e) {
    }
    await conn.query(
      `INSERT INTO _schema_meta (key_name, value) VALUES ('schema_version', ?) 
       ON DUPLICATE KEY UPDATE value = ?`,
      [CURRENT_SCHEMA_VERSION, CURRENT_SCHEMA_VERSION]
    );
    console.log("[MySQL] Schema initialised and cached successfully");
  } finally {
    conn.release();
  }
  await migrateAllPasswordsToHash();
  await migrateSmtpSettingsEncryption();
  await syncBusinessTimezone();
}
async function migrateAllPasswordsToHash() {
  const conn = await pool.getConnection();
  try {
    const bcrypt2 = await import("bcryptjs");
    const [rows] = await conn.query(
      "SELECT id, password, password_hash FROM users WHERE (password IS NOT NULL AND password != '') OR password_hash IS NULL OR password_hash = ''"
    );
    const usersToMigrate = rows;
    if (usersToMigrate.length > 0) {
      console.log(`[MySQL Security] Migrating ${usersToMigrate.length} user password(s) to 100% bcrypt hash...`);
      for (const u of usersToMigrate) {
        let hash = u.password_hash;
        if (!hash || hash.trim() === "") {
          const raw = u.password && u.password.trim() !== "" ? u.password : "Admin123";
          hash = await bcrypt2.hash(raw, 10);
        }
        await conn.execute(
          "UPDATE users SET password_hash = ?, password = '', last_generated_password = NULL WHERE id = ?",
          [hash, u.id]
        );
      }
      console.log("[MySQL Security] All user passwords successfully hashed and plaintext passwords purged.");
    }
    await conn.query("UPDATE users SET password = '', last_generated_password = NULL WHERE password != '' OR last_generated_password IS NOT NULL");
  } catch (e) {
    console.error("[MySQL Security] Password migration error:", e.message);
  } finally {
    conn.release();
  }
}
async function migrateSmtpSettingsEncryption() {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      "SELECT id, pass FROM smtp_settings WHERE pass IS NOT NULL AND pass != ''"
    );
    const smtpRows = rows;
    for (const row of smtpRows) {
      if (row.pass && !row.pass.startsWith("enc_v1:")) {
        const encrypted = encryptSecret(row.pass);
        await conn.execute("UPDATE smtp_settings SET pass = ? WHERE id = ?", [encrypted, row.id]);
        console.log(`[MySQL Security] Encrypted plaintext SMTP password for record #${row.id} with AES-256-GCM`);
      }
    }
  } catch (e) {
    console.error("[MySQL Security] SMTP encryption migration error:", e.message);
  } finally {
    conn.release();
  }
}
async function seedData() {
  const [existing] = await pool.execute("SELECT id FROM businesses LIMIT 1");
  if (existing.length > 0) return;
  const conn = await pool.getConnection();
  try {
    console.log("[MySQL] No businesses found. Seeding initial baseline data...");
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    const [bizResult] = await conn.execute(
      "INSERT INTO businesses (name, email, slug, status) VALUES (?, ?, ?, ?)",
      ["Phone Management System", "support@techinbox.ie", "phone-management-system", "active"]
    );
    const businessId = bizResult.insertId;
    const bcrypt2 = await import("bcryptjs");
    const adminHash = await bcrypt2.hash("Admin123", 10);
    const branchesData = [
      {
        name: "Phone Lab",
        email: "phone.lab.ennis@gmail.com",
        address: "32 O'Connell Street, Clonroad Beg, Ennis, Co. Clare, V95 EW74",
        phone: "(065) 672 4192"
      },
      {
        name: "FIXD GORT",
        email: "fixd.gort@gmail.com",
        address: "1 Bridge St, Ballyhugh, Gort, Co. Galway, H91 FRC8",
        phone: "(089) 981 5157"
      },
      {
        name: "Gadget Reapir & Vape shop",
        email: "istoreirl@gmail.com",
        address: "Apartment 1, Unit 1, Millennium house, Loughrea, Co. Galway, H62 H573",
        phone: "(089) 961 7473"
      },
      {
        name: "iPear Ennis",
        email: "ipear.ennis@gmail.com",
        address: "6 Parnell St, Clonroad Beg, Ennis, Co. Clare, V95 X073",
        phone: "(065) 682 2900"
      },
      {
        name: "iPear in Tesco",
        email: "ipear.clare@gmail.com",
        address: "Unit 20, Francis St, Clonroad Beg, Ennis, Co. Clare, V95 EP8K",
        phone: "(065) 672 4446"
      }
    ];
    let firstBranchId = null;
    for (const b of branchesData) {
      const [brResult] = await conn.execute(
        "INSERT INTO branches (business_id, name, address, phone, status) VALUES (?, ?, ?, ?, ?)",
        [businessId, b.name, b.address, b.phone, "active"]
      );
      const branchId = brResult.insertId;
      if (!firstBranchId) firstBranchId = branchId;
      await conn.execute(
        `INSERT INTO users (business_id, branch_id, name, email, password, password_hash, role, status)
         VALUES (?, ?, ?, ?, '', ?, 'superadmin', 'approved')`,
        [businessId, branchId, b.name + " Admin", b.email, adminHash]
      );
    }
    const devHash = await bcrypt2.hash(process.env.DEV_PASS || "admin123", 10);
    await conn.execute(
      `INSERT INTO users (business_id, branch_id, name, email, password, password_hash, role, status)
       VALUES (?, ?, ?, ?, '', ?, 'developer', 'approved')`,
      [businessId, firstBranchId, "Developer Panel", "support@techinbox.ie", devHash]
    );
    await conn.execute("INSERT INTO settings (business_id) VALUES (?)", [businessId]);
    await conn.execute("INSERT INTO customers (business_id, name) VALUES (?, ?)", [businessId, "Walk-in Customer"]);
    const methods = ["Debit Card", "Cash", "Other"];
    for (let i = 0; i < methods.length; i++) {
      await conn.execute("INSERT INTO payment_methods (business_id, name, display_order) VALUES (?, ?, ?)", [businessId, methods[i], i + 1]);
    }
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    await conn.commit();
    console.log("[MySQL] Reset and Seeding completed.");
  } catch (e) {
    await conn.rollback();
    console.error("[MySQL] Seeding failed:", e.message);
  } finally {
    conn.release();
  }
}
async function ensureSuperAdmin() {
  const [rows] = await pool.execute("SELECT id FROM businesses WHERE name='Phone Management System' LIMIT 1");
  const businesses = rows;
  if (businesses.length === 0) return;
  const businessId = businesses[0].id;
  const [branches] = await pool.execute("SELECT id FROM branches WHERE business_id = ? LIMIT 1", [businessId]);
  const branchList = branches;
  if (branchList.length === 0) return;
  const branchId = branchList[0].id;
  const bcrypt2 = await import("bcryptjs");
  const hash = await bcrypt2.hash("Admin123", 10);
  await pool.execute(
    `INSERT INTO users (business_id, branch_id, name, email, password, password_hash, role, status)
     VALUES (?, ?, 'Super Admin', 'tanveerfixit@gmail.com', '', ?, 'superadmin', 'approved')
     ON DUPLICATE KEY UPDATE role='superadmin', status='approved', password='', password_hash=COALESCE(NULLIF(password_hash, ''), ?), business_id=?, branch_id=?`,
    [businessId, branchId, hash, hash, businessId, branchId]
  );
  await pool.execute(
    `UPDATE users SET role='developer', password=''
     WHERE (email='admin@icover.ie' OR email='support@techinbox.ie') AND role IN ('admin','developer')`,
    []
  );
  console.log("[MySQL] Superadmin and developer roles ensured.");
}
async function logActivity({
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
}) {
  try {
    const cleanType = activity_type && String(activity_type).trim() || "General Activity";
    const cleanDesc = description !== void 0 && description !== null ? String(description).trim() : "";
    const cleanUser = user_name && String(user_name).trim() && String(user_name).trim().toLowerCase() !== "null" ? String(user_name).trim() : null;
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
  } catch (err) {
    console.error("[ActivityLog] Failed to record activity:", err.message);
    if (strict) throw err;
  }
}
var resolveDbHost, businessTzCache, currentHost, activePool, pool, connectionChecked, CURRENT_SCHEMA_VERSION;
var init_mysql = __esm({
  "src/mysql.ts"() {
    init_crypto();
    dotenv2.config();
    try {
      dotenv2.config({ path: path2.resolve(process.cwd(), ".env") });
    } catch {
    }
    resolveDbHost = () => {
      const host = process.env.DB_HOST?.trim();
      if (!host || host.toLowerCase() === "localhost") return "127.0.0.1";
      return host;
    };
    if (process.env.DB_PASS === void 0 && process.env.DB_PASSWORD === void 0) {
      throw new Error("[SECURITY FATAL] DB_PASS or DB_PASSWORD is not set in the .env file. Refusing to start with insecure credentials.");
    }
    businessTzCache = /* @__PURE__ */ new Map();
    currentHost = resolveDbHost();
    activePool = createPoolWithHost(currentHost);
    pool = new Proxy({}, {
      get(_target, prop) {
        const val = activePool[prop];
        return typeof val === "function" ? val.bind(activePool) : val;
      }
    });
    connectionChecked = false;
    CURRENT_SCHEMA_VERSION = "2026_12_SMS_SERVICE_V1";
  }
});

// src/middleware/security.ts
function securityHeadersMiddleware(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  res.removeHeader("X-Powered-By");
  next();
}
function createRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  const MAX_BUCKETS = 5e3;
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (now >= bucket.resetAt) {
        buckets.delete(key);
      }
    }
  }, Math.min(options.windowMs, 6e4));
  if (typeof cleanupInterval.unref === "function") {
    cleanupInterval.unref();
  }
  return (req, res, next) => {
    const rawIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    const clientIp = (typeof rawIp === "string" ? rawIp.split(",")[0].trim() : String(rawIp)).replace(/^::ffff:/, "");
    const key = `${options.keyPrefix || "rl"}:${clientIp}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      if (buckets.size >= MAX_BUCKETS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== void 0) buckets.delete(oldestKey);
      }
      bucket = { count: 1, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    } else {
      bucket.count += 1;
    }
    const remaining = Math.max(0, options.maxRequests - bucket.count);
    res.setHeader("X-RateLimit-Limit", String(options.maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1e3)));
    if (bucket.count > options.maxRequests) {
      res.status(429).json({
        error: options.message || "Too many requests. Please try again later."
      });
      return;
    }
    next();
  };
}
function escapeHtml(input) {
  if (input === null || input === void 0) return "";
  return String(input).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function sanitizeCsvCell(value) {
  if (value === null || value === void 0) return '""';
  let str = String(value).trim();
  if (/^[=+\-@\t\r]/.test(str) && !/^-[0-9]+(\.[0-9]+)?$/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
var init_security = __esm({
  "src/middleware/security.ts"() {
  }
});

// src/services/mailer.ts
import nodemailer from "nodemailer";
function invalidateMailTransporter() {
  cachedTransporter = null;
  cachedKey = "";
}
async function getTransporter() {
  const settings = await queryOne("SELECT * FROM smtp_settings WHERE business_id = 1");
  let user = process.env.SMTP_USER || "noreply@clarelab.com";
  let pass = process.env.SMTP_PASS || "";
  let host = process.env.SMTP_HOST || "smtp.hostinger.com";
  let port = Number(process.env.SMTP_PORT) || 465;
  let secure = process.env.SMTP_SECURE !== "false";
  if (settings && settings.user) {
    user = settings.user;
    if (settings.pass) {
      pass = decryptSecret(settings.pass);
    }
    host = settings.host || "smtp.hostinger.com";
    port = Number(settings.port) || 465;
    secure = settings.secure === 1;
  }
  const currentKey = `${host}:${port}:${user}:${secure}`;
  if (cachedTransporter && cachedKey === currentKey) {
    return cachedTransporter;
  }
  cachedKey = currentKey;
  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: 5e3,
    greetingTimeout: 5e3,
    socketTimeout: 1e4,
    disableFileAccess: true,
    disableUrlAccess: true,
    auth: { user, pass }
  });
  return cachedTransporter;
}
async function getFromAddress() {
  const settings = await queryOne("SELECT * FROM smtp_settings WHERE business_id = 1");
  const name = settings?.from_name || process.env.SMTP_FROM_NAME || "PhoneLab EPOS";
  const email = settings?.from_email || settings?.user || process.env.SMTP_USER || "noreply@clarelab.com";
  return `"${name}" <${email}>`;
}
async function sendMail(to, subject, html) {
  if (!to || typeof to !== "string" || to.length > 254) {
    console.warn("[Mailer] Invalid or oversized recipient email address:", to);
    return;
  }
  const cleanTo = to.trim().replace(/[\r\n\t]/g, "");
  const transporter = await getTransporter();
  const from = await getFromAddress();
  await transporter.sendMail({ from, to: cleanTo, subject, html });
}
async function sendAccountApproved(user) {
  const safeName = escapeHtml(user.name);
  const html = `<div style="${baseStyle}">
    <h2 style="color:#27ae60;">Hi ${safeName}, your account is approved! \u2713</h2>
    <p>An administrator has approved your account. You can now log in to the EPOS system.</p>
  </div>`;
  await sendMail(user.email, "Account Approved \u2713", html);
}
async function sendAccountRejected(user) {
  const safeName = escapeHtml(user.name);
  const html = `<div style="${baseStyle}">
    <h2 style="color:#e74c3c;">Hi ${safeName},</h2>
    <p>Unfortunately, your account registration has been <strong>rejected</strong> by an administrator.</p>
    <p>If you believe this is a mistake, please contact your administrator directly.</p>
  </div>`;
  await sendMail(user.email, "Account Registration Rejected", html);
}
async function sendAccountDeactivated(user) {
  const safeName = escapeHtml(user.name);
  const html = `<div style="${baseStyle}">
    <h2 style="color:#e67e22;">Hi ${safeName},</h2>
    <p>Your EPOS account has been <strong>deactivated</strong> by an administrator.</p>
    <p>Please contact your administrator if you have any questions.</p>
  </div>`;
  await sendMail(user.email, "Account Deactivated", html);
}
async function sendOtpCode(user, otp) {
  const safeName = escapeHtml(user.name);
  const safeOtp = escapeHtml(otp);
  const html = `<div style="${baseStyle}">
    <h2 style="color:#2c3e50;">Password Reset OTP</h2>
    <p>Hi ${safeName},</p>
    <p>Use the following code to reset your password. It expires in <strong>10 minutes</strong>.</p>
    <div style="font-size:36px;font-weight:bold;letter-spacing:12px;text-align:center;padding:24px;background:#fff;border:2px solid #2980b9;border-radius:8px;margin:20px 0;color:#2980b9;">${safeOtp}</div>
    <p style="color:#7f8c8d;font-size:13px;">If you did not request this, please ignore this email.</p>
  </div>`;
  await sendMail(user.email, "Your EPOS Password Reset Code", html);
}
async function sendGeneratedPassword(user, password) {
  const safeName = escapeHtml(user.name);
  const safePass = escapeHtml(password);
  const html = `<div style="${baseStyle}">
    <h2 style="color:#2c3e50;">Your EPOS Account Password</h2>
    <p>Hi ${safeName},</p>
    <p>An administrator has set a new password for your EPOS account:</p>
    <div style="font-size:22px;font-weight:bold;text-align:center;padding:16px;background:#fff;border:2px solid #27ae60;border-radius:8px;margin:20px 0;color:#27ae60;font-family:monospace;">${safePass}</div>
    <p>Please log in and change your password immediately.</p>
    <p style="color:#7f8c8d;font-size:13px;">If you did not expect this email, contact your administrator.</p>
  </div>`;
  await sendMail(user.email, "Your EPOS Account Password", html);
}
async function sendTestEmail(toEmail) {
  const html = `<div style="${baseStyle}">
    <h2 style="color:#2980b9;">\u2713 SMTP Test Successful</h2>
    <p>Your Hostinger SMTP email settings are configured correctly and working.</p>
    <p style="color:#7f8c8d;font-size:13px;">Sent from your EPOS Admin Portal.</p>
  </div>`;
  await sendMail(toEmail, "EPOS SMTP Test Email", html);
}
async function sendInvoiceEmail(to, subject, invoice, company, customNote, branch, thermalSettings) {
  const branchName = branch?.name || invoice?.branch_name || "";
  const branchAddress = branch?.address || invoice?.branch_address || company?.address || "";
  const branchPhone = branch?.phone || invoice?.branch_phone || company?.phone || "";
  const vatNumber = branch?.vat_number || invoice?.branch_vat_number || company?.vat_number || "";
  const isDevEmail = (emailStr) => {
    if (!emailStr) return true;
    const lower = emailStr.toLowerCase().trim();
    return lower === "support@techinbox.ie" || lower === "tanveerfixit@gmail.com";
  };
  let storeEmail = "";
  if (branch?.email && !isDevEmail(branch.email)) {
    storeEmail = branch.email.trim();
  } else if (invoice?.branch_email && !isDevEmail(invoice.branch_email)) {
    storeEmail = invoice.branch_email.trim();
  } else if (company?.email && !isDevEmail(company.email)) {
    storeEmail = company.email.trim();
  }
  const grandTotal = Number(invoice.grand_total) || 0;
  const subtotal = Number(invoice.subtotal) || 0;
  const taxTotal = Number(invoice.tax_total) || 0;
  const discountTotal = Number(invoice.discount_total) || 0;
  const paidAmount = Number(invoice.paid_amount) || (invoice.payments && invoice.payments.length > 0 ? invoice.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) : grandTotal);
  const dueAmount = Math.max(0, Number(invoice.due_amount) || grandTotal - paidAmount);
  const changeDue = Math.max(0, paidAmount - grandTotal);
  const isCreditNote = invoice.type === "credit_note" || String(invoice.invoice_number || "").startsWith("CN-");
  const isPaid = invoice.status === "paid" || dueAmount <= 5e-3;
  const footerText = thermalSettings && (thermalSettings.show_footer === 0 || thermalSettings.show_footer === false) ? "" : thermalSettings?.footer_text && thermalSettings.footer_text.trim() || "Thank you for your business!";
  const itemsHtml = (invoice.items || []).map((item, idx) => `
    <tr style="border-bottom: 1px solid #f1f5f9; background: ${idx % 2 === 0 ? "#ffffff" : "#fafafa"};">
      <td style="padding: 12px 10px; font-size: 13px; color: #111827; vertical-align: top;">
        <div style="font-weight: 600; color: #111827; font-size: 13.5px;">${escapeHtml(item.product_name || "Item")}</div>
        ${item.sku_code ? `<div style="font-size: 11px; color: #6b7280; margin-top: 2px;">SKU: ${escapeHtml(item.sku_code)}</div>` : ""}
        ${item.imei ? `<div style="font-size: 11px; color: #4b5563; font-weight: 500; margin-top: 2px;">IMEI: ${escapeHtml(item.imei)}</div>` : ""}
        ${item.notes ? `<div style="font-size: 11px; color: #6b7280; font-style: italic; margin-top: 2px;">\u21B3 ${escapeHtml(item.notes)}</div>` : ""}
      </td>
      <td style="padding: 12px 6px; font-size: 13px; text-align: center; color: #374151; vertical-align: top; white-space: nowrap;">${Number(item.quantity) || 0}</td>
      <td style="padding: 12px 8px; font-size: 13px; text-align: right; color: #374151; vertical-align: top; white-space: nowrap;">\u20AC${(Number(item.price) || 0).toFixed(2)}</td>
      <td style="padding: 12px 10px; font-size: 13px; text-align: right; font-weight: 700; color: #111827; vertical-align: top; white-space: nowrap;">\u20AC${(Number(item.total) || 0).toFixed(2)}</td>
    </tr>
  `).join("");
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta http-equiv="X-UA-Compatible" content="IE=edge">
      <title>${subject}</title>
      <style>
        body, table, td, p, a, li, blockquote {
          -webkit-text-size-adjust: 100%;
          -ms-text-size-adjust: 100%;
        }
        table, td {
          mso-table-lspace: 0pt;
          mso-table-rspace: 0pt;
        }
        a {
          color: #374151 !important;
          text-decoration: none !important;
        }
        a[x-apple-data-detectors] {
          color: inherit !important;
          text-decoration: none !important;
          font-size: inherit !important;
          font-family: inherit !important;
          font-weight: inherit !important;
          line-height: inherit !important;
        }
        @media only screen and (max-width: 600px) {
          .email-container {
            width: 100% !important;
            max-width: 100% !important;
            border-radius: 0 !important;
            border-left: none !important;
            border-right: none !important;
          }
          .mobile-padding {
            padding: 16px 12px !important;
          }
          .mobile-stack {
            display: block !important;
            width: 100% !important;
            box-sizing: border-box !important;
            text-align: left !important;
          }
          .mobile-right-align {
            text-align: left !important;
            margin-top: 12px !important;
          }
          .totals-table {
            width: 100% !important;
          }
          .hide-mobile {
            display: none !important;
          }
          .item-table th, .item-table td {
            padding: 10px 6px !important;
            font-size: 12px !important;
          }
        }
      </style>
    </head>
    <body style="margin: 0; padding: 20px 0; background-color: #f4f5f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #111827;">
      <center style="width: 100%; table-layout: fixed; background-color: #f4f5f7;">
        <div class="email-container" style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; text-align: left;">
          
          <!-- 1. Header (Clean Light Store & Branch Presentation) -->
          <div style="background: #ffffff; padding: 26px 24px 20px 24px; text-align: center; border-bottom: 1px solid #f1f5f9;">
            <div style="font-size: 22px; font-weight: 800; letter-spacing: 0.3px; color: #111827;">
              ${company?.name || "EPOS"}
            </div>
            ${branchName ? `
              <div style="font-size: 14px; font-weight: 600; color: #4b5563; margin-top: 4px;">
                ${branchName}
              </div>
            ` : ""}
            <div style="margin-top: 6px; font-size: 12.5px; color: #6b7280; line-height: 1.45;">
              ${branchAddress ? `<div>${branchAddress}</div>` : ""}
              <div style="margin-top: 3px;">
                ${branchPhone ? `<span style="color: #6b7280;">Tel: ${branchPhone}</span>` : ""}
                ${branchPhone && storeEmail ? ` <span style="color: #d1d5db;">\u2022</span> ` : ""}
                ${storeEmail ? `<span style="color: #4b5563; font-weight: 500;">${storeEmail}</span>` : ""}
                ${vatNumber ? `${branchPhone || storeEmail ? ` <span style="color: #d1d5db;">\u2022</span> ` : ""}<span style="color: #4b5563; font-weight: 500;">VAT No: ${vatNumber}</span>` : ""}
              </div>
            </div>
          </div>

          <!-- 2. Invoice & Customer Meta Section (Clean Light Cards) -->
          <div class="mobile-padding" style="padding: 18px 24px; background: #f9fafb; border-bottom: 1px solid #e5e7eb;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
              <tr>
                <td class="mobile-stack" style="vertical-align: top; width: 55%;">
                  <div style="font-size: 11px; text-transform: uppercase; color: #6b7280; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 3px;">
                    Billed To
                  </div>
                  <div style="font-size: 15px; font-weight: 700; color: #111827;">
                    ${invoice.customer?.name || invoice.customer_name || "Walk-in Customer"}
                  </div>
                  ${invoice.customer?.phone || invoice.customer_phone ? `
                    <div style="font-size: 12.5px; color: #4b5563; margin-top: 2px;">
                      Tel: ${invoice.customer?.phone || invoice.customer_phone}
                    </div>
                  ` : ""}
                  ${invoice.customer?.email || invoice.customer_email ? `
                    <div style="font-size: 12.5px; color: #4b5563; margin-top: 1px;">
                      ${invoice.customer?.email || invoice.customer_email}
                    </div>
                  ` : ""}
                </td>
                <td class="mobile-stack mobile-right-align" style="vertical-align: top; width: 45%; text-align: right;">
                  <div style="font-size: 15px; font-weight: 800; color: #111827; letter-spacing: 0.2px;">
                    ${isCreditNote ? "Credit Note" : "Invoice"} #${invoice.invoice_number}
                  </div>
                  ${invoice.parent_invoice_number ? `
                    <div style="font-size: 12px; color: #4b5563; margin-top: 2px;">
                      Original Invoice: <strong>#${invoice.parent_invoice_number}</strong>
                    </div>
                  ` : ""}
                  <div style="font-size: 12.5px; color: #6b7280; margin-top: 2px;">
                    Date: ${new Date(invoice.created_at || Date.now()).toLocaleDateString("en-IE", { day: "2-digit", month: "2-digit", year: "numeric" })}
                  </div>
                  <div style="margin-top: 6px;">
                    <span style="display: inline-block; padding: 3px 10px; border-radius: 4px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; ${isCreditNote ? "background: #f5f3ff; color: #6d28d9; border: 1px solid #ddd6fe;" : isPaid ? "background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;" : "background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa;"}">
                      ${isCreditNote ? "CREDIT NOTE \u2713" : isPaid ? "PAID \u2713" : "BALANCE DUE"}
                    </span>
                  </div>
                </td>
              </tr>
            </table>
          </div>

          <!-- 3. Optional Custom Message -->
          ${customNote ? `
            <div style="margin: 16px 24px 0 24px; padding: 12px 16px; background: #f8fafc; border-left: 3px solid #64748b; border-radius: 4px; font-size: 13px; color: #334155; line-height: 1.45;">
              ${escapeHtml(customNote).replace(/\n/g, "<br/>")}
            </div>
          ` : ""}

          <!-- 4. Items Table (Clean Minimal Table) -->
          <div class="mobile-padding" style="padding: 20px 24px;">
            <table class="item-table" role="presentation" border="0" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden;">
              <thead>
                <tr style="background: #f9fafb; border-bottom: 1px solid #e5e7eb;">
                  <th style="padding: 10px 10px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6b7280; letter-spacing: 0.5px;">Item</th>
                  <th style="padding: 10px 6px; text-align: center; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6b7280; width: 45px; letter-spacing: 0.5px;">Qty</th>
                  <th style="padding: 10px 8px; text-align: right; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6b7280; width: 80px; letter-spacing: 0.5px;">Price</th>
                  <th style="padding: 10px 10px; text-align: right; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6b7280; width: 85px; letter-spacing: 0.5px;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>

            <!-- 5. Totals & Tax Summary Breakdown -->
            <div style="margin-top: 16px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td class="hide-mobile" style="width: 40%; vertical-align: top; padding-right: 12px;">
                    ${invoice.payments && invoice.payments.length > 0 ? `
                      <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: #6b7280; margin-bottom: 6px;">
                        Payment Summary
                      </div>
                      ${invoice.payments.map((p) => `
                        <div style="font-size: 12px; color: #4b5563; margin-bottom: 3px;">
                          \u2022 ${p.method ? p.method.charAt(0).toUpperCase() + p.method.slice(1) : "Payment"}: <strong>\u20AC${(Number(p.amount) || 0).toFixed(2)}</strong>
                        </div>
                      `).join("")}
                    ` : ""}
                  </td>
                  <td class="mobile-stack" style="width: 60%; vertical-align: top;">
                    <table class="totals-table" role="presentation" border="0" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse; font-size: 13px;">
                      <tr>
                        <td style="padding: 4px 0; color: #6b7280;">Subtotal:</td>
                        <td style="padding: 4px 0; text-align: right; font-weight: 600; color: #111827;">\u20AC${subtotal.toFixed(2)}</td>
                      </tr>
                      ${discountTotal > 0 ? `
                        <tr>
                          <td style="padding: 4px 0; color: #16a34a;">Discount:</td>
                          <td style="padding: 4px 0; text-align: right; font-weight: 600; color: #16a34a;">-\u20AC${discountTotal.toFixed(2)}</td>
                        </tr>
                      ` : ""}
                      ${taxTotal > 0 ? `
                        <tr>
                          <td style="padding: 4px 0; color: #6b7280;">VAT Included:</td>
                          <td style="padding: 4px 0; text-align: right; font-weight: 600; color: #111827;">\u20AC${taxTotal.toFixed(2)}</td>
                        </tr>
                      ` : ""}
                      <tr style="border-top: 1.5px solid #111827; font-size: 15px; font-weight: 800;">
                        <td style="padding: 8px 0; color: #111827;">${isCreditNote ? "Credit Note Total:" : "Grand Total:"}</td>
                        <td style="padding: 8px 0; text-align: right; color: #111827;">\u20AC${grandTotal.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; color: #6b7280;">${isCreditNote ? "Store Credit Issued:" : "Amount Paid:"}</td>
                        <td style="padding: 4px 0; text-align: right; font-weight: 600; color: #16a34a;">\u20AC${paidAmount.toFixed(2)}</td>
                      </tr>
                      ${changeDue > 5e-3 ? `
                        <tr>
                          <td style="padding: 4px 0; color: #6b7280;">Change Returned:</td>
                          <td style="padding: 4px 0; text-align: right; font-weight: 600; color: #111827;">\u20AC${changeDue.toFixed(2)}</td>
                        </tr>
                      ` : ""}
                      ${dueAmount > 5e-3 ? `
                        <tr style="border-top: 1px dashed #f87171;">
                          <td style="padding: 6px 0; color: #dc2626; font-weight: 700;">Balance Due:</td>
                          <td style="padding: 6px 0; text-align: right; font-weight: 700; color: #dc2626;">\u20AC${dueAmount.toFixed(2)}</td>
                        </tr>
                      ` : ""}
                    </table>
                  </td>
                </tr>
              </table>
            </div>
          </div>

          <!-- 6. Footer (Clean Light Footer) -->
          <div style="background: #f9fafb; border-top: 1px solid #e5e7eb; padding: 18px 24px; text-align: center; font-size: 12px; color: #6b7280; line-height: 1.5;">
            ${footerText ? `
              <div style="font-weight: 600; color: #111827; margin-bottom: 4px; font-size: 12.5px; white-space: pre-line;">
                ${footerText.replace(/\r?\n/g, "<br/>")}
              </div>
            ` : ""}
            ${branchName ? `<div>${company?.name || "EPOS"} \u2014 ${branchName}</div>` : ""}
            ${storeEmail ? `
              <div style="margin-top: 4px; color: #6b7280;">
                Questions? Contact us at <span style="color: #374151; font-weight: 500;">${storeEmail}</span>
              </div>
            ` : ""}
          </div>

        </div>
      </center>
    </body>
    </html>
  `;
  await sendMail(to, subject, html);
}
var cachedTransporter, cachedKey, baseStyle;
var init_mailer = __esm({
  "src/services/mailer.ts"() {
    init_mysql();
    init_crypto();
    init_security();
    cachedTransporter = null;
    cachedKey = "";
    baseStyle = `font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#f9fafb;padding:32px;border-radius:8px;`;
  }
});

// src/validators/schemas.ts
import { z as z2 } from "zod";
var importProductsItemSchema, importProductsPayloadSchema, updateProductSchema, refundInvoiceSchema, sendInvoiceEmailSchema, adminUpdateUserSchema, smtpUpdateSchema;
var init_schemas = __esm({
  "src/validators/schemas.ts"() {
    importProductsItemSchema = z2.object({
      product_name: z2.string().trim().min(1, "Product name is required"),
      category_name: z2.string().trim().optional().nullable(),
      manufacturer_name: z2.string().trim().optional().nullable(),
      product_type: z2.string().trim().optional().nullable(),
      allow_overselling: z2.union([z2.string(), z2.boolean(), z2.number()]).optional().nullable(),
      sku: z2.string().trim().optional().default(""),
      cost_price: z2.union([z2.number(), z2.string()]).optional().default(0),
      selling_price: z2.union([z2.number(), z2.string()]).optional().default(0),
      current_inventory: z2.union([z2.number(), z2.string()]).optional().default(0)
    });
    importProductsPayloadSchema = z2.object({
      products: z2.array(importProductsItemSchema).min(1, "At least one product is required")
    });
    updateProductSchema = z2.object({
      product_name: z2.string().trim().optional(),
      category_id: z2.union([z2.number(), z2.string().transform(Number)]).nullable().optional(),
      manufacturer_id: z2.union([z2.number(), z2.string().transform(Number)]).nullable().optional(),
      supplier_id: z2.union([z2.number(), z2.string().transform(Number)]).nullable().optional(),
      sku_code: z2.string().trim().nullable().optional(),
      barcode: z2.string().trim().nullable().optional(),
      selling_price: z2.union([z2.number(), z2.string().transform(Number)]).optional(),
      cost_price: z2.union([z2.number(), z2.string().transform(Number)]).optional(),
      product_type: z2.string().trim().optional(),
      cascade_device_price: z2.boolean().optional(),
      exclude_custom_priced_devices: z2.boolean().optional()
    });
    refundInvoiceSchema = z2.object({
      method: z2.string().trim().optional().default("Cash"),
      restock: z2.boolean().optional().default(true),
      is_full_refund: z2.boolean().optional(),
      notes: z2.string().optional().nullable(),
      customer_id: z2.union([z2.number(), z2.string().transform(Number)]).optional().nullable(),
      items: z2.array(
        z2.object({
          item_id: z2.union([z2.number(), z2.string().transform(Number)]),
          quantity: z2.union([z2.number(), z2.string().transform(Number)])
        })
      ).optional()
    });
    sendInvoiceEmailSchema = z2.object({
      email: z2.string().trim().email("A valid email address is required"),
      subject: z2.string().trim().max(255).optional(),
      message: z2.string().max(5e3).optional()
    });
    adminUpdateUserSchema = z2.object({
      name: z2.string().trim().min(1, "Name is required"),
      email: z2.string().trim().email("Invalid email address").optional().or(z2.literal("")),
      branch_id: z2.union([z2.number(), z2.string().transform(Number)]).nullable().optional(),
      role: z2.enum(["admin", "staff", "superadmin", "developer"]).optional().default("staff"),
      password: z2.string().optional().nullable()
    });
    smtpUpdateSchema = z2.object({
      host: z2.string().trim().min(1, "SMTP host is required"),
      port: z2.coerce.number().int().positive().max(65535).default(465),
      secure: z2.union([z2.boolean(), z2.number()]).optional().default(true),
      user: z2.string().trim().min(1, "SMTP user is required"),
      pass: z2.string().optional().nullable(),
      from_name: z2.string().trim().optional().default("PhoneLab EPOS"),
      from_email: z2.string().trim().email("Invalid sender email").optional().or(z2.literal(""))
    });
  }
});

// src/routes/auth.ts
var auth_exports = {};
__export(auth_exports, {
  adminRouter: () => adminRouter,
  default: () => auth_default,
  invalidateUserAuthCache: () => invalidateUserAuthCache,
  requireAdminAsync: () => requireAdminAsync,
  requireAuth: () => requireAuth,
  requireAuthAsync: () => requireAuthAsync,
  revokeSessionToken: () => revokeSessionToken,
  revokedTokens: () => revokedTokens,
  userPasswordResets: () => userPasswordResets
});
import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto3 from "crypto";
import jwt from "jsonwebtoken";
import { z as z3 } from "zod";
function revokeSessionToken(token) {
  revokedTokens.add(token);
  try {
    const decoded = jwt.decode(token);
    const expiresAt = decoded?.exp ? decoded.exp * 1e3 : Date.now() + 12 * 60 * 60 * 1e3;
    revokedTokenExpiries.set(token, expiresAt);
  } catch {
    revokedTokenExpiries.set(token, Date.now() + 12 * 60 * 60 * 1e3);
  }
}
function verifyToken(token) {
  if (!token) return null;
  if (revokedTokens.has(token)) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const userId = decoded.userId || decoded.id;
    const resetTime = userId ? userPasswordResets.get(userId) : void 0;
    if (resetTime && decoded.iat < resetTime) return null;
    return { ...decoded, userId };
  } catch {
    return null;
  }
}
function invalidateUserAuthCache(userId) {
  if (userId) {
    authUserCache.delete(userId);
  } else {
    authUserCache.clear();
  }
}
function setCachedAuthUser(userId, user) {
  if (authUserCache.size >= MAX_AUTH_CACHE_SIZE) {
    const oldestKey = authUserCache.keys().next().value;
    if (oldestKey !== void 0) authUserCache.delete(oldestKey);
  }
  authUserCache.set(userId, { user, expiresAt: Date.now() + 45e3 });
}
function requireAuth(req, res, next) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });
  req._sessionToken = token;
  req.userId = decoded.userId;
  next();
}
async function requireAuthAsync(req, res, next) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });
  try {
    const cached = authUserCache.get(decoded.userId);
    let user;
    if (cached && Date.now() < cached.expiresAt) {
      user = cached.user;
    } else {
      user = await queryOne("SELECT * FROM users WHERE id=?", [decoded.userId]);
      if (!user) return res.status(401).json({ error: "User not found" });
      setCachedAuthUser(decoded.userId, user);
    }
    if (user?.business_id) {
      syncBusinessTimezone(user.business_id).catch(() => {
      });
    }
    req._sessionToken = token;
    req.userId = decoded.userId;
    req.user = user;
    next();
  } catch (e) {
    console.error("[Auth] requireAuthAsync error:", e.message);
    res.status(500).json({ error: "Internal server authentication error" });
  }
}
async function requireAdminAsync(req, res, next) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: "Unauthorized" });
  try {
    const user = req.user || await queryOne("SELECT * FROM users WHERE id=?", [decoded.userId]);
    if (!user || user.role === "staff" || !["tanveerfixit@gmail.com", "support@techinbox.ie"].includes(user.email)) {
      return res.status(403).json({ error: "Admin access required. Only Super Admin has access." });
    }
    req._sessionToken = token;
    req.userId = decoded.userId;
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}
function slugify(text) {
  return text.toString().toLowerCase().trim().replace(/\s+/g, "-").replace(/[^\w-]+/g, "").replace(/--+/g, "-");
}
var JWT_SECRET, authRateLimiter, otpRateLimiter, otpFailedAttempts, revokedTokens, revokedTokenExpiries, userPasswordResets, _cleanup, MAX_AUTH_CACHE_SIZE, authUserCache, router, signupSchema, loginSchema, resetPasswordSchema, adminRouter, getAnnouncementsPath, readAnnouncementsFile, writeAnnouncementsFile, auth_default;
var init_auth = __esm({
  "src/routes/auth.ts"() {
    init_mysql();
    init_crypto();
    init_mailer();
    init_env();
    init_security();
    init_schemas();
    JWT_SECRET = env.RESOLVED_JWT_SECRET;
    authRateLimiter = createRateLimiter({
      windowMs: 15 * 60 * 1e3,
      maxRequests: 30,
      keyPrefix: "auth_login",
      message: "Too many authentication attempts. Please wait a few minutes and try again."
    });
    otpRateLimiter = createRateLimiter({
      windowMs: 10 * 60 * 1e3,
      maxRequests: 10,
      keyPrefix: "auth_otp",
      message: "Too many OTP requests or verification attempts. Please wait before trying again."
    });
    otpFailedAttempts = /* @__PURE__ */ new Map();
    revokedTokens = /* @__PURE__ */ new Set();
    revokedTokenExpiries = /* @__PURE__ */ new Map();
    userPasswordResets = /* @__PURE__ */ new Map();
    _cleanup = setInterval(() => {
      const now = Date.now();
      for (const [token, exp] of revokedTokenExpiries.entries()) {
        if (now >= exp) {
          revokedTokenExpiries.delete(token);
          revokedTokens.delete(token);
        }
      }
    }, 60 * 60 * 1e3);
    if (typeof _cleanup.unref === "function") _cleanup.unref();
    MAX_AUTH_CACHE_SIZE = 500;
    authUserCache = /* @__PURE__ */ new Map();
    router = Router();
    signupSchema = z3.object({
      name: z3.string().min(2, "Business Name is required"),
      email: z3.string().email("Invalid email address"),
      address: z3.string().min(2, "Address is required"),
      contact: z3.string().min(3, "Contact number is required"),
      password: z3.string().min(6, "Password must be at least 6 characters")
    });
    router.post("/signup", authRateLimiter, async (req, res, next) => {
      try {
        const data = signupSchema.parse(req.body);
        const { name, email, address, contact, password } = data;
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          const existing = await queryOne("SELECT id FROM users WHERE email=?", [email]);
          if (existing) {
            conn.release();
            return res.status(409).json({ error: "An account with this email already exists" });
          }
          const password_hash = await bcrypt.hash(password, 10);
          let slug = slugify(name);
          const [existingSlug] = await conn.execute("SELECT id FROM businesses WHERE slug = ?", [slug]);
          if (existingSlug.length > 0) {
            slug = `${slug}-${Math.floor(1e3 + Math.random() * 9e3)}`;
          }
          const [biz] = await conn.execute(
            "INSERT INTO businesses (name, slug, email, phone, address, status) VALUES (?, ?, ?, ?, ?, ?)",
            [name, slug, email, contact, address, "active"]
          );
          const businessId = biz.insertId;
          const [br] = await conn.execute(
            "INSERT INTO branches (business_id, name, phone, address, status) VALUES (?, ?, ?, ?, ?)",
            [businessId, name, contact, address, "active"]
          );
          const branchId = br.insertId;
          const [userResult] = await conn.execute(
            "INSERT INTO users (business_id, branch_id, name, email, password_hash, role, status) VALUES (?, ?, ?, ?, ?, 'staff', 'active')",
            [businessId, branchId, `${name} User`, email, password_hash]
          );
          const userId = userResult.insertId;
          await conn.execute("INSERT INTO settings (business_id) VALUES (?)", [businessId]);
          const methods = ["Cash", "Card", "Other"];
          for (let i = 0; i < methods.length; i++) {
            await conn.execute("INSERT INTO payment_methods (business_id, name, display_order) VALUES (?, ?, ?)", [businessId, methods[i], i + 1]);
          }
          await conn.commit();
          conn.release();
          const token = jwt.sign(
            { userId, email, role: "staff", business_id: businessId, branch_id: branchId },
            JWT_SECRET,
            { expiresIn: "7d" }
          );
          return res.json({
            success: true,
            message: "Business registered successfully!",
            token,
            user: {
              id: userId,
              name: `${name} User`,
              email,
              role: "staff",
              business_id: businessId,
              business_name: name,
              branch_id: branchId,
              branch_name: name,
              branch_slug: slug
            }
          });
        } catch (e) {
          await conn.rollback();
          conn.release();
          throw e;
        }
      } catch (e) {
        next(e);
      }
    });
    loginSchema = z3.object({
      email: z3.string().email("Invalid email address"),
      password: z3.string().min(1, "Password is required")
    });
    router.post("/login", authRateLimiter, async (req, res, next) => {
      try {
        const data = loginSchema.parse(req.body);
        const { email, password } = data;
        const user = await queryOne("SELECT * FROM users WHERE email=? AND deleted_at IS NULL", [email]);
        if (!user) return res.status(401).json({ error: "Invalid email or password" });
        if (user.role !== "developer") {
          const business2 = await queryOne("SELECT status FROM businesses WHERE id=?", [user.business_id]);
          if (business2 && business2.status !== "active") {
            return res.status(403).json({ error: "Your business account is pending developer approval or has been deactivated." });
          }
          if (user.role !== "superadmin" && user.role !== "admin") {
            const settings = await queryOne("SELECT allow_signin FROM settings WHERE business_id=?", [user.business_id]);
            if (settings && settings.allow_signin === 0) {
              return res.status(403).json({ error: "Sign-in is currently disabled. Contact your administrator." });
            }
          }
        }
        if (user.status === "pending") return res.status(403).json({ error: "Your account is pending admin approval." });
        if (user.status === "rejected") return res.status(403).json({ error: "Your account registration was rejected." });
        if (user.status === "inactive") return res.status(403).json({ error: "Your account has been deactivated." });
        if (!user.password_hash || user.password_hash.trim() === "") {
          if (user.password && user.password === password) {
            const hash = await bcrypt.hash(password, 10);
            await execute("UPDATE users SET password_hash=?, password='', last_generated_password=NULL WHERE id=?", [hash, user.id]);
            user.password_hash = hash;
          } else {
            return res.status(401).json({ error: "Invalid email or password" });
          }
        }
        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
          const rawIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";
          const ipAddress = (typeof rawIp === "string" ? rawIp.split(",")[0].trim() : String(rawIp)).replace(/^::ffff:/, "");
          await logActivity({
            business_id: user.business_id,
            branch_id: user.branch_id,
            user_id: user.id,
            user_name: user.name,
            activity_type: "User Login Failed",
            description: `Failed login attempt for ${user.email} from IP ${ipAddress || "127.0.0.1"}`,
            ip_address: ipAddress || "127.0.0.1",
            user_agent: req.headers["user-agent"] || null
          });
          return res.status(401).json({ error: "Invalid email or password" });
        }
        const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "12h" });
        await execute("UPDATE users SET last_login=NOW() WHERE id=?", [user.id]);
        const branch = await queryOne("SELECT * FROM branches WHERE id=?", [user.branch_id]);
        const business = await queryOne("SELECT name FROM businesses WHERE id=?", [user.business_id]);
        try {
          const rawIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";
          const ipAddress = (typeof rawIp === "string" ? rawIp.split(",")[0].trim() : String(rawIp)).replace(/^::ffff:/, "");
          const userAgent = req.headers["user-agent"] || "";
          const parseDevice = (ua) => {
            let os = "Unknown OS";
            if (ua.includes("Windows")) os = "Windows";
            else if (ua.includes("Macintosh") || ua.includes("Mac OS")) os = "macOS";
            else if (ua.includes("iPhone")) os = "iOS";
            else if (ua.includes("iPad")) os = "iPadOS";
            else if (ua.includes("Android")) os = "Android";
            else if (ua.includes("Linux")) os = "Linux";
            let browser = "Browser";
            if (ua.includes("Edg/")) browser = "Edge";
            else if (ua.includes("Chrome")) browser = "Chrome";
            else if (ua.includes("Safari")) browser = "Safari";
            else if (ua.includes("Firefox")) browser = "Firefox";
            return `${browser} on ${os}`;
          };
          const deviceSummary = parseDevice(userAgent);
          const loginDescription = `Logged in from IP ${ipAddress || "127.0.0.1"} (${deviceSummary})`;
          await logActivity({
            business_id: user.business_id,
            branch_id: user.branch_id,
            user_id: user.id,
            user_name: user.name,
            activity_type: "User Login",
            description: loginDescription,
            ip_address: ipAddress || "127.0.0.1",
            user_agent: userAgent
          });
        } catch (logErr) {
          console.error("[Auth] Failed to log user login activity:", logErr.message);
        }
        res.json({
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status,
            branch_id: user.branch_id,
            branch_name: branch?.name,
            business_id: user.business_id,
            business_name: business?.name
          }
        });
      } catch (e) {
        next(e);
      }
    });
    router.get("/branches-lookup", async (req, res, next) => {
      const { email } = req.query;
      if (!email) return res.status(400).json({ error: "Business email required" });
      try {
        const business = await queryOne("SELECT id FROM businesses WHERE email=?", [email]);
        if (!business) return res.status(404).json({ error: "No business found with this email" });
        const branches = await query("SELECT id, name FROM branches WHERE business_id=? AND deleted_at IS NULL", [business.id]);
        res.json(branches);
      } catch (e) {
        next(e);
      }
    });
    router.post("/logout", (req, res, _next) => {
      const token = req.headers["authorization"]?.replace("Bearer ", "");
      if (token) revokeSessionToken(token);
      if (req.userId) invalidateUserAuthCache(req.userId);
      res.json({ success: true });
    });
    router.get("/me", requireAuthAsync, async (req, res, next) => {
      try {
        const user = await queryOne(`
      SELECT u.*, b.name as branch_name, biz.name as business_name 
      FROM users u LEFT JOIN branches b ON u.branch_id=b.id 
      LEFT JOIN businesses biz ON u.business_id=biz.id WHERE u.id=?
    `, [req.userId]);
        if (!user) return res.status(404).json({ error: "User not found" });
        const { password, password_hash, reset_token, otp_code, ...safeUser } = user;
        res.json(safeUser);
      } catch (e) {
        next(e);
      }
    });
    router.post("/forgot-password", otpRateLimiter, async (req, res, _next) => {
      res.json({ success: true, message: "If this email exists, an OTP code has been sent." });
      try {
        const emailInput = typeof req.body?.email === "string" ? req.body.email.trim() : "";
        if (!emailInput) return;
        const user = await queryOne("SELECT * FROM users WHERE email=?", [emailInput]);
        if (!user) return;
        const otp = String(crypto3.randomInt(1e5, 1e6));
        const expires = new Date(Date.now() + 2 * 60 * 1e3).toISOString().slice(0, 19).replace("T", " ");
        otpFailedAttempts.delete(emailInput.toLowerCase());
        await execute("UPDATE users SET otp_code=?,otp_expires=? WHERE id=?", [otp, expires, user.id]);
        try {
          await sendOtpCode({ name: user.name, email: user.email }, otp);
        } catch {
        }
      } catch {
      }
    });
    router.post("/verify-otp", otpRateLimiter, async (req, res, next) => {
      const { email, otp } = req.body;
      if (!email || !otp) return res.status(400).json({ error: "Email and OTP required" });
      const normalizedEmail = String(email).trim().toLowerCase();
      try {
        const user = await queryOne("SELECT * FROM users WHERE email=? AND otp_code=?", [String(email).trim(), String(otp).trim()]);
        if (!user) {
          const fails = (otpFailedAttempts.get(normalizedEmail) || 0) + 1;
          otpFailedAttempts.set(normalizedEmail, fails);
          if (fails >= 5) {
            otpFailedAttempts.delete(normalizedEmail);
            await execute("UPDATE users SET otp_code=NULL, otp_expires=NULL WHERE email=?", [String(email).trim()]);
            return res.status(400).json({ error: "Too many invalid attempts. OTP invalidated; please request a new code." });
          }
          return res.status(400).json({ error: "Invalid OTP code" });
        }
        const expiry = new Date(user.otp_expires).getTime();
        if (isNaN(expiry) || expiry < Date.now()) {
          return res.status(400).json({ error: "OTP has expired. Please request a new one." });
        }
        otpFailedAttempts.delete(normalizedEmail);
        const reset_token = crypto3.randomUUID();
        const tokenExpires = new Date(Date.now() + 30 * 60 * 1e3).toISOString().slice(0, 19).replace("T", " ");
        await execute(
          "UPDATE users SET otp_code=NULL,otp_expires=NULL,reset_token=?,reset_token_expires=? WHERE id=?",
          [reset_token, tokenExpires, user.id]
        );
        res.json({ success: true, reset_token });
      } catch (e) {
        next(e);
      }
    });
    resetPasswordSchema = z3.object({
      token: z3.string().min(1, "Token is required"),
      password: z3.string().min(8, "Password must be at least 8 characters")
    });
    router.post("/reset-password", authRateLimiter, async (req, res, next) => {
      try {
        const data = resetPasswordSchema.parse(req.body);
        const { token, password } = data;
        const user = await queryOne("SELECT * FROM users WHERE reset_token=?", [token]);
        if (!user) return res.status(400).json({ error: "Invalid or expired reset link" });
        if (new Date(user.reset_token_expires) < /* @__PURE__ */ new Date()) {
          return res.status(400).json({ error: "Reset link has expired. Please request a new one." });
        }
        const password_hash = await bcrypt.hash(password, 10);
        userPasswordResets.set(user.id, Date.now() / 1e3);
        invalidateUserAuthCache(user.id);
        await execute(
          "UPDATE users SET password_hash=?,password='',reset_token=NULL,reset_token_expires=NULL WHERE id=?",
          [password_hash, user.id]
        );
        res.json({ success: true, message: "Password updated. You can now log in." });
      } catch (e) {
        next(e);
      }
    });
    adminRouter = Router();
    adminRouter.get("/users", requireAdminAsync, async (req, res, next) => {
      try {
        const isMaster = ["developer", "superadmin"].includes(req.user.role);
        const sql = isMaster ? `SELECT u.id,u.name,u.email,u.role,u.status,u.last_login,u.created_at,u.business_id,b.name as branch_name,b.id as branch_id
         FROM users u LEFT JOIN branches b ON u.branch_id=b.id
         WHERE u.deleted_at IS NULL ORDER BY u.created_at DESC` : `SELECT u.id,u.name,u.email,u.role,u.status,u.last_login,u.created_at,u.business_id,b.name as branch_name,b.id as branch_id
         FROM users u LEFT JOIN branches b ON u.branch_id=b.id
         WHERE u.business_id=? AND u.deleted_at IS NULL ORDER BY u.created_at DESC`;
        const params = isMaster ? [] : [req.user.business_id];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/users/:id/status", requireAdminAsync, async (req, res, next) => {
      const { status } = req.body;
      if (!["approved", "rejected", "inactive", "pending"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      try {
        const isMaster = ["developer", "superadmin"].includes(req.user.role);
        const user = isMaster ? await queryOne("SELECT * FROM users WHERE id=? AND deleted_at IS NULL", [req.params.id]) : await queryOne("SELECT * FROM users WHERE id=? AND business_id=? AND deleted_at IS NULL", [req.params.id, req.user.business_id]);
        if (!user) return res.status(404).json({ error: "User not found or access denied" });
        if (["support@techinbox.ie", "tanveerfixit@gmail.com"].includes(user.email) && status !== "approved") {
          return res.status(400).json({ error: "Master admin accounts cannot be deactivated" });
        }
        await execute("UPDATE users SET status=? WHERE id=?", [status, req.params.id]);
        invalidateUserAuthCache(Number(req.params.id));
        try {
          if (status === "approved") await sendAccountApproved({ name: user.name, email: user.email });
          else if (status === "rejected") await sendAccountRejected({ name: user.name, email: user.email });
          else if (status === "inactive") await sendAccountDeactivated({ name: user.name, email: user.email });
        } catch {
        }
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/users/:id", requireAdminAsync, async (req, res, next) => {
      try {
        const { name, email, branch_id, role, password } = adminUpdateUserSchema.parse(req.body);
        const isMaster = ["developer", "superadmin"].includes(req.user.role);
        const existing = isMaster ? await queryOne("SELECT id, email FROM users WHERE id=? AND deleted_at IS NULL", [req.params.id]) : await queryOne("SELECT id, email FROM users WHERE id=? AND business_id=? AND deleted_at IS NULL", [req.params.id, req.user.business_id]);
        if (!existing) return res.status(404).json({ error: "User not found or access denied" });
        if (email && email.trim() !== "" && email.trim() !== existing.email) {
          const emailCheck = await queryOne("SELECT id FROM users WHERE email=? AND id!=? AND deleted_at IS NULL", [email.trim(), req.params.id]);
          if (emailCheck) {
            return res.status(400).json({ error: "This email address is already in use by another account" });
          }
        }
        const updatedEmail = email && email.trim() !== "" ? email.trim() : existing.email;
        if (password && password.trim() !== "") {
          const password_hash = await bcrypt.hash(password.trim(), 10);
          await execute(
            "UPDATE users SET name=?,email=?,branch_id=?,role=?,password='',password_hash=? WHERE id=?",
            [name, updatedEmail, branch_id, role, password_hash, req.params.id]
          );
        } else {
          await execute(
            "UPDATE users SET name=?,email=?,branch_id=?,role=? WHERE id=?",
            [name, updatedEmail, branch_id, role, req.params.id]
          );
        }
        invalidateUserAuthCache(Number(req.params.id));
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.delete("/users/:id", requireAdminAsync, async (req, res, next) => {
      try {
        const isMaster = ["developer", "superadmin"].includes(req.user.role);
        const sql = isMaster ? "UPDATE users SET deleted_at=NOW() WHERE id=?" : "UPDATE users SET deleted_at=NOW() WHERE id=? AND business_id=?";
        const params = isMaster ? [req.params.id] : [req.params.id, req.user.business_id];
        const r = await execute(sql, params);
        if (r.affectedRows === 0) return res.status(404).json({ error: "User not found or access denied" });
        invalidateUserAuthCache(Number(req.params.id));
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.post("/users/:id/reset-password", requireAdminAsync, async (req, res, next) => {
      try {
        const user = await queryOne(
          "SELECT * FROM users WHERE id=? AND business_id=?",
          [req.params.id, req.user.business_id]
        );
        if (!user) return res.status(404).json({ error: "User not found or access denied" });
        const newPass = crypto3.randomBytes(6).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 10) + "!";
        const hash = await bcrypt.hash(newPass, 10);
        await execute(
          "UPDATE users SET password='',password_hash=?,last_generated_password=NULL WHERE id=?",
          [hash, user.id]
        );
        try {
          await sendGeneratedPassword({ name: user.name, email: user.email }, newPass);
        } catch {
        }
        res.json({ success: true, message: `Password reset and emailed to ${user.email}` });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.post("/users/:id/resend-password", requireAdminAsync, async (req, res, next) => {
      try {
        const user = await queryOne(
          "SELECT * FROM users WHERE id=? AND business_id=?",
          [req.params.id, req.user.business_id]
        );
        if (!user) return res.status(404).json({ error: "User not found or access denied" });
        const newPass = crypto3.randomBytes(6).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 10) + "!";
        const hash = await bcrypt.hash(newPass, 10);
        await execute(
          "UPDATE users SET password='',password_hash=?,last_generated_password=NULL WHERE id=?",
          [hash, user.id]
        );
        try {
          await sendGeneratedPassword({ name: user.name, email: user.email }, newPass);
        } catch {
        }
        res.json({ success: true, message: `A new temporary password was generated and emailed to ${user.email}` });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.get("/branches", requireAdminAsync, async (req, res, next) => {
      try {
        if (["superadmin", "developer"].includes(req.user.role)) {
          res.json(await query(`
        SELECT b.*, biz.name as business_name 
        FROM branches b 
        JOIN businesses biz ON b.business_id = biz.id 
        WHERE b.deleted_at IS NULL
        ORDER BY biz.name, b.name
      `));
        } else {
          res.json(await query("SELECT * FROM branches WHERE business_id=? AND deleted_at IS NULL", [req.user.business_id]));
        }
      } catch (e) {
        next(e);
      }
    });
    adminRouter.post("/branches", requireAdminAsync, async (req, res, next) => {
      const { name, address, phone, business_id } = req.body;
      const targetBusinessId = business_id || req.user.business_id;
      try {
        const r = await execute(
          "INSERT INTO branches (business_id,name,address,phone,status) VALUES (?,?,?,?,?)",
          [targetBusinessId, name, address, phone, "active"]
        );
        res.json({ id: r.insertId, business_id: targetBusinessId, name, address, phone, status: "active" });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/branches/:id", requireAdminAsync, async (req, res, next) => {
      const { name, address, phone, status, business_id } = req.body;
      try {
        if (business_id) {
          await execute(
            "UPDATE branches SET name=?, address=?, phone=?, status=?, business_id=? WHERE id=?",
            [name, address, phone, status || "active", business_id, req.params.id]
          );
        } else {
          await execute(
            "UPDATE branches SET name=?, address=?, phone=?, status=? WHERE id=?",
            [name, address, phone, status || "active", req.params.id]
          );
        }
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.delete("/branches/:id", requireAdminAsync, async (req, res, next) => {
      try {
        await execute('UPDATE branches SET deleted_at=CURRENT_TIMESTAMP, status="inactive" WHERE id=?', [req.params.id]);
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.get("/smtp", requireAdminAsync, async (req, res, next) => {
      try {
        const settings = await queryOne("SELECT * FROM smtp_settings WHERE business_id = 1");
        if (settings) {
          res.json({
            ...settings,
            pass: settings.pass ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : ""
          });
        } else {
          res.json({
            host: process.env.SMTP_HOST || "smtp.hostinger.com",
            port: Number(process.env.SMTP_PORT) || 465,
            secure: 1,
            user: process.env.SMTP_USER || "noreply@clarelab.com",
            pass: "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022",
            from_name: process.env.SMTP_FROM_NAME || "PhoneLab EPOS",
            from_email: process.env.SMTP_USER || "noreply@clarelab.com"
          });
        }
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/smtp", requireAdminAsync, async (req, res, next) => {
      try {
        const { host, port, secure, user, pass, from_name, from_email } = smtpUpdateSchema.parse(req.body);
        const existing = await queryOne("SELECT * FROM smtp_settings WHERE business_id = 1");
        let encryptedPass = existing?.pass || (process.env.SMTP_PASS ? encryptSecret(process.env.SMTP_PASS) : "");
        if (pass && pass !== "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" && pass !== "********" && String(pass).trim() !== "") {
          encryptedPass = encryptSecret(String(pass).trim());
        }
        if (existing) {
          await execute(
            "UPDATE smtp_settings SET host=?, port=?, secure=?, user=?, pass=?, from_name=?, from_email=? WHERE business_id = 1",
            [host, port, secure ? 1 : 0, user, encryptedPass, from_name, from_email || user]
          );
        } else {
          await execute(
            "INSERT INTO smtp_settings (business_id, host, port, secure, user, pass, from_name, from_email) VALUES (1, ?, ?, ?, ?, ?, ?, ?)",
            [host, port, secure ? 1 : 0, user, encryptedPass, from_name, from_email || user]
          );
        }
        invalidateMailTransporter();
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.post("/smtp/test", requireAdminAsync, async (req, res, next) => {
      try {
        const userEmail = req.user?.email || "noreply@clarelab.com";
        await sendTestEmail(userEmail);
        res.json({ success: true, message: `Test email sent to ${userEmail}` });
      } catch (e) {
        res.status(400).json({ error: e.message });
      }
    });
    adminRouter.get("/system/businesses", requireAdminAsync, async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM businesses WHERE deleted_at IS NULL ORDER BY name ASC"));
      } catch (e) {
        next(e);
      }
    });
    adminRouter.post("/system/businesses", requireAdminAsync, async (req, res, next) => {
      const { name, email, phone, address, city, state, zip_code, country } = req.body;
      try {
        if (!name || !name.trim()) {
          return res.status(400).json({ error: "Business name is required" });
        }
        let slug = slugify(name);
        const [existingSlug] = await pool.execute("SELECT id FROM businesses WHERE slug = ?", [slug]);
        if (existingSlug.length > 0) {
          slug = `${slug}-${Math.floor(1e3 + Math.random() * 9e3)}`;
        }
        const [bizResult] = await pool.execute(
          "INSERT INTO businesses (name, slug, email, phone, address, city, state, zip_code, country, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [name.trim(), slug, email || null, phone || null, address || null, city || null, state || null, zip_code || null, country || null, "active"]
        );
        const businessId = bizResult.insertId;
        const [brResult] = await pool.execute(
          "INSERT INTO branches (business_id, name, phone, address, status) VALUES (?, ?, ?, ?, ?)",
          [businessId, name.trim(), phone || null, address || null, "active"]
        );
        const branchId = brResult.insertId;
        await pool.execute("INSERT INTO settings (business_id) VALUES (?)", [businessId]);
        const methods = ["Cash", "Card", "Other"];
        for (let i = 0; i < methods.length; i++) {
          await pool.execute("INSERT INTO payment_methods (business_id, name, display_order) VALUES (?, ?, ?)", [businessId, methods[i], i + 1]);
        }
        res.json({ id: businessId, branch_id: branchId, name, slug, email, phone, address, status: "active" });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/system/businesses/:id", requireAdminAsync, async (req, res, next) => {
      const { name, slug, email, phone, address, city, state, zip_code, country, status } = req.body;
      try {
        let finalSlug = slug;
        if (!finalSlug && name) {
          finalSlug = slugify(name);
          const [existingSlug] = await pool.execute("SELECT id FROM businesses WHERE slug = ? AND id != ?", [finalSlug, req.params.id]);
          if (existingSlug.length > 0) {
            finalSlug = `${finalSlug}-${Math.floor(1e3 + Math.random() * 9e3)}`;
          }
        }
        await execute(
          "UPDATE businesses SET name=?,slug=?,email=?,phone=?,address=?,city=?,state=?,zip_code=?,country=?,status=? WHERE id=?",
          [name, finalSlug, email, phone, address, city, state, zip_code, country, status || "active", req.params.id]
        );
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/system/businesses/:id/status", requireAdminAsync, async (req, res, next) => {
      const { status } = req.body;
      try {
        await execute("UPDATE businesses SET status=? WHERE id=?", [status, req.params.id]);
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    getAnnouncementsPath = async () => {
      const path3 = await import("path");
      return path3.resolve(process.cwd(), "src", "data", "announcements.json");
    };
    readAnnouncementsFile = async () => {
      const fs2 = await import("fs");
      const filePath = await getAnnouncementsPath();
      if (fs2.existsSync(filePath)) {
        const raw = fs2.readFileSync(filePath, "utf-8");
        try {
          return JSON.parse(raw);
        } catch (e) {
          return [];
        }
      }
      return [];
    };
    writeAnnouncementsFile = async (data) => {
      const fs2 = await import("fs");
      const path3 = await import("path");
      const filePath = await getAnnouncementsPath();
      const dir = path3.dirname(filePath);
      if (!fs2.existsSync(dir)) fs2.mkdirSync(dir, { recursive: true });
      fs2.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
    };
    adminRouter.get("/announcements", requireAdminAsync, async (_req, res, next) => {
      try {
        const list = await readAnnouncementsFile();
        res.json(list);
      } catch (e) {
        next(e);
      }
    });
    adminRouter.post("/announcements", requireAdminAsync, async (req, res, next) => {
      const { title, category, version, summary, details } = req.body;
      if (!title || !summary) {
        return res.status(400).json({ error: "Title and summary are required" });
      }
      try {
        const list = await readAnnouncementsFile();
        const newId = `ann-${Date.now()}`;
        const newAnnouncement = {
          id: newId,
          title: title.trim(),
          category: category || "feature",
          date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
          version: version ? version.trim() : "v1.0",
          summary: summary.trim(),
          details: Array.isArray(details) ? details.filter(Boolean) : typeof details === "string" ? details.split("\n").map((s) => s.trim()).filter(Boolean) : []
        };
        const updated = [newAnnouncement, ...list];
        await writeAnnouncementsFile(updated);
        res.json({ success: true, announcement: newAnnouncement });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.put("/announcements/:id", requireAdminAsync, async (req, res, next) => {
      const { id } = req.params;
      const { title, category, version, summary, details } = req.body;
      try {
        const list = await readAnnouncementsFile();
        const index = list.findIndex((a) => a.id === id);
        if (index === -1) {
          return res.status(404).json({ error: "Announcement not found" });
        }
        list[index] = {
          ...list[index],
          title: title ? title.trim() : list[index].title,
          category: category || list[index].category,
          version: version ? version.trim() : list[index].version,
          summary: summary ? summary.trim() : list[index].summary,
          details: Array.isArray(details) ? details.filter(Boolean) : typeof details === "string" ? details.split("\n").map((s) => s.trim()).filter(Boolean) : list[index].details
        };
        await writeAnnouncementsFile(list);
        res.json({ success: true, announcement: list[index] });
      } catch (e) {
        next(e);
      }
    });
    adminRouter.delete("/announcements/:id", requireAdminAsync, async (req, res, next) => {
      const { id } = req.params;
      try {
        const list = await readAnnouncementsFile();
        const filtered = list.filter((a) => a.id !== id);
        await writeAnnouncementsFile(filtered);
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    auth_default = router;
  }
});

// src/routes/public.ts
var public_exports = {};
__export(public_exports, {
  default: () => public_default
});
import { Router as Router2 } from "express";
import jwt2 from "jsonwebtoken";
function getUserIdFromReq(req) {
  const token = req.headers["authorization"]?.replace("Bearer ", "");
  if (!token || revokedTokens.has(token)) return null;
  try {
    const decoded = jwt2.verify(token, JWT_SECRET2);
    return decoded.userId || decoded.id || null;
  } catch {
    return null;
  }
}
var router2, JWT_SECRET2, public_default;
var init_public = __esm({
  "src/routes/public.ts"() {
    init_mysql();
    init_env();
    init_auth();
    router2 = Router2();
    JWT_SECRET2 = env.RESOLVED_JWT_SECRET;
    router2.get("/business/:slug", async (req, res, next) => {
      const { slug } = req.params;
      try {
        const business = await queryOne(`
      SELECT id, name, email, phone, address, city, state, zip_code, country, status
      FROM businesses 
      WHERE slug = ? AND status = 'active' AND deleted_at IS NULL
    `, [slug]);
        if (!business) {
          return res.status(404).json({ error: "Business not found" });
        }
        const branches = await query("SELECT id, name, address, phone FROM branches WHERE business_id = ? AND deleted_at IS NULL", [business.id]);
        res.json({
          ...business,
          branches: Array.isArray(branches) ? branches : [branches].filter(Boolean)
        });
      } catch (e) {
        next(e);
      }
    });
    router2.get("/announcements", async (_req, res, next) => {
      try {
        const fs2 = await import("fs");
        const path3 = await import("path");
        const filePath = path3.resolve(process.cwd(), "src", "data", "announcements.json");
        if (fs2.existsSync(filePath)) {
          const data = fs2.readFileSync(filePath, "utf-8");
          try {
            return res.json(JSON.parse(data));
          } catch {
            return res.json([]);
          }
        }
        res.json([]);
      } catch (e) {
        next(e);
      }
    });
    router2.get("/announcements/read-ids", async (req, res) => {
      try {
        const userId = getUserIdFromReq(req);
        if (!userId) {
          return res.json({ readIds: [] });
        }
        const rows = await query("SELECT announcement_id FROM user_read_announcements WHERE user_id = ?", [userId]);
        const readIds = (rows || []).map((r) => String(r.announcement_id));
        res.json({ readIds });
      } catch (e) {
        res.json({ readIds: [] });
      }
    });
    router2.post("/announcements/mark-read", async (req, res, next) => {
      try {
        const userId = getUserIdFromReq(req);
        const { ids, id } = req.body;
        const targetIds = Array.isArray(ids) ? ids.map(String) : id ? [String(id)] : [];
        if (userId && targetIds.length > 0) {
          for (const annId of targetIds) {
            if (annId) {
              await execute("INSERT IGNORE INTO user_read_announcements (user_id, announcement_id) VALUES (?, ?)", [userId, annId]);
            }
          }
        }
        res.json({ success: true, markedIds: targetIds });
      } catch (e) {
        next(e);
      }
    });
    router2.post("/announcements/mark-all-read", async (req, res, next) => {
      try {
        const userId = getUserIdFromReq(req);
        const fs2 = await import("fs");
        const path3 = await import("path");
        const filePath = path3.resolve(process.cwd(), "src", "data", "announcements.json");
        let targetIds = [];
        if (fs2.existsSync(filePath)) {
          try {
            const data = JSON.parse(fs2.readFileSync(filePath, "utf-8"));
            if (Array.isArray(data)) {
              targetIds = data.map((a) => String(a.id));
            }
          } catch {
          }
        }
        if (userId && targetIds.length > 0) {
          for (const annId of targetIds) {
            await execute("INSERT IGNORE INTO user_read_announcements (user_id, announcement_id) VALUES (?, ?)", [userId, annId]);
          }
        }
        res.json({ success: true, markedIds: targetIds });
      } catch (e) {
        next(e);
      }
    });
    public_default = router2;
  }
});

// src/utils/activityLogger.ts
function formatAuditValue(val, options) {
  const empty = options?.emptyLabel ?? "none";
  if (val === null || val === void 0) return empty;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed || trimmed.toLowerCase() === "null" || trimmed.toLowerCase() === "undefined") {
      return empty;
    }
    if (options?.currency) {
      const num = Number(trimmed);
      return Number.isFinite(num) ? `\u20AC${num.toFixed(2)}` : trimmed;
    }
    return trimmed;
  }
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return empty;
    return options?.currency ? `\u20AC${val.toFixed(2)}` : String(val);
  }
  return String(val);
}
function diffFields(before, after, specs) {
  const changes = [];
  const diff = {};
  for (const spec of specs) {
    const nextVal = after[spec.key];
    if (nextVal === void 0) continue;
    const prevVal = before ? before[spec.key] : void 0;
    if (spec.numeric || spec.currency) {
      const prevNum = prevVal === null || prevVal === void 0 || prevVal === "" ? null : Number(prevVal);
      const nextNum = nextVal === null || nextVal === void 0 || nextVal === "" ? null : Number(nextVal);
      if (prevNum === nextNum) continue;
      if (prevNum !== null && nextNum !== null && Math.abs(prevNum - nextNum) < 1e-4) continue;
      const fromStr = formatAuditValue(prevNum, { currency: spec.currency, emptyLabel: spec.emptyLabel });
      const toStr = formatAuditValue(nextNum, { currency: spec.currency, emptyLabel: spec.emptyLabel });
      changes.push(`${spec.label}: ${fromStr} -> ${toStr}`);
      diff[spec.key] = { from: prevNum, to: nextNum };
    } else {
      const prevStr = prevVal === null || prevVal === void 0 ? "" : String(prevVal).trim();
      const nextStr = nextVal === null || nextVal === void 0 ? "" : String(nextVal).trim();
      if (prevStr === nextStr) continue;
      const fromStr = formatAuditValue(prevVal, { emptyLabel: spec.emptyLabel });
      const toStr = formatAuditValue(nextVal, { emptyLabel: spec.emptyLabel });
      changes.push(`${spec.label}: ${fromStr} -> ${toStr}`);
      diff[spec.key] = { from: prevVal ?? null, to: nextVal ?? null };
    }
  }
  return {
    changes,
    diff,
    summary: changes.join(", ")
  };
}
function getReqAuditContext(req) {
  const forwarded = req?.headers?.["x-forwarded-for"];
  const ip = (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : null) || req?.ip || req?.socket?.remoteAddress || null;
  const rawName = req?.user?.name;
  const userName = rawName && String(rawName).trim() && String(rawName).trim().toLowerCase() !== "null" ? String(rawName).trim() : null;
  return {
    business_id: req?.user?.business_id ?? null,
    branch_id: req?.user?.branch_id ?? null,
    user_id: req?.user?.id ?? req?.userId ?? null,
    user_name: userName,
    ip_address: ip,
    user_agent: req?.headers?.["user-agent"] ? String(req.headers["user-agent"]).slice(0, 500) : null
  };
}
async function recordAudit(req, params) {
  const ctx = getReqAuditContext(req);
  await logActivity({
    ...ctx,
    ...params,
    business_id: params.business_id !== void 0 ? params.business_id : ctx.business_id,
    branch_id: params.branch_id !== void 0 ? params.branch_id : ctx.branch_id,
    user_id: params.user_id !== void 0 ? params.user_id : ctx.user_id,
    user_name: params.user_name !== void 0 ? params.user_name : ctx.user_name
  });
}
var ACTIVITY_TYPES, STANDARD_ACTIVITY_TYPES;
var init_activityLogger = __esm({
  "src/utils/activityLogger.ts"() {
    init_mysql();
    ACTIVITY_TYPES = {
      // Auth & Security
      USER_LOGIN: "User Login",
      USER_LOGIN_FAILED: "User Login Failed",
      USER_CREATED: "User Created",
      USER_UPDATED: "User Updated",
      // Invoices & Payments
      INVOICE_CREATED: "Invoice Created",
      INVOICE_EMAILED: "Invoice Emailed",
      INVOICE_EMAIL_FAILED: "Invoice Email Failed",
      REFUND_CREATED: "Refund Created",
      PARTIAL_REFUND: "Partial Refund",
      CREDIT_NOTE_ISSUED: "Credit Note Issued",
      CREDIT_NOTE_REDEEMED: "Credit Note Redeemed",
      PAYMENT_METHOD_UPDATED: "Payment Method Updated",
      // Customers & Wallet
      CUSTOMER_CREATED: "Customer Created",
      CUSTOMER_UPDATED: "Customer Updated",
      CUSTOMER_DELETED: "Customer Deleted",
      DEPOSIT_RECEIVED: "Deposit Received",
      DEPOSIT_REFUNDED: "Deposit Refunded",
      WALLET_ADJUSTMENT: "Wallet Adjustment",
      // Products & Stock
      PRODUCT_CREATED: "Product Created",
      PRODUCT_UPDATED: "Product Updated",
      PRODUCT_ARCHIVED: "Product Archived",
      PRODUCT_IMPORTED: "Product Imported",
      STOCK_ADDED: "Stock Added",
      PRODUCT_SOLD: "Product Sold",
      PRODUCT_RETURNED: "Product Returned",
      // Devices / Serialized Inventory
      DEVICE_CREATED: "Device Created",
      DEVICE_UPDATED: "Device Updated",
      DEVICE_SOLD: "Device Sold",
      DEVICE_DELETED: "Device Deleted",
      TRANSFER_DISPATCHED: "Transfer Dispatched",
      TRANSFER_RECEIVED: "Transfer Received",
      TRANSFER_CANCELLED: "Transfer Cancelled",
      NOTE_ADDED: "Note Added",
      // Repairs & EOD Reports
      REPAIR_JOB_CREATED: "Repair Job Created",
      EOD_REPORT_SAVED: "EOD Report Saved",
      EOD_REPORT_UPDATED: "EOD Report Updated"
    };
    STANDARD_ACTIVITY_TYPES = Object.values(ACTIVITY_TYPES);
  }
});

// src/routes/products.ts
var products_exports = {};
__export(products_exports, {
  default: () => products_default
});
import { Router as Router3 } from "express";
import { z as z4 } from "zod";
async function syncNewProductToOtherBusinesses(conn, sourceBusinessId, params) {
  try {
    const cleanName = params.name.trim();
    if (!cleanName) return;
    let sourceCategoryName = null;
    if (params.category_id) {
      const [catRows] = await conn.execute("SELECT name FROM categories WHERE id = ? LIMIT 1", [params.category_id]);
      sourceCategoryName = catRows[0]?.name || null;
    }
    let sourceManufacturerName = null;
    if (params.manufacturer_id) {
      const [mfgRows] = await conn.execute("SELECT name FROM manufacturers WHERE id = ? LIMIT 1", [params.manufacturer_id]);
      sourceManufacturerName = mfgRows[0]?.name || null;
    }
    const [targetBusinesses] = await conn.execute(
      "SELECT id FROM businesses WHERE id != ? AND deleted_at IS NULL",
      [sourceBusinessId]
    );
    for (const biz of targetBusinesses) {
      const targetBizId = biz.id;
      const [existing] = await conn.execute(
        "SELECT id FROM products WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND deleted_at IS NULL LIMIT 1",
        [targetBizId, cleanName]
      );
      if (existing.length > 0) continue;
      const [branchRows] = await conn.execute(
        "SELECT id FROM branches WHERE business_id = ? AND deleted_at IS NULL ORDER BY id ASC",
        [targetBizId]
      );
      const branchIds = branchRows.map((b) => b.id);
      const defaultBranchId = branchIds[0] || null;
      let targetCategoryId = null;
      if (sourceCategoryName) {
        const [tCat] = await conn.execute(
          "SELECT id FROM categories WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1",
          [targetBizId, sourceCategoryName]
        );
        if (tCat.length > 0) {
          targetCategoryId = tCat[0].id;
        } else {
          const [insCat] = await conn.execute(
            "INSERT INTO categories (business_id, branch_id, name) VALUES (?, ?, ?)",
            [targetBizId, defaultBranchId, sourceCategoryName]
          );
          targetCategoryId = insCat.insertId;
        }
      }
      let targetManufacturerId = null;
      if (sourceManufacturerName) {
        const [tMfg] = await conn.execute(
          "SELECT id FROM manufacturers WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1",
          [targetBizId, sourceManufacturerName]
        );
        if (tMfg.length > 0) {
          targetManufacturerId = tMfg[0].id;
        } else {
          const [insMfg] = await conn.execute(
            "INSERT INTO manufacturers (business_id, name) VALUES (?, ?)",
            [targetBizId, sourceManufacturerName]
          );
          targetManufacturerId = insMfg.insertId;
        }
      }
      const [insProd] = await conn.execute(
        `INSERT INTO products 
         (business_id, name, category_id, manufacturer_id, product_type, allow_overselling, min_stock_level, is_taxable, require_note, min_sales_price, additional_description, alert_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          targetBizId,
          cleanName,
          targetCategoryId,
          targetManufacturerId,
          params.product_type || "stock",
          params.allow_overselling === false || params.allow_overselling === 0 ? 0 : 1,
          params.min_stock_level ?? null,
          params.is_taxable === false || params.is_taxable === 0 ? 0 : 1,
          params.require_note ? 1 : 0,
          params.min_sales_price ?? null,
          params.additional_description ?? null,
          params.alert_message ?? null
        ]
      );
      const targetProdId = insProd.insertId;
      const branchPrefix = await getBranchPrefix(defaultBranchId);
      let targetSkuCode = `${branchPrefix}-${String(targetProdId).padStart(5, "0")}`;
      const [dupCheck] = await conn.execute("SELECT id FROM product_skus WHERE sku_code = ? LIMIT 1", [targetSkuCode]);
      if (dupCheck.length > 0) {
        targetSkuCode = `${targetSkuCode}-B${targetBizId}`;
      }
      const [insSku] = await conn.execute(
        "INSERT INTO product_skus (product_id, sku_code, barcode, cost_price, selling_price) VALUES (?, ?, ?, ?, ?)",
        [
          targetProdId,
          targetSkuCode,
          params.barcode || targetSkuCode,
          params.cost_price || 0,
          params.selling_price || 0
        ]
      );
      const targetSkuId = insSku.insertId;
      const syncDesc = `Product "${cleanName}" synced to catalog with SKU ${targetSkuCode}`;
      await conn.execute(
        "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
        [targetSkuId, null, ACTIVITY_TYPES.PRODUCT_CREATED, syncDesc]
      );
      await conn.execute(
        `INSERT INTO activity_logs (business_id, branch_id, product_id, user_id, user_name, activity_type, description, reference_type, reference_id, reference_link, created_at)
         VALUES (?, ?, ?, NULL, 'System', ?, ?, 'product', ?, ?, NOW())`,
        [targetBizId, defaultBranchId, targetProdId, ACTIVITY_TYPES.PRODUCT_CREATED, syncDesc, targetProdId, `/products/${targetProdId}`]
      );
      for (const bId of branchIds) {
        await conn.execute(
          "INSERT IGNORE INTO branch_stock (sku_id, branch_id, quantity) VALUES (?, ?, 0)",
          [targetSkuId, bId]
        );
      }
    }
  } catch (syncErr) {
    console.warn("[AutoSyncProduct] Non-fatal warning syncing product across businesses:", syncErr?.message);
  }
}
async function resolveProductAndSkus(idParam, businessId) {
  const numId = Number(idParam);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const skuRow = await queryOne(
    "SELECT s.id as sku_id, p.id as product_id FROM product_skus s JOIN products p ON s.product_id = p.id WHERE s.id = ? AND p.business_id = ?",
    [numId, businessId]
  );
  const productId = skuRow ? Number(skuRow.product_id) : (await queryOne("SELECT id FROM products WHERE id = ? AND business_id = ?", [numId, businessId]))?.id ?? null;
  if (!productId) return null;
  const skuRows = await query("SELECT id FROM product_skus WHERE product_id = ?", [productId]);
  const skuIds = skuRows.map((r) => Number(r.id));
  return {
    productId: Number(productId),
    skuIds,
    primarySkuId: skuRow ? Number(skuRow.sku_id) : skuIds[0] ?? null
  };
}
var router3, createProductSchema, quickAddSchema, productActivitySchema, products_default;
var init_products = __esm({
  "src/routes/products.ts"() {
    init_mysql();
    init_security();
    init_schemas();
    init_activityLogger();
    router3 = Router3();
    router3.get("/", async (req, res, next) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        const { search, category_id, manufacturer_id, product_type, stock_status } = req.query;
        let whereClause = "WHERE p.deleted_at IS NULL AND p.business_id = ?";
        const params = [req.user.business_id];
        if (search && String(search).trim() !== "") {
          whereClause += " AND (p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ?)";
          const term = `%${String(search).trim()}%`;
          params.push(term, term, term);
        }
        if (category_id && String(category_id).trim() !== "" && category_id !== "All Categories") {
          whereClause += " AND p.category_id = ?";
          params.push(parseInt(category_id));
        }
        if (manufacturer_id && String(manufacturer_id).trim() !== "" && manufacturer_id !== "All Manufacturers") {
          whereClause += " AND p.manufacturer_id = ?";
          params.push(parseInt(manufacturer_id));
        }
        if (product_type && String(product_type).trim() !== "" && product_type !== "All Types" && product_type !== "All Products") {
          whereClause += " AND p.product_type = ?";
          params.push(String(product_type).trim());
        }
        if (stock_status && String(stock_status).trim() !== "" && stock_status !== "all") {
          const status = String(stock_status).trim();
          if (status === "negative_stock" || status === "oversold" || status === "negative") {
            whereClause += " AND (SELECT COALESCE(SUM(quantity), 0) FROM branch_stock WHERE sku_id = s.id) < 0";
          } else if (status === "zero_stock") {
            whereClause += " AND (SELECT COALESCE(SUM(quantity), 0) FROM branch_stock WHERE sku_id = s.id) = 0";
          } else if (status === "in_stock") {
            whereClause += " AND (SELECT COALESCE(SUM(quantity), 0) FROM branch_stock WHERE sku_id = s.id) > 0";
          } else if (status === "out_of_stock") {
            whereClause += " AND (SELECT COALESCE(SUM(quantity), 0) FROM branch_stock WHERE sku_id = s.id) <= 0";
          } else if (status === "sold_out") {
            whereClause += ` AND (SELECT COALESCE(SUM(quantity), 0) FROM branch_stock WHERE sku_id = s.id) <= 0 
                         AND (EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.sku_id = s.id) 
                              OR EXISTS (SELECT 1 FROM devices d WHERE d.sku_id = s.id AND d.status = 'sold'))`;
          } else if (status === "has_sales") {
            whereClause += ` AND (EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.sku_id = s.id) 
                              OR EXISTS (SELECT 1 FROM devices d WHERE d.sku_id = s.id AND d.status = 'sold'))`;
          }
        }
        const countSql = `
      SELECT COUNT(DISTINCT s.id) as total
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      ${whereClause}
    `;
        const countRes = await query(countSql, params);
        const total = countRes[0]?.total || 0;
        const productsSql = `
      SELECT s.id, p.name as product_name, s.sku_code, s.barcode,
             COALESCE(s.selling_price, p.base_unit_price, 0) as selling_price, s.cost_price, p.product_type,
             c.name as category_name, m.name as manufacturer_name, sup.name as supplier_name,
             p.id as product_id, p.category_id, p.manufacturer_id, p.supplier_id
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      LEFT JOIN suppliers sup ON p.supplier_id = sup.id
      ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `;
        const products = await query(productsSql, [...params, limit, offset]);
        let stockMap = {};
        let salesMap = {};
        if (products.length > 0) {
          const skuIds = products.map((p) => p.id);
          const placeholders = skuIds.map(() => "?").join(",");
          const stockRows = await query(
            `SELECT sku_id, COALESCE(SUM(quantity), 0) as total_stock 
         FROM branch_stock 
         WHERE sku_id IN (${placeholders}) 
         GROUP BY sku_id`,
            skuIds
          );
          stockMap = Object.fromEntries(stockRows.map((r) => [r.sku_id, Number(r.total_stock)]));
          const invoiceSalesRows = await query(
            `SELECT sku_id, COALESCE(SUM(quantity), 0) as sold_qty
         FROM invoice_items
         WHERE sku_id IN (${placeholders})
         GROUP BY sku_id`,
            skuIds
          );
          for (const row of invoiceSalesRows) {
            salesMap[row.sku_id] = Number(row.sold_qty || 0);
          }
          const deviceSalesRows = await query(
            `SELECT sku_id, COUNT(*) as sold_devices
         FROM devices
         WHERE sku_id IN (${placeholders}) AND status = 'sold'
         GROUP BY sku_id`,
            skuIds
          );
          for (const row of deviceSalesRows) {
            if (!salesMap[row.sku_id]) {
              salesMap[row.sku_id] = Number(row.sold_devices || 0);
            }
          }
        }
        const mapped = products.map((p) => {
          const stock = stockMap[p.id] || 0;
          const sold = salesMap[p.id] || 0;
          return {
            ...p,
            total_stock: stock,
            units_sold: sold,
            has_sales: sold > 0,
            name: p.product_name + (p.sku_code ? ` (${p.sku_code})` : "")
          };
        });
        res.json({
          products: mapped,
          total,
          page,
          limit
        });
      } catch (e) {
        console.error("[GetProducts] Error:", e.message);
        next(e);
      }
    });
    router3.get("/stats", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const rows = await query(`
      SELECT 
        COUNT(DISTINCT p.id) as total_products,
        COUNT(DISTINCT s.id) as total_skus,
        COALESCE(SUM(bs.quantity), 0) as total_stock
      FROM products p
      JOIN product_skus s ON s.product_id = p.id
      LEFT JOIN branch_stock bs ON bs.sku_id = s.id AND bs.branch_id = ?
      WHERE p.business_id = ? AND p.deleted_at IS NULL AND p.product_type != 'serialized'
    `, [req.user.branch_id, businessId]);
        res.json(rows[0] || { total_products: 0, total_skus: 0, total_stock: 0 });
      } catch (e) {
        next(e);
      }
    });
    router3.get("/sample-csv", async (req, res) => {
      const sampleContent = `"Product Name","Product Type","Category","Brand / Manufacturer","SKU","Barcode","Cost Price","Selling Price","Quantity In Stock","Min Stock Level","Taxable"
"Privacy Tempered Glass / Screen Protector","Standard","Accessories","","GSP05","GSP05",2.50,15.00,25,5,"Yes"
"20W USB-C Power Adapter","Standard","Accessories","Apple","AP-20W-PWR","194252157007",12.00,25.00,10,3,"Yes"
"Silicone Case - Midnight","Standard","Cases","Apple","CASE-IP14-BLK","194253322114",8.00,29.99,15,2,"Yes"
"Screen Replacement Service","Labor/Services","Repairs","","SRV-SCRN","",0.00,65.00,0,0,"No"`;
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", 'attachment; filename="standard_general_products.csv"');
      res.send(sampleContent);
    });
    router3.get("/export-csv", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const rows = await query(`
      SELECT 
        p.name as product_name,
        CASE 
          WHEN p.product_type = 'stock' THEN 'Standard'
          WHEN p.product_type = 'service' THEN 'Labor/Services'
          ELSE COALESCE(p.product_type, 'Standard')
        END as product_type,
        COALESCE(c.name, '') as category_name,
        COALESCE(m.name, '') as manufacturer_name,
        COALESCE(s.sku_code, '') as sku,
        COALESCE(s.barcode, '') as barcode,
        COALESCE(s.cost_price, 0) as cost_price,
        COALESCE(s.selling_price, 0) as selling_price,
        COALESCE((SELECT SUM(quantity) FROM branch_stock WHERE sku_id = s.id AND branch_id = ?), 0) as quantity,
        COALESCE(p.min_stock_level, 0) as min_stock_level,
        CASE WHEN p.is_taxable = 1 THEN 'Yes' ELSE 'No' END as is_taxable
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      WHERE p.business_id = ? AND p.deleted_at IS NULL AND p.product_type != 'serialized'
      ORDER BY p.name ASC
    `, [req.user.branch_id, businessId]);
        const escapeCsv = sanitizeCsvCell;
        let csvContent = `"Product Name","Product Type","Category","Brand / Manufacturer","SKU","Barcode","Cost Price","Selling Price","Quantity In Stock","Min Stock Level","Taxable"
`;
        for (const row of rows) {
          const line = [
            escapeCsv(row.product_name),
            escapeCsv(row.product_type),
            escapeCsv(row.category_name),
            escapeCsv(row.manufacturer_name),
            escapeCsv(row.sku),
            escapeCsv(row.barcode),
            Number(row.cost_price || 0).toFixed(2),
            Number(row.selling_price || 0).toFixed(2),
            Number(row.quantity || 0),
            Number(row.min_stock_level || 0),
            escapeCsv(row.is_taxable)
          ].join(",");
          csvContent += line + "\n";
        }
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename="general_products_${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.csv"`);
        res.send(csvContent);
      } catch (e) {
        console.error("[ExportGeneralProducts] Error:", e.message);
        next(e);
      }
    });
    router3.post("/import-csv", async (req, res, next) => {
      const { products, duplicateHandling = "overwrite" } = req.body;
      if (!products || !Array.isArray(products) || products.length === 0) {
        return res.status(400).json({ error: "No product records provided" });
      }
      const businessId = req.user.business_id;
      const branchId = req.user.branch_id || 1;
      const branchPrefix = await getBranchPrefix(branchId);
      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const errors = [];
      const conn = await pool.getConnection();
      try {
        await conn.query("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
        await conn.query("SET collation_connection = 'utf8mb4_unicode_ci'");
        await conn.beginTransaction();
        for (let i = 0; i < products.length; i++) {
          const p = products[i];
          const prodName = String(p.product_name || p.product || p.name || "").trim();
          const catName = String(p.category_name || p.category || "").trim();
          const mfgName = String(p.manufacturer_name || p.manufacturer || p.brand || "").trim();
          const skuCode = String(p.sku || p.sku_code || "").trim();
          const barcode = String(p.barcode || "").trim();
          const rawType = String(p.product_type || p.type || "Standard").trim();
          const costPrice = parseFloat(p.cost_price || p.cost || 0) || 0;
          const sellingPrice = parseFloat(p.selling_price || p.price || 0) || 0;
          const qty = parseInt(p.quantity || p.qty || p.qty_sold || p.current_inventory || 0) || 0;
          const minStock = parseInt(p.min_stock_level || p.min_stock || 0) || 0;
          const isTaxableRaw = String(p.is_taxable || p.taxable || "Yes").trim().toLowerCase();
          const isTaxable = isTaxableRaw === "yes" || isTaxableRaw === "1" || isTaxableRaw === "true" ? 1 : 0;
          if (!prodName) {
            errors.push(`Row ${i + 1}: Skipped - Product Name is required`);
            skipped++;
            continue;
          }
          try {
            let categoryId = null;
            if (catName) {
              const [cr] = await conn.execute(
                "SELECT id FROM categories WHERE business_id = ? AND name COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci LIMIT 1",
                [businessId, catName]
              );
              if (cr.length > 0) {
                categoryId = cr[0].id;
              } else {
                const [ins] = await conn.execute(
                  "INSERT INTO categories (business_id, name) VALUES (?, ?)",
                  [businessId, catName]
                );
                categoryId = ins.insertId;
              }
            }
            let manufacturerId = null;
            if (mfgName) {
              const [mr] = await conn.execute(
                "SELECT id FROM manufacturers WHERE business_id = ? AND name COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci LIMIT 1",
                [businessId, mfgName]
              );
              if (mr.length > 0) {
                manufacturerId = mr[0].id;
              } else {
                const [ins] = await conn.execute(
                  "INSERT INTO manufacturers (business_id, name) VALUES (?, ?)",
                  [businessId, mfgName]
                );
                manufacturerId = ins.insertId;
              }
            }
            let mappedType = "stock";
            if (rawType.toLowerCase() === "labor/services" || rawType.toLowerCase() === "service") {
              mappedType = "service";
            } else if (rawType.toLowerCase() === "mobile devices" || rawType.toLowerCase() === "serialized") {
              mappedType = "serialized";
            }
            const [pr] = await conn.execute(
              "SELECT id FROM products WHERE business_id = ? AND name COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL LIMIT 1",
              [businessId, prodName]
            );
            let productId;
            let isNewProduct = false;
            if (pr.length > 0) {
              productId = pr[0].id;
              if (duplicateHandling === "overwrite") {
                await conn.execute(
                  "UPDATE products SET category_id = COALESCE(?, category_id), manufacturer_id = COALESCE(?, manufacturer_id), product_type = ?, min_stock_level = ?, is_taxable = ? WHERE id = ?",
                  [categoryId, manufacturerId, mappedType, minStock, isTaxable, productId]
                );
              }
            } else {
              const [ins] = await conn.execute(
                "INSERT INTO products (business_id, category_id, manufacturer_id, name, product_type, min_stock_level, is_taxable, allow_overselling) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
                [businessId, categoryId, manufacturerId, prodName, mappedType, minStock, isTaxable]
              );
              productId = ins.insertId;
              isNewProduct = true;
            }
            const effectiveSku = skuCode || `${branchPrefix}-${String(productId).padStart(5, "0")}`;
            const effectiveBarcode = barcode || effectiveSku;
            const [sr] = await conn.execute(
              'SELECT id FROM product_skus WHERE product_id = ? AND (sku_code COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci OR ? = "") LIMIT 1',
              [productId, effectiveSku, skuCode]
            );
            let skuId;
            if (sr.length > 0) {
              skuId = sr[0].id;
              if (duplicateHandling === "overwrite") {
                await conn.execute(
                  'UPDATE product_skus SET sku_code = ?, barcode = COALESCE(NULLIF(?, ""), barcode), cost_price = ?, selling_price = ? WHERE id = ?',
                  [effectiveSku, effectiveBarcode, costPrice, sellingPrice, skuId]
                );
                if (!isNewProduct) updated++;
              } else {
                if (!isNewProduct) skipped++;
              }
            } else {
              const [ins] = await conn.execute(
                "INSERT INTO product_skus (product_id, sku_code, barcode, cost_price, selling_price) VALUES (?, ?, ?, ?, ?)",
                [productId, effectiveSku, effectiveBarcode, costPrice, sellingPrice]
              );
              skuId = ins.insertId;
              if (!isNewProduct) updated++;
            }
            if (qty > 0 || isNewProduct) {
              await conn.execute(
                "INSERT INTO branch_stock (sku_id, branch_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)",
                [skuId, branchId, qty]
              );
            }
            if (isNewProduct) {
              await recordAudit(req, {
                conn,
                business_id: businessId,
                branch_id: branchId,
                product_id: productId,
                activity_type: ACTIVITY_TYPES.PRODUCT_IMPORTED,
                description: `Product "${prodName}" imported via CSV with SKU ${effectiveSku}${qty > 0 ? ` (Initial Stock: ${qty})` : ""}`,
                reference_type: "product",
                reference_id: productId,
                reference_link: `/products/${productId}`,
                metadata: { sku: effectiveSku, qty, selling_price: sellingPrice, cost_price: costPrice }
              });
              imported++;
            } else if (duplicateHandling === "overwrite") {
              await recordAudit(req, {
                conn,
                business_id: businessId,
                branch_id: branchId,
                product_id: productId,
                activity_type: ACTIVITY_TYPES.PRODUCT_UPDATED,
                description: `Product "${prodName}" updated via CSV import (SKU ${effectiveSku}${qty > 0 ? `, Stock: ${qty}` : ""})`,
                reference_type: "product",
                reference_id: productId,
                reference_link: `/products/${productId}`,
                metadata: { sku: effectiveSku, qty, selling_price: sellingPrice, cost_price: costPrice, source: "csv_import" }
              });
            }
          } catch (rowErr) {
            console.error(`General row ${i + 1} error:`, rowErr.message);
            errors.push(`Row ${i + 1} (${prodName}): ${rowErr.message}`);
          }
        }
        await conn.commit();
        res.json({
          success: true,
          total: products.length,
          imported,
          updated,
          skipped,
          errorsCount: errors.length,
          errors: errors.slice(0, 10)
        });
      } catch (e) {
        await conn.rollback();
        console.error("[ImportGeneralProducts] Error:", e.message);
        res.status(500).json({ error: e.message || "Failed to import general products" });
      } finally {
        conn.release();
      }
    });
    router3.get("/special/get-deposit-product", async (req, res, next) => {
      const businessId = req.user?.business_id;
      if (!businessId) return res.status(400).json({ error: "Business context missing" });
      const depositSkuCode = `DEPOSIT-WALLET-${businessId}`;
      const findProduct = async () => {
        return await queryOne(`
      SELECT s.id as sku_id, p.id as product_id, p.name as product_name, s.sku_code, s.selling_price
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      WHERE s.sku_code = ? AND p.business_id = ?
    `, [depositSkuCode, businessId]);
      };
      try {
        let skuInfo = await findProduct();
        if (skuInfo) return res.json(skuInfo);
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          const [check] = await conn.execute("SELECT id FROM product_skus WHERE sku_code = ?", [depositSkuCode]);
          if (check.length > 0) {
            await conn.rollback();
            skuInfo = await findProduct();
            return res.json(skuInfo);
          }
          const [pr] = await conn.execute(
            "INSERT INTO products (business_id,name,product_type,allow_overselling) VALUES (?,?,?,?)",
            [businessId, "Wallet Deposit", "service", 1]
          );
          const productId = pr.insertId;
          const [sr] = await conn.execute(
            "INSERT INTO product_skus (product_id,sku_code,barcode,cost_price,selling_price) VALUES (?,?,?,?,?)",
            [productId, depositSkuCode, depositSkuCode, 0, 0]
          );
          const skuId = sr.insertId;
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [skuId, req.userId || null, ACTIVITY_TYPES.PRODUCT_CREATED, `Service product "Wallet Deposit" initialized with SKU ${depositSkuCode}`]
          );
          await recordAudit(req, {
            conn,
            business_id: businessId,
            product_id: productId,
            activity_type: ACTIVITY_TYPES.PRODUCT_CREATED,
            description: `Service product "Wallet Deposit" initialized with SKU ${depositSkuCode}`,
            reference_type: "product",
            reference_id: productId,
            reference_link: `/products/${productId}`
          });
          await conn.commit();
          return res.json({
            sku_id: skuId,
            product_id: productId,
            product_name: "Wallet Deposit",
            sku_code: depositSkuCode,
            selling_price: 0
          });
        } catch (innerErr) {
          await conn.rollback().catch(() => {
          });
          if (innerErr.code === "ER_DUP_ENTRY") {
            skuInfo = await findProduct();
            if (skuInfo) return res.json(skuInfo);
          }
          throw innerErr;
        } finally {
          conn.release();
        }
      } catch (e) {
        console.error("[DepositProduct] Error:", e.message);
        res.status(500).json({ error: e.message || "Failed to initialize deposit product" });
      }
    });
    router3.get("/special/get-repair-product", async (req, res, next) => {
      const businessId = req.user?.business_id;
      const branchId = req.user?.branch_id;
      if (!businessId) return res.status(400).json({ error: "Business context missing" });
      const findProduct = async () => {
        return await queryOne(`
      SELECT s.id as sku_id, p.id as product_id, p.name as product_name, s.sku_code, s.selling_price
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      WHERE p.business_id = ? AND p.product_type = 'service' AND p.name = 'Repair Service' AND p.deleted_at IS NULL
      ORDER BY s.id ASC LIMIT 1
    `, [businessId]);
      };
      try {
        let skuInfo = await findProduct();
        if (skuInfo) return res.json(skuInfo);
        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          const [check] = await conn.execute(
            `SELECT s.id as sku_id, p.id as product_id, p.name as product_name, s.sku_code, s.selling_price
         FROM product_skus s
         JOIN products p ON s.product_id = p.id
         WHERE p.business_id = ? AND p.product_type = 'service' AND p.name = 'Repair Service' AND p.deleted_at IS NULL
         ORDER BY s.id ASC LIMIT 1`,
            [businessId]
          );
          if (check.length > 0) {
            await conn.rollback();
            return res.json(check[0]);
          }
          const [pr] = await conn.execute(
            "INSERT INTO products (business_id,name,product_type,allow_overselling) VALUES (?,?,?,?)",
            [businessId, "Repair Service", "service", 1]
          );
          const productId = pr.insertId;
          const branchPrefix = await getBranchPrefix(branchId);
          const finalSku = `${branchPrefix}-${String(productId).padStart(5, "0")}`;
          const [sr] = await conn.execute(
            "INSERT INTO product_skus (product_id,sku_code,barcode,cost_price,selling_price) VALUES (?,?,?,?,?)",
            [productId, finalSku, finalSku, 0, 0]
          );
          const skuId = sr.insertId;
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [skuId, req.userId || null, ACTIVITY_TYPES.PRODUCT_CREATED, `Service product "Repair Service" initialized with SKU ${finalSku}`]
          );
          await recordAudit(req, {
            conn,
            business_id: businessId,
            branch_id: branchId || null,
            product_id: productId,
            activity_type: ACTIVITY_TYPES.PRODUCT_CREATED,
            description: `Service product "Repair Service" initialized with SKU ${finalSku}`,
            reference_type: "product",
            reference_id: productId,
            reference_link: `/products/${productId}`
          });
          await conn.commit();
          return res.json({
            sku_id: skuId,
            product_id: productId,
            product_name: "Repair Service",
            sku_code: finalSku,
            selling_price: 0
          });
        } catch (innerErr) {
          await conn.rollback().catch(() => {
          });
          if (innerErr.code === "ER_DUP_ENTRY") {
            skuInfo = await findProduct();
            if (skuInfo) return res.json(skuInfo);
          }
          throw innerErr;
        } finally {
          conn.release();
        }
      } catch (e) {
        console.error("[RepairProduct] Error:", e.message);
        res.status(500).json({ error: e.message || "Failed to initialize repair product" });
      }
    });
    router3.get("/serialized-models", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const { search } = req.query;
        let whereClause = "WHERE p.business_id = ? AND p.deleted_at IS NULL";
        const params = [businessId];
        const rawSearch = search ? String(search).trim() : "";
        if (rawSearch !== "") {
          const tokens = rawSearch.split(/\s+/).filter((t) => t.length > 0);
          if (tokens.length > 0) {
            const tokenConditions = tokens.map(
              () => "(p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ? OR COALESCE(m.name, '') LIKE ? OR COALESCE(c.name, '') LIKE ?)"
            ).join(" AND ");
            whereClause += ` AND (${tokenConditions})`;
            tokens.forEach((t) => {
              const pattern = `%${t}%`;
              params.push(pattern, pattern, pattern, pattern, pattern);
            });
          }
        } else {
          whereClause += ` AND (LOWER(COALESCE(p.product_type, '')) IN ('serialized', 'serial') OR s.id IN (SELECT DISTINCT sku_id FROM devices WHERE business_id = ?))`;
          params.push(businessId);
        }
        const sql = `
      SELECT DISTINCT s.id as sku_id, p.id as product_id, p.name as product_name, s.sku_code, s.barcode,
             COALESCE(s.selling_price, p.base_unit_price, 0) as selling_price, s.cost_price,
             c.name as category_name, m.name as manufacturer_name,
             p.product_type
      FROM products p
      JOIN product_skus s ON s.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      ${whereClause}
      ORDER BY 
        CASE 
          WHEN LOWER(COALESCE(p.product_type, '')) = 'serialized' THEN 1
          WHEN LOWER(COALESCE(p.product_type, '')) = 'serial' THEN 2
          WHEN s.id IN (SELECT DISTINCT sku_id FROM devices WHERE business_id = ${businessId}) THEN 3
          WHEN LOWER(COALESCE(c.name, '')) LIKE '%phone%' OR LOWER(COALESCE(c.name, '')) LIKE '%device%' THEN 4
          ELSE 5
        END,
        p.name ASC
      LIMIT 200
    `;
        let models = await query(sql, params);
        if ((!models || models.length === 0) && rawSearch !== "") {
          const tokens = rawSearch.split(/\s+/).filter((t) => t.length > 0);
          if (tokens.length > 1) {
            let orWhere = "WHERE p.business_id = ? AND p.deleted_at IS NULL AND (";
            const orConditions = tokens.map(
              () => "(p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ? OR COALESCE(m.name, '') LIKE ? OR COALESCE(c.name, '') LIKE ?)"
            ).join(" OR ");
            orWhere += `${orConditions})`;
            const orParams = [businessId];
            tokens.forEach((t) => {
              const pattern = `%${t}%`;
              orParams.push(pattern, pattern, pattern, pattern, pattern);
            });
            const orSql = `
          SELECT DISTINCT s.id as sku_id, p.id as product_id, p.name as product_name, s.sku_code, s.barcode,
                 COALESCE(s.selling_price, p.base_unit_price, 0) as selling_price, s.cost_price,
                 c.name as category_name, m.name as manufacturer_name,
                 p.product_type
          FROM products p
          JOIN product_skus s ON s.product_id = p.id
          LEFT JOIN categories c ON p.category_id = c.id
          LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
          ${orWhere}
          ORDER BY 
            CASE 
              WHEN LOWER(COALESCE(p.product_type, '')) = 'serialized' THEN 1
              WHEN LOWER(COALESCE(p.product_type, '')) = 'serial' THEN 2
              WHEN s.id IN (SELECT DISTINCT sku_id FROM devices WHERE business_id = ${businessId}) THEN 3
              ELSE 4
            END,
            p.name ASC
          LIMIT 100
        `;
            models = await query(orSql, orParams);
          }
        }
        res.json(models || []);
      } catch (e) {
        console.error("[serialized-models] Error:", e.message);
        next(e);
      }
    });
    router3.get("/:id", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        let product = await queryOne(`
      SELECT s.id, p.name as product_name, s.sku_code, s.barcode,
             s.selling_price, s.cost_price, p.product_type, p.allow_overselling,
             c.name as category_name, m.name as manufacturer_name,
             p.id as product_id, p.category_id, p.manufacturer_id, p.supplier_id,
             (SELECT COUNT(*) FROM devices d WHERE d.sku_id = s.id AND d.business_id = p.business_id AND d.status = 'in_stock') as in_stock_devices_count
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      WHERE s.id = ? AND p.business_id = ?
    `, [req.params.id, businessId]);
        if (!product) {
          product = await queryOne(`
        SELECT s.id, p.name as product_name, s.sku_code, s.barcode,
               s.selling_price, s.cost_price, p.product_type, p.allow_overselling,
               c.name as category_name, m.name as manufacturer_name,
               p.id as product_id, p.category_id, p.manufacturer_id, p.supplier_id,
               (SELECT COUNT(*) FROM devices d WHERE d.sku_id = s.id AND d.business_id = p.business_id AND d.status = 'in_stock') as in_stock_devices_count
        FROM product_skus s
        JOIN products p ON s.product_id = p.id
        LEFT JOIN categories c ON p.category_id = c.id
        LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
        WHERE p.id = ? AND p.business_id = ?
        ORDER BY s.id ASC LIMIT 1
      `, [req.params.id, businessId]);
        }
        if (!product) return res.status(404).json({ error: "Product not found" });
        const stock = await query(`
      SELECT b.name as branch_name, b.id as branch_id, COALESCE(bs.quantity,0) as quantity
      FROM branches b
      LEFT JOIN branch_stock bs ON b.id = bs.branch_id AND bs.sku_id = ?
      WHERE b.business_id = ?
    `, [product.id, businessId]);
        res.json({ ...product, stock });
      } catch (e) {
        next(e);
      }
    });
    router3.put("/:id", async (req, res, next) => {
      const parsedBody = updateProductSchema.safeParse(req.body);
      const {
        product_name,
        category_id,
        manufacturer_id,
        supplier_id,
        sku_code,
        barcode,
        selling_price,
        cost_price,
        product_type,
        cascade_device_price,
        exclude_custom_priced_devices
      } = parsedBody.success ? parsedBody.data : req.body;
      const skuId = req.params.id;
      const businessId = req.user.business_id;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        let [skuRows] = await conn.execute(
          `SELECT s.*, p.business_id, p.name as product_name, p.category_id, p.manufacturer_id, p.supplier_id, p.product_type,
              c.name as category_name, m.name as manufacturer_name, sup.name as supplier_name
       FROM product_skus s
       JOIN products p ON s.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
       LEFT JOIN suppliers sup ON p.supplier_id = sup.id
       WHERE s.id = ? AND p.business_id = ?`,
          [skuId, businessId]
        );
        let sku = skuRows[0];
        if (!sku) {
          [skuRows] = await conn.execute(
            `SELECT s.*, p.business_id, p.name as product_name, p.category_id, p.manufacturer_id, p.supplier_id, p.product_type,
                c.name as category_name, m.name as manufacturer_name, sup.name as supplier_name
         FROM product_skus s
         JOIN products p ON s.product_id = p.id
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
         LEFT JOIN suppliers sup ON p.supplier_id = sup.id
         WHERE p.id = ? AND p.business_id = ?
         ORDER BY s.id ASC LIMIT 1`,
            [skuId, businessId]
          );
          sku = skuRows[0];
        }
        if (!sku) throw new Error("Product not found in your business catalog");
        const targetSkuId = sku.id;
        const cleanNewName = String(product_name || sku.product_name).trim().replace(/\s+/g, " ");
        await conn.execute(
          "UPDATE product_skus SET sku_code=?,barcode=?,selling_price=?,cost_price=? WHERE id=?",
          [sku_code ?? null, barcode ?? null, selling_price ?? 0, cost_price ?? 0, targetSkuId]
        );
        await conn.execute(
          "UPDATE products SET name=?,category_id=?,manufacturer_id=?,supplier_id=COALESCE(?, supplier_id),product_type=? WHERE id=?",
          [cleanNewName, category_id ?? null, manufacturer_id ?? null, supplier_id ?? null, product_type || "stock", sku.product_id]
        );
        let updatedDevicesCount = 0;
        if (cascade_device_price && selling_price !== void 0) {
          const oldSkuPrice = Number(sku.selling_price || 0);
          const newSkuPrice = Number(selling_price || 0);
          let deviceFilterSql = "SELECT id, imei, selling_price FROM devices WHERE sku_id = ? AND business_id = ? AND status = 'in_stock'";
          const deviceFilterParams = [targetSkuId, businessId];
          if (exclude_custom_priced_devices) {
            deviceFilterSql += " AND (selling_price IS NULL OR ABS(selling_price - ?) < 0.005)";
            deviceFilterParams.push(oldSkuPrice);
          }
          const [targetDevices] = await conn.execute(deviceFilterSql, deviceFilterParams);
          const deviceList = targetDevices;
          if (deviceList.length > 0) {
            let updateDevicesSql = "UPDATE devices SET selling_price = ? WHERE sku_id = ? AND business_id = ? AND status = 'in_stock'";
            const updateDevicesParams = [newSkuPrice, targetSkuId, businessId];
            if (exclude_custom_priced_devices) {
              updateDevicesSql += " AND (selling_price IS NULL OR ABS(selling_price - ?) < 0.005)";
              updateDevicesParams.push(oldSkuPrice);
            }
            await conn.execute(updateDevicesSql, updateDevicesParams);
            updatedDevicesCount = deviceList.length;
            for (const dev of deviceList) {
              const prevDevPrice = Number(dev.selling_price ?? oldSkuPrice).toFixed(2);
              await conn.execute(
                "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [dev.id, req.userId, "Device Updated", `Selling: \u20AC${prevDevPrice} -> \u20AC${newSkuPrice.toFixed(2)} (Cascaded from Product Price Update)`]
              );
            }
          }
        }
        if (sku.product_name && cleanNewName && sku.product_name.trim().toLowerCase() !== cleanNewName.toLowerCase()) {
          const [otherBiz] = await conn.execute(
            "SELECT id FROM businesses WHERE id != ? AND deleted_at IS NULL",
            [businessId]
          );
          for (const b of otherBiz) {
            const [conflict] = await conn.execute(
              "SELECT id FROM products WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND deleted_at IS NULL LIMIT 1",
              [b.id, cleanNewName]
            );
            if (conflict.length === 0) {
              await conn.execute(
                "UPDATE products SET name = ? WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND deleted_at IS NULL",
                [cleanNewName, b.id, sku.product_name]
              );
            }
          }
        }
        let nextCategoryName = sku.category_name || null;
        if (category_id !== void 0) {
          if (!category_id) {
            nextCategoryName = null;
          } else if (Number(category_id) !== Number(sku.category_id)) {
            const [cRow] = await conn.execute("SELECT name FROM categories WHERE id = ? LIMIT 1", [category_id]);
            nextCategoryName = cRow[0]?.name || String(category_id);
          }
        }
        let nextManufacturerName = sku.manufacturer_name || null;
        if (manufacturer_id !== void 0) {
          if (!manufacturer_id) {
            nextManufacturerName = null;
          } else if (Number(manufacturer_id) !== Number(sku.manufacturer_id)) {
            const [mRow] = await conn.execute("SELECT name FROM manufacturers WHERE id = ? LIMIT 1", [manufacturer_id]);
            nextManufacturerName = mRow[0]?.name || String(manufacturer_id);
          }
        }
        let nextSupplierName = sku.supplier_name || null;
        if (supplier_id !== void 0 && supplier_id !== null) {
          if (Number(supplier_id) !== Number(sku.supplier_id)) {
            const [sRow] = await conn.execute("SELECT name FROM suppliers WHERE id = ? LIMIT 1", [supplier_id]);
            nextSupplierName = sRow[0]?.name || String(supplier_id);
          }
        }
        const prodDiff = diffFields(
          {
            name: sku.product_name,
            selling_price: sku.selling_price,
            cost_price: sku.cost_price,
            sku_code: sku.sku_code,
            barcode: sku.barcode,
            product_type: sku.product_type,
            category_name: sku.category_name || null,
            manufacturer_name: sku.manufacturer_name || null,
            supplier_name: sku.supplier_name || null
          },
          {
            name: cleanNewName,
            selling_price,
            cost_price,
            sku_code,
            barcode,
            product_type,
            category_name: nextCategoryName,
            manufacturer_name: nextManufacturerName,
            supplier_name: nextSupplierName
          },
          [
            { key: "name", label: "Name" },
            { key: "selling_price", label: "Price", currency: true },
            { key: "cost_price", label: "Cost", currency: true },
            { key: "sku_code", label: "SKU" },
            { key: "barcode", label: "Barcode" },
            { key: "product_type", label: "Type" },
            { key: "category_name", label: "Category" },
            { key: "manufacturer_name", label: "Manufacturer" },
            { key: "supplier_name", label: "Supplier" }
          ]
        );
        const changes = [...prodDiff.changes];
        if (cascade_device_price && updatedDevicesCount > 0) {
          changes.push(`Cascaded price to ${updatedDevicesCount} in-stock IMEI unit(s)`);
        }
        const detailMsg = changes.length > 0 ? changes.join(", ") : "Details updated";
        await conn.execute(
          "INSERT INTO product_activity (sku_id,user_id,activity,details) VALUES (?,?,?,?)",
          [targetSkuId, req.userId, ACTIVITY_TYPES.PRODUCT_UPDATED, detailMsg]
        );
        await recordAudit(req, {
          conn,
          product_id: sku.product_id,
          activity_type: ACTIVITY_TYPES.PRODUCT_UPDATED,
          description: detailMsg,
          reference_type: "product",
          reference_id: sku.product_id,
          reference_link: `/products/${sku.product_id}`,
          metadata: Object.keys(prodDiff.diff).length > 0 ? { diff: prodDiff.diff, cascaded_devices: updatedDevicesCount } : null
        });
        await conn.commit();
        res.json({ success: true, updated_devices_count: updatedDevicesCount });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    createProductSchema = z4.object({
      name: z4.string().min(1, "Product name is required"),
      category_id: z4.number().nullable().optional(),
      manufacturer_id: z4.number().nullable().optional(),
      supplier_id: z4.number().or(z4.string().transform(Number)).nullable().optional(),
      selling_price: z4.number().or(z4.string().transform(Number)).optional(),
      cost_price: z4.number().or(z4.string().transform(Number)).optional(),
      product_type: z4.string().optional(),
      sku_code: z4.string().optional(),
      barcode: z4.string().optional(),
      allow_overselling: z4.boolean().optional(),
      min_stock_level: z4.number().or(z4.string().transform(Number)).optional(),
      is_taxable: z4.boolean().optional(),
      require_note: z4.boolean().optional(),
      min_sales_price: z4.number().or(z4.string().transform(Number)).optional(),
      additional_description: z4.string().optional(),
      alert_message: z4.string().optional()
    });
    router3.post("/", async (req, res, next) => {
      let data;
      try {
        data = createProductSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const {
        name: rawName,
        category_id,
        manufacturer_id,
        supplier_id,
        selling_price,
        cost_price,
        product_type,
        sku_code,
        barcode,
        allow_overselling,
        min_stock_level,
        is_taxable,
        require_note,
        min_sales_price,
        additional_description,
        alert_message
      } = data;
      const name = rawName.trim().replace(/\s+/g, " ");
      const businessId = req.user.business_id;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [existingByName] = await conn.execute(
          "SELECT id FROM products WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND deleted_at IS NULL LIMIT 1",
          [businessId, name]
        );
        if (existingByName.length > 0) {
          await conn.rollback();
          return res.status(400).json({
            error: "You already have a product with the same name. Add to inventory instead of creating a new product."
          });
        }
        const [pr] = await conn.execute(
          "INSERT INTO products (business_id,name,category_id,manufacturer_id,supplier_id,product_type,allow_overselling,min_stock_level,is_taxable,require_note,min_sales_price,additional_description,alert_message) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
          [
            businessId,
            name,
            category_id,
            manufacturer_id,
            supplier_id || null,
            product_type,
            allow_overselling === false ? 0 : 1,
            min_stock_level ?? null,
            is_taxable ? 1 : 0,
            require_note ? 1 : 0,
            min_sales_price ?? null,
            additional_description ?? null,
            alert_message ?? null
          ]
        );
        const productId = pr.insertId;
        const branchPrefix = await getBranchPrefix(req.user.branch_id);
        let finalSku = sku_code?.trim() || `${branchPrefix}-${String(productId).padStart(5, "0")}`;
        const [sr] = await conn.execute(
          "INSERT INTO product_skus (product_id,sku_code,barcode,cost_price,selling_price) VALUES (?,?,?,?,?)",
          [productId, finalSku, barcode || finalSku, cost_price, selling_price]
        );
        const skuId = sr.insertId;
        await conn.execute(
          "INSERT INTO product_activity (sku_id,user_id,activity,details) VALUES (?,?,?,?)",
          [skuId, req.userId, ACTIVITY_TYPES.PRODUCT_CREATED, `Product "${name}" created with SKU ${finalSku}`]
        );
        await recordAudit(req, {
          conn,
          business_id: businessId,
          product_id: productId,
          activity_type: ACTIVITY_TYPES.PRODUCT_CREATED,
          description: `Product "${name}" created with SKU ${finalSku}`,
          reference_type: "product",
          reference_id: productId,
          reference_link: `/products/${productId}`,
          metadata: { sku: finalSku, selling_price, cost_price }
        });
        await syncNewProductToOtherBusinesses(conn, businessId, {
          name,
          category_id,
          manufacturer_id,
          product_type,
          allow_overselling,
          min_stock_level,
          is_taxable,
          require_note,
          min_sales_price,
          additional_description,
          alert_message,
          cost_price,
          selling_price,
          barcode: barcode || null
        });
        await conn.commit();
        res.json({ id: skuId });
      } catch (e) {
        await conn.rollback();
        if (e.code === "ER_DUP_ENTRY" || e.message?.includes("Duplicate entry")) {
          return res.status(400).json({ error: "A product with this SKU code already exists" });
        }
        next(e);
      } finally {
        conn.release();
      }
    });
    quickAddSchema = z4.object({
      name: z4.string().min(1, "Product name is required"),
      category_id: z4.number().nullable().optional(),
      manufacturer_id: z4.number().nullable().optional(),
      supplier_id: z4.number().or(z4.string().transform(Number)).nullable().optional(),
      selling_price: z4.number().or(z4.string().transform(Number)).optional(),
      cost_price: z4.number().or(z4.string().transform(Number)).optional(),
      sku_code: z4.string().optional(),
      barcode: z4.string().optional(),
      branch_id: z4.number().optional(),
      quantity: z4.number().or(z4.string().transform(Number)).optional()
    });
    router3.post("/quick-add", async (req, res, next) => {
      let data;
      try {
        data = quickAddSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { name: rawName, category_id, manufacturer_id, supplier_id, selling_price, cost_price, sku_code, barcode, branch_id, quantity } = data;
      const name = rawName.trim().replace(/\s+/g, " ");
      const businessId = req.user.business_id;
      const activeBranchId = branch_id || req.user.branch_id;
      const stockQty = parseInt(String(quantity)) || 0;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [existingByName] = await conn.execute(
          "SELECT id FROM products WHERE business_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) AND deleted_at IS NULL LIMIT 1",
          [businessId, name]
        );
        if (existingByName.length > 0) {
          await conn.rollback();
          return res.status(400).json({
            error: "You already have a product with the same name. Add to inventory instead of creating a new product."
          });
        }
        const [pr] = await conn.execute(
          "INSERT INTO products (business_id,name,category_id,manufacturer_id,supplier_id,product_type,allow_overselling) VALUES (?,?,?,?,?,?,?)",
          [businessId, name, category_id || null, manufacturer_id || null, supplier_id || null, "stock", 1]
        );
        const productId = pr.insertId;
        const branchPrefix = await getBranchPrefix(activeBranchId);
        let finalSku = sku_code?.trim() || `${branchPrefix}-${String(productId).padStart(5, "0")}`;
        const [sr] = await conn.execute(
          "INSERT INTO product_skus (product_id,sku_code,barcode,cost_price,selling_price) VALUES (?,?,?,?,?)",
          [productId, finalSku, barcode || finalSku, cost_price || 0, selling_price || 0]
        );
        const skuId = sr.insertId;
        await conn.execute(
          "INSERT INTO product_activity (sku_id,user_id,activity,details) VALUES (?,?,?,?)",
          [skuId, req.userId, ACTIVITY_TYPES.PRODUCT_CREATED, `Product "${name}" quick-added with SKU ${finalSku}`]
        );
        await recordAudit(req, {
          conn,
          business_id: businessId,
          branch_id: activeBranchId,
          product_id: productId,
          activity_type: ACTIVITY_TYPES.PRODUCT_CREATED,
          description: `Product "${name}" quick-added with SKU ${finalSku}`,
          reference_type: "product",
          reference_id: productId,
          reference_link: `/products/${productId}`,
          metadata: { sku: finalSku, stock_qty: stockQty }
        });
        if (stockQty > 0) {
          await conn.execute(
            "INSERT INTO branch_stock (branch_id,sku_id,quantity) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)",
            [activeBranchId, skuId, stockQty]
          );
          await conn.execute(
            "INSERT INTO inventory_movements (business_id,branch_id,sku_id,movement_type,quantity,unit_cost,reference_type,reference_id) VALUES (?,?,?,?,?,?,?,?)",
            [businessId, activeBranchId, skuId, "adjustment", stockQty, cost_price || 0, "quick_add", skuId]
          );
          const quickStockDesc = `Added ${stockQty} initial unit(s) of "${name}" via Quick Add (Unit Cost: \u20AC${Number(cost_price || 0).toFixed(2)})`;
          await conn.execute(
            "INSERT INTO product_activity (sku_id,user_id,activity,details) VALUES (?,?,?,?)",
            [skuId, req.userId, ACTIVITY_TYPES.STOCK_ADDED, quickStockDesc]
          );
          await recordAudit(req, {
            conn,
            business_id: businessId,
            branch_id: activeBranchId,
            product_id: productId,
            activity_type: ACTIVITY_TYPES.STOCK_ADDED,
            description: quickStockDesc,
            reference_type: "product",
            reference_id: productId,
            reference_link: `/products/${productId}`,
            metadata: { sku: finalSku, quantity: stockQty, unit_cost: Number(cost_price || 0), source: "quick_add" }
          });
        }
        await syncNewProductToOtherBusinesses(conn, businessId, {
          name,
          category_id,
          manufacturer_id,
          product_type: "stock",
          allow_overselling: true,
          cost_price: cost_price || 0,
          selling_price: selling_price || 0,
          barcode: barcode || null
        });
        const [prodRows] = await conn.execute(`
      SELECT s.id, p.name as product_name, s.sku_code, s.barcode,
             s.selling_price, s.cost_price, p.product_type, p.allow_overselling,
             c.name as category_name, m.name as manufacturer_name,
             p.id as product_id, p.category_id, p.manufacturer_id,
             (SELECT SUM(quantity) FROM branch_stock WHERE sku_id = s.id) as total_stock
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      WHERE s.id = ? AND p.business_id = ?
    `, [skuId, businessId]);
        await conn.commit();
        const fullProduct = prodRows[0];
        res.json(fullProduct);
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router3.delete("/:id", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const resolved = await resolveProductAndSkus(req.params.id, businessId);
        if (!resolved) return res.status(404).json({ error: "Product not found" });
        const prodRow = await queryOne(
          "SELECT id, name FROM products WHERE id = ? AND business_id = ?",
          [resolved.productId, businessId]
        );
        await execute("UPDATE products SET deleted_at=NOW() WHERE business_id=? AND id=?", [businessId, resolved.productId]);
        const archiveDesc = `Product "${prodRow?.name || `#${resolved.productId}`}" archived`;
        if (resolved.primarySkuId) {
          await execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [resolved.primarySkuId, req.userId, ACTIVITY_TYPES.PRODUCT_ARCHIVED, archiveDesc]
          );
        }
        await recordAudit(req, {
          product_id: resolved.productId,
          activity_type: ACTIVITY_TYPES.PRODUCT_ARCHIVED,
          description: archiveDesc,
          reference_type: "product",
          reference_id: resolved.productId,
          reference_link: `/products/${resolved.productId}`
        });
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router3.get("/:id/activity", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const resolved = await resolveProductAndSkus(req.params.id, businessId);
        if (!resolved) return res.status(404).json({ error: "Product not found" });
        const { productId, skuIds } = resolved;
        const skuPlaceholders = skuIds.length > 0 ? skuIds.map(() => "?").join(",") : "NULL";
        const isPaginated = req.query.page !== void 0 || req.query.limit !== void 0 || req.query.paginated === "1";
        const pageNum = Math.max(1, Number(req.query.page) || 1);
        const limitNum = Math.min(200, Math.max(1, Number(req.query.limit) || (isPaginated ? 50 : 200)));
        const offset = (pageNum - 1) * limitNum;
        const activityTypeFilter = typeof req.query.activity_type === "string" && req.query.activity_type !== "all" ? req.query.activity_type.trim() : "";
        const searchFilter = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const unionSql = `
      SELECT 
        'log' as source,
        al.id,
        al.user_id,
        COALESCE(NULLIF(TRIM(al.activity_type), ''), 'Activity') as activity,
        COALESCE(al.description, '') as details,
        al.created_at,
        COALESCE(NULLIF(NULLIF(TRIM(al.user_name), ''), 'null'), u.name, 'System') as user_name,
        b.name as branch_name,
        COALESCE(al.reference_type, IF(al.device_id IS NOT NULL, 'device', 'product')) as reference_type,
        COALESCE(al.reference_id, al.device_id, al.product_id) as reference_id,
        COALESCE(al.reference_link, IF(al.device_id IS NOT NULL, CONCAT('/devices/', al.device_id), CONCAT('/products/', al.product_id))) as reference_link
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN branches b ON al.branch_id = b.id
      WHERE al.product_id = ?
        AND COALESCE(al.business_id, u.business_id) = ?

      UNION ALL

      SELECT 
        'product' as source,
        a.id,
        a.user_id,
        COALESCE(NULLIF(TRIM(a.activity), ''), 'Activity') as activity,
        COALESCE(a.details, '') as details,
        a.created_at,
        COALESCE(u.name, 'System') as user_name,
        NULL as branch_name,
        'product' as reference_type,
        ? as reference_id,
        CONCAT('/products/', ?) as reference_link
      FROM product_activity a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE a.sku_id IN (${skuPlaceholders})
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al2
          WHERE al2.product_id = ?
            AND al2.business_id = ?
            AND al2.activity_type = a.activity
            AND ABS(TIMESTAMPDIFF(SECOND, al2.created_at, a.created_at)) <= 2
        )

      UNION ALL

      SELECT 
        'device' as source,
        da.id,
        da.user_id,
        COALESCE(NULLIF(TRIM(da.activity), ''), 'Activity') as activity,
        COALESCE(da.details, '') as details,
        da.created_at,
        COALESCE(u.name, 'System') as user_name,
        b.name as branch_name,
        'device' as reference_type,
        d.id as reference_id,
        CONCAT('/devices/', d.id) as reference_link
      FROM device_activity da
      JOIN devices d ON da.device_id = d.id
      LEFT JOIN users u ON da.user_id = u.id
      LEFT JOIN branches b ON d.branch_id = b.id
      WHERE d.business_id = ?
        AND d.sku_id IN (${skuPlaceholders})
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al3
          WHERE (al3.device_id = da.device_id OR al3.product_id = ?)
            AND al3.business_id = ?
            AND al3.activity_type = da.activity
            AND ABS(TIMESTAMPDIFF(SECOND, al3.created_at, da.created_at)) <= 2
        )
        AND NOT EXISTS (
          SELECT 1 FROM product_activity pa2
          WHERE pa2.sku_id = d.sku_id
            AND pa2.activity = da.activity
            AND ABS(TIMESTAMPDIFF(SECOND, pa2.created_at, da.created_at)) <= 2
        )

      UNION ALL

      SELECT
        'sale' as source,
        ii.id,
        i.user_id,
        IF(ii.device_id IS NOT NULL, 'Device Sold', 'Product Sold') as activity,
        CONCAT(
          'Sold ', ii.quantity, ' unit(s) on Invoice ', i.invoice_number,
          ' (\u20AC', FORMAT(COALESCE(ii.total, 0), 2), ')',
          IF(ii.notes IS NOT NULL AND TRIM(ii.notes) != '', CONCAT(' \u2014 ', ii.notes), '')
        ) as details,
        i.created_at,
        COALESCE(u.name, 'System') as user_name,
        b.name as branch_name,
        'invoice' as reference_type,
        i.id as reference_id,
        CONCAT('/invoices/', i.id) as reference_link
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      LEFT JOIN users u ON i.user_id = u.id
      LEFT JOIN branches b ON i.branch_id = b.id
      WHERE i.business_id = ?
        AND ii.sku_id IN (${skuPlaceholders})
        AND COALESCE(i.type, 'sale') != 'credit_note'
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al4
          WHERE al4.product_id = ?
            AND al4.business_id = ?
            AND al4.activity_type IN ('Product Sold', 'Device Sold')
            AND (al4.reference_id = i.id OR ABS(TIMESTAMPDIFF(SECOND, al4.created_at, i.created_at)) <= 5)
        )
        AND NOT EXISTS (
          SELECT 1 FROM product_activity pa4
          WHERE pa4.sku_id = ii.sku_id
            AND pa4.activity IN ('Product Sold', 'Device Sold')
            AND ABS(TIMESTAMPDIFF(SECOND, pa4.created_at, i.created_at)) <= 5
        )
        AND NOT (
          ii.device_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM device_activity da4
            WHERE da4.device_id = ii.device_id
              AND da4.activity = 'Device Sold'
          )
        )

      UNION ALL

      SELECT
        'refund' as source,
        ii.id,
        i.user_id,
        'Product Returned' as activity,
        IF(
          i.type = 'credit_note',
          CONCAT('Returned ', ii.quantity, ' unit(s) via Credit Note ', i.invoice_number, ' (\u20AC', FORMAT(COALESCE(ii.total, 0), 2), ')'),
          CONCAT('Returned ', COALESCE(ii.refunded_quantity, ii.quantity), ' unit(s) on Invoice ', i.invoice_number, ' (\u20AC', FORMAT(COALESCE(ii.price, 0) * COALESCE(ii.refunded_quantity, ii.quantity), 2), ')')
        ) as details,
        i.created_at,
        COALESCE(u.name, 'System') as user_name,
        b.name as branch_name,
        'invoice' as reference_type,
        COALESCE(i.parent_invoice_id, i.id) as reference_id,
        CONCAT('/invoices/', COALESCE(i.parent_invoice_id, i.id)) as reference_link
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id = i.id
      LEFT JOIN users u ON i.user_id = u.id
      LEFT JOIN branches b ON i.branch_id = b.id
      WHERE i.business_id = ?
        AND ii.sku_id IN (${skuPlaceholders})
        AND (
          i.type = 'credit_note'
          OR (
            COALESCE(ii.refunded_quantity, 0) > 0
            AND NOT EXISTS (
              SELECT 1 FROM invoices cn
              WHERE cn.parent_invoice_id = i.id
                AND cn.type = 'credit_note'
            )
          )
        )
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al5
          WHERE al5.product_id = ?
            AND al5.business_id = ?
            AND al5.activity_type = 'Product Returned'
            AND (al5.reference_id = i.id OR al5.reference_id = i.parent_invoice_id OR ABS(TIMESTAMPDIFF(SECOND, al5.created_at, i.created_at)) <= 5)
        )
        AND NOT EXISTS (
          SELECT 1 FROM product_activity pa5
          WHERE pa5.sku_id = ii.sku_id
            AND pa5.activity = 'Product Returned'
            AND ABS(TIMESTAMPDIFF(SECOND, pa5.created_at, i.created_at)) <= 5
        )

      UNION ALL

      SELECT
        'movement' as source,
        im.id,
        im.created_by as user_id,
        'Stock Added' as activity,
        CONCAT(
          'Added ', im.quantity, ' unit(s) to inventory',
          IF(po.po_number IS NOT NULL, CONCAT(' via PO: ', po.po_number), IF(im.reference_type = 'quick_add', ' (Quick Add)', '')),
          ' (Unit Cost: \u20AC', FORMAT(COALESCE(im.unit_cost, 0), 2), ')'
        ) as details,
        im.created_at,
        COALESCE(u.name, 'System') as user_name,
        b.name as branch_name,
        'product' as reference_type,
        ? as reference_id,
        CONCAT('/products/', ?) as reference_link
      FROM inventory_movements im
      LEFT JOIN purchase_orders po ON im.reference_type = 'purchase_order' AND im.reference_id = po.id
      LEFT JOIN users u ON im.created_by = u.id
      LEFT JOIN branches b ON im.branch_id = b.id
      WHERE im.business_id = ?
        AND im.sku_id IN (${skuPlaceholders})
        AND im.device_id IS NULL
        AND im.movement_type IN ('purchase', 'adjustment')
        AND im.quantity > 0
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al6
          WHERE al6.product_id = ?
            AND al6.business_id = ?
            AND al6.activity_type IN ('Stock Added', 'Device Created')
            AND ABS(TIMESTAMPDIFF(SECOND, al6.created_at, im.created_at)) <= 5
        )
        AND NOT EXISTS (
          SELECT 1 FROM product_activity pa6
          WHERE pa6.sku_id = im.sku_id
            AND pa6.activity IN ('Stock Added', 'Device Created')
            AND ABS(TIMESTAMPDIFF(SECOND, pa6.created_at, im.created_at)) <= 5
        )

      UNION ALL

      SELECT
        'transfer' as source,
        dt.id,
        dt.initiated_by as user_id,
        CASE
          WHEN dt.status = 'completed' THEN 'Transfer Received'
          WHEN dt.status = 'cancelled' THEN 'Transfer Cancelled'
          ELSE 'Transfer Dispatched'
        END as activity,
        CONCAT(
          'Transfer #', dt.id, ': ',
          COALESCE(dt.quantity, 1), ' unit(s) from ',
          COALESCE(fb.name, 'Origin'), ' to ', COALESCE(tb.name, 'Destination'),
          ' (Status: ', COALESCE(dt.status, 'pending'), ')'
        ) as details,
        COALESCE(dt.completed_at, dt.created_at) as created_at,
        COALESCE(u.name, 'System') as user_name,
        COALESCE(tb.name, fb.name) as branch_name,
        'product' as reference_type,
        ? as reference_id,
        CONCAT('/products/', ?) as reference_link
      FROM device_transfers dt
      LEFT JOIN users u ON dt.initiated_by = u.id
      LEFT JOIN branches fb ON dt.from_branch_id = fb.id
      LEFT JOIN branches tb ON dt.to_branch_id = tb.id
      WHERE dt.business_id = ?
        AND dt.device_id IS NULL
        AND dt.sku_id IN (${skuPlaceholders})
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al7
          WHERE al7.product_id = ?
            AND al7.business_id = ?
            AND al7.activity_type IN ('Transfer Dispatched', 'Transfer Received', 'Transfer Cancelled')
            AND ABS(TIMESTAMPDIFF(SECOND, al7.created_at, dt.created_at)) <= 5
        )

      UNION ALL

      SELECT
        'created' as source,
        p.id,
        NULL as user_id,
        'Product Created' as activity,
        CONCAT('Product "', p.name, '" initialized in catalog (SKU: ', COALESCE(ps.sku_code, 'N/A'), ')') as details,
        p.created_at,
        'System' as user_name,
        NULL as branch_name,
        'product' as reference_type,
        p.id as reference_id,
        CONCAT('/products/', p.id) as reference_link
      FROM products p
      LEFT JOIN product_skus ps ON ps.id = (SELECT id FROM product_skus WHERE product_id = p.id ORDER BY id ASC LIMIT 1)
      WHERE p.id = ?
        AND p.business_id = ?
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al8
          WHERE al8.product_id = p.id
            AND al8.business_id = p.business_id
            AND al8.activity_type IN ('Product Created', 'Product Imported')
        )
        AND NOT EXISTS (
          SELECT 1 FROM product_activity pa8
          JOIN product_skus ps8 ON pa8.sku_id = ps8.id
          WHERE ps8.product_id = p.id
            AND pa8.activity IN ('Product Created', 'Product Imported')
        )
    `;
        const baseParams = [
          // Leg 1: activity_logs
          productId,
          businessId,
          // Leg 2: product_activity
          productId,
          productId,
          ...skuIds,
          productId,
          businessId,
          // Leg 3: device_activity
          businessId,
          ...skuIds,
          productId,
          businessId,
          // Leg 4: invoice_items (sales)
          businessId,
          ...skuIds,
          productId,
          businessId,
          // Leg 5: invoice_items (refunds / credit notes)
          businessId,
          ...skuIds,
          productId,
          businessId,
          // Leg 6: inventory_movements (PO / adjustments)
          productId,
          productId,
          businessId,
          ...skuIds,
          productId,
          businessId,
          // Leg 7: device_transfers (non-serialized stock transfers)
          productId,
          productId,
          businessId,
          ...skuIds,
          productId,
          businessId,
          // Leg 8: products (synthetic creation fallback)
          productId,
          businessId
        ];
        const filterClauses = [];
        const filterParams = [];
        if (activityTypeFilter) {
          filterClauses.push("feed.activity = ?");
          filterParams.push(activityTypeFilter);
        }
        if (searchFilter) {
          filterClauses.push('(feed.details LIKE ? OR feed.activity LIKE ? OR feed.user_name LIKE ? OR COALESCE(feed.branch_name, "") LIKE ?)');
          const like = `%${searchFilter}%`;
          filterParams.push(like, like, like, like);
        }
        const whereSql = filterClauses.length > 0 ? `WHERE ${filterClauses.join(" AND ")}` : "";
        const acts = await query(`
      SELECT * FROM (${unionSql}) as feed
      ${whereSql}
      ORDER BY feed.created_at DESC
      LIMIT ${limitNum} OFFSET ${offset}
    `, [...baseParams, ...filterParams]);
        if (!isPaginated) {
          return res.json(acts);
        }
        const [countRow, typeRows] = await Promise.all([
          queryOne(`SELECT COUNT(*) as total FROM (${unionSql}) as feed ${whereSql}`, [...baseParams, ...filterParams]),
          query(`SELECT DISTINCT feed.activity FROM (${unionSql}) as feed ORDER BY feed.activity ASC`, baseParams)
        ]);
        res.json({
          data: acts,
          total: Number(countRow?.total || 0),
          page: pageNum,
          limit: limitNum,
          activityTypes: typeRows.map((r) => r.activity).filter(Boolean)
        });
      } catch (e) {
        next(e);
      }
    });
    productActivitySchema = z4.object({
      activity: z4.string().trim().max(100).optional(),
      details: z4.string().trim().min(1, "Note details are required").max(1e3)
    });
    router3.post("/:id/activity", async (req, res, next) => {
      try {
        const { activity, details } = productActivitySchema.parse(req.body);
        const businessId = req.user.business_id;
        const resolved = await resolveProductAndSkus(req.params.id, businessId);
        if (!resolved) return res.status(404).json({ error: "Product not found" });
        const actLabel = activity || ACTIVITY_TYPES.NOTE_ADDED;
        if (resolved.primarySkuId) {
          await execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [resolved.primarySkuId, req.userId, actLabel, details]
          );
        }
        await recordAudit(req, {
          product_id: resolved.productId,
          activity_type: actLabel,
          description: details,
          reference_type: "product",
          reference_id: resolved.productId,
          reference_link: `/products/${resolved.productId}`
        });
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router3.get("/:skuId/devices", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const resolved = await resolveProductAndSkus(req.params.skuId, businessId);
        if (!resolved) return res.json([]);
        const { skuIds } = resolved;
        if (skuIds.length === 0) return res.json([]);
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        const branchId = req.query.branch_id || req.user.branch_id;
        const skuPlaceholders = skuIds.map(() => "?").join(",");
        let filterClause = "";
        const params = [...skuIds, businessId];
        if (!isSuper && branchId) {
          filterClause = "AND d.branch_id = ?";
          params.push(Number(branchId));
        } else if (branchId && branchId !== "all") {
          filterClause = "AND d.branch_id = ?";
          params.push(Number(branchId));
        }
        const devices = await query(`
      SELECT d.id, d.business_id, d.branch_id, d.user_id,
             COALESCE(NULLIF(TRIM(d.imei), ''), d.imei_serial, '') as imei,
             d.color, d.gb, d.ram, d.\`condition\`, d.status, d.cost_price, d.selling_price, d.created_at,
             (
               SELECT inv.invoice_number
               FROM invoice_items ii
               JOIN invoices inv ON ii.invoice_id = inv.id
               WHERE ii.device_id = d.id
                 AND inv.status != 'refunded'
                 AND COALESCE(inv.type, 'sale') != 'credit_note'
                 AND COALESCE(ii.refunded_quantity, 0) < ii.quantity
               ORDER BY inv.created_at DESC, ii.id DESC
               LIMIT 1
             ) as invoice_number,
             b.name as branch_name, u.name as user_name, p.name as product_name, s.sku_code
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id = s.id
      LEFT JOIN products p ON s.product_id = p.id
      LEFT JOIN branches b ON d.branch_id = b.id
      LEFT JOIN users u ON d.user_id = u.id
      WHERE d.sku_id IN (${skuPlaceholders})
        AND d.business_id = ?
        ${filterClause}
      ORDER BY d.created_at DESC
    `, params);
        res.json(devices);
      } catch (e) {
        next(e);
      }
    });
    router3.get("/:skuId/available-devices", async (req, res, next) => {
      try {
        const isSuper = req.user.role === "superadmin";
        const branchId = req.query.branch_id || req.user.branch_id;
        let filterClause = "";
        const params = [req.params.skuId, req.params.skuId, req.user.business_id];
        if (!isSuper && branchId) {
          filterClause = "AND d.branch_id = ?";
          params.push(Number(branchId));
        } else if (branchId && branchId !== "all") {
          filterClause = "AND d.branch_id = ?";
          params.push(Number(branchId));
        }
        const devices = await query(`
      SELECT d.id, d.business_id, d.branch_id, d.user_id, d.imei, d.cost_price, d.selling_price, d.status, d.created_at,
             b.name as branch_name, u.name as user_name
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id = s.id
      LEFT JOIN branches b ON d.branch_id = b.id
      LEFT JOIN users u ON d.user_id = u.id
      WHERE (d.sku_id = ? OR s.product_id = ?)
        AND d.status = 'in_stock'
        AND d.business_id = ?
        ${filterClause}
      ORDER BY d.created_at DESC
    `, params);
        res.json(devices);
      } catch (e) {
        next(e);
      }
    });
    router3.get("/categories/all", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM categories WHERE business_id=?", [req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    router3.get("/manufacturers/all", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM manufacturers WHERE business_id=?", [req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    router3.post("/sync-catalog", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [allProds] = await conn.execute(`
      SELECT p.id, p.business_id, p.name, p.category_id, p.manufacturer_id, p.product_type,
             p.allow_overselling, p.min_stock_level, p.is_taxable, p.require_note,
             p.min_sales_price, p.additional_description, p.alert_message,
             s.cost_price, s.selling_price, s.barcode
      FROM products p
      LEFT JOIN product_skus s ON s.product_id = p.id
      JOIN businesses b ON p.business_id = b.id
      WHERE p.deleted_at IS NULL AND b.deleted_at IS NULL
      ORDER BY p.id ASC
    `);
        const seenNames = /* @__PURE__ */ new Set();
        let syncedCount = 0;
        for (const prod of allProds) {
          const cleanKey = String(prod.name || "").trim().toLowerCase().replace(/\s+/g, " ");
          if (!cleanKey || seenNames.has(cleanKey)) continue;
          seenNames.add(cleanKey);
          await syncNewProductToOtherBusinesses(conn, prod.business_id, {
            name: String(prod.name).trim().replace(/\s+/g, " "),
            category_id: prod.category_id,
            manufacturer_id: prod.manufacturer_id,
            product_type: prod.product_type,
            allow_overselling: prod.allow_overselling,
            min_stock_level: prod.min_stock_level,
            is_taxable: prod.is_taxable,
            require_note: prod.require_note,
            min_sales_price: prod.min_sales_price,
            additional_description: prod.additional_description,
            alert_message: prod.alert_message,
            cost_price: prod.cost_price,
            selling_price: prod.selling_price,
            barcode: prod.barcode
          });
          syncedCount++;
        }
        await conn.commit();
        res.json({ success: true, uniqueCatalogProductsChecked: syncedCount });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    products_default = router3;
  }
});

// src/routes/customers.ts
var customers_exports = {};
__export(customers_exports, {
  default: () => customers_default
});
import { Router as Router4 } from "express";
import { z as z5 } from "zod";
var router4, customerSchema, depositSchema, walletAdjustmentSchema, customers_default;
var init_customers = __esm({
  "src/routes/customers.ts"() {
    init_mysql();
    init_activityLogger();
    router4 = Router4();
    router4.get("/", async (req, res, next) => {
      try {
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const sql = isDeveloper || !branchId ? "SELECT * FROM customers WHERE business_id=? AND deleted_at IS NULL" : "SELECT * FROM customers WHERE business_id=? AND branch_id=? AND deleted_at IS NULL";
        const params = isDeveloper || !branchId ? [req.user.business_id] : [req.user.business_id, branchId];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router4.get("/:id", async (req, res, next) => {
      try {
        const isSuper = req.user.role === "superadmin";
        const sql = isSuper ? "SELECT * FROM customers WHERE id=? AND business_id=?" : "SELECT * FROM customers WHERE id=? AND business_id=? AND branch_id=?";
        const params = isSuper ? [req.params.id, req.user.business_id] : [req.params.id, req.user.business_id, req.user.branch_id];
        const c = await queryOne(sql, params);
        if (!c) return res.status(404).json({ error: "Customer not found" });
        res.json(c);
      } catch (e) {
        next(e);
      }
    });
    customerSchema = z5.object({
      name: z5.string().nullable().optional(),
      phone: z5.string().nullable().optional(),
      email: z5.string().email("Invalid email").optional().or(z5.literal("")).or(z5.null()),
      first_name: z5.string().nullable().optional(),
      last_name: z5.string().nullable().optional(),
      secondary_phone: z5.string().nullable().optional(),
      fax: z5.string().nullable().optional(),
      offers_email: z5.union([z5.boolean(), z5.number().transform((v) => v === 1)]).nullable().optional(),
      company: z5.string().nullable().optional(),
      customer_type: z5.string().nullable().optional(),
      address_line1: z5.string().nullable().optional(),
      address_line2: z5.string().nullable().optional(),
      city: z5.string().nullable().optional(),
      state: z5.string().nullable().optional(),
      zip_code: z5.string().nullable().optional(),
      country: z5.string().nullable().optional(),
      website: z5.string().nullable().optional(),
      alert_message: z5.string().nullable().optional()
    });
    router4.post("/", async (req, res, next) => {
      try {
        const b = customerSchema.parse(req.body);
        const stripNull = (v) => v === null || v === void 0 || v === "null" ? "" : String(v).replace(/\bnull\b/gi, "").trim();
        const derivedFirst = stripNull(b.first_name);
        const derivedLast = stripNull(b.last_name);
        const fullName = stripNull(b.name) || `${derivedFirst} ${derivedLast}`.trim() || "Unknown";
        const businessId = req.user?.business_id;
        const branchId = req.user?.branch_id ?? null;
        if (!businessId) return res.status(400).json({ error: "No business context found. Please log in again." });
        const n = (v) => v === void 0 ? null : v === "" ? null : v;
        const r = await execute(
          `
      INSERT INTO customers (business_id,branch_id,name,phone,email,first_name,last_name,secondary_phone,fax,offers_email,
        company,customer_type,address_line1,address_line2,city,state,zip_code,country,website,alert_message)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            businessId,
            branchId,
            fullName,
            n(b.phone),
            n(b.email),
            n(b.first_name),
            n(b.last_name),
            n(b.secondary_phone),
            n(b.fax),
            b.offers_email ? 1 : 0,
            n(b.company),
            n(b.customer_type),
            n(b.address_line1),
            n(b.address_line2),
            n(b.city),
            n(b.state),
            n(b.zip_code),
            n(b.country),
            n(b.website),
            n(b.alert_message)
          ]
        );
        const [newCustomer] = await pool.execute(
          "SELECT * FROM customers WHERE id = ?",
          [r.insertId]
        );
        const created = newCustomer[0];
        await recordAudit(req, {
          branch_id: branchId,
          activity_type: ACTIVITY_TYPES.CUSTOMER_CREATED,
          description: `Customer "${fullName}" created${b.phone ? ` (${b.phone})` : ""}`,
          reference_type: "customer",
          reference_id: r.insertId,
          reference_link: `/customers/${r.insertId}`
        });
        res.json(created);
      } catch (e) {
        console.error("[POST /api/customers] Error:", e.message);
        next(e);
      }
    });
    router4.put("/:id", async (req, res, next) => {
      let data;
      try {
        data = customerSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const {
        phone,
        email,
        address,
        first_name,
        last_name,
        secondary_phone,
        fax,
        offers_email,
        company,
        customer_type,
        address_line1,
        address_line2,
        city,
        state,
        zip_code,
        country,
        website,
        alert_message
      } = data;
      const stripNull = (v) => v === null || v === void 0 || v === "null" ? "" : String(v).replace(/\bnull\b/gi, "").trim();
      const derivedFirst = stripNull(first_name);
      const derivedLast = stripNull(last_name);
      const name = stripNull(data.name) || `${derivedFirst} ${derivedLast}`.trim() || "Unknown";
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        const checkSql = isSuper ? "SELECT * FROM customers WHERE id=? AND business_id=?" : "SELECT * FROM customers WHERE id=? AND business_id=? AND branch_id=?";
        const checkParams = isSuper ? [req.params.id, req.user.business_id] : [req.params.id, req.user.business_id, req.user.branch_id];
        const [oldRows] = await conn.execute(checkSql, checkParams);
        const old = oldRows[0];
        if (!old) throw Object.assign(new Error("Customer not found or access denied"), { status: 404 });
        await conn.execute(
          `
      UPDATE customers SET name=?,phone=?,email=?,address=?,first_name=?,last_name=?,secondary_phone=?,fax=?,offers_email=?,
        company=?,customer_type=?,address_line1=?,address_line2=?,city=?,state=?,zip_code=?,country=?,website=?,alert_message=?
      WHERE id=? AND business_id=?`,
          [
            name,
            phone,
            email,
            address,
            first_name,
            last_name,
            secondary_phone,
            fax,
            offers_email ? 1 : 0,
            company,
            customer_type,
            address_line1,
            address_line2,
            city,
            state,
            zip_code,
            country,
            website,
            alert_message,
            req.params.id,
            req.user.business_id
          ]
        );
        const custDiff = diffFields(
          old,
          { name, phone, email },
          [
            { key: "name", label: "Name" },
            { key: "phone", label: "Phone" },
            { key: "email", label: "Email" }
          ]
        );
        if (custDiff.changes.length) {
          await conn.execute(
            "INSERT INTO customer_activity (customer_id,user_id,activity,details) VALUES (?,?,?,?)",
            [req.params.id, req.userId, ACTIVITY_TYPES.CUSTOMER_UPDATED, custDiff.summary]
          );
          await recordAudit(req, {
            conn,
            branch_id: old.branch_id ?? req.user.branch_id,
            activity_type: ACTIVITY_TYPES.CUSTOMER_UPDATED,
            description: `Customer "${old.name || name}" updated: ${custDiff.summary}`,
            reference_type: "customer",
            reference_id: Number(req.params.id),
            reference_link: `/customers/${req.params.id}`,
            metadata: { diff: custDiff.diff }
          });
        }
        await conn.commit();
        res.json({ success: true });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router4.delete("/:id", async (req, res, next) => {
      try {
        const isSuper = req.user.role === "superadmin";
        const sql = isSuper ? "UPDATE customers SET deleted_at=NOW() WHERE id=? AND business_id=?" : "UPDATE customers SET deleted_at=NOW() WHERE id=? AND business_id=? AND branch_id=?";
        const params = isSuper ? [req.params.id, req.user.business_id] : [req.params.id, req.user.business_id, req.user.branch_id];
        const r = await execute(sql, params);
        if (r.affectedRows === 0) return res.status(404).json({ error: "Customer not found or access denied" });
        await recordAudit(req, {
          activity_type: ACTIVITY_TYPES.CUSTOMER_DELETED,
          description: `Customer #${req.params.id} deleted`,
          reference_type: "customer",
          reference_id: Number(req.params.id)
        });
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router4.get("/:id/invoices", async (req, res, next) => {
      try {
        const sql = `
      SELECT i.* FROM invoices i
      JOIN customers c ON i.customer_id=c.id
      WHERE i.customer_id=? AND c.business_id=? ${req.user.role !== "superadmin" ? "AND c.branch_id=?" : ""}
      ORDER BY i.created_at DESC
    `;
        const params = req.user.role !== "superadmin" ? [req.params.id, req.user.business_id, req.user.branch_id] : [req.params.id, req.user.business_id];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router4.get("/:id/credit-notes", async (req, res, next) => {
      try {
        res.json(await query(`
      SELECT cn.*, orig.invoice_number as original_invoice_number
      FROM credit_notes cn
      LEFT JOIN invoices orig ON cn.original_invoice_id = orig.id
      WHERE cn.customer_id = ? AND cn.business_id = ?
      ORDER BY cn.created_at DESC
    `, [req.params.id, req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    router4.get("/:id/payments", async (req, res, next) => {
      try {
        res.json(await query(`
      SELECT p.*, i.invoice_number FROM payments p
      LEFT JOIN invoices i ON p.invoice_id=i.id
      JOIN customers c ON p.customer_id=c.id
      WHERE p.customer_id=? AND c.business_id=? ORDER BY p.paid_at DESC
    `, [req.params.id, req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    router4.get("/:id/ledger", async (req, res, next) => {
      try {
        res.json(await query(`
      SELECT p.*, i.invoice_number FROM payments p
      LEFT JOIN invoices i ON p.invoice_id=i.id
      JOIN customers c ON p.customer_id=c.id
      WHERE p.customer_id=? AND c.business_id=? ORDER BY p.paid_at DESC
    `, [req.params.id, req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    router4.get("/:id/activity", async (req, res, next) => {
      try {
        const sql = `
      SELECT a.*, u.name as user_name FROM customer_activity a
      LEFT JOIN users u ON a.user_id=u.id
      JOIN customers c ON a.customer_id=c.id
      WHERE a.customer_id=? AND c.business_id=? ${req.user.role !== "superadmin" ? "AND c.branch_id=?" : ""}
      ORDER BY a.created_at DESC
    `;
        const params = req.user.role !== "superadmin" ? [req.params.id, req.user.business_id, req.user.branch_id] : [req.params.id, req.user.business_id];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    depositSchema = z5.object({
      amount: z5.coerce.number().finite().positive("Deposit amount must be greater than zero").max(1e5, "Deposit amount exceeds limit"),
      method: z5.string().trim().min(1).max(50).optional(),
      note: z5.string().max(500).optional()
    });
    walletAdjustmentSchema = z5.object({
      amount: z5.coerce.number().finite().refine((v) => Math.abs(v) >= 0.01, "Adjustment amount must be non-zero"),
      reason: z5.string().trim().min(3, "A reason is required for wallet adjustments").max(500)
    });
    router4.post("/:id/payments", async (req, res, next) => {
      let data;
      try {
        data = depositSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { amount, method, note } = data;
      const numAmount = Math.round(Number(amount) * 100) / 100;
      const effectiveMethod = (method || "Cash").trim();
      const methodLower = effectiveMethod.toLowerCase();
      if (methodLower.includes("wallet") || methodLower.includes("store credit") || methodLower.includes("credit note")) {
        return res.status(400).json({ error: "Wallet deposits must be paid by Cash, Card, or another real payment method." });
      }
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        const checkSql = isSuper ? "SELECT id, name FROM customers WHERE id=? AND business_id=? AND deleted_at IS NULL FOR UPDATE" : "SELECT id, name FROM customers WHERE id=? AND business_id=? AND branch_id=? AND deleted_at IS NULL FOR UPDATE";
        const checkParams = isSuper ? [req.params.id, req.user.business_id] : [req.params.id, req.user.business_id, req.user.branch_id];
        const [cRows] = await conn.execute(checkSql, checkParams);
        const cust = cRows[0];
        if (!cust) throw Object.assign(new Error("Customer not found or access denied"), { status: 404 });
        if (cust.name === "Walk-in Customer") {
          throw Object.assign(new Error("Walk-in Customer cannot hold a wallet balance. Please select a named customer."), { status: 400 });
        }
        const branchPrefix = await getBranchPrefix(req.user.branch_id);
        const now = /* @__PURE__ */ new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const yymm = `${yy}${mm}`;
        const invoicePrefix = `${branchPrefix}-${yymm}`;
        const [lastDE] = await conn.execute(
          "SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? AND business_id=? ORDER BY id DESC LIMIT 1 FOR UPDATE",
          [`${invoicePrefix}-%`, req.user.business_id]
        );
        let nextDENum = 1;
        if (lastDE.length > 0) {
          const parts = String(lastDE[0].invoice_number).split("-");
          const lastNum = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(lastNum)) nextDENum = lastNum + 1;
        }
        const invoiceNumber = `${invoicePrefix}-${String(nextDENum).padStart(4, "0")}`;
        const [invR] = await conn.execute(
          `INSERT INTO invoices (business_id, branch_id, user_id, customer_id, invoice_number, type, 
        subtotal, tax_total, discount_total, grand_total, paid_amount, due_amount, status)
       VALUES (?, ?, ?, ?, ?, 'deposit', ?, 0, 0, ?, ?, 0, 'paid')`,
          [req.user.business_id, req.user.branch_id, req.userId, req.params.id, invoiceNumber, numAmount, numAmount, numAmount]
        );
        const invoiceId = invR.insertId;
        await conn.execute(
          "INSERT INTO payments (customer_id, invoice_id, type, method, amount) VALUES (?,?,?,?,?)",
          [req.params.id, invoiceId, "deposit", effectiveMethod, numAmount]
        );
        await conn.execute("UPDATE customers SET wallet_balance=COALESCE(wallet_balance,0)+? WHERE id=? AND business_id=?", [numAmount, req.params.id, req.user.business_id]);
        await conn.execute(
          "INSERT INTO customer_activity (customer_id,user_id,activity,details) VALUES (?,?,?,?)",
          [req.params.id, req.userId, "Deposit Received", `Wallet deposit of \u20AC${numAmount.toFixed(2)} received via ${effectiveMethod}. Invoice: ${invoiceNumber}.${note ? ` ${note}` : ""}`]
        );
        await conn.commit();
        res.json({ success: true, invoice_number: invoiceNumber });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router4.post("/:id/wallet-adjustment", async (req, res, next) => {
      const allowedRoles = ["admin", "superadmin", "developer"];
      if (!allowedRoles.includes(String(req.user?.role || "").toLowerCase())) {
        return res.status(403).json({ error: "Only admins can perform manual wallet adjustments." });
      }
      let data;
      try {
        data = walletAdjustmentSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const delta = Math.round(Number(data.amount) * 100) / 100;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        const checkSql = isSuper ? "SELECT id, name, wallet_balance FROM customers WHERE id=? AND business_id=? AND deleted_at IS NULL FOR UPDATE" : "SELECT id, name, wallet_balance FROM customers WHERE id=? AND business_id=? AND branch_id=? AND deleted_at IS NULL FOR UPDATE";
        const checkParams = isSuper ? [req.params.id, req.user.business_id] : [req.params.id, req.user.business_id, req.user.branch_id];
        const [rows] = await conn.execute(checkSql, checkParams);
        const cust = rows[0];
        if (!cust) throw Object.assign(new Error("Customer not found or access denied"), { status: 404 });
        if (cust.name === "Walk-in Customer") {
          throw Object.assign(new Error("Cannot adjust wallet balance for Walk-in Customer."), { status: 400 });
        }
        const oldBalance = Math.round((Number(cust.wallet_balance) || 0) * 100) / 100;
        const newBalance = Math.round((oldBalance + delta) * 100) / 100;
        if (newBalance < 0) {
          throw Object.assign(
            new Error(`Adjustment would result in a negative wallet balance (Current: \u20AC${oldBalance.toFixed(2)}, Adjustment: \u20AC${delta.toFixed(2)}).`),
            { status: 400 }
          );
        }
        await conn.execute(
          "UPDATE customers SET wallet_balance = ? WHERE id = ? AND business_id = ?",
          [newBalance, req.params.id, req.user.business_id]
        );
        const sign = delta >= 0 ? "+" : "-";
        const details = `Wallet adjusted ${sign}\u20AC${Math.abs(delta).toFixed(2)} (\u20AC${oldBalance.toFixed(2)} -> \u20AC${newBalance.toFixed(2)}). Reason: ${data.reason}`;
        await conn.execute(
          "INSERT INTO customer_activity (customer_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
          [req.params.id, req.userId, ACTIVITY_TYPES.WALLET_ADJUSTMENT, details]
        );
        await recordAudit(req, {
          conn,
          activity_type: ACTIVITY_TYPES.WALLET_ADJUSTMENT,
          description: details,
          reference_type: "customer",
          reference_id: Number(req.params.id),
          reference_link: `/customers/${req.params.id}`,
          metadata: { old_balance: oldBalance, new_balance: newBalance, delta, reason: data.reason },
          strict: true
        });
        await conn.commit();
        res.json({ success: true, old_balance: oldBalance, new_balance: newBalance, delta });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    customers_default = router4;
  }
});

// src/services/smsService.ts
function parseRecipients(raw) {
  if (!raw) return [];
  const parts = String(raw).split(/[,;\n\r]+/).map((p) => p.trim().replace(/[\s()-]/g, "")).filter((p) => p.length >= 7);
  return Array.from(new Set(parts));
}
async function getSmsConfig(businessId) {
  const envKey = process.env.SMS_API_KEY?.trim() || "";
  const row = await queryOne(
    "SELECT * FROM sms_settings WHERE business_id = ? LIMIT 1",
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
  let decryptedKey = "";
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
async function sendSendmodeSms(opts) {
  const cfg = { ...await getSmsConfig(opts.businessId), ...opts.overrideConfig || {} };
  const cleanRecipients = Array.from(
    new Set(opts.recipients.map((r) => r.trim().replace(/[\s()-]/g, "")).filter((r) => r.length >= 7))
  );
  if (!cfg.api_key) {
    const err = "SMS API key is not configured";
    await logSmsAttempt(opts, cleanRecipients, "failed", null, err);
    return { success: false, status: 0, responseText: "", error: err };
  }
  if (cleanRecipients.length === 0) {
    const err = "No valid recipient phone numbers configured";
    await logSmsAttempt(opts, ["none"], "failed", null, err);
    return { success: false, status: 0, responseText: "", error: err };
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
  const timeout = setTimeout(() => controller.abort(), 8e3);
  try {
    const resp = await fetch(cfg.api_url || DEFAULT_SMS_API_URL, {
      method: "POST",
      headers: {
        Authorization: cfg.api_key,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: formBody,
      signal: controller.signal
    });
    const responseText = await resp.text().catch(() => "");
    const ok = resp.ok;
    await logSmsAttempt(
      opts,
      cleanRecipients,
      ok ? "sent" : "failed",
      responseText,
      ok ? null : `HTTP ${resp.status}: ${responseText.slice(0, 300)}`
    );
    return {
      success: ok,
      status: resp.status,
      responseText,
      error: ok ? void 0 : `Gateway returned HTTP ${resp.status}`
    };
  } catch (err) {
    const errMsg = err?.name === "AbortError" ? "SMS gateway request timed out (8s)" : err?.message || "Unknown SMS error";
    await logSmsAttempt(opts, cleanRecipients, "failed", null, errMsg);
    return { success: false, status: 0, responseText: "", error: errMsg };
  } finally {
    clearTimeout(timeout);
  }
}
async function logSmsAttempt(opts, recipients, status, providerResponse, errorMessage) {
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
          providerResponse ? providerResponse.slice(0, 1e3) : null,
          errorMessage ? errorMessage.slice(0, 500) : null
        ]
      );
    }
  } catch (logErr) {
    console.warn("[SMS] Failed to write sms_logs:", logErr?.message);
  }
}
async function resolveBranchLabel(branchId) {
  if (!branchId) return "Store";
  try {
    const row = await queryOne("SELECT name FROM branches WHERE id = ? LIMIT 1", [branchId]);
    return row?.name || "Store";
  } catch {
    return "Store";
  }
}
async function dispatchSerializedSaleSms(params) {
  try {
    if (!params.devices || params.devices.length === 0) return;
    const cfg = await getSmsConfig(params.businessId);
    if (!cfg.is_enabled || !cfg.notify_on_serialized_sale) return;
    const recipients = parseRecipients(cfg.sale_recipient_phones);
    if (recipients.length === 0) return;
    const branchName = await resolveBranchLabel(params.branchId);
    let msg;
    if (params.devices.length === 1) {
      const d = params.devices[0];
      const imeiLabel = d.imei ? `IMEI: ${d.imei}` : `Device #${d.device_id}`;
      msg = `[${branchName}] Sold: ${d.product_name} (${imeiLabel}) for \u20AC${Number(d.total || 0).toFixed(2)} on ${params.invoiceNumber} by ${params.cashierName}.`;
    } else {
      const totalAmt = params.devices.reduce((s, d) => s + Number(d.total || 0), 0);
      const summary = params.devices.map((d) => `${d.product_name} [${d.imei || `#${d.device_id}`}]`).join(", ");
      msg = `[${branchName}] Sold ${params.devices.length} devices (\u20AC${totalAmt.toFixed(2)}) on ${params.invoiceNumber} by ${params.cashierName}: ${summary}`.slice(0, 320);
    }
    await sendSendmodeSms({
      businessId: params.businessId,
      branchId: params.branchId,
      recipients,
      message: msg,
      eventType: "serialized_sale",
      referenceType: "invoice",
      referenceId: params.invoiceId
    });
  } catch (err) {
    console.warn("[SMS] dispatchSerializedSaleSms failed:", err?.message);
  }
}
async function dispatchEodSavedSms(params) {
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
    const fmt = (n) => `\u20AC${n.toFixed(2)}`;
    const lines = [
      `END OF DAY REPORT${params.isUpdate ? " (UPDATED)" : ""}`,
      `${branchName} | ${params.reportDate}`,
      `--------------------`,
      `TODAY'S SALES`
    ];
    if (totalWallet > 5e-3) {
      lines.push(`Cash & Card: ${fmt(params.totalSales - totalWallet)}`);
      lines.push(`Paid by Wallet: ${fmt(totalWallet)}`);
    }
    lines.push(`Total Today Sales: ${fmt(params.totalSales)}`);
    if (Math.abs(params.totalDeposits) > 5e-3) {
      lines.push(`--------------------`);
      lines.push(params.totalDeposits < -5e-3 ? `DEPOSIT REFUNDS` : `NEW DEPOSITS`);
      lines.push(`Wallet Deposits: ${fmt(params.totalDeposits)}`);
    }
    lines.push(`--------------------`);
    lines.push(`REAL MONEY IN`);
    lines.push(`Cash: ${fmt(totalCash)}`);
    lines.push(`Card: ${fmt(totalCard)}`);
    if (Math.abs(totalOther) > 5e-3) {
      lines.push(`Other: ${fmt(totalOther)}`);
    }
    lines.push(`${Math.abs(totalOther) > 5e-3 ? "Total Money In" : "Total Cash & Card"}: ${fmt(totalRealMoneyIn)}`);
    if (params.comments && params.comments.trim()) {
      lines.push(`--------------------`);
      lines.push(`Notes: ${params.comments.trim()}`);
    }
    lines.push(`--------------------`);
    lines.push(`Saved by: ${params.savedBy}`);
    const msg = lines.join("\n");
    await sendSendmodeSms({
      businessId: params.businessId,
      branchId: params.branchId,
      recipients,
      message: msg,
      eventType: "eod_save",
      referenceType: "closing_report",
      referenceId: params.reportId
    });
  } catch (err) {
    console.warn("[SMS] dispatchEodSavedSms failed:", err?.message);
  }
}
async function getRecentSmsLogs(businessId, limit = 30) {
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
var DEFAULT_SMS_RECIPIENTS, DEFAULT_SMS_API_URL, DEFAULT_SMS_SENDER_ID;
var init_smsService = __esm({
  "src/services/smsService.ts"() {
    init_mysql();
    init_crypto();
    DEFAULT_SMS_RECIPIENTS = "+353892541111, +353871133490";
    DEFAULT_SMS_API_URL = "https://rest.sendmode.com/v2/send";
    DEFAULT_SMS_SENDER_ID = "Sendmode";
  }
});

// src/routes/invoices.ts
var invoices_exports = {};
__export(invoices_exports, {
  default: () => invoices_default
});
import { Router as Router5 } from "express";
import { z as z6 } from "zod";
var router5, businessError, round2, isCreditNoteMethod, isWalletMethod, isDepositSkuCode, createInvoiceSchema, invoiceActivitySchema, invoices_default;
var init_invoices = __esm({
  "src/routes/invoices.ts"() {
    init_mysql();
    init_mailer();
    init_smsService();
    init_security();
    init_schemas();
    init_activityLogger();
    router5 = Router5();
    businessError = (message, status = 400) => Object.assign(new Error(message), { status });
    round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    isCreditNoteMethod = (p) => {
      const m = String(p?.method || "").toLowerCase();
      return Boolean(p?.credit_note_id || p?.credit_note_number || m.startsWith("credit note"));
    };
    isWalletMethod = (p) => {
      if (isCreditNoteMethod(p)) return false;
      const m = String(p?.method || "").trim().toLowerCase();
      return m === "wallet" || m === "customer wallet" || m === "store credit";
    };
    isDepositSkuCode = (skuCode) => String(skuCode || "").toUpperCase().startsWith("DEPOSIT-WALLET-");
    router5.get("/suggestions", async (req, res, next) => {
      try {
        const { q } = req.query;
        if (!q || q.trim().length < 1) return res.json([]);
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const searchTerm = q.trim();
        const digitsOnly = searchTerm.replace(/\D/g, "");
        const num = digitsOnly ? parseInt(digitsOnly, 10) : null;
        let sql = `
      SELECT i.id, i.invoice_number, c.name as customer_name, i.grand_total, i.created_at
      FROM invoices i
      LEFT JOIN customers c ON i.customer_id=c.id
      WHERE i.business_id=?
      AND (
        i.invoice_number LIKE ?
        OR c.name LIKE ?
        ${num !== null ? "OR CAST(SUBSTRING_INDEX(i.invoice_number, '-', -1) AS UNSIGNED) = ?" : ""}
      )
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
      ORDER BY i.created_at DESC
      LIMIT 5
    `;
        const params = [req.user.business_id, `%${searchTerm}%`, `%${searchTerm}%`];
        if (num !== null) {
          params.push(num);
        }
        if (!isDeveloper && branchId) {
          params.push(branchId);
        }
        const rows = await query(sql, params);
        res.json(rows);
      } catch (e) {
        next(e);
      }
    });
    router5.get("/by-number/:invoiceNumber", async (req, res, next) => {
      try {
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const searchTerm = req.params.invoiceNumber.trim();
        const digitsOnly = searchTerm.replace(/\D/g, "");
        const num = digitsOnly ? parseInt(digitsOnly, 10) : null;
        let sql = `
      SELECT id FROM invoices 
      WHERE (
        invoice_number = ? 
        OR invoice_number LIKE ?
        ${num !== null ? "OR CAST(SUBSTRING_INDEX(invoice_number, '-', -1) AS UNSIGNED) = ?" : ""}
      )
      AND business_id=? 
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
      ORDER BY id DESC
      LIMIT 1
    `;
        const params = [searchTerm, `%${searchTerm}%`];
        if (num !== null) {
          params.push(num);
        }
        params.push(req.user.business_id);
        if (!isDeveloper && branchId) {
          params.push(branchId);
        }
        const inv = await queryOne(sql, params);
        res.json(inv || {});
      } catch (e) {
        next(e);
      }
    });
    router5.get("/export-count", async (req, res, next) => {
      try {
        const { startDate, endDate, branch_id } = req.query;
        const isDeveloper = req.user.role === "developer";
        const branchId = branch_id || req.user.branch_id;
        let whereSql = "WHERE i.business_id=?";
        const params = [req.user.business_id];
        if (!isDeveloper && branchId) {
          whereSql += " AND i.branch_id=?";
          params.push(branchId);
        } else if (branch_id) {
          whereSql += " AND i.branch_id=?";
          params.push(branch_id);
        }
        if (startDate) {
          whereSql += " AND DATE(i.created_at) >= DATE(?)";
          params.push(startDate);
        }
        if (endDate) {
          whereSql += " AND DATE(i.created_at) <= DATE(?)";
          params.push(endDate);
        }
        const rows = await query(`
      SELECT COUNT(*) as total_invoices, COALESCE(SUM(i.grand_total), 0) as total_amount
      FROM invoices i
      ${whereSql}
    `, params);
        const countRow = rows[0] || { total_invoices: 0, total_amount: 0 };
        res.json({
          total_invoices: Number(countRow.total_invoices) || 0,
          total_amount: Number(countRow.total_amount) || 0
        });
      } catch (e) {
        next(e);
      }
    });
    router5.get("/export", async (req, res, next) => {
      try {
        const { startDate, endDate, branch_id, format = "json" } = req.query;
        const isDeveloper = req.user.role === "developer";
        const branchId = branch_id || req.user.branch_id;
        let whereSql = "WHERE i.business_id=?";
        const params = [req.user.business_id];
        if (!isDeveloper && branchId) {
          whereSql += " AND i.branch_id=?";
          params.push(branchId);
        } else if (branch_id) {
          whereSql += " AND i.branch_id=?";
          params.push(branch_id);
        }
        if (startDate) {
          whereSql += " AND DATE(i.created_at) >= DATE(?)";
          params.push(startDate);
        }
        if (endDate) {
          whereSql += " AND DATE(i.created_at) <= DATE(?)";
          params.push(endDate);
        }
        const invoices = await query(`
      SELECT i.id, i.invoice_number, i.business_id, i.branch_id, b.name as branch_name,
             i.customer_id, c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
             i.subtotal, i.tax_total, i.discount_total, i.grand_total, i.paid_amount, i.due_amount,
             i.status, i.created_at, u.name as created_by_name
      FROM invoices i
      LEFT JOIN branches b ON i.branch_id=b.id
      LEFT JOIN customers c ON i.customer_id=c.id
      LEFT JOIN users u ON i.user_id=u.id
      ${whereSql}
      ORDER BY i.id ASC
    `, params);
        if (invoices.length === 0) {
          if (format === "csv") {
            res.setHeader("Content-Type", "text/csv");
            res.setHeader("Content-Disposition", `attachment; filename="invoices_export_${startDate || "all"}.csv"`);
            return res.send("Invoice Number,Date,Customer Name,Customer Phone,Customer Email,Subtotal,Tax Total,Discount Total,Grand Total,Paid Amount,Due Amount,Status,Branch Name,Created By,Item Summary,Payment Summary\n");
          }
          return res.json({
            export_version: "1.0",
            business_id: req.user.business_id,
            generated_at: (/* @__PURE__ */ new Date()).toISOString(),
            filter: { startDate, endDate, branch_id },
            total_count: 0,
            invoices: []
          });
        }
        const invoiceIds = invoices.map((inv) => inv.id);
        const placeholders = invoiceIds.map(() => "?").join(",");
        const items = await query(`
      SELECT ii.invoice_id, ii.sku_id, s.sku_code, s.barcode, p.name as product_name,
             ii.device_id, d.imei, ii.quantity, ii.price, ii.cost, ii.discount, ii.total, ii.notes
      FROM invoice_items ii
      LEFT JOIN product_skus s ON ii.sku_id=s.id
      LEFT JOIN products p ON s.product_id=p.id
      LEFT JOIN devices d ON ii.device_id=d.id
      WHERE ii.invoice_id IN (${placeholders})
    `, invoiceIds);
        const payments = await query(`
      SELECT p.invoice_id, p.method, p.amount, p.type, p.paid_at, p.paid_at as created_at
      FROM payments p
      WHERE p.invoice_id IN (${placeholders})
    `, invoiceIds);
        const itemsMap = /* @__PURE__ */ new Map();
        for (const item of items) {
          if (!itemsMap.has(item.invoice_id)) itemsMap.set(item.invoice_id, []);
          itemsMap.get(item.invoice_id).push(item);
        }
        const paymentsMap = /* @__PURE__ */ new Map();
        for (const p of payments) {
          if (!paymentsMap.has(p.invoice_id)) paymentsMap.set(p.invoice_id, []);
          paymentsMap.get(p.invoice_id).push(p);
        }
        const fullInvoices = invoices.map((inv) => ({
          ...inv,
          items: itemsMap.get(inv.id) || [],
          payments: paymentsMap.get(inv.id) || []
        }));
        if (format === "csv") {
          const escapeCsv = sanitizeCsvCell;
          const headers = [
            "Invoice Number",
            "Date",
            "Customer Name",
            "Customer Phone",
            "Customer Email",
            "Subtotal",
            "Tax Total",
            "Discount Total",
            "Grand Total",
            "Paid Amount",
            "Due Amount",
            "Status",
            "Branch Name",
            "Created By",
            "Item Summary",
            "Payment Summary"
          ];
          const rows = fullInvoices.map((inv) => {
            const itemSummary = (inv.items || []).map((it) => `${it.quantity}x ${it.product_name || "Item"} (SKU: ${it.sku_code || "N/A"}${it.imei ? `, IMEI: ${it.imei}` : ""}${it.notes ? `, Note: ${it.notes}` : ""}) @ \u20AC${(Number(it.price) || 0).toFixed(2)} = \u20AC${(Number(it.total) || 0).toFixed(2)}`).join(" | ");
            const paymentSummary = (inv.payments || []).map((p) => `${p.method}: \u20AC${(Number(p.amount) || 0).toFixed(2)}`).join(" | ");
            return [
              escapeCsv(inv.invoice_number),
              escapeCsv(new Date(inv.created_at).toISOString().split("T")[0]),
              escapeCsv(inv.customer_name || "Walk-in Customer"),
              escapeCsv(inv.customer_phone || ""),
              escapeCsv(inv.customer_email || ""),
              (Number(inv.subtotal) || 0).toFixed(2),
              (Number(inv.tax_total) || 0).toFixed(2),
              (Number(inv.discount_total) || 0).toFixed(2),
              (Number(inv.grand_total) || 0).toFixed(2),
              (Number(inv.paid_amount) || 0).toFixed(2),
              (Number(inv.due_amount) || 0).toFixed(2),
              escapeCsv(inv.status),
              escapeCsv(inv.branch_name || ""),
              escapeCsv(inv.created_by_name || ""),
              escapeCsv(itemSummary),
              escapeCsv(paymentSummary)
            ].join(",");
          });
          const csvContent = [headers.join(","), ...rows].join("\n");
          res.setHeader("Content-Type", "text/csv");
          res.setHeader("Content-Disposition", `attachment; filename="invoices_export_${startDate || "all"}_to_${endDate || "now"}.csv"`);
          return res.send(csvContent);
        }
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Content-Disposition", `attachment; filename="invoices_backup_${startDate || "all"}_to_${endDate || "now"}.json"`);
        res.json({
          export_version: "1.0",
          business_id: req.user.business_id,
          generated_at: (/* @__PURE__ */ new Date()).toISOString(),
          filter: { startDate, endDate, branch_id },
          total_count: fullInvoices.length,
          invoices: fullInvoices
        });
      } catch (e) {
        next(e);
      }
    });
    router5.post("/import", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        const { invoices, duplicateHandling = "skip" } = req.body;
        if (!Array.isArray(invoices) || invoices.length === 0) {
          return res.status(400).json({ error: "No valid invoices array found in payload" });
        }
        await conn.beginTransaction();
        let importedCount = 0;
        let skippedCount = 0;
        let errorCount = 0;
        const errors = [];
        const [wRows] = await conn.execute(
          "SELECT id FROM customers WHERE name='Walk-in Customer' AND business_id=? LIMIT 1",
          [req.user.business_id]
        );
        let defaultCustomerId = wRows[0]?.id || null;
        if (!defaultCustomerId) {
          const [newWalkin] = await conn.execute(
            "INSERT INTO customers (business_id, name, first_name, last_name) VALUES (?, 'Walk-in Customer', 'Walk-in', 'Customer')",
            [req.user.business_id]
          );
          defaultCustomerId = newWalkin.insertId;
        }
        const [existingInvRows] = await conn.query(
          "SELECT id, invoice_number FROM invoices WHERE business_id=?",
          [req.user.business_id]
        );
        const existingMap = new Map(existingInvRows.map((r) => [r.invoice_number, r.id]));
        for (const inv of invoices) {
          try {
            const invNum = inv.invoice_number || `IMP-${Date.now()}-${Math.floor(Math.random() * 1e3)}`;
            if (existingMap.has(invNum)) {
              if (duplicateHandling === "skip") {
                skippedCount++;
                continue;
              } else if (duplicateHandling === "overwrite") {
                const existingId = existingMap.get(invNum);
                await conn.execute("DELETE FROM payments WHERE invoice_id=?", [existingId]);
                await conn.execute("DELETE FROM invoice_items WHERE invoice_id=?", [existingId]);
                await conn.execute("DELETE FROM invoice_activity WHERE invoice_id=?", [existingId]);
                await conn.execute("DELETE FROM invoices WHERE id=?", [existingId]);
              }
            }
            let customerId = defaultCustomerId;
            if (inv.customer_name && inv.customer_name !== "Walk-in Customer") {
              const [custRows] = await conn.execute(
                "SELECT id FROM customers WHERE business_id=? AND (name=? OR (phone IS NOT NULL AND phone=? AND phone != '')) LIMIT 1",
                [req.user.business_id, inv.customer_name, inv.customer_phone || ""]
              );
              if (custRows.length > 0) {
                customerId = custRows[0].id;
              } else {
                const [newCust] = await conn.execute(
                  "INSERT INTO customers (business_id, name, phone, email) VALUES (?, ?, ?, ?)",
                  [req.user.business_id, inv.customer_name, inv.customer_phone || null, inv.customer_email || null]
                );
                customerId = newCust.insertId;
              }
            }
            const subtotal = Number(inv.subtotal) || 0;
            const taxTotal = Number(inv.tax_total) || 0;
            const discountTotal = Number(inv.discount_total) || 0;
            const grandTotal = Number(inv.grand_total) || 0;
            const paidAmount = Number(inv.paid_amount) || 0;
            const dueAmount = Number(inv.due_amount) || 0;
            const status = inv.status || (dueAmount > 0.01 ? paidAmount > 0 ? "partial" : "credit" : "paid");
            const createdAt = inv.created_at ? new Date(inv.created_at) : /* @__PURE__ */ new Date();
            const [invR] = await conn.execute(
              `INSERT INTO invoices 
           (business_id, branch_id, user_id, customer_id, invoice_number, subtotal, tax_total, discount_total, grand_total, paid_amount, due_amount, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                req.user.business_id,
                req.user.branch_id || null,
                req.userId,
                customerId,
                invNum,
                subtotal,
                taxTotal,
                discountTotal,
                grandTotal,
                paidAmount,
                dueAmount,
                status,
                createdAt
              ]
            );
            const invoiceId = invR.insertId;
            if (Array.isArray(inv.items)) {
              for (const item of inv.items) {
                let skuId = item.sku_id || null;
                if (!skuId && item.sku_code) {
                  const [skuRows] = await conn.execute(
                    "SELECT s.id FROM product_skus s JOIN products p ON s.product_id=p.id WHERE s.sku_code=? AND p.business_id=? LIMIT 1",
                    [item.sku_code, req.user.business_id]
                  );
                  skuId = skuRows[0]?.id || null;
                }
                await conn.execute(
                  `INSERT INTO invoice_items 
               (invoice_id, sku_id, device_id, quantity, price, cost, discount, total, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [
                    invoiceId,
                    skuId,
                    item.device_id || null,
                    Number(item.quantity) || 1,
                    Number(item.price) || 0,
                    Number(item.cost) || 0,
                    Number(item.discount) || 0,
                    Number(item.total) || 0,
                    item.notes || null
                  ]
                );
              }
            }
            if (Array.isArray(inv.payments) && inv.payments.length > 0) {
              for (const p of inv.payments) {
                await conn.execute(
                  "INSERT INTO payments (customer_id, invoice_id, type, method, amount, paid_at) VALUES (?, ?, ?, ?, ?, ?)",
                  [
                    customerId,
                    invoiceId,
                    p.type || "sale_payment",
                    p.method || "Cash",
                    Number(p.amount) || 0,
                    p.paid_at ? new Date(p.paid_at) : p.created_at ? new Date(p.created_at) : createdAt
                  ]
                );
              }
            } else if (paidAmount > 0) {
              await conn.execute(
                "INSERT INTO payments (customer_id, invoice_id, type, method, amount, paid_at) VALUES (?, ?, ?, ?, ?, ?)",
                [
                  customerId,
                  invoiceId,
                  "sale_payment",
                  inv.payment_method || "Cash",
                  paidAmount,
                  createdAt
                ]
              );
            }
            await conn.execute(
              "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [invoiceId, req.userId, "Invoice Imported", `Imported via Backup/Restore for \u20AC${grandTotal.toFixed(2)}`]
            );
            existingMap.set(invNum, invoiceId);
            importedCount++;
          } catch (itemError) {
            errorCount++;
            errors.push(`Error on invoice ${inv.invoice_number || "Unknown"}: ${itemError.message}`);
          }
        }
        await conn.commit();
        res.json({
          success: true,
          total: invoices.length,
          imported: importedCount,
          skipped: skippedCount,
          errorsCount: errorCount,
          errors: errors.slice(0, 10)
        });
      } catch (e) {
        if (conn) await conn.rollback().catch(() => {
        });
        next(e);
      } finally {
        if (conn) conn.release();
      }
    });
    router5.get("/credit-note/:cnNumber", async (req, res, next) => {
      try {
        const searchTerm = (req.params.cnNumber || "").trim();
        if (!searchTerm) return res.status(400).json({ error: "Credit Note number is required" });
        const cn = await queryOne(`
      SELECT cn.*, 
             orig.invoice_number as original_invoice_number,
             c.name as customer_name, c.phone as customer_phone, c.wallet_balance
      FROM credit_notes cn
      LEFT JOIN invoices orig ON cn.original_invoice_id = orig.id
      LEFT JOIN customers c ON cn.customer_id = c.id
      WHERE cn.business_id = ?
        AND (
          UPPER(cn.credit_note_number) = UPPER(?)
          OR UPPER(cn.credit_note_number) LIKE UPPER(?)
        )
      ORDER BY cn.id DESC
      LIMIT 1
    `, [req.user.business_id, searchTerm, `%${searchTerm}`]);
        if (!cn) {
          return res.status(404).json({ error: `Credit Note "${searchTerm}" not found` });
        }
        res.json(cn);
      } catch (e) {
        next(e);
      }
    });
    router5.get("/", async (req, res, next) => {
      try {
        const { startDate, endDate, type } = req.query;
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        let sql = `
      SELECT i.*, 
             p_inv.invoice_number as parent_invoice_number,
             c.name as customer_name,
             b.name as branch_name,
             u.name as user_name,
             u.name as created_by_name,
             (
               SELECT GROUP_CONCAT(
                 CONCAT(
                   IF(ii.quantity > 1, CONCAT(ii.quantity, 'x '), ''),
                   COALESCE(p.name, ii.notes, 'Item'),
                   IF(d.imei IS NOT NULL AND d.imei != '', CONCAT(' (', d.imei, ')'), '')
                 ) SEPARATOR ', '
               )
               FROM invoice_items ii
               LEFT JOIN product_skus s ON ii.sku_id = s.id
               LEFT JOIN products p ON s.product_id = p.id
               LEFT JOIN devices d ON ii.device_id = d.id
               WHERE ii.invoice_id = i.id
             ) as products_summary
      FROM invoices i
      LEFT JOIN invoices p_inv ON i.parent_invoice_id = p_inv.id
      LEFT JOIN customers c ON i.customer_id=c.id
      LEFT JOIN branches b ON i.branch_id=b.id
      LEFT JOIN users u ON i.user_id=u.id
      WHERE i.business_id=? ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
    `;
        const params = !isDeveloper && branchId ? [req.user.business_id, branchId] : [req.user.business_id];
        if (startDate) {
          sql += " AND i.created_at >= ?";
          params.push(startDate + " 00:00:00");
        }
        if (endDate) {
          sql += " AND i.created_at <= ?";
          params.push(endDate + " 23:59:59");
        }
        if (type && type !== "all") {
          sql += " AND i.type = ?";
          params.push(type);
        }
        sql += " ORDER BY i.created_at DESC";
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router5.get("/:id", async (req, res, next) => {
      try {
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const sql = `
      SELECT i.*, p_inv.invoice_number as parent_invoice_number,
             c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
             b.name as branch_name,
             u.name as user_name,
             u.name as created_by_name
      FROM invoices i 
      LEFT JOIN invoices p_inv ON i.parent_invoice_id=p_inv.id
      LEFT JOIN customers c ON i.customer_id=c.id 
      LEFT JOIN branches b ON i.branch_id=b.id
      LEFT JOIN users u ON i.user_id=u.id
      WHERE i.id=? AND i.business_id=? ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
    `;
        const params = !isDeveloper && branchId ? [req.params.id, req.user.business_id, branchId] : [req.params.id, req.user.business_id];
        const invoice = await queryOne(sql, params);
        if (!invoice) return res.status(404).json({ error: "Invoice not found or access denied" });
        const items = await query(`
      SELECT ii.*, p.name as product_name, s.sku_code, d.imei
      FROM invoice_items ii
      JOIN product_skus s ON ii.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      LEFT JOIN devices d ON ii.device_id=d.id
      WHERE ii.invoice_id=?
    `, [req.params.id]);
        const payments = await query("SELECT * FROM payments WHERE invoice_id=?", [req.params.id]);
        const activities = await query(`
      SELECT 
        a.id,
        a.invoice_id,
        a.user_id,
        COALESCE(NULLIF(TRIM(a.activity), ''), 'Activity') as activity,
        COALESCE(a.details, '') as details,
        a.created_at,
        COALESCE(NULLIF(NULLIF(TRIM(u.name), ''), 'null'), 'System') as user_name
      FROM invoice_activity a
      LEFT JOIN users u ON a.user_id=u.id
      WHERE a.invoice_id=?
      ORDER BY a.created_at DESC
    `, [req.params.id]);
        let credit_notes = [];
        let credit_note = null;
        try {
          credit_notes = await query(`
        SELECT cn.*, orig.invoice_number as original_invoice_number
        FROM credit_notes cn
        LEFT JOIN invoices orig ON cn.original_invoice_id = orig.id
        WHERE cn.original_invoice_id = ?
        ORDER BY cn.created_at DESC
      `, [req.params.id]);
          credit_note = await queryOne(`
        SELECT cn.*, orig.invoice_number as original_invoice_number
        FROM credit_notes cn
        LEFT JOIN invoices orig ON cn.original_invoice_id = orig.id
        WHERE cn.refund_invoice_id = ?
        LIMIT 1
      `, [req.params.id]);
        } catch {
        }
        const paymentMethod = payments.length > 1 ? "Split" : payments[0]?.method || "Cash";
        res.json({
          ...invoice,
          items,
          payments,
          activities,
          credit_notes,
          credit_note,
          payment_method: paymentMethod,
          customer: { name: invoice.customer_name, phone: invoice.customer_phone, email: invoice.customer_email }
        });
      } catch (e) {
        next(e);
      }
    });
    createInvoiceSchema = z6.object({
      customer_id: z6.number().nullable().optional(),
      subtotal: z6.number().or(z6.string().transform(Number)),
      tax_total: z6.number().or(z6.string().transform(Number)),
      tax_rate: z6.number().or(z6.string().transform(Number)).optional(),
      tax_type: z6.string().optional(),
      discount_total: z6.number().or(z6.string().transform(Number)),
      grand_total: z6.number().or(z6.string().transform(Number)),
      items: z6.array(z6.object({
        id: z6.number().optional(),
        sku_id: z6.number().optional(),
        device_id: z6.number().nullable().optional(),
        quantity: z6.number().or(z6.string().transform(Number)),
        price: z6.number().or(z6.string().transform(Number)),
        cost: z6.number().or(z6.string().transform(Number)).optional(),
        discount: z6.number().or(z6.string().transform(Number)).optional(),
        discount_type: z6.string().optional().nullable(),
        total: z6.number().or(z6.string().transform(Number)),
        is_deposit: z6.boolean().optional(),
        is_repair_payment: z6.boolean().optional(),
        repair_job_id: z6.number().or(z6.string().transform(Number)).nullable().optional(),
        notes: z6.string().optional().nullable()
      })).min(1, "Cart is empty"),
      payments: z6.array(z6.object({
        method: z6.string(),
        amount: z6.number().or(z6.string().transform(Number)).refine((v) => Number.isFinite(v) && v > 0, "Payment amount must be greater than zero"),
        credit_note_id: z6.number().optional(),
        credit_note_number: z6.string().optional()
      })).optional(),
      activities: z6.array(z6.object({
        action: z6.string().optional(),
        activity: z6.string().optional(),
        details: z6.string().optional()
      })).optional()
    });
    router5.post("/", async (req, res, next) => {
      let data;
      try {
        data = createInvoiceSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { customer_id, items, payments, activities } = data;
      let { subtotal, tax_total, tax_rate, tax_type, discount_total, grand_total } = data;
      if (!items || !items.length) return res.status(400).json({ error: "Cart is empty" });
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const skuIds = items.map((i) => i.sku_id || i.id).filter(Boolean);
        let productInfoMap = /* @__PURE__ */ new Map();
        if (skuIds.length > 0) {
          const [allProductInfo] = await conn.query(`
        SELECT s.id as sku_id, s.sku_code, s.cost_price, p.id as product_id, p.product_type, p.allow_overselling, p.name as product_name, p.business_id
        FROM product_skus s JOIN products p ON s.product_id=p.id 
        WHERE s.id IN (?)
      `, [skuIds]);
          productInfoMap = new Map(allProductInfo.map((p) => [Number(p.sku_id), p]));
        }
        const ownDepositSku = `DEPOSIT-WALLET-${req.user.business_id}`.toUpperCase();
        for (const item of items) {
          const info = productInfoMap.get(Number(item.sku_id || item.id));
          const isOwnDepositSku = Boolean(info && String(info.sku_code || "").toUpperCase() === ownDepositSku);
          const isLegacyDepositProduct = Boolean(item.is_deposit && info && info.product_type === "service" && info.product_name === "Wallet Deposit" && Number(info.business_id) === Number(req.user.business_id));
          item.is_deposit = isOwnDepositSku || isLegacyDepositProduct;
        }
        let finalCustomerId = customer_id;
        if (!finalCustomerId) {
          const [wRows] = await conn.execute(
            "SELECT id FROM customers WHERE name='Walk-in Customer' AND business_id=? LIMIT 1",
            [req.user.business_id]
          );
          finalCustomerId = wRows[0]?.id || null;
        }
        const hasDepositItem = (items || []).some((item) => item.is_deposit);
        const isDeposit = (items || []).length > 0 && (items || []).every((item) => item.is_deposit);
        const isRepair = (items || []).some((item) => item.is_repair_payment);
        const invoiceType = isRepair ? "repair" : isDeposit ? "deposit" : "sale";
        if (hasDepositItem) {
          if (!isDeposit) {
            throw businessError("Wallet deposits must be processed as a separate transaction. Please complete the sale first, then add the deposit on its own.");
          }
          const [dcRows] = await conn.execute("SELECT id, name FROM customers WHERE id = ? AND business_id = ? AND deleted_at IS NULL", [finalCustomerId || 0, req.user.business_id]);
          const depCust = dcRows[0];
          if (!depCust || depCust.name === "Walk-in Customer") {
            throw businessError("Please select a named customer before taking a wallet deposit.");
          }
          if ((payments || []).some((p) => isWalletMethod(p) || isCreditNoteMethod(p))) {
            throw businessError("Wallet deposits must be paid by Cash, Card or another real payment method (not Wallet or Credit Note).");
          }
          const depositTotal = round2(items.reduce((s, it) => s + (Number(it.total) || 0), 0));
          if (depositTotal <= 0) throw businessError("Deposit amount must be greater than zero.");
          subtotal = depositTotal;
          tax_total = 0;
          tax_rate = 0;
          tax_type = "zero";
          discount_total = 0;
          grand_total = depositTotal;
          const paidForDeposit = (payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
          if (paidForDeposit < depositTotal - 9e-3) {
            throw businessError(`Wallet deposits must be paid in full (Deposit: \u20AC${depositTotal.toFixed(2)}, Paid: \u20AC${paidForDeposit.toFixed(2)}).`);
          }
        }
        const walletSpendRequested = round2((payments || []).filter(isWalletMethod).reduce((s, p) => s + (Number(p.amount) || 0), 0));
        if (walletSpendRequested > 0) {
          const [wbRows] = await conn.execute(
            "SELECT name, wallet_balance FROM customers WHERE id = ? AND business_id = ? FOR UPDATE",
            [finalCustomerId || 0, req.user.business_id]
          );
          const wCust = wbRows[0];
          if (!wCust || wCust.name === "Walk-in Customer") {
            throw businessError("Please select a named customer to pay with Wallet.");
          }
          const available = round2(Number(wCust.wallet_balance) || 0);
          if (walletSpendRequested > available + 9e-3) {
            throw businessError(`Insufficient wallet balance. Available: \u20AC${available.toFixed(2)}, Requested: \u20AC${walletSpendRequested.toFixed(2)}.`);
          }
        }
        const branchPrefix = await getBranchPrefix(req.user.branch_id);
        const now = /* @__PURE__ */ new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const yymm = `${yy}${mm}`;
        const invoicePrefix = `${branchPrefix}-${yymm}`;
        const [lastInv] = await conn.execute(
          "SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? AND business_id=? ORDER BY id DESC LIMIT 1",
          [`${invoicePrefix}-%`, req.user.business_id]
        );
        let nextNum = 1;
        if (lastInv.length > 0) {
          const parts = String(lastInv[0].invoice_number).split("-");
          const lastNum = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(lastNum)) nextNum = lastNum + 1;
        }
        const invoiceNumber = `${invoicePrefix}-${String(nextNum).padStart(4, "0")}`;
        const grandTotalNum = Number(grand_total) || 0;
        const rawTotalPaid = (payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
        const totalPaid = Math.min(grandTotalNum, rawTotalPaid);
        const dueAmount = Math.max(0, grandTotalNum - rawTotalPaid);
        let status = "paid";
        if (dueAmount > 0.01) {
          status = totalPaid > 0 ? "partial" : "credit";
          if (!isRepair) {
            const [cRows] = await conn.execute("SELECT id, name FROM customers WHERE id = ? AND business_id = ?", [finalCustomerId, req.user.business_id]);
            const cust = cRows[0];
            if (!cust || cust.name === "Walk-in Customer") {
              throw businessError("Walk-in customers cannot have an unpaid balance. Full payment is required.");
            }
          }
        }
        const effectiveBranchId = req.user.branch_id || 1;
        let invR;
        try {
          [invR] = await conn.execute(
            "INSERT INTO invoices (business_id,branch_id,user_id,customer_id,invoice_number,type,subtotal,tax_total,tax_rate,tax_type,discount_total,grand_total,paid_amount,due_amount,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [req.user.business_id, effectiveBranchId, req.userId, finalCustomerId, invoiceNumber, invoiceType, subtotal, tax_total, Number(tax_rate) || 0, tax_type || "excluded", discount_total, grand_total, totalPaid, dueAmount, status]
          );
        } catch (dbErr) {
          [invR] = await conn.execute(
            "INSERT INTO invoices (business_id,branch_id,user_id,customer_id,invoice_number,type,subtotal,tax_total,discount_total,grand_total,paid_amount,due_amount,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
            [req.user.business_id, effectiveBranchId, req.userId, finalCustomerId, invoiceNumber, invoiceType, subtotal, tax_total, discount_total, grand_total, totalPaid, dueAmount, status]
          );
        }
        const invoiceId = invR.insertId;
        for (const item of items) {
          let skuId = item.sku_id || item.id;
          if ((!skuId || skuId === 0) && item.is_repair_payment) {
            const [existing] = await conn.execute(
              `SELECT s.id FROM product_skus s 
           JOIN products p ON s.product_id=p.id 
           WHERE p.business_id = ? AND p.product_type = 'service' AND p.name = 'Repair Service' AND p.deleted_at IS NULL
           ORDER BY s.id ASC LIMIT 1`,
              [req.user.business_id]
            );
            if (existing.length > 0) {
              skuId = existing[0].id;
            } else {
              const [pr] = await conn.execute(
                "INSERT INTO products (business_id,name,product_type,allow_overselling) VALUES (?,?,?,?)",
                [req.user.business_id, "Repair Service", "service", 1]
              );
              const productId = pr.insertId;
              const branchPrefix2 = await getBranchPrefix(req.user.branch_id);
              const finalSku = `${branchPrefix2}-${String(productId).padStart(5, "0")}`;
              const [sr] = await conn.execute(
                "INSERT INTO product_skus (product_id,sku_code,barcode,cost_price,selling_price) VALUES (?,?,?,?,?)",
                [productId, finalSku, finalSku, 0, 0]
              );
              skuId = sr.insertId;
            }
          }
          const productInfo = productInfoMap.get(Number(skuId));
          const itemCost = productInfo?.cost_price || item.cost || 0;
          const itemNote = item.notes || (item.is_repair_payment && item.repair_job_id ? `Repair Job #${item.repair_job_id}` : null);
          try {
            await conn.execute(
              "INSERT INTO invoice_items (invoice_id,sku_id,device_id,quantity,price,cost,discount,total,notes) VALUES (?,?,?,?,?,?,?,?,?)",
              [invoiceId, skuId, item.device_id || null, item.quantity, item.price, itemCost, item.discount || 0, item.total, itemNote]
            );
          } catch (err) {
            await conn.execute(
              "INSERT INTO invoice_items (invoice_id,sku_id,device_id,quantity,price,cost,discount,total) VALUES (?,?,?,?,?,?,?,?)",
              [invoiceId, skuId, item.device_id || null, item.quantity, item.price, itemCost, item.discount || 0, item.total]
            );
          }
          if (productInfo?.product_type === "stock") {
            await conn.execute(`
          INSERT INTO branch_stock (branch_id,sku_id,quantity) VALUES (?,?,-?)
          ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)
        `, [effectiveBranchId, skuId, item.quantity]);
            const soldDesc = `Sold ${item.quantity} unit(s) on Invoice ${invoiceNumber} (\u20AC${Number(item.total || 0).toFixed(2)})`;
            await conn.execute(
              "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [skuId, req.userId, ACTIVITY_TYPES.PRODUCT_SOLD, soldDesc]
            );
            await recordAudit(req, {
              conn,
              branch_id: effectiveBranchId,
              product_id: productInfo.product_id,
              activity_type: ACTIVITY_TYPES.PRODUCT_SOLD,
              description: soldDesc,
              reference_type: "invoice",
              reference_id: invoiceId,
              reference_link: `/invoices/${invoiceId}`,
              metadata: { invoice_number: invoiceNumber, sku_id: skuId, quantity: item.quantity, total: Number(item.total || 0) }
            });
          } else if (item.device_id) {
            const [devUpd] = await conn.execute(
              `UPDATE devices SET status='sold' WHERE id=? AND business_id=? AND branch_id=? AND status IN ('in_stock', 'available')`,
              [item.device_id, req.user.business_id, effectiveBranchId]
            );
            if (!devUpd || devUpd.affectedRows === 0) {
              throw businessError(`Device #${item.device_id} is no longer in stock at this branch.`);
            }
            try {
              await conn.execute(
                "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [item.device_id, req.userId, "Device Sold", `Sold on Invoice: ${invoiceNumber}`]
              );
            } catch (e) {
            }
            await recordAudit(req, {
              conn,
              branch_id: effectiveBranchId,
              device_id: item.device_id,
              product_id: productInfo?.product_id ?? null,
              activity_type: ACTIVITY_TYPES.DEVICE_SOLD,
              description: `Sold on Invoice ${invoiceNumber}`,
              reference_type: "invoice",
              reference_id: invoiceId,
              reference_link: `/invoices/${invoiceId}`,
              metadata: { invoice_number: invoiceNumber, device_id: item.device_id }
            });
            await conn.execute(`
          INSERT INTO branch_stock (branch_id,sku_id,quantity) VALUES (?,?,-1)
          ON DUPLICATE KEY UPDATE quantity=quantity-1
        `, [effectiveBranchId, skuId]);
          } else if (productInfo?.product_id) {
            const soldDesc = `Sold ${item.quantity} unit(s) on Invoice ${invoiceNumber} (\u20AC${Number(item.total || 0).toFixed(2)})`;
            await conn.execute(
              "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [skuId, req.userId, ACTIVITY_TYPES.PRODUCT_SOLD, soldDesc]
            );
            await recordAudit(req, {
              conn,
              branch_id: effectiveBranchId,
              product_id: productInfo.product_id,
              activity_type: ACTIVITY_TYPES.PRODUCT_SOLD,
              description: soldDesc,
              reference_type: "invoice",
              reference_id: invoiceId,
              reference_link: `/invoices/${invoiceId}`,
              metadata: { invoice_number: invoiceNumber, sku_id: skuId, quantity: item.quantity, total: Number(item.total || 0) }
            });
          }
          if (item.is_deposit && finalCustomerId) {
            await conn.execute("UPDATE customers SET wallet_balance=COALESCE(wallet_balance,0)+? WHERE id=? AND business_id=?", [round2(Number(item.total)), finalCustomerId, req.user.business_id]);
          }
        }
        const nonCashPaid = round2(
          (payments || []).filter((p) => !String(p.method || "").toLowerCase().includes("cash")).reduce((s, p) => s + (Number(p.amount) || 0), 0)
        );
        if (nonCashPaid > grandTotalNum + 0.01) {
          throw businessError(`Non-cash payment (\u20AC${nonCashPaid.toFixed(2)}) cannot exceed the invoice total (\u20AC${grandTotalNum.toFixed(2)}).`);
        }
        let excessChange = Math.max(0, rawTotalPaid - grandTotalNum);
        const settledPayments = (payments || []).map((p) => {
          let amt = Number(p.amount) || 0;
          const isCash = (p.method || "").toLowerCase().includes("cash");
          if (isCash && excessChange > 0) {
            const deduct = Math.min(amt, excessChange);
            amt -= deduct;
            excessChange -= deduct;
          }
          return { ...p, amount: amt };
        }).filter((p) => p.amount > 0);
        for (const p of settledPayments) {
          const mLower = (p.method || "").toLowerCase();
          const isCnRedemption = isCreditNoteMethod(p);
          const isWalletUse = isWalletMethod(p);
          if (isCnRedemption) {
            const cnLookupNumber = p.credit_note_number || (p.method.match(/CN-[A-Z0-9-]+/i)?.[0] ?? "");
            const [cnRows] = await conn.execute(
              `SELECT * FROM credit_notes 
           WHERE business_id = ? AND (id = ? OR (credit_note_number != '' AND UPPER(credit_note_number) = UPPER(?)))
           LIMIT 1`,
              [req.user.business_id, p.credit_note_id || 0, cnLookupNumber]
            );
            const cn = cnRows[0];
            if (!cn) {
              throw new Error(`Credit Note ${cnLookupNumber || ""} not found.`);
            }
            const avail = Number(cn.remaining_amount) || 0;
            if (avail < p.amount - 0.01 || cn.status === "redeemed" || cn.status === "void") {
              throw new Error(`Credit Note ${cn.credit_note_number} has insufficient balance (Available: \u20AC${avail.toFixed(2)}).`);
            }
            const newRemaining = Math.max(0, Number((avail - p.amount).toFixed(2)));
            const newCnStatus = newRemaining <= 9e-3 ? "redeemed" : "partially_used";
            await conn.execute(
              "UPDATE credit_notes SET remaining_amount = ?, status = ? WHERE id = ?",
              [newRemaining, newCnStatus, cn.id]
            );
            const cnCustomerId = cn.customer_id || finalCustomerId;
            if (cn.customer_id) {
              const [custRows] = await conn.execute("SELECT name FROM customers WHERE id = ? LIMIT 1", [cn.customer_id]);
              const custName = custRows[0]?.name || "";
              if (custName && custName !== "Walk-in Customer") {
                await conn.execute(
                  "UPDATE customers SET wallet_balance = GREATEST(0, COALESCE(wallet_balance, 0) - ?) WHERE id = ?",
                  [p.amount, cn.customer_id]
                );
              }
            }
            const methodLabel = p.method.includes(cn.credit_note_number) ? p.method : `Credit Note (${cn.credit_note_number})`;
            await conn.execute(
              "INSERT INTO payments (customer_id, invoice_id, type, method, amount) VALUES (?, ?, ?, ?, ?)",
              [cnCustomerId, invoiceId, "credit_note_redeemed", methodLabel, p.amount]
            );
            const redeemDetails = `Redeemed \u20AC${p.amount.toFixed(2)} from Credit Note ${cn.credit_note_number} on Invoice ${invoiceNumber}. Remaining CN balance: \u20AC${newRemaining.toFixed(2)}`;
            if (cn.refund_invoice_id) {
              await conn.execute(
                "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [cn.refund_invoice_id, req.userId, "Credit Note Redeemed", redeemDetails]
              );
            }
            if (cn.original_invoice_id) {
              await conn.execute(
                "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [cn.original_invoice_id, req.userId, "Credit Note Redeemed", redeemDetails]
              );
            }
            if (cnCustomerId) {
              await conn.execute(
                "INSERT INTO customer_activity (customer_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [cnCustomerId, req.userId, "Credit Note Redeemed", redeemDetails]
              );
            }
          } else {
            const type = isWalletUse ? "wallet_use" : isDeposit ? "deposit" : isRepair ? "repair_payment" : "sale_payment";
            await conn.execute(
              "INSERT INTO payments (customer_id,invoice_id,type,method,amount) VALUES (?,?,?,?,?)",
              [finalCustomerId, invoiceId, type, p.method, p.amount]
            );
            if (type === "wallet_use" && finalCustomerId) {
              await conn.execute(
                "UPDATE customers SET wallet_balance = COALESCE(wallet_balance, 0) - ? WHERE id = ? AND business_id = ?",
                [p.amount, finalCustomerId, req.user.business_id]
              );
            }
          }
        }
        const logDetails = `Invoice ${invoiceNumber} created for \u20AC${(Number(grand_total) || 0).toFixed(2)}`;
        if (finalCustomerId) {
          await conn.execute(
            "INSERT INTO customer_activity (customer_id,user_id,activity,details) VALUES (?,?,?,?)",
            [finalCustomerId, req.userId, "Invoice Created", logDetails]
          );
        }
        await conn.execute(
          "INSERT INTO invoice_activity (invoice_id,user_id,activity,details) VALUES (?,?,?,?)",
          [invoiceId, req.userId, ACTIVITY_TYPES.INVOICE_CREATED, logDetails]
        );
        await recordAudit(req, {
          conn,
          branch_id: effectiveBranchId,
          activity_type: ACTIVITY_TYPES.INVOICE_CREATED,
          description: logDetails,
          reference_type: "invoice",
          reference_id: invoiceId,
          reference_link: `/invoices/${invoiceId}`,
          metadata: {
            invoice_number: invoiceNumber,
            grand_total: Number(grand_total) || 0,
            customer_id: finalCustomerId
          }
        });
        const validActivities = (activities || []).map((act) => ({
          label: formatAuditValue(act.action || act.activity, { emptyLabel: "Activity" }),
          details: formatAuditValue(act.details, { emptyLabel: "No details provided" })
        })).filter((a) => a.label && a.details);
        if (validActivities.length > 0) {
          const placeholders = validActivities.map(() => "(?,?,?,?)").join(",");
          const flatParams = validActivities.flatMap((a) => [invoiceId, req.userId, a.label, a.details]);
          await conn.execute(
            `INSERT INTO invoice_activity (invoice_id,user_id,activity,details) VALUES ${placeholders}`,
            flatParams
          );
        }
        const repairItems = (items || []).filter((item) => item.is_repair_payment && item.repair_job_id);
        for (const rItem of repairItems) {
          const repairAmount = Number(rItem.total) || 0;
          const jobId = Number(rItem.repair_job_id);
          if (repairAmount > 0 && jobId > 0) {
            await conn.execute(
              `UPDATE jobs SET 
             deposit_paid = COALESCE(deposit_paid,0) + ?, 
             remaining_balance = GREATEST(0, COALESCE(remaining_balance,0) - ?)
           WHERE id = ? AND business_id = ?`,
              [repairAmount, repairAmount, jobId, req.user.business_id]
            );
            if (finalCustomerId) {
              await conn.execute(
                "INSERT INTO customer_activity (customer_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [
                  finalCustomerId,
                  req.userId,
                  "Repair Payment Received",
                  `\u20AC${repairAmount.toFixed(2)} received for job #${jobId}. Invoice: ${invoiceNumber}`
                ]
              );
            }
          }
        }
        await conn.commit();
        const [fullInvoiceRows] = await conn.execute(`
      SELECT i.*, c.name as customer_name, c.phone as customer_phone, c.email as customer_email
      FROM invoices i LEFT JOIN customers c ON i.customer_id=c.id WHERE i.id=?
    `, [invoiceId]);
        const [fullItems] = await conn.execute(`
      SELECT ii.*, p.name as product_name, s.sku_code, d.imei
      FROM invoice_items ii
      JOIN product_skus s ON ii.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      LEFT JOIN devices d ON ii.device_id=d.id
      WHERE ii.invoice_id=?
    `, [invoiceId]);
        const [fullPayments] = await conn.execute("SELECT * FROM payments WHERE invoice_id=?", [invoiceId]);
        const [fullActivities] = await conn.execute(`
      SELECT a.*, u.name as user_name FROM invoice_activity a
      LEFT JOIN users u ON a.user_id=u.id
      WHERE a.invoice_id=? ORDER BY a.created_at DESC
    `, [invoiceId]);
        const invoiceObj = fullInvoiceRows[0];
        if (!invoiceObj) throw new Error("Failed to retrieve created invoice record");
        const soldSerializedItems = fullItems.filter((fi) => Boolean(fi.device_id));
        if (soldSerializedItems.length > 0) {
          void dispatchSerializedSaleSms({
            businessId: req.user.business_id,
            branchId: effectiveBranchId,
            invoiceId,
            invoiceNumber,
            cashierName: req.user?.name || "Staff",
            devices: soldSerializedItems.map((fi) => ({
              device_id: Number(fi.device_id),
              product_name: fi.product_name || "Device",
              imei: fi.imei || null,
              total: Number(fi.total || 0)
            }))
          });
        }
        res.json({
          ...invoiceObj,
          items: fullItems,
          payments: fullPayments,
          activities: fullActivities,
          payment_method: fullPayments.length > 1 ? "Split" : fullPayments[0]?.method || "Cash",
          customer: { name: invoiceObj.customer_name, phone: invoiceObj.customer_phone, email: invoiceObj.customer_email }
        });
      } catch (e) {
        if (conn) await conn.rollback().catch(() => {
        });
        console.error("[POST /api/invoices] Error:", e.message);
        next(e);
      } finally {
        if (conn) conn.release();
      }
    });
    router5.post("/:id/refund", async (req, res, next) => {
      const parsedRefund = refundInvoiceSchema.safeParse(req.body);
      const { method = "Cash", restock = true, items, is_full_refund, notes, customer_id } = parsedRefund.success ? parsedRefund.data : req.body;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const checkSql = `SELECT * FROM invoices WHERE id=? AND business_id=? ${!isDeveloper && branchId ? "AND branch_id=?" : ""}`;
        const checkParams = !isDeveloper && branchId ? [req.params.id, req.user.business_id, branchId] : [req.params.id, req.user.business_id];
        const [invRows] = await conn.execute(checkSql, checkParams);
        const invoice = invRows[0];
        if (!invoice) throw new Error("Invoice not found or access denied");
        if (invoice.status === "void") throw new Error("This invoice has already been fully refunded");
        if (invoice.type === "credit_note") throw new Error("Cannot refund a Credit Note document");
        const [itemRows] = await conn.execute(`
      SELECT ii.*, p.id as product_id, p.name as product_name, s.sku_code, d.imei
      FROM invoice_items ii
      JOIN product_skus s ON ii.sku_id = s.id
      JOIN products p ON s.product_id = p.id
      LEFT JOIN devices d ON ii.device_id = d.id
      WHERE ii.invoice_id = ?
    `, [req.params.id]);
        const currentItems = itemRows;
        const isDepositInvoice = invoice.type === "deposit";
        if (currentItems.length === 0 && !isDepositInvoice) throw businessError("No items found on this invoice");
        let totalRefundAmount = 0;
        const refundSummaries = [];
        const itemsToProcess = [];
        if (isDepositInvoice && currentItems.length === 0) {
          totalRefundAmount = round2(Number(invoice.grand_total) || 0);
          refundSummaries.push(`Wallet Deposit (\u20AC${totalRefundAmount.toFixed(2)})`);
        } else if (Array.isArray(items) && items.length > 0 && !is_full_refund) {
          for (const reqItem of items) {
            const item = currentItems.find((ci) => ci.id === reqItem.item_id);
            if (!item) continue;
            const returnableQty = item.quantity - (Number(item.refunded_quantity) || 0);
            const qtyToRefund = Math.min(returnableQty, Math.max(0, Number(reqItem.quantity) || 0));
            if (qtyToRefund <= 0) continue;
            const unitEffectivePrice = Number(item.total) / Number(item.quantity);
            const itemRefundTotal = unitEffectivePrice * qtyToRefund;
            totalRefundAmount += itemRefundTotal;
            itemsToProcess.push({
              id: item.id,
              product_id: item.product_id,
              sku_id: item.sku_id,
              device_id: item.device_id,
              imei: item.imei,
              sku_code: item.sku_code,
              qty: qtyToRefund,
              unitPrice: unitEffectivePrice,
              cost: Number(item.cost) || 0,
              name: item.product_name || "Product"
            });
            refundSummaries.push(`${qtyToRefund}x ${item.product_name} (\u20AC${itemRefundTotal.toFixed(2)})`);
          }
        } else {
          for (const item of currentItems) {
            const returnableQty = item.quantity - (Number(item.refunded_quantity) || 0);
            if (returnableQty <= 0) continue;
            const unitEffectivePrice = Number(item.total) / Number(item.quantity);
            const itemRefundTotal = unitEffectivePrice * returnableQty;
            totalRefundAmount += itemRefundTotal;
            itemsToProcess.push({
              id: item.id,
              product_id: item.product_id,
              sku_id: item.sku_id,
              device_id: item.device_id,
              imei: item.imei,
              sku_code: item.sku_code,
              qty: returnableQty,
              unitPrice: unitEffectivePrice,
              cost: Number(item.cost) || 0,
              name: item.product_name || "Product"
            });
            refundSummaries.push(`${returnableQty}x ${item.product_name} (\u20AC${itemRefundTotal.toFixed(2)})`);
          }
        }
        if (!isDepositInvoice && itemsToProcess.length === 0 || totalRefundAmount <= 0) {
          throw businessError("No returnable items selected for refund");
        }
        const [prevRefRows] = await conn.execute(
          `SELECT COALESCE(SUM(ABS(amount)), 0) as already_refunded
       FROM payments
       WHERE invoice_id = ? AND type IN ('refund', 'credit_note_issued') AND amount < 0`,
          [req.params.id]
        );
        const alreadyRefunded = round2(Number(prevRefRows[0]?.already_refunded) || 0);
        const invoicePaidAmount = round2(Number(invoice.paid_amount) || 0);
        const maxRefundable = Math.max(0, round2(invoicePaidAmount - alreadyRefunded));
        if (round2(totalRefundAmount) > maxRefundable + 0.01) {
          throw businessError(
            `Cannot refund \u20AC${totalRefundAmount.toFixed(2)}: only \u20AC${maxRefundable.toFixed(2)} is refundable from paid amount (\u20AC${invoicePaidAmount.toFixed(2)} paid, \u20AC${alreadyRefunded.toFixed(2)} already refunded).`
          );
        }
        const methodLower = String(method || "").toLowerCase();
        const isCreditNote = ["customer wallet", "credit note", "store credit", "wallet"].some((k) => methodLower.includes(k));
        const targetCustomerId = customer_id ? Number(customer_id) : invoice.customer_id || null;
        const depositRefundAmount = round2(
          isDepositInvoice ? totalRefundAmount : itemsToProcess.filter((it) => isDepositSkuCode(it.sku_code)).reduce((sum, it) => sum + it.unitPrice * it.qty, 0)
        );
        if (depositRefundAmount > 0) {
          if (isCreditNote) {
            throw businessError("Cannot refund a wallet deposit to Credit Note or Customer Wallet. Refund via Cash, Card, or another physical method.");
          }
          const depositOwnerId = invoice.customer_id || targetCustomerId;
          if (!depositOwnerId) {
            throw businessError("Cannot refund wallet deposit: no customer linked to this deposit.");
          }
          const [dcRows] = await conn.execute(
            "SELECT name, wallet_balance FROM customers WHERE id = ? AND business_id = ? FOR UPDATE",
            [depositOwnerId, req.user.business_id]
          );
          const depCust = dcRows[0];
          if (!depCust) {
            throw businessError("Customer for this deposit was not found.");
          }
          const availableWallet = round2(Number(depCust.wallet_balance) || 0);
          if (availableWallet < depositRefundAmount - 9e-3) {
            throw businessError(
              `Cannot refund \u20AC${depositRefundAmount.toFixed(2)} deposit: customer has already spent part of it (Current wallet balance: \u20AC${availableWallet.toFixed(2)}).`
            );
          }
          await conn.execute(
            "UPDATE customers SET wallet_balance = COALESCE(wallet_balance, 0) - ? WHERE id = ? AND business_id = ?",
            [depositRefundAmount, depositOwnerId, req.user.business_id]
          );
          await conn.execute(
            "INSERT INTO customer_activity (customer_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [
              depositOwnerId,
              req.userId,
              "Deposit Refunded",
              `Wallet deposit refund of \u20AC${depositRefundAmount.toFixed(2)} via ${method} (Invoice ${invoice.invoice_number}).${notes ? ` Note: ${notes}` : ""}`
            ]
          );
        }
        for (const pItem of itemsToProcess) {
          await conn.execute(
            "UPDATE invoice_items SET refunded_quantity = COALESCE(refunded_quantity, 0) + ? WHERE id = ?",
            [pItem.qty, pItem.id]
          );
          if (restock && !isDepositSkuCode(pItem.sku_code)) {
            await conn.execute(`
          INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)
        `, [invoice.branch_id || 1, pItem.sku_id, pItem.qty]);
            if (pItem.device_id) {
              await conn.execute("UPDATE devices SET status='in_stock' WHERE id=? AND business_id=?", [pItem.device_id, invoice.business_id || req.user.business_id]);
            }
          }
        }
        let createdCreditNote = null;
        let creditNoteInvoice = null;
        if (isCreditNote) {
          const targetBranchId = invoice.branch_id || req.user.branch_id || 1;
          const branchPrefix = await getBranchPrefix(targetBranchId);
          const now = /* @__PURE__ */ new Date();
          const yy = String(now.getFullYear()).slice(-2);
          const mm = String(now.getMonth() + 1).padStart(2, "0");
          const yymm = `${yy}${mm}`;
          const cnPrefix = `CN-${branchPrefix}-${yymm}`;
          const [lastCn] = await conn.execute(
            "SELECT credit_note_number FROM credit_notes WHERE credit_note_number LIKE ? AND business_id=? ORDER BY id DESC LIMIT 1",
            [`${cnPrefix}-%`, req.user.business_id]
          );
          let nextCnNum = 1;
          if (lastCn.length > 0) {
            const parts = String(lastCn[0].credit_note_number).split("-");
            const lastNum = parseInt(parts[parts.length - 1], 10);
            if (!isNaN(lastNum)) nextCnNum = lastNum + 1;
          }
          const cnNumber = `${cnPrefix}-${String(nextCnNum).padStart(4, "0")}`;
          const origGrand = Number(invoice.grand_total) || 0;
          const origTax = Number(invoice.tax_total) || 0;
          const taxRatio = origGrand > 0 ? origTax / origGrand : 0;
          const cnTaxTotal = Number((totalRefundAmount * taxRatio).toFixed(2));
          const cnSubtotal = Number((totalRefundAmount - cnTaxTotal).toFixed(2));
          const [cnInvRes] = await conn.execute(
            `INSERT INTO invoices 
         (business_id, branch_id, user_id, customer_id, invoice_number, parent_invoice_id, type, subtotal, tax_total, tax_rate, tax_type, discount_total, grand_total, paid_amount, due_amount, status)
         VALUES (?, ?, ?, ?, ?, ?, 'credit_note', ?, ?, ?, ?, 0, ?, ?, 0, 'credit_note')`,
            [
              req.user.business_id,
              targetBranchId,
              req.userId,
              targetCustomerId,
              cnNumber,
              invoice.id,
              cnSubtotal,
              cnTaxTotal,
              Number(invoice.tax_rate) || 0,
              invoice.tax_type || "excluded",
              totalRefundAmount,
              totalRefundAmount
            ]
          );
          const cnInvoiceId = cnInvRes.insertId;
          for (const pItem of itemsToProcess) {
            const lineTotal = Number((pItem.unitPrice * pItem.qty).toFixed(2));
            await conn.execute(
              "INSERT INTO invoice_items (invoice_id, sku_id, device_id, quantity, price, cost, discount, total, notes) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)",
              [cnInvoiceId, pItem.sku_id, pItem.device_id || null, pItem.qty, pItem.unitPrice, pItem.cost, lineTotal, notes || `Returned from ${invoice.invoice_number}`]
            );
          }
          const [cnRes] = await conn.execute(
            `INSERT INTO credit_notes 
         (business_id, branch_id, credit_note_number, original_invoice_id, refund_invoice_id, customer_id, total_amount, remaining_amount, reason, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
            [
              req.user.business_id,
              targetBranchId,
              cnNumber,
              invoice.id,
              cnInvoiceId,
              targetCustomerId,
              totalRefundAmount,
              totalRefundAmount,
              notes || null,
              req.userId
            ]
          );
          const cnId = cnRes.insertId;
          await conn.execute(
            "INSERT INTO payments (customer_id, invoice_id, type, method, amount) VALUES (?, ?, ?, ?, ?)",
            [targetCustomerId, invoice.id, "credit_note_issued", `Credit Note (${cnNumber})`, -totalRefundAmount]
          );
          await conn.execute(
            "INSERT INTO payments (customer_id, invoice_id, type, method, amount) VALUES (?, ?, ?, ?, ?)",
            [targetCustomerId, cnInvoiceId, "credit_note_issued", `Credit Note (${cnNumber})`, totalRefundAmount]
          );
          let customerObj = null;
          if (targetCustomerId) {
            const [cRows] = await conn.execute("SELECT * FROM customers WHERE id = ? AND business_id = ? LIMIT 1", [targetCustomerId, req.user.business_id]);
            customerObj = cRows[0] || null;
            if (customerObj && customerObj.name !== "Walk-in Customer") {
              await conn.execute(
                "UPDATE customers SET wallet_balance = COALESCE(wallet_balance, 0) + ? WHERE id = ?",
                [totalRefundAmount, targetCustomerId]
              );
              await conn.execute(
                "INSERT INTO customer_activity (customer_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [
                  targetCustomerId,
                  req.userId,
                  "Credit Note Issued",
                  `Credit Note ${cnNumber} issued for \u20AC${totalRefundAmount.toFixed(2)} (from Invoice ${invoice.invoice_number}). Added to Customer Wallet.`
                ]
              );
            }
          }
          await conn.execute(
            "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [
              cnInvoiceId,
              req.userId,
              "Credit Note Created",
              `Credit Note ${cnNumber} issued for \u20AC${totalRefundAmount.toFixed(2)} against Invoice ${invoice.invoice_number} [${refundSummaries.join(", ")}].`
            ]
          );
          createdCreditNote = {
            id: cnId,
            credit_note_number: cnNumber,
            original_invoice_id: invoice.id,
            original_invoice_number: invoice.invoice_number,
            refund_invoice_id: cnInvoiceId,
            customer_id: targetCustomerId,
            customer_name: customerObj?.name || "Walk-in Customer",
            total_amount: totalRefundAmount,
            remaining_amount: totalRefundAmount,
            status: "active",
            created_at: now.toISOString()
          };
          creditNoteInvoice = {
            id: cnInvoiceId,
            invoice_number: cnNumber,
            parent_invoice_id: invoice.id,
            parent_invoice_number: invoice.invoice_number,
            type: "credit_note",
            customer_id: targetCustomerId,
            customer_name: customerObj?.name || "Walk-in Customer",
            subtotal: cnSubtotal,
            tax_total: cnTaxTotal,
            tax_rate: Number(invoice.tax_rate) || 0,
            tax_type: invoice.tax_type || "excluded",
            discount_total: 0,
            grand_total: totalRefundAmount,
            paid_amount: totalRefundAmount,
            due_amount: 0,
            status: "credit_note",
            created_at: now.toISOString(),
            branch_id: targetBranchId,
            payment_method: `Credit Note (${cnNumber})`,
            credit_note: createdCreditNote,
            customer: customerObj ? { name: customerObj.name, phone: customerObj.phone, email: customerObj.email } : { name: "Walk-in Customer" },
            items: itemsToProcess.map((it) => ({
              sku_id: it.sku_id,
              device_id: it.device_id,
              imei: it.imei,
              sku_code: it.sku_code,
              product_name: it.name,
              quantity: it.qty,
              price: it.unitPrice,
              total: Number((it.unitPrice * it.qty).toFixed(2)),
              notes: notes || `Returned from ${invoice.invoice_number}`
            })),
            payments: [{
              method: `Credit Note (${cnNumber})`,
              amount: totalRefundAmount,
              type: "credit_note_issued",
              paid_at: now.toISOString()
            }]
          };
        } else {
          await conn.execute(
            "INSERT INTO payments (customer_id, invoice_id, type, method, amount) VALUES (?, ?, ?, ?, ?)",
            [targetCustomerId, req.params.id, "refund", `Refund (${method})`, -totalRefundAmount]
          );
        }
        const [updatedItems] = await conn.execute(
          "SELECT SUM(quantity) as total_qty, SUM(COALESCE(refunded_quantity, 0)) as total_refunded FROM invoice_items WHERE invoice_id=?",
          [req.params.id]
        );
        const totalQty = Number(updatedItems[0]?.total_qty || 0);
        const totalRefunded = Number(updatedItems[0]?.total_refunded || 0);
        const isFullyRefunded = isDepositInvoice && currentItems.length === 0 ? true : totalRefunded >= totalQty;
        const newStatus = isFullyRefunded ? "void" : "partially_refunded";
        const nextDueAmount = isFullyRefunded ? 0 : Math.max(0, round2(Number(invoice.due_amount) || 0));
        await conn.execute("UPDATE invoices SET status=?, due_amount=? WHERE id=?", [newStatus, nextDueAmount, req.params.id]);
        const activityLabel = isCreditNote ? `Credit Note Issued (${createdCreditNote?.credit_note_number})` : isFullyRefunded ? "Refund Created" : "Partial Refund";
        const detailMsg = `${activityLabel} via ${isCreditNote ? "Credit Note / Store Credit" : method} for \u20AC${totalRefundAmount.toFixed(2)} [${refundSummaries.join(", ")}]. ${restock ? "Restocked to inventory." : "No restock."}${notes ? ` Note: ${notes}` : ""}`;
        await conn.execute(
          "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
          [req.params.id, req.userId, activityLabel, detailMsg]
        );
        await recordAudit(req, {
          conn,
          branch_id: invoice.branch_id ?? req.user.branch_id,
          activity_type: isCreditNote ? ACTIVITY_TYPES.CREDIT_NOTE_ISSUED : isFullyRefunded ? ACTIVITY_TYPES.REFUND_CREATED : ACTIVITY_TYPES.PARTIAL_REFUND,
          description: detailMsg,
          reference_type: "invoice",
          reference_id: Number(req.params.id),
          reference_link: `/invoices/${req.params.id}`,
          metadata: {
            refund_amount: totalRefundAmount,
            method: isCreditNote ? "Credit Note" : method,
            restock: Boolean(restock)
          }
        });
        for (const pItem of itemsToProcess) {
          if (pItem.product_id) {
            const itemRefundVal = round2(pItem.unitPrice * pItem.qty);
            const imeiSuffix = pItem.imei ? ` [IMEI: ${pItem.imei}]` : "";
            const returnDesc = `Returned ${pItem.qty} unit(s)${imeiSuffix} on Invoice ${invoice.invoice_number} (\u20AC${itemRefundVal.toFixed(2)}). ${restock ? "Restocked to inventory." : "No restock."}`;
            if (pItem.sku_id) {
              await conn.execute(
                "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [pItem.sku_id, req.userId, ACTIVITY_TYPES.PRODUCT_RETURNED, returnDesc]
              );
            }
            if (pItem.device_id) {
              await conn.execute(
                "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [pItem.device_id, req.userId, ACTIVITY_TYPES.PRODUCT_RETURNED, returnDesc]
              );
            }
            await recordAudit(req, {
              conn,
              branch_id: invoice.branch_id ?? req.user.branch_id,
              device_id: pItem.device_id || null,
              product_id: pItem.product_id,
              activity_type: ACTIVITY_TYPES.PRODUCT_RETURNED,
              description: returnDesc,
              reference_type: "invoice",
              reference_id: Number(req.params.id),
              reference_link: `/invoices/${req.params.id}`,
              metadata: {
                invoice_number: invoice.invoice_number,
                sku_id: pItem.sku_id,
                device_id: pItem.device_id || null,
                quantity: pItem.qty,
                refund_amount: itemRefundVal,
                restock: Boolean(restock)
              }
            });
          }
        }
        await conn.commit();
        res.json({
          success: true,
          status: newStatus,
          refundAmount: totalRefundAmount,
          refundedItems: itemsToProcess,
          creditNote: createdCreditNote,
          creditNoteInvoice
        });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router5.post("/:id/send-email", async (req, res, next) => {
      try {
        const parsedEmail = sendInvoiceEmailSchema.safeParse(req.body);
        if (!parsedEmail.success) {
          return res.status(400).json({ error: "A valid email address is required" });
        }
        const { email, subject, message } = parsedEmail.data;
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const invRows = await query(`
      SELECT i.*, c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
             b.name as branch_name, b.address as branch_address, b.phone as branch_phone, b.email as branch_email
      FROM invoices i
      LEFT JOIN customers c ON i.customer_id=c.id
      LEFT JOIN branches b ON i.branch_id=b.id
      WHERE i.id=? AND i.business_id=? ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
      LIMIT 1
    `, !isDeveloper && branchId ? [req.params.id, req.user.business_id, branchId] : [req.params.id, req.user.business_id]);
        const invoice = invRows[0];
        if (!invoice) return res.status(404).json({ error: "Invoice not found or access denied" });
        const items = await query(`
      SELECT ii.*, s.sku_code, p.name as product_name, d.imei
      FROM invoice_items ii
      LEFT JOIN product_skus s ON ii.sku_id=s.id
      LEFT JOIN products p ON s.product_id=p.id
      LEFT JOIN devices d ON ii.device_id=d.id
      WHERE ii.invoice_id=?
    `, [req.params.id]);
        const payments = await query(`
      SELECT * FROM payments WHERE invoice_id=?
    `, [req.params.id]);
        const company = await queryOne("SELECT * FROM businesses WHERE id=? LIMIT 1", [req.user.business_id]);
        let thermalSettings = null;
        if (invoice.branch_id) {
          thermalSettings = await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? AND branch_id=?", [req.user.business_id, invoice.branch_id]);
        }
        if (!thermalSettings) {
          thermalSettings = await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0)", [req.user.business_id]);
        }
        invoice.items = items;
        invoice.payments = payments;
        invoice.customer = {
          name: invoice.customer_name,
          phone: invoice.customer_phone,
          email: invoice.customer_email
        };
        const branch = {
          name: invoice.branch_name,
          address: invoice.branch_address,
          phone: invoice.branch_phone,
          email: invoice.branch_email,
          vat_number: invoice.branch_vat_number || company?.vat_number || ""
        };
        const emailSubject = subject || `Invoice ${invoice.invoice_number} from ${invoice.branch_name || company?.name || "PhoneLab"}`;
        sendInvoiceEmail(email.trim(), emailSubject, invoice, company, message, branch, thermalSettings).then(async () => {
          const msg = `Invoice emailed to ${email.trim()}`;
          await execute(
            "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [invoice.id, req.userId, ACTIVITY_TYPES.INVOICE_EMAILED, msg]
          ).catch(() => {
          });
          await recordAudit(req, {
            branch_id: invoice.branch_id ?? req.user.branch_id,
            activity_type: ACTIVITY_TYPES.INVOICE_EMAILED,
            description: `${invoice.invoice_number}: ${msg}`,
            reference_type: "invoice",
            reference_id: invoice.id,
            reference_link: `/invoices/${invoice.id}`
          });
        }).catch(async (err) => {
          console.error("[send-email background] error:", err.message);
          const msg = `Failed sending email to ${email.trim()}: ${err.message}`;
          await execute(
            "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [invoice.id, req.userId, ACTIVITY_TYPES.INVOICE_EMAIL_FAILED, msg]
          ).catch(() => {
          });
          await recordAudit(req, {
            branch_id: invoice.branch_id ?? req.user.branch_id,
            activity_type: ACTIVITY_TYPES.INVOICE_EMAIL_FAILED,
            description: `${invoice.invoice_number}: ${msg}`,
            reference_type: "invoice",
            reference_id: invoice.id,
            reference_link: `/invoices/${invoice.id}`
          });
        });
        res.json({ success: true, message: `Invoice email successfully queued for ${email.trim()}` });
      } catch (e) {
        console.error("[send-email] error:", e.message);
        res.status(400).json({ error: `Email Delivery Failed: ${e.message}` });
      }
    });
    invoiceActivitySchema = z6.object({
      activity: z6.string().trim().max(100).optional(),
      details: z6.string().trim().min(1, "Note details are required").max(1e3)
    });
    router5.post("/:id/activity", async (req, res, next) => {
      try {
        const { activity, details } = invoiceActivitySchema.parse(req.body);
        const actLabel = activity || ACTIVITY_TYPES.NOTE_ADDED;
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const inv = await queryOne(
          `SELECT id, branch_id, invoice_number FROM invoices WHERE id=? AND business_id=? ${!isDeveloper && branchId ? "AND branch_id=?" : ""}`,
          !isDeveloper && branchId ? [req.params.id, req.user.business_id, branchId] : [req.params.id, req.user.business_id]
        );
        if (!inv) return res.status(404).json({ error: "Invoice not found or access denied" });
        await execute(
          "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
          [req.params.id, req.userId, actLabel, details]
        );
        await recordAudit(req, {
          branch_id: inv.branch_id ?? req.user.branch_id,
          activity_type: actLabel,
          description: inv.invoice_number ? `${inv.invoice_number}: ${details}` : details,
          reference_type: "invoice",
          reference_id: Number(req.params.id),
          reference_link: `/invoices/${req.params.id}`
        });
        const activities = await query(`
      SELECT 
        a.id,
        a.invoice_id,
        a.user_id,
        COALESCE(NULLIF(TRIM(a.activity), ''), 'Activity') as activity,
        COALESCE(a.details, '') as details,
        a.created_at,
        COALESCE(NULLIF(NULLIF(TRIM(u.name), ''), 'null'), 'System') as user_name
      FROM invoice_activity a
      LEFT JOIN users u ON a.user_id=u.id
      WHERE a.invoice_id=?
      ORDER BY a.created_at DESC
    `, [req.params.id]);
        res.json({ success: true, activities });
      } catch (e) {
        next(e);
      }
    });
    router5.put("/payments/:id", async (req, res, next) => {
      try {
        const rawMethod = String(req.body?.method || "").trim();
        const allowedMethods = ["Cash", "Card", "Debit Card", "Credit Card", "Other"];
        const matchedMethod = allowedMethods.find((m) => m.toLowerCase() === rawMethod.toLowerCase());
        if (!matchedMethod) {
          return res.status(400).json({
            error: "Payment method can only be switched between Cash, Card, Debit Card, Credit Card, and Other."
          });
        }
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        const branchId = req.user.branch_id;
        const existing = await queryOne(
          `SELECT p.*, i.business_id as inv_biz, i.branch_id as inv_branch, i.invoice_number
       FROM payments p
       LEFT JOIN invoices i ON p.invoice_id = i.id
       LEFT JOIN customers c ON p.customer_id = c.id
       WHERE p.id = ? AND (i.business_id = ? OR c.business_id = ?)
       ${!isSuper && branchId ? "AND (i.branch_id = ? OR i.branch_id IS NULL)" : ""}`,
          !isSuper && branchId ? [req.params.id, req.user.business_id, req.user.business_id, branchId] : [req.params.id, req.user.business_id, req.user.business_id]
        );
        if (!existing) return res.status(404).json({ error: "Payment not found or access denied" });
        const pType = String(existing.type || "").toLowerCase();
        if (pType === "wallet_use" || pType === "credit_note_redeemed" || pType === "credit_note_issued") {
          return res.status(400).json({ error: "Cannot change payment method on Wallet or Credit Note entries." });
        }
        await execute("UPDATE payments SET method = ? WHERE id = ?", [matchedMethod, req.params.id]);
        if (existing.invoice_id) {
          const prevMethod = formatAuditValue(existing.method);
          const pmDetails = `Payment #${req.params.id} (\u20AC${Number(existing.amount || 0).toFixed(2)}) changed from ${prevMethod} to ${matchedMethod}`;
          try {
            await execute(
              "INSERT INTO invoice_activity (invoice_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [existing.invoice_id, req.userId, ACTIVITY_TYPES.PAYMENT_METHOD_UPDATED, pmDetails]
            );
          } catch {
          }
          await recordAudit(req, {
            branch_id: existing.inv_branch ?? req.user.branch_id,
            activity_type: ACTIVITY_TYPES.PAYMENT_METHOD_UPDATED,
            description: pmDetails,
            reference_type: "invoice",
            reference_id: existing.invoice_id,
            reference_link: `/invoices/${existing.invoice_id}`,
            metadata: { payment_id: Number(req.params.id), from: existing.method ?? null, to: matchedMethod }
          });
        }
        res.json({ success: true, method: matchedMethod });
      } catch (e) {
        next(e);
      }
    });
    invoices_default = router5;
  }
});

// src/routes/reports.ts
var reports_exports = {};
__export(reports_exports, {
  default: () => reports_default
});
import { Router as Router6 } from "express";
import { z as z7 } from "zod";
function buildActivityLogsQuery(req) {
  const businessId = req.user.business_id;
  const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
  const effectiveBranchId = isSuper ? req.query.branch_id && req.query.branch_id !== "all" ? Number(req.query.branch_id) : null : req.user.branch_id ? Number(req.user.branch_id) : null;
  const { activity_type, user_id, start_date, end_date, search, all_dates } = req.query;
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const effectiveStart = start_date || (!end_date && all_dates !== "1" ? todayStr : null);
  const dateStart = effectiveStart ? String(effectiveStart).includes(" ") ? String(effectiveStart) : `${effectiveStart} 00:00:00` : null;
  const dateEnd = end_date ? String(end_date).includes(" ") ? String(end_date) : `${end_date} 23:59:59` : null;
  const buildSubquery = (table) => {
    const p = [];
    let sql = "";
    if (table === "al") {
      let where = "(al.business_id = ? OR (al.business_id IS NULL AND u.business_id = ?))";
      p.push(businessId, businessId);
      if (effectiveBranchId) {
        where += " AND (al.branch_id = ? OR al.branch_id IS NULL)";
        p.push(effectiveBranchId);
      }
      if (dateStart) {
        where += " AND al.created_at >= ?";
        p.push(dateStart);
      }
      if (dateEnd) {
        where += " AND al.created_at <= ?";
        p.push(dateEnd);
      }
      if (user_id && user_id !== "all") {
        where += " AND al.user_id = ?";
        p.push(Number(user_id));
      }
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
    } else if (table === "ia") {
      let where = "i.business_id = ?";
      p.push(businessId);
      if (effectiveBranchId) {
        where += " AND i.branch_id = ?";
        p.push(effectiveBranchId);
      }
      if (dateStart) {
        where += " AND ia.created_at >= ?";
        p.push(dateStart);
      }
      if (dateEnd) {
        where += " AND ia.created_at <= ?";
        p.push(dateEnd);
      }
      if (user_id && user_id !== "all") {
        where += " AND ia.user_id = ?";
        p.push(Number(user_id));
      }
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
    } else if (table === "ca") {
      let where = "c.business_id = ?";
      p.push(businessId);
      if (effectiveBranchId) {
        where += " AND (c.branch_id = ? OR c.branch_id IS NULL)";
        p.push(effectiveBranchId);
      }
      if (dateStart) {
        where += " AND ca.created_at >= ?";
        p.push(dateStart);
      }
      if (dateEnd) {
        where += " AND ca.created_at <= ?";
        p.push(dateEnd);
      }
      if (user_id && user_id !== "all") {
        where += " AND ca.user_id = ?";
        p.push(Number(user_id));
      }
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
    } else if (table === "pa") {
      let where = "(p.business_id = ? OR (p.business_id IS NULL AND u.business_id = ?))";
      p.push(businessId, businessId);
      if (dateStart) {
        where += " AND pa.created_at >= ?";
        p.push(dateStart);
      }
      if (dateEnd) {
        where += " AND pa.created_at <= ?";
        p.push(dateEnd);
      }
      if (user_id && user_id !== "all") {
        where += " AND pa.user_id = ?";
        p.push(Number(user_id));
      }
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
      let where = "d.business_id = ?";
      p.push(businessId);
      if (effectiveBranchId) {
        where += " AND d.branch_id = ?";
        p.push(effectiveBranchId);
      }
      if (dateStart) {
        where += " AND da.created_at >= ?";
        p.push(dateStart);
      }
      if (dateEnd) {
        where += " AND da.created_at <= ?";
        p.push(dateEnd);
      }
      if (user_id && user_id !== "all") {
        where += " AND da.user_id = ?";
        p.push(Number(user_id));
      }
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
  const qAL = buildSubquery("al");
  const qIA = buildSubquery("ia");
  const qCA = buildSubquery("ca");
  const qPA = buildSubquery("pa");
  const qDA = buildSubquery("da");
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
  const filterClauses = [];
  const filterParams = [];
  if (activity_type && activity_type !== "all") {
    filterClauses.push("feed.activity_type = ?");
    filterParams.push(activity_type);
  }
  if (search) {
    filterClauses.push("(feed.details LIKE ? OR feed.activity_type LIKE ? OR feed.user_name LIKE ?)");
    filterParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  const whereSql = filterClauses.length > 0 ? `WHERE ${filterClauses.join(" AND ")}` : "";
  return { businessId, unifiedSql, subParams, filterParams, whereSql };
}
var router6, getLocalDateStr, parseReportDate, round22, classifyPaymentMethod, isDepositRow, resolveEodBranchId, endOfDaySchema, reports_default;
var init_reports = __esm({
  "src/routes/reports.ts"() {
    init_mysql();
    init_security();
    init_activityLogger();
    init_smsService();
    router6 = Router6();
    router6.get("/dashboard-stats", async (req, res, next) => {
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) return res.status(400).json({ error: "startDate and endDate are required" });
      try {
        const isDeveloper = req.user.role === "developer";
        const branchId = req.user.branch_id;
        const businessId = req.user.business_id;
        const startDateTime = String(startDate).includes(" ") ? String(startDate) : `${startDate} 00:00:00`;
        const endDateTime = String(endDate).includes(" ") ? String(endDate) : `${endDate} 23:59:59`;
        let salesSql = `
      SELECT COUNT(id) as count, COALESCE(SUM(grand_total), 0) as total 
      FROM invoices 
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const salesParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const salesKpi = await queryOne(salesSql, salesParams);
        let openRepairsSql = `
      SELECT COUNT(id) as count FROM jobs 
      WHERE business_id=? AND status NOT IN ('collected', 'cancelled', 'collected_unfixed')
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const openRepairsParams = !isDeveloper && branchId ? [businessId, branchId] : [businessId];
        const openRepairsKpi = await queryOne(openRepairsSql, openRepairsParams);
        let addedRepairsSql = `
      SELECT COUNT(id) as count FROM jobs 
      WHERE business_id=? AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const addedRepairsParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const addedRepairsKpi = await queryOne(addedRepairsSql, addedRepairsParams);
        let invoicedRepairsSql = `
      SELECT COUNT(id) as count FROM jobs 
      WHERE business_id=? AND status='collected' AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const invoicedRepairsParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const invoicedRepairsKpi = await queryOne(invoicedRepairsSql, invoicedRepairsParams);
        let addedCustomersSql = `
      SELECT COUNT(id) as count FROM customers 
      WHERE business_id=? AND created_at >= ? AND created_at <= ? AND deleted_at IS NULL
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const addedCustomersParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const addedCustomersKpi = await queryOne(addedCustomersSql, addedCustomersParams);
        let purchasedCustomersSql = `
      SELECT COUNT(DISTINCT customer_id) as count FROM invoices
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const purchasedCustomersParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const purchasedCustomersKpi = await queryOne(purchasedCustomersSql, purchasedCustomersParams);
        let paymentsSql = `
      SELECT p.method as payment_type, COALESCE(SUM(p.amount), 0) as total 
      FROM payments p
      LEFT JOIN invoices i ON p.invoice_id=i.id
      WHERE i.business_id=? AND p.paid_at >= ? AND p.paid_at <= ?
        AND NOT (i.type = 'credit_note' AND p.type = 'credit_note_issued')
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
      GROUP BY p.method
    `;
        const paymentsParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const paymentRows = await query(paymentsSql, paymentsParams);
        const categoryRows = await query(`SELECT id, name FROM categories WHERE business_id=?`, [businessId]);
        let purchasedSql = `
      SELECT p.category_id, COALESCE(SUM(m.quantity), 0) as qty, COALESCE(SUM(m.quantity * m.unit_cost), 0) as cost
      FROM inventory_movements m
      JOIN product_skus s ON m.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      WHERE m.business_id=? AND m.movement_type='purchase' AND m.created_at >= ? AND m.created_at <= ?
      ${!isDeveloper && branchId ? "AND m.branch_id=?" : ""}
      GROUP BY p.category_id
    `;
        const purchasedParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const purchasedRows = await query(purchasedSql, purchasedParams);
        const purchasedMap = new Map(purchasedRows.map((r) => [r.category_id, r]));
        let soldSql = `
      SELECT p.category_id, COALESCE(SUM(ii.quantity), 0) as qty, COALESCE(SUM(ii.quantity * ii.price), 0) as sales
      FROM invoice_items ii
      JOIN invoices i ON ii.invoice_id=i.id
      JOIN product_skus s ON ii.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      WHERE i.business_id=? AND COALESCE(i.type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet')
        AND COALESCE(s.sku_code, '') NOT IN ('DEPOSIT', 'SYS-DEPOSIT')
        AND i.created_at >= ? AND i.created_at <= ?
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
      GROUP BY p.category_id
    `;
        const soldParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const soldRows = await query(soldSql, soldParams);
        const soldMap = new Map(soldRows.map((r) => [r.category_id, r]));
        const categoriesReport = categoryRows.map((cat) => {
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
        let dailyTrendSql = `
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') as date,
             COUNT(id) as count,
             COALESCE(SUM(grand_total), 0) as total
      FROM invoices
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
      GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
      ORDER BY date ASC
    `;
        const dailyTrendParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const dailyTrendRows = await query(dailyTrendSql, dailyTrendParams);
        let hourlyTrendSql = `
      SELECT HOUR(created_at) as hour,
             COUNT(id) as count,
             COALESCE(SUM(grand_total), 0) as total
      FROM invoices
      WHERE business_id=? AND COALESCE(type, 'sale') NOT IN ('credit_note', 'deposit', 'wallet') AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
      GROUP BY HOUR(created_at)
      ORDER BY hour ASC
    `;
        const hourlyTrendParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const hourlyTrendRows = await query(hourlyTrendSql, hourlyTrendParams);
        const hourlyMap = new Map(hourlyTrendRows.map((r) => [Number(r.hour), r]));
        const hourlyTrend = Array.from({ length: 24 }, (_, h) => {
          const row = hourlyMap.get(h);
          const displayHour = h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`;
          return {
            hour: h,
            label: displayHour,
            count: row ? Number(row.count || 0) : 0,
            total: row ? Number(row.total || 0) : 0
          };
        });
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
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
    `;
        const profitParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const profitRow = await queryOne(profitSql, profitParams);
        const grossRevenue = Number(salesKpi.total || 0);
        const cogs = Number(profitRow?.cogs || 0);
        const grossProfit = Math.max(0, grossRevenue - cogs);
        const marginPercent = grossRevenue > 0 ? grossProfit / grossRevenue * 100 : 0;
        const aov = salesKpi.count > 0 ? grossRevenue / salesKpi.count : 0;
        const taxTotal = Number(profitRow?.tax_total || 0);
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
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
      GROUP BY p.name, p.id, bs.quantity
      ORDER BY profit DESC
      LIMIT 10
    `;
        const topProfitParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const topProfitRows = await query(topProfitSql, topProfitParams);
        const topProfitDrivers = topProfitRows.map((r) => {
          const rev = Number(r.revenue || 0);
          const prof = Number(r.profit || 0);
          const margin = rev > 0 ? prof / rev * 100 : 0;
          return {
            name: r.name,
            qtySold: Number(r.qty_sold || 0),
            revenue: rev,
            profit: prof,
            marginPercent: margin,
            currentStock: Number(r.current_stock || 0)
          };
        });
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
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
    `;
        const multiItemParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const multiItemRow = await queryOne(multiItemSql, multiItemParams);
        const totalInv = Number(multiItemRow?.total_invoices || salesKpi.count || 0);
        const multiInv = Number(multiItemRow?.multi_item_invoices || 0);
        const attachmentRate = totalInv > 0 ? multiInv / totalInv * 100 : 0;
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
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
    `;
        const splitParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const splitRow = await queryOne(splitSql, splitParams);
        const repairRev = Number(splitRow?.repair_revenue || 0);
        const retailRev = Number(splitRow?.retail_revenue || 0);
        const splitTotal = repairRev + retailRev || 1;
        const repairPercent = repairRev / splitTotal * 100;
        const retailPercent = retailRev / splitTotal * 100;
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
      ${!isDeveloper && branchId ? "AND i.branch_id=?" : ""}
    `;
        const repeatCustParams = !isDeveloper && branchId ? [businessId, businessId, startDateTime, endDateTime, branchId] : [businessId, businessId, startDateTime, endDateTime];
        const repeatCustRow = await queryOne(repeatCustSql, repeatCustParams);
        const totalActiveCust = Number(repeatCustRow?.total_customers || 0);
        const repeatActiveCust = Number(repeatCustRow?.repeat_customers || 0);
        const repeatCustomerRate = totalActiveCust > 0 ? repeatActiveCust / totalActiveCust * 100 : 0;
        let lowStockSql = `
      SELECT p.name, COALESCE(bs.quantity, 0) as stock, s.cost_price, s.selling_price as retail_price
      FROM products p
      JOIN product_skus s ON s.product_id = p.id
      JOIN branch_stock bs ON bs.sku_id = s.id
      WHERE p.business_id=? AND bs.quantity <= 3 AND p.deleted_at IS NULL
      ${!isDeveloper && branchId ? "AND bs.branch_id=?" : ""}
      ORDER BY bs.quantity ASC
      LIMIT 4
    `;
        const lowStockParams = !isDeveloper && branchId ? [businessId, branchId] : [businessId];
        const lowStockRows = await query(lowStockSql, lowStockParams);
        let fixRateSql = `
      SELECT 
        COUNT(CASE WHEN status IN ('completed', 'collected') THEN 1 END) as fixed_count,
        COUNT(CASE WHEN status IN ('unrepairable', 'cancelled') THEN 1 END) as unfixed_count,
        COUNT(id) as total_jobs
      FROM jobs
      WHERE business_id=? AND created_at >= ? AND created_at <= ?
      ${!isDeveloper && branchId ? "AND branch_id=?" : ""}
    `;
        const fixRateParams = !isDeveloper && branchId ? [businessId, startDateTime, endDateTime, branchId] : [businessId, startDateTime, endDateTime];
        const fixRateRow = await queryOne(fixRateSql, fixRateParams);
        const fixedCount = Number(fixRateRow?.fixed_count || 0);
        const unfixedCount = Number(fixRateRow?.unfixed_count || 0);
        const closedJobs = fixedCount + unfixedCount;
        const fixRate = closedJobs > 0 ? fixedCount / closedJobs * 100 : 100;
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
            reorderAlerts: lowStockRows.map((r) => ({
              name: r.name,
              stock: Number(r.stock || 0),
              costPrice: Number(r.cost_price || 0),
              retailPrice: Number(r.retail_price || 0)
            }))
          },
          payments: paymentRows,
          categories: categoriesReport,
          dailyTrend: dailyTrendRows.map((r) => ({
            date: r.date,
            count: Number(r.count || 0),
            total: Number(r.total || 0)
          })),
          hourlyTrend
        });
      } catch (e) {
        next(e);
      }
    });
    getLocalDateStr = (d = /* @__PURE__ */ new Date()) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };
    parseReportDate = (raw) => {
      const s = typeof raw === "string" ? raw.trim() : "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      return getLocalDateStr();
    };
    round22 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    classifyPaymentMethod = (method, type) => {
      const t = String(type || "").toLowerCase();
      const m = String(method || "").toLowerCase();
      if (t === "credit_note_issued") {
        return "CreditNoteIssued";
      }
      if (t === "wallet_use" || t === "credit_note_redeemed" || m.includes("wallet") || m.includes("store credit") || m.includes("credit note")) {
        return "Wallet";
      }
      if (m.includes("cash")) return "Cash";
      if (m.includes("card") || m.includes("debit") || m.includes("credit")) return "Card";
      return "Other";
    };
    isDepositRow = (p) => {
      const t = String(p?.type || "").toLowerCase();
      const invType = String(p?.invoice_type || "").toLowerCase();
      return t === "deposit" || t === "wallet_deposit" || invType === "deposit" || invType === "wallet";
    };
    resolveEodBranchId = (req) => {
      const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
      if (isSuper) {
        const requested = Number(req.query?.branch_id ?? req.body?.branch_id);
        if (Number.isInteger(requested) && requested > 0) return requested;
        return req.user.branch_id ? Number(req.user.branch_id) : null;
      }
      return req.user.branch_id ? Number(req.user.branch_id) : null;
    };
    router6.get("/eod-data", async (req, res, next) => {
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
      ${branchId ? "AND (i.branch_id=? OR i.branch_id IS NULL)" : ""}
      ORDER BY p.id ASC
    `, branchId ? [startDateTime, startDateTime, req.user.business_id, branchId] : [startDateTime, startDateTime, req.user.business_id]);
        const otherMovements = await query(`
      SELECT p.*, 'System' as user_name, c.name as customer_name,
        COALESCE(p.type, 'Customer Deposit') as products_summary
      FROM payments p
      JOIN customers c ON p.customer_id=c.id
      WHERE p.paid_at >= ? AND p.paid_at < DATE_ADD(?, INTERVAL 1 DAY) AND p.invoice_id IS NULL AND c.business_id=?
      ${branchId ? "AND (c.branch_id=? OR c.branch_id IS NULL)" : ""}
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
      ${branchId ? "AND ((p.invoice_id IS NOT NULL AND (i.branch_id=? OR i.branch_id IS NULL)) OR (p.invoice_id IS NULL AND (c.branch_id=? OR c.branch_id IS NULL)))" : ""}
      GROUP BY p.method, p.type
      ORDER BY p.method ASC
    `, branchId ? [startDateTime, startDateTime, req.user.business_id, req.user.business_id, branchId, branchId] : [startDateTime, startDateTime, req.user.business_id, req.user.business_id]);
        const existingReport = await queryOne(`
      SELECT id, starting_balance, comments, cash_counted, difference 
      FROM closing_reports 
      WHERE report_date=? AND business_id=? ${branchId ? "AND (branch_id=? OR branch_id IS NULL)" : ""}
      ORDER BY id DESC LIMIT 1
    `, branchId ? [date, req.user.business_id, branchId] : [date, req.user.business_id]);
        let savedPayments = [];
        if (existingReport?.id) {
          savedPayments = await query(
            "SELECT payment_type, calculated, counted, difference FROM closing_report_payments WHERE report_id=?",
            [existingReport.id]
          );
        }
        res.json({
          invoicePayments,
          otherMovements,
          summary,
          date,
          startingBalance: existingReport ? Number(existingReport.starting_balance) : null,
          cashCounted: existingReport?.cash_counted != null ? Number(existingReport.cash_counted) : null,
          comments: existingReport?.comments || "",
          savedPayments
        });
      } catch (e) {
        next(e);
      }
    });
    router6.get("/starting-cash", async (req, res, next) => {
      try {
        const date = parseReportDate(req.query.date);
        const branchId = resolveEodBranchId(req);
        const report = await queryOne(`
      SELECT id, starting_balance, created_at 
      FROM closing_reports 
      WHERE report_date=? AND business_id=? ${branchId ? "AND (branch_id=? OR branch_id IS NULL)" : ""}
      ORDER BY id DESC LIMIT 1
    `, branchId ? [date, req.user.business_id, branchId] : [date, req.user.business_id]);
        const hasStartingCash = report !== null && report.starting_balance !== null && report.starting_balance !== void 0;
        res.json({
          hasStartingCash: !!hasStartingCash,
          startingBalance: hasStartingCash ? Number(report.starting_balance) : 0,
          reportId: report?.id || null
        });
      } catch (e) {
        next(e);
      }
    });
    router6.post("/starting-cash", async (req, res, next) => {
      try {
        const { starting_balance, report_date } = req.body;
        const date = parseReportDate(report_date);
        const rawAmount = Number(starting_balance);
        if (!Number.isFinite(rawAmount) || rawAmount < 0) {
          return res.status(400).json({ error: "Starting cash must be a non-negative number." });
        }
        const amount = round22(rawAmount);
        const branchId = resolveEodBranchId(req) || 1;
        const existing = await queryOne(`
      SELECT id, starting_balance FROM closing_reports 
      WHERE report_date=? AND business_id=? AND branch_id=?
      ORDER BY id DESC LIMIT 1
    `, [date, req.user.business_id, branchId]);
        if (existing) {
          await execute(
            "UPDATE closing_reports SET starting_balance=? WHERE id=?",
            [amount, existing.id]
          );
          res.json({ success: true, message: "Starting cash updated", id: existing.id, starting_balance: amount });
        } else {
          const r = await execute(
            `INSERT INTO closing_reports 
         (business_id, branch_id, user_id, report_date, starting_balance, cash_counted, calculated_cash, difference, total_sales, total_deposits, total_cash_in_drawer, comments)
         VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, '')`,
            [req.user.business_id, branchId, req.userId, date, amount]
          );
          res.json({ success: true, message: "Starting cash recorded", id: r.insertId, starting_balance: amount });
        }
      } catch (e) {
        next(e);
      }
    });
    endOfDaySchema = z7.object({
      report_date: z7.string().regex(/^\d{4}-\d{2}-\d{2}$/, "report_date must be YYYY-MM-DD").optional(),
      branch_id: z7.coerce.number().int().positive().optional(),
      starting_balance: z7.coerce.number().finite().min(0).default(0),
      cash_counted: z7.coerce.number().finite().min(0).default(0),
      calculated_cash: z7.coerce.number().finite().optional(),
      difference: z7.coerce.number().finite().optional(),
      total_sales: z7.coerce.number().finite().optional(),
      total_deposits: z7.coerce.number().finite().optional(),
      total_cash_in_drawer: z7.coerce.number().finite().optional(),
      comments: z7.string().max(2e3).default(""),
      payment_summaries: z7.array(z7.object({
        payment_type: z7.string().optional(),
        calculated: z7.coerce.number().finite().optional(),
        counted: z7.coerce.number().finite().optional(),
        difference: z7.coerce.number().finite().optional()
      })).default([])
    });
    router6.post("/eod", async (req, res, next) => {
      let data;
      try {
        data = endOfDaySchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const reportDate = parseReportDate(data.report_date);
      const startingBalance = round22(data.starting_balance);
      const cashCounted = round22(data.cash_counted);
      const comments = data.comments || "";
      const targetBranchId = resolveEodBranchId(req) || 1;
      const startDateTime = `${reportDate} 00:00:00`;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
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
        const allDayPayments = [...invPayRows, ...otherPayRows];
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
          if (bucket === "Cash") serverTotalCash += amt;
          else if (bucket === "Card") serverTotalCard += amt;
          else if (bucket === "Wallet") serverTotalWallet += amt;
          else if (bucket === "Other") serverTotalOther += amt;
        }
        serverTotalSales = round22(serverTotalSales);
        serverTotalDeposits = round22(serverTotalDeposits);
        serverTotalCash = round22(serverTotalCash);
        serverTotalCard = round22(serverTotalCard);
        serverTotalWallet = round22(serverTotalWallet);
        serverTotalOther = round22(serverTotalOther);
        const countedCashNet = round22(cashCounted - startingBalance);
        const serverCashDiff = round22(countedCashNet - serverTotalCash);
        const cardSummaryIn = data.payment_summaries.find((s) => s.payment_type === "Card" || s.payment_type === "Debit Card");
        const otherSummaryIn = data.payment_summaries.find((s) => s.payment_type === "Other");
        const cardCounted = round22(Number(cardSummaryIn?.counted) || 0);
        const otherCounted = round22(Number(otherSummaryIn?.counted) || 0);
        const serverSummaries = [
          { payment_type: "Cash", calculated: serverTotalCash, counted: countedCashNet, difference: serverCashDiff },
          { payment_type: "Card", calculated: serverTotalCard, counted: cardCounted, difference: round22(cardCounted - serverTotalCard) }
        ];
        if (serverTotalWallet !== 0) {
          serverSummaries.push({ payment_type: "Wallet", calculated: serverTotalWallet, counted: serverTotalWallet, difference: 0 });
        }
        if (serverTotalOther !== 0 || otherCounted !== 0) {
          serverSummaries.push({ payment_type: "Other", calculated: serverTotalOther, counted: otherCounted, difference: round22(otherCounted - serverTotalOther) });
        }
        const [existingRows] = await conn.execute(
          "SELECT id, starting_balance, cash_counted, difference FROM closing_reports WHERE business_id=? AND branch_id=? AND report_date=? ORDER BY id DESC LIMIT 1 FOR UPDATE",
          [req.user.business_id, targetBranchId, reportDate]
        );
        let reportId;
        const prevReport = existingRows[0] || null;
        if (prevReport) {
          reportId = prevReport.id;
          await conn.execute(`
        UPDATE closing_reports 
        SET user_id=?, starting_balance=?, cash_counted=?, calculated_cash=?, difference=?,
            total_sales=?, total_deposits=?, total_cash_in_drawer=?, comments=?
        WHERE id=?
      `, [
            req.userId,
            startingBalance,
            cashCounted,
            serverTotalCash,
            serverCashDiff,
            serverTotalSales,
            serverTotalDeposits,
            cashCounted,
            comments,
            reportId
          ]);
          await conn.execute("DELETE FROM closing_report_payments WHERE report_id=?", [reportId]);
        } else {
          const [r] = await conn.execute(
            `
        INSERT INTO closing_reports
          (business_id,branch_id,user_id,report_date,starting_balance,cash_counted,calculated_cash,difference,
           total_sales,total_deposits,total_cash_in_drawer,comments)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
              req.user.business_id,
              targetBranchId,
              req.userId,
              reportDate,
              startingBalance,
              cashCounted,
              serverTotalCash,
              serverCashDiff,
              serverTotalSales,
              serverTotalDeposits,
              cashCounted,
              comments
            ]
          );
          reportId = r.insertId;
        }
        for (const s of serverSummaries) {
          await conn.execute(
            "INSERT INTO closing_report_payments (report_id,payment_type,calculated,counted,difference) VALUES (?,?,?,?,?)",
            [reportId, s.payment_type, s.calculated, s.counted, s.difference]
          );
        }
        const actionLabel = prevReport ? ACTIVITY_TYPES.EOD_REPORT_UPDATED : ACTIVITY_TYPES.EOD_REPORT_SAVED;
        const auditDetails = `Date: ${reportDate} | Net Sales: \u20AC${serverTotalSales.toFixed(2)} | Deposits: \u20AC${serverTotalDeposits.toFixed(2)} | Cash Counted: \u20AC${cashCounted.toFixed(2)} (Float: \u20AC${startingBalance.toFixed(2)}, Diff: \u20AC${serverCashDiff.toFixed(2)})`;
        await recordAudit(req, {
          conn,
          branch_id: targetBranchId,
          activity_type: actionLabel,
          description: auditDetails,
          reference_type: "closing_report",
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
          savedBy: req.user?.name || "Staff",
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
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router6.get("/eod-list", async (req, res, next) => {
      try {
        const branchId = resolveEodBranchId(req);
        const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
        const sql = `
      SELECT r.*, DATE_FORMAT(r.report_date, '%Y-%m-%d') as report_date, COALESCE(u.name, 'Staff') as user_name
      FROM closing_reports r
      LEFT JOIN users u ON r.user_id = u.id 
      WHERE r.business_id = ? ${branchId ? "AND (r.branch_id = ? OR r.branch_id IS NULL)" : ""}
      ORDER BY r.report_date DESC, r.id DESC
      LIMIT ?
    `;
        const params = branchId ? [req.user.business_id, branchId, limit] : [req.user.business_id, limit];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router6.get("/activity-logs", async (req, res, next) => {
      try {
        const { page = 1, limit = 50, include_meta } = req.query;
        const limitNum = Math.min(200, Math.max(1, Number(limit)));
        const pageNum = Math.max(1, Number(page));
        const offset = (pageNum - 1) * limitNum;
        const shouldIncludeMeta = include_meta !== "0";
        const { businessId, unifiedSql, subParams, filterParams, whereSql } = buildActivityLogsQuery(req);
        let users;
        let activityTypes;
        if (shouldIncludeMeta) {
          const [userRows, typeRows] = await Promise.all([
            query("SELECT id, name FROM users WHERE business_id=? AND deleted_at IS NULL ORDER BY name ASC", [businessId]),
            query(`SELECT DISTINCT activity_type FROM activity_logs WHERE business_id=? AND activity_type IS NOT NULL AND activity_type != '' ORDER BY activity_type ASC`, [businessId])
          ]);
          users = userRows;
          const customTypes = typeRows.map((r) => r.activity_type).filter(Boolean);
          activityTypes = Array.from(/* @__PURE__ */ new Set([...customTypes, ...STANDARD_ACTIVITY_TYPES])).sort();
        }
        const countSql = `SELECT COUNT(*) as total FROM (${unifiedSql}) feed ${whereSql}`;
        const dataSql = `
      SELECT feed.* FROM (${unifiedSql}) feed 
      ${whereSql}
      ORDER BY feed.created_at DESC
      LIMIT ? OFFSET ?
    `;
        const [countResult, logs] = await Promise.all([
          queryOne(countSql, [...subParams, ...filterParams]),
          query(dataSql, [...subParams, ...filterParams, limitNum, offset])
        ]);
        const total = countResult?.total || 0;
        res.json({
          logs,
          total,
          page: pageNum,
          limit: limitNum,
          ...users !== void 0 ? { users } : {},
          ...activityTypes !== void 0 ? { activityTypes } : {}
        });
      } catch (e) {
        next(e);
      }
    });
    router6.get("/activity-logs/export", async (req, res, next) => {
      try {
        const { unifiedSql, subParams, filterParams, whereSql } = buildActivityLogsQuery(req);
        const exportSql = `
      SELECT feed.* FROM (${unifiedSql}) feed
      ${whereSql}
      ORDER BY feed.created_at DESC
      LIMIT 10000
    `;
        const rows = await query(exportSql, [...subParams, ...filterParams]);
        const headers = ["DateTime", "User", "Activity", "Details", "Reference", "IP Address"];
        const csvRows = rows.map((r) => [
          sanitizeCsvCell(r.created_at ? new Date(r.created_at).toISOString() : ""),
          sanitizeCsvCell(r.user_name || "System"),
          sanitizeCsvCell(r.activity_type || "General Activity"),
          sanitizeCsvCell(r.details || ""),
          sanitizeCsvCell(r.reference_link || ""),
          sanitizeCsvCell(r.ip_address || "")
        ]);
        const csv = [headers.join(","), ...csvRows.map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="Activity_Report_${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.csv"`);
        res.send(csv);
      } catch (e) {
        next(e);
      }
    });
    reports_default = router6;
  }
});

// src/routes/settings.ts
var settings_exports = {};
__export(settings_exports, {
  default: () => settings_default
});
import { Router as Router7 } from "express";
import { z as z8 } from "zod";
async function resolveValidBranchId(businessId, rawBranchId) {
  const numBranchId = rawBranchId ? Number(rawBranchId) : null;
  if (!numBranchId || Number.isNaN(numBranchId)) return null;
  try {
    const validBranch = await queryOne("SELECT id FROM branches WHERE id=? AND business_id=?", [numBranchId, businessId]);
    return validBranch ? numBranchId : null;
  } catch {
    return null;
  }
}
async function ensureDefaultSpeedGridCategories(businessId) {
  const existing = await query("SELECT id FROM speed_grid_categories WHERE business_id=? ORDER BY sort_order ASC", [businessId]);
  if (existing.length === 0) {
    for (let i = 0; i < DEFAULT_SPEED_GRID_CATEGORIES.length; i++) {
      await execute("INSERT INTO speed_grid_categories (business_id, name, sort_order) VALUES (?, ?, ?)", [
        businessId,
        DEFAULT_SPEED_GRID_CATEGORIES[i],
        i + 1
      ]);
    }
  }
}
var router7, settingsSchema, popupSettingsSchema, authSettingsSchema, companySchema, paymentMethodsSchema, printerSettingsSchema, thermalPrinterSettingsSchema, categoryManufacturerSchema, supplierSchema, DEFAULT_SPEED_GRID_CATEGORIES, smsSettingsSchema, settings_default;
var init_settings = __esm({
  "src/routes/settings.ts"() {
    init_mysql();
    init_crypto();
    init_smsService();
    router7 = Router7();
    router7.get("/settings", async (req, res, next) => {
      try {
        let s = await queryOne("SELECT * FROM settings WHERE business_id=?", [req.user.business_id]);
        if (!s) {
          await execute("INSERT INTO settings (business_id) VALUES (?)", [req.user.business_id]);
          s = await queryOne("SELECT * FROM settings WHERE business_id=?", [req.user.business_id]);
        }
        const tzInfo = await syncBusinessTimezone(req.user.business_id, s?.timezone);
        const timeRows = await query("SELECT NOW() as mysql_now, @@session.time_zone as session_tz");
        const timeRow = timeRows?.[0];
        res.json({
          ...s || {},
          active_offset: tzInfo.offset,
          active_iana: tzInfo.ianaTz,
          mysql_now: timeRow?.mysql_now,
          session_tz: timeRow?.session_tz
        });
      } catch (e) {
        next(e);
      }
    });
    settingsSchema = z8.object({
      currency: z8.string().nullable().optional(),
      timezone: z8.string().nullable().optional(),
      date_format: z8.string().nullable().optional(),
      time_format: z8.string().nullable().optional(),
      language: z8.string().nullable().optional(),
      startup_cash_popup: z8.boolean().nullable().optional(),
      low_stock_popup: z8.boolean().nullable().optional(),
      announcements_popup: z8.boolean().nullable().optional(),
      sound_notifications: z8.boolean().nullable().optional(),
      daily_eod_popup: z8.boolean().nullable().optional()
    });
    router7.post("/settings", async (req, res, next) => {
      try {
        const data = settingsSchema.parse(req.body);
        const { currency, timezone, date_format, time_format, language, startup_cash_popup, low_stock_popup, announcements_popup, sound_notifications, daily_eod_popup } = data;
        let s = await queryOne("SELECT id FROM settings WHERE business_id=?", [req.user.business_id]);
        if (!s) {
          await execute("INSERT INTO settings (business_id) VALUES (?)", [req.user.business_id]);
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
          currency || "\u20AC, Euro",
          timezone ?? null,
          date_format ?? null,
          time_format ?? null,
          language ?? null,
          startup_cash_popup !== void 0 && startup_cash_popup !== null ? startup_cash_popup ? 1 : 0 : null,
          low_stock_popup !== void 0 && low_stock_popup !== null ? low_stock_popup ? 1 : 0 : null,
          announcements_popup !== void 0 && announcements_popup !== null ? announcements_popup ? 1 : 0 : null,
          sound_notifications !== void 0 && sound_notifications !== null ? sound_notifications ? 1 : 0 : null,
          daily_eod_popup !== void 0 && daily_eod_popup !== null ? daily_eod_popup ? 1 : 0 : null,
          req.user.business_id
        ]);
        let tzInfo = { ianaTz: "Europe/Dublin", offset: "+01:00" };
        if (timezone) {
          tzInfo = await syncBusinessTimezone(req.user.business_id, timezone);
        }
        res.json({ success: true, ...tzInfo });
      } catch (e) {
        next(e);
      }
    });
    popupSettingsSchema = z8.object({
      startup_cash_popup: z8.boolean().nullable().optional(),
      low_stock_popup: z8.boolean().nullable().optional(),
      announcements_popup: z8.boolean().nullable().optional(),
      sound_notifications: z8.boolean().nullable().optional(),
      daily_eod_popup: z8.boolean().nullable().optional()
    });
    router7.post("/settings/popups", async (req, res, next) => {
      try {
        const data = popupSettingsSchema.parse(req.body);
        let s = await queryOne("SELECT id FROM settings WHERE business_id=?", [req.user.business_id]);
        if (!s) {
          await execute("INSERT INTO settings (business_id) VALUES (?)", [req.user.business_id]);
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
          data.startup_cash_popup !== void 0 && data.startup_cash_popup !== null ? data.startup_cash_popup ? 1 : 0 : null,
          data.low_stock_popup !== void 0 && data.low_stock_popup !== null ? data.low_stock_popup ? 1 : 0 : null,
          data.announcements_popup !== void 0 && data.announcements_popup !== null ? data.announcements_popup ? 1 : 0 : null,
          data.sound_notifications !== void 0 && data.sound_notifications !== null ? data.sound_notifications ? 1 : 0 : null,
          data.daily_eod_popup !== void 0 && data.daily_eod_popup !== null ? data.daily_eod_popup ? 1 : 0 : null,
          req.user.business_id
        ]);
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    authSettingsSchema = z8.object({
      allow_signup: z8.boolean().optional(),
      allow_signin: z8.boolean().optional()
    });
    router7.post("/settings/auth", async (req, res, next) => {
      try {
        if (!["admin", "superadmin", "developer"].includes(req.user?.role)) {
          return res.status(403).json({ error: "Admin privileges required to modify authentication settings" });
        }
        const data = authSettingsSchema.parse(req.body);
        const { allow_signup, allow_signin } = data;
        await execute(
          "UPDATE settings SET allow_signup=?,allow_signin=? WHERE business_id=?",
          [allow_signup ? 1 : 0, allow_signin ? 1 : 0, req.user.business_id]
        );
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/company", async (req, res, next) => {
      try {
        const businessId = req.user?.business_id;
        if (!businessId) {
          return res.json({
            name: "",
            email: "",
            phone: "",
            subdomain: "",
            address: "",
            city: "",
            state: "",
            zip_code: "",
            country: "Ireland",
            vat_number: ""
          });
        }
        const business = await queryOne("SELECT * FROM businesses WHERE id=?", [businessId]);
        const branchId = req.user?.branch_id;
        let branch = null;
        if (branchId) {
          try {
            branch = await queryOne("SELECT * FROM branches WHERE id=? AND business_id=?", [branchId, businessId]);
          } catch (err) {
            console.warn("[GET /company] branch query fallback:", err);
          }
        }
        const merged = {
          name: branch?.name || business?.name || "",
          email: branch?.email || business?.email || "",
          phone: branch?.phone || business?.phone || "",
          subdomain: business?.subdomain || "",
          address: branch?.address || business?.address || "",
          city: business?.city || "",
          state: business?.state || "",
          zip_code: business?.zip_code || "",
          country: business?.country || "Ireland",
          vat_number: branch?.vat_number || business?.vat_number || ""
        };
        res.json(merged);
      } catch (e) {
        next(e);
      }
    });
    companySchema = z8.object({
      name: z8.string().nullable().optional(),
      email: z8.string().nullable().optional(),
      phone: z8.string().nullable().optional(),
      subdomain: z8.string().nullable().optional(),
      address: z8.string().nullable().optional(),
      city: z8.string().nullable().optional(),
      state: z8.string().nullable().optional(),
      zip_code: z8.string().nullable().optional(),
      country: z8.string().nullable().optional(),
      vat_number: z8.string().nullable().optional()
    });
    router7.post("/company", async (req, res, next) => {
      try {
        const businessId = req.user?.business_id;
        if (!businessId) {
          return res.status(400).json({ error: "No business associated with this account." });
        }
        const data = companySchema.parse(req.body);
        const { name, email, phone, subdomain, address, city, state, zip_code, country, vat_number } = data;
        const nonEmpty = (v) => v && v.trim() ? v.trim() : null;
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
              "UPDATE branches SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), address=COALESCE(?, address), vat_number=COALESCE(?, vat_number) WHERE id=? AND business_id=?",
              [safeName, safeEmail, safePhone, safeAddress, safeVat, branchId, businessId]
            );
          } catch {
            await execute(
              "UPDATE branches SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), address=COALESCE(?, address) WHERE id=? AND business_id=?",
              [safeName, safeEmail, safePhone, safeAddress, branchId, businessId]
            );
          }
        }
        try {
          await execute(
            "UPDATE businesses SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), subdomain=COALESCE(?, subdomain), address=COALESCE(?, address), city=COALESCE(?, city), state=COALESCE(?, state), zip_code=COALESCE(?, zip_code), country=COALESCE(?, country), vat_number=COALESCE(?, vat_number) WHERE id=?",
            [safeName, safeEmail, safePhone, safeSubdomain, safeAddress, safeCity, safeState, safeZip, safeCountry, safeVat, businessId]
          );
        } catch (busErr) {
          if (busErr?.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ error: "This subdomain is already in use by another business." });
          }
          await execute(
            "UPDATE businesses SET name=COALESCE(?, name), email=COALESCE(?, email), phone=COALESCE(?, phone), address=COALESCE(?, address) WHERE id=?",
            [safeName, safeEmail, safePhone, safeAddress, businessId]
          );
        }
        res.json({ success: true });
      } catch (e) {
        console.error("[POST /company] error:", e);
        next(e);
      }
    });
    router7.get("/payment-methods", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM payment_methods WHERE business_id=? AND is_active=1 ORDER BY display_order ASC", [req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    paymentMethodsSchema = z8.object({
      methods: z8.array(z8.object({
        id: z8.number().nullable().optional(),
        name: z8.string()
      })).default([])
    });
    router7.post("/payment-methods", async (req, res, next) => {
      let conn;
      try {
        const data = paymentMethodsSchema.parse(req.body);
        const { methods } = data;
        conn = await pool.getConnection();
        await conn.beginTransaction();
        await conn.execute("UPDATE payment_methods SET is_active=0 WHERE business_id=?", [req.user.business_id]);
        for (let i = 0; i < methods.length; i++) {
          const m = methods[i];
          if (m.id) {
            await conn.execute(
              "UPDATE payment_methods SET name=?,display_order=?,is_active=1 WHERE id=? AND business_id=?",
              [m.name, i + 1, m.id, req.user.business_id]
            );
          } else {
            await conn.execute(
              "INSERT INTO payment_methods (business_id,name,display_order,is_active) VALUES (?,?,?,1)",
              [req.user.business_id, m.name, i + 1]
            );
          }
        }
        await conn.commit();
        res.json({ success: true });
      } catch (e) {
        if (conn) await conn.rollback().catch(() => {
        });
        next(e);
      } finally {
        if (conn) conn.release();
      }
    });
    router7.get("/printer-settings", async (req, res, next) => {
      try {
        const branchId = req.user?.branch_id ?? null;
        let s = await queryOne(
          "SELECT * FROM printer_settings WHERE business_id=? AND (branch_id = ? OR (branch_id IS NULL AND ? IS NULL)) ORDER BY id DESC LIMIT 1",
          [req.user.business_id, branchId, branchId]
        );
        if (!s && branchId !== null) {
          s = await queryOne("SELECT * FROM printer_settings WHERE business_id=? AND branch_id IS NULL ORDER BY id DESC LIMIT 1", [req.user.business_id]);
        }
        if (!s) {
          await execute("INSERT INTO printer_settings (business_id, branch_id) VALUES (?, ?)", [req.user.business_id, branchId]);
          s = await queryOne(
            "SELECT * FROM printer_settings WHERE business_id=? AND (branch_id = ? OR (branch_id IS NULL AND ? IS NULL)) ORDER BY id DESC LIMIT 1",
            [req.user.business_id, branchId, branchId]
          );
        }
        res.json(s || {});
      } catch (e) {
        next(e);
      }
    });
    printerSettingsSchema = z8.object({
      label_size: z8.string().nullable().optional(),
      barcode_length: z8.number().or(z8.string().transform(Number)).nullable().optional(),
      margin_top: z8.number().or(z8.string().transform(Number)).nullable().optional(),
      margin_left: z8.number().or(z8.string().transform(Number)).nullable().optional(),
      margin_bottom: z8.number().or(z8.string().transform(Number)).nullable().optional(),
      margin_right: z8.number().or(z8.string().transform(Number)).nullable().optional(),
      orientation: z8.string().nullable().optional(),
      font_size: z8.string().nullable().optional(),
      font_family: z8.string().nullable().optional()
    });
    router7.post("/printer-settings", async (req, res, next) => {
      try {
        const branchId = req.user?.branch_id ?? null;
        const data = printerSettingsSchema.parse(req.body);
        const label_size = data.label_size ?? '2.25" (57mm) x 1.25" (32mm) Dymo 11354 / 30334';
        const barcode_length = data.barcode_length ?? 20;
        const margin_top = data.margin_top ?? 2;
        const margin_left = data.margin_left ?? 2;
        const margin_bottom = data.margin_bottom ?? 2;
        const margin_right = data.margin_right ?? 2;
        const orientation = data.orientation ?? "Landscape";
        const font_size = data.font_size ?? "Medium";
        const font_family = data.font_family ?? "Arial";
        const existing = await queryOne(
          "SELECT id FROM printer_settings WHERE business_id=? AND (branch_id = ? OR (branch_id IS NULL AND ? IS NULL)) ORDER BY id DESC LIMIT 1",
          [req.user.business_id, branchId, branchId]
        );
        if (existing) {
          await execute(
            "UPDATE printer_settings SET label_size=?, barcode_length=?, margin_top=?, margin_left=?, margin_bottom=?, margin_right=?, orientation=?, font_size=?, font_family=? WHERE id=?",
            [label_size, barcode_length, margin_top, margin_left, margin_bottom, margin_right, orientation, font_size, font_family, existing.id]
          );
        } else {
          await execute(
            "INSERT INTO printer_settings (business_id, branch_id, label_size, barcode_length, margin_top, margin_left, margin_bottom, margin_right, orientation, font_size, font_family) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [req.user.business_id, branchId, label_size, barcode_length, margin_top, margin_left, margin_bottom, margin_right, orientation, font_size, font_family]
          );
        }
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/thermal-printer-settings", async (req, res, next) => {
      try {
        const branchId = await resolveValidBranchId(req.user.business_id, req.user?.branch_id);
        let s;
        if (branchId) {
          s = await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? AND branch_id=? ORDER BY id DESC LIMIT 1", [req.user.business_id, branchId]);
          if (!s) {
            s = await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0) ORDER BY id DESC LIMIT 1", [req.user.business_id]);
          }
        } else {
          s = await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0) ORDER BY id DESC LIMIT 1", [req.user.business_id]);
        }
        if (!s) {
          await execute(
            "INSERT INTO thermal_printer_settings (business_id,branch_id,font_family,font_size,eod_footer_type,eod_footer_custom_text,footer_text) VALUES (?,?,?,?,?,?,?)",
            [req.user.business_id, branchId, "Arial", "14px", "branch", "", "Thank you for your business!"]
          );
          s = await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? ORDER BY id DESC LIMIT 1", [req.user.business_id]);
        }
        res.json({
          ...s || {},
          font_family: s?.font_family || "Arial",
          font_size: s?.font_size || "14px",
          eod_footer_type: s?.eod_footer_type || "branch",
          eod_footer_custom_text: s?.eod_footer_custom_text ?? "",
          footer_text: s?.footer_text ?? "Thank you for your business!"
        });
      } catch (e) {
        next(e);
      }
    });
    thermalPrinterSettingsSchema = z8.object({
      font_family: z8.string().nullable().optional(),
      font_size: z8.string().nullable().optional(),
      show_logo: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_business_name: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_business_address: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_business_phone: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_business_email: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_customer_info: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_invoice_number: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_date: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_items_table: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_totals: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_footer: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_powered_by: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      show_vat_number: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_show_cash_summary: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_show_payment_type: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_show_total_cash: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_show_total_card_sale: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_show_total: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_show_cash_drawer: z8.union([z8.boolean(), z8.number()]).nullable().optional(),
      eod_footer_type: z8.string().nullable().optional(),
      eod_footer_custom_text: z8.string().nullable().optional(),
      footer_text: z8.string().nullable().optional()
    });
    router7.post("/thermal-printer-settings", async (req, res, next) => {
      try {
        const branchId = await resolveValidBranchId(req.user.business_id, req.user?.branch_id);
        const m = thermalPrinterSettingsSchema.parse(req.body);
        const existing = branchId ? await queryOne("SELECT id FROM thermal_printer_settings WHERE business_id=? AND branch_id=? ORDER BY id DESC LIMIT 1", [req.user.business_id, branchId]) : await queryOne("SELECT * FROM thermal_printer_settings WHERE business_id=? AND (branch_id IS NULL OR branch_id=0) ORDER BY id DESC LIMIT 1", [req.user.business_id]);
        const commonValuesWithVat = [
          m.font_family || "Arial",
          m.font_size || "14px",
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
          m.eod_footer_type || "branch",
          m.eod_footer_custom_text || "",
          m.footer_text || "Thank you for your business!"
        ];
        const commonValuesWithoutVat = [
          m.font_family || "Arial",
          m.font_size || "14px",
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
          m.eod_footer_type || "branch",
          m.eod_footer_custom_text || "",
          m.footer_text || "Thank you for your business!"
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
            } catch (err) {
              if (err?.message?.includes("eod_show_cash_drawer")) throw err;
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
              await execute(
                `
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
            } catch (err) {
              if (err?.message?.includes("eod_show_cash_drawer")) throw err;
              await execute(
                `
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
        } catch (err) {
          if (err?.message?.includes("eod_show_cash_drawer")) {
            try {
              await execute("ALTER TABLE thermal_printer_settings ADD COLUMN eod_show_cash_drawer TINYINT(1) DEFAULT 1 AFTER eod_show_total");
            } catch {
            }
            await runSave();
          } else {
            throw err;
          }
        }
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/categories", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM categories WHERE business_id=?", [req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    categoryManufacturerSchema = z8.object({
      name: z8.string().min(1, "Name is required")
    });
    router7.post("/categories", async (req, res, next) => {
      try {
        const data = categoryManufacturerSchema.parse(req.body);
        const { name } = data;
        const r = await execute("INSERT INTO categories (business_id,name) VALUES (?,?)", [req.user.business_id, name]);
        res.json({ id: r.insertId, name });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/manufacturers", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM manufacturers WHERE business_id=?", [req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    router7.post("/manufacturers", async (req, res, next) => {
      try {
        const data = categoryManufacturerSchema.parse(req.body);
        const { name } = data;
        const r = await execute("INSERT INTO manufacturers (business_id,name) VALUES (?,?)", [req.user.business_id, name]);
        res.json({ id: r.insertId, name });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/suppliers", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM suppliers WHERE business_id=?", [req.user.business_id]));
      } catch (e) {
        console.error("GET /suppliers error:", e);
        next(e);
      }
    });
    supplierSchema = z8.object({
      name: z8.string().min(1, "Name is required"),
      phone: z8.string().nullable().optional(),
      email: z8.string().nullable().optional(),
      contact_person: z8.string().nullable().optional()
    });
    router7.post("/suppliers", async (req, res, next) => {
      try {
        const data = supplierSchema.parse(req.body);
        const { name, phone, email, contact_person } = data;
        const r = await execute(
          "INSERT INTO suppliers (business_id,name,phone,email,contact_person) VALUES (?,?,?,?,?)",
          [req.user.business_id, name, phone ?? null, email ?? null, contact_person ?? null]
        );
        res.json({ id: r.insertId, name, phone, email, contact_person });
      } catch (e) {
        next(e);
      }
    });
    router7.delete("/suppliers/:id", async (req, res, next) => {
      try {
        await execute("DELETE FROM suppliers WHERE id=? AND business_id=?", [req.params.id, req.user.business_id]);
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/branches", async (req, res, next) => {
      try {
        res.json(await query("SELECT * FROM branches WHERE business_id=?", [req.user.business_id]));
      } catch (e) {
        next(e);
      }
    });
    DEFAULT_SPEED_GRID_CATEGORIES = [
      "Accessories",
      "Device",
      "Vape",
      "Screen Protectors",
      "Cables & Chargers",
      "Cases & Covers",
      "Repairs & Services",
      "Trending"
    ];
    router7.get("/speed-grid", async (req, res, next) => {
      const businessId = req.user.business_id;
      const branchId = req.user.branch_id || 0;
      try {
        await ensureDefaultSpeedGridCategories(businessId);
        const categories = await query(
          "SELECT id, name, sort_order FROM speed_grid_categories WHERE business_id=? ORDER BY sort_order ASC LIMIT 8",
          [businessId]
        );
        if (categories.length === 0) {
          return res.json({ categories: [] });
        }
        const categoryIds = categories.map((c) => c.id);
        const placeholders = categoryIds.map(() => "?").join(",");
        const items = await query(`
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
        const result = categories.map((cat) => ({
          ...cat,
          items: items.filter((item) => item.category_id === cat.id)
        }));
        res.json({ categories: result });
      } catch (e) {
        next(e);
      }
    });
    router7.post("/speed-grid/save-all", async (req, res, next) => {
      const businessId = req.user.business_id;
      const { categories } = req.body;
      if (!Array.isArray(categories)) {
        return res.status(400).json({ error: "Categories array is required" });
      }
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (let i = 0; i < Math.min(categories.length, 8); i++) {
          const cat = categories[i];
          let catId = cat.id;
          if (catId) {
            await conn.execute(
              "UPDATE speed_grid_categories SET name=?, sort_order=? WHERE id=? AND business_id=?",
              [cat.name || `Category ${i + 1}`, i + 1, catId, businessId]
            );
          } else {
            const [res2] = await conn.execute(
              "INSERT INTO speed_grid_categories (business_id, name, sort_order) VALUES (?, ?, ?)",
              [businessId, cat.name || `Category ${i + 1}`, i + 1]
            );
            catId = res2.insertId;
          }
          await conn.execute(
            "DELETE FROM speed_grid_items WHERE category_id=? AND business_id=?",
            [catId, businessId]
          );
          if (Array.isArray(cat.items)) {
            for (let j = 0; j < Math.min(cat.items.length, 20); j++) {
              const item = cat.items[j];
              if (item && item.product_id && item.sku_id) {
                await conn.execute(
                  "INSERT INTO speed_grid_items (business_id, category_id, product_id, sku_id, custom_label, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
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
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router7.get("/speed-grid/top-sellers", async (req, res, next) => {
      const businessId = req.user.business_id;
      const branchId = req.user.branch_id || 0;
      const days = Math.min(Math.max(parseInt(req.query.days) || 30, 1), 365);
      const categoryId = req.query.category_id ? parseInt(req.query.category_id) : null;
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
        const params = [branchId, businessId, days];
        if (categoryId) {
          sql += " AND p.category_id = ?";
          params.push(categoryId);
        }
        sql += `
      GROUP BY p.id, ps.id, p.name, p.product_type, p.category_id, c.name, ps.sku_code, ps.selling_price, ps.cost_price, bs.quantity
      ORDER BY units_sold DESC
      LIMIT 20
    `;
        const rows = await query(sql, params);
        res.json(rows);
      } catch (e) {
        next(e);
      }
    });
    router7.get("/speed-grid/search-products", async (req, res, next) => {
      const businessId = req.user.business_id;
      const branchId = req.user.branch_id || 0;
      const q = (req.query.q || "").trim();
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
        const params = [branchId, businessId];
        if (q) {
          sql += " AND (p.name LIKE ? OR ps.sku_code LIKE ? OR ps.barcode LIKE ?)";
          params.push(`%${q}%`, `%${q}%`, `%${q}%`);
        }
        sql += " ORDER BY p.name ASC LIMIT 30";
        const rows = await query(sql, params);
        res.json(rows);
      } catch (e) {
        next(e);
      }
    });
    router7.get("/sms-settings", async (req, res, next) => {
      try {
        const businessId = req.user?.business_id;
        if (!businessId) return res.status(400).json({ error: "Business context missing" });
        const cfg = await getSmsConfig(businessId);
        const maskedKey = cfg.api_key ? `${"*".repeat(Math.max(4, cfg.api_key.length - 4))}${cfg.api_key.slice(-4)}` : "";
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
      } catch (e) {
        next(e);
      }
    });
    smsSettingsSchema = z8.object({
      is_enabled: z8.boolean().optional(),
      api_url: z8.string().trim().max(255).optional(),
      api_key: z8.string().trim().max(500).optional(),
      sender_id: z8.string().trim().max(20).optional(),
      notify_on_serialized_sale: z8.boolean().optional(),
      sale_recipient_phones: z8.string().max(1e3).optional(),
      notify_on_eod_save: z8.boolean().optional(),
      eod_recipient_phones: z8.string().max(1e3).optional()
    });
    router7.post("/sms-settings", async (req, res, next) => {
      try {
        const businessId = req.user?.business_id;
        if (!businessId) return res.status(400).json({ error: "Business context missing" });
        const data = smsSettingsSchema.parse(req.body);
        const existing = await queryOne("SELECT * FROM sms_settings WHERE business_id = ? LIMIT 1", [businessId]);
        const rawKey = data.api_key?.trim() || "";
        const isMaskedPlaceholder = rawKey.startsWith("****");
        let nextEncryptedKey = existing?.api_key || null;
        if (rawKey && !isMaskedPlaceholder) {
          nextEncryptedKey = encryptSecret(rawKey);
        }
        const isEnabled = data.is_enabled !== void 0 ? data.is_enabled ? 1 : 0 : existing?.is_enabled ? 1 : 0;
        const apiUrl = data.api_url || existing?.api_url || DEFAULT_SMS_API_URL;
        const senderId = (data.sender_id || existing?.sender_id || DEFAULT_SMS_SENDER_ID).slice(0, 11);
        const notifySale = data.notify_on_serialized_sale !== void 0 ? data.notify_on_serialized_sale ? 1 : 0 : existing?.notify_on_serialized_sale ?? 1;
        const salePhones = data.sale_recipient_phones !== void 0 ? data.sale_recipient_phones : existing?.sale_recipient_phones ?? DEFAULT_SMS_RECIPIENTS;
        const notifyEod = data.notify_on_eod_save !== void 0 ? data.notify_on_eod_save ? 1 : 0 : existing?.notify_on_eod_save ?? 1;
        const eodPhones = data.eod_recipient_phones !== void 0 ? data.eod_recipient_phones : existing?.eod_recipient_phones ?? DEFAULT_SMS_RECIPIENTS;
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
      } catch (e) {
        next(e);
      }
    });
    router7.post("/sms-settings/test", async (req, res, next) => {
      try {
        const businessId = req.user?.business_id;
        if (!businessId) return res.status(400).json({ error: "Business context missing" });
        const { phone, message } = z8.object({
          phone: z8.string().trim().min(7, "Phone number is required"),
          message: z8.string().trim().min(1).max(320).optional()
        }).parse(req.body);
        const recipients = parseRecipients(phone);
        const result = await sendSendmodeSms({
          businessId,
          branchId: req.user?.branch_id ?? null,
          recipients,
          message: message || "EPOS SMS test message from Phone Lab.",
          eventType: "test"
        });
        if (!result.success) {
          return res.status(400).json({ error: result.error || "Failed to send test SMS", response: result.responseText });
        }
        res.json({ success: true, response: result.responseText });
      } catch (e) {
        next(e);
      }
    });
    router7.get("/sms-logs", async (req, res, next) => {
      try {
        const businessId = req.user?.business_id;
        if (!businessId) return res.status(400).json({ error: "Business context missing" });
        const logs = await getRecentSmsLogs(businessId, Number(req.query.limit) || 30);
        res.json(logs);
      } catch (e) {
        next(e);
      }
    });
    settings_default = router7;
  }
});

// src/routes/inventory.ts
var inventory_exports = {};
__export(inventory_exports, {
  default: () => inventory_default
});
import { Router as Router8 } from "express";
import { z as z9 } from "zod";
async function dispatchSingleTransferItem(conn, item, sourceBusinessId, sourceBranchId, toBranchId, userId, defaultNotes) {
  const {
    device_id: rawDeviceId,
    sku_id: rawSkuId,
    product_name,
    sku_code,
    imei,
    serial_number,
    quantity: rawQty,
    cost_price,
    selling_price,
    color,
    gb,
    condition,
    notes: itemNotes
  } = item;
  const quantity = Math.max(1, Number(rawQty) || 1);
  const effectiveNotes = itemNotes?.trim() || defaultNotes?.trim() || null;
  let finalSkuId = rawSkuId;
  let finalDeviceId = rawDeviceId;
  let isSerialized = !!(imei?.trim() || serial_number?.trim() || rawDeviceId);
  let cleanImei = imei?.trim() || null;
  const cleanSerial = serial_number?.trim() || null;
  let cleanProductName = product_name?.trim();
  let cleanSkuCode = sku_code?.trim();
  let resolvedProductId = null;
  if (finalDeviceId) {
    const [dr] = await conn.execute(
      `SELECT d.*, s.sku_code, p.name as product_name, p.id as product_id 
       FROM devices d 
       JOIN product_skus s ON d.sku_id=s.id 
       JOIN products p ON s.product_id=p.id 
       WHERE d.id=? AND d.business_id=? AND d.branch_id=? FOR UPDATE`,
      [finalDeviceId, sourceBusinessId, sourceBranchId]
    );
    const dev = dr[0];
    if (!dev) throw new Error(`Selected device (#${finalDeviceId}) not found at your branch`);
    if (dev.status !== "in_stock" && dev.status !== "available") {
      throw new Error(`Device (${dev.imei || dev.id}) is not available (current status: ${dev.status})`);
    }
    finalSkuId = dev.sku_id;
    resolvedProductId = dev.product_id || null;
    cleanImei = cleanImei || dev.imei || dev.imei_serial || null;
    cleanProductName = cleanProductName || dev.product_name;
    cleanSkuCode = cleanSkuCode || dev.sku_code;
    isSerialized = true;
    await conn.execute("UPDATE devices SET status='transfer' WHERE id=?", [finalDeviceId]);
  } else if (cleanImei) {
    const [existDev] = await conn.execute(
      `SELECT d.*, s.sku_code, p.name as product_name, p.id as product_id 
       FROM devices d 
       JOIN product_skus s ON d.sku_id=s.id 
       JOIN products p ON s.product_id=p.id 
       WHERE (d.imei=? OR d.imei_serial=?) AND d.business_id=? AND d.branch_id=? FOR UPDATE`,
      [cleanImei, cleanImei, sourceBusinessId, sourceBranchId]
    );
    if (existDev.length > 0) {
      const dev = existDev[0];
      if (dev.status !== "in_stock" && dev.status !== "available") {
        throw new Error(`Device (${dev.imei}) is not available (current status: ${dev.status})`);
      }
      finalDeviceId = dev.id;
      finalSkuId = dev.sku_id;
      resolvedProductId = dev.product_id || null;
      cleanImei = cleanImei || dev.imei || dev.imei_serial || null;
      cleanProductName = cleanProductName || dev.product_name;
      cleanSkuCode = cleanSkuCode || dev.sku_code;
      isSerialized = true;
      await conn.execute("UPDATE devices SET status='transfer' WHERE id=?", [finalDeviceId]);
    }
  }
  if (!finalDeviceId && cleanProductName) {
    if (!cleanSkuCode) {
      cleanSkuCode = cleanProductName.replace(/[^a-zA-Z0-9]/g, "-").toUpperCase().substring(0, 30);
    }
    let sourceProductId = null;
    const [prodRows] = await conn.execute(
      "SELECT id, product_type FROM products WHERE business_id=? AND LOWER(TRIM(name))=LOWER(TRIM(?))",
      [sourceBusinessId, cleanProductName]
    );
    if (prodRows.length > 0) {
      sourceProductId = prodRows[0].id;
      if (prodRows[0].product_type === "serialized" && (cleanImei || cleanSerial)) {
        isSerialized = true;
      }
    } else {
      const [prodIns] = await conn.execute(
        "INSERT INTO products (business_id, name, product_type, allow_overselling) VALUES (?, ?, ?, 1)",
        [sourceBusinessId, cleanProductName, isSerialized ? "serialized" : "stock"]
      );
      sourceProductId = prodIns.insertId;
    }
    if (!finalSkuId) {
      const [skuRows] = await conn.execute(
        "SELECT id FROM product_skus WHERE product_id=? AND (sku_code=? OR ? IS NULL)",
        [sourceProductId, cleanSkuCode, cleanSkuCode]
      );
      if (skuRows.length > 0) {
        finalSkuId = skuRows[0].id;
      } else {
        const [skuIns] = await conn.execute(
          "INSERT INTO product_skus (product_id, sku_code, cost_price, selling_price) VALUES (?, ?, ?, ?)",
          [sourceProductId, cleanSkuCode, cost_price || 0, selling_price || 0]
        );
        finalSkuId = skuIns.insertId;
      }
    }
  }
  if (isSerialized) {
    if (!finalDeviceId && finalSkuId) {
      const [newDev] = await conn.execute(
        "INSERT INTO devices (business_id, branch_id, sku_id, imei, imei_serial, color, gb, `condition`, cost_price, selling_price, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'transfer')",
        [
          sourceBusinessId,
          sourceBranchId,
          finalSkuId,
          cleanImei,
          cleanSerial || cleanImei,
          color || null,
          gb || null,
          condition?.trim() || null,
          cost_price || 0,
          selling_price || 0
        ]
      );
      finalDeviceId = newDev.insertId;
    }
    if (finalSkuId) {
      await conn.execute(
        "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE quantity=GREATEST(0, quantity - 1)",
        [sourceBranchId, finalSkuId]
      );
    }
  } else {
    if (finalSkuId) {
      const [bsRows] = await conn.execute(
        "SELECT quantity FROM branch_stock WHERE branch_id=? AND sku_id=? FOR UPDATE",
        [sourceBranchId, finalSkuId]
      );
      const currentQty = Number(bsRows[0]?.quantity || 0);
      if (currentQty < quantity) {
        throw new Error(`Insufficient stock for "${cleanProductName || cleanSkuCode || `SKU #${finalSkuId}`}" (Available: ${currentQty}, Requested: ${quantity})`);
      }
      await conn.execute(
        "UPDATE branch_stock SET quantity = quantity - ? WHERE branch_id=? AND sku_id=?",
        [quantity, sourceBranchId, finalSkuId]
      );
    }
  }
  const [tr] = await conn.execute(
    `INSERT INTO device_transfers 
     (business_id, from_branch_id, to_branch_id, device_id, sku_id, quantity, status, initiated_by, notes, product_name, sku_code) 
     VALUES (?, ?, ?, ?, ?, ?, 'in_transit', ?, ?, ?, ?)`,
    [
      sourceBusinessId,
      sourceBranchId,
      toBranchId,
      finalDeviceId || null,
      finalSkuId || null,
      isSerialized ? 1 : quantity,
      userId,
      effectiveNotes,
      cleanProductName || product_name || null,
      cleanSkuCode || sku_code || null
    ]
  );
  const transferId = tr.insertId;
  if (finalSkuId) {
    await conn.execute(
      `INSERT INTO inventory_movements 
       (business_id, branch_id, sku_id, movement_type, quantity, unit_cost, reference_type, reference_id) 
       VALUES (?, ?, ?, 'transfer_out', ?, ?, 'device_transfers', ?)`,
      [sourceBusinessId, sourceBranchId, finalSkuId, isSerialized ? 1 : quantity, cost_price || 0, transferId]
    );
  }
  if (!resolvedProductId && finalSkuId) {
    const [pRow] = await conn.execute("SELECT product_id FROM product_skus WHERE id=? LIMIT 1", [finalSkuId]);
    resolvedProductId = pRow[0]?.product_id || null;
  }
  return {
    transferId,
    deviceId: finalDeviceId || null,
    skuId: finalSkuId || null,
    productId: resolvedProductId,
    imei: cleanImei || cleanSerial || null,
    productName: cleanProductName || product_name || cleanSkuCode || "Item"
  };
}
var router8, addInventorySchema, batchAddDevicesSchema, updateDeviceSchema, deviceActivitySchema, transferItemSchema, transferSchema, createRepairSchema, updateRepairSchema, inventory_default;
var init_inventory = __esm({
  "src/routes/inventory.ts"() {
    init_mysql();
    init_security();
    init_activityLogger();
    router8 = Router8();
    addInventorySchema = z9.object({
      sku_id: z9.number().or(z9.string().transform(Number)),
      branch_id: z9.number().or(z9.string().transform(Number)).optional(),
      quantity: z9.number().or(z9.string().transform(Number)).optional(),
      cost_price: z9.number().or(z9.string().transform(Number)).optional(),
      selling_price: z9.number().or(z9.string().transform(Number)).optional(),
      supplier_id: z9.number().or(z9.string().transform(Number)),
      po_number: z9.string().optional(),
      items: z9.array(z9.object({
        imei: z9.string().optional(),
        color: z9.string().optional(),
        gb: z9.string().optional(),
        condition: z9.string().optional()
      })).optional()
    });
    router8.post("/add", async (req, res, next) => {
      let data;
      try {
        data = addInventorySchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { sku_id, branch_id, quantity, cost_price, selling_price, supplier_id, po_number, items } = data;
      if (!supplier_id) {
        return res.status(400).json({ error: "Supplier is required when adding inventory." });
      }
      const activeBranchId = branch_id || req.user.branch_id;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [piRows] = await conn.execute(`
      SELECT p.id as product_id, p.name as product_name, p.product_type, s.cost_price as prev_cost, s.selling_price as prev_selling
      FROM product_skus s JOIN products p ON s.product_id=p.id WHERE s.id=? AND p.business_id=?
    `, [sku_id, req.user.business_id]);
        const productInfo = piRows[0];
        if (!productInfo) throw new Error("Product not found or access denied");
        let finalPoNumber = po_number?.trim();
        if (!finalPoNumber) {
          const [lastPo] = await conn.execute("SELECT id FROM purchase_orders WHERE business_id=? ORDER BY id DESC LIMIT 1", [req.user.business_id]);
          const nextSerial = String((lastPo[0]?.id || 0) + 1).padStart(2, "0");
          finalPoNumber = `PO${nextSerial}`;
        }
        const [existPo] = await conn.execute("SELECT id FROM purchase_orders WHERE po_number=? AND business_id=?", [finalPoNumber, req.user.business_id]);
        const validItems = (items || []).filter((it) => it.imei && it.imei.trim().length > 0);
        const actualQuantity = productInfo.product_type === "serialized" ? validItems.length : quantity || 0;
        const totalAmount = (cost_price || 0) * actualQuantity;
        let poId;
        if (existPo.length === 0) {
          const [pr] = await conn.execute(
            "INSERT INTO purchase_orders (business_id,branch_id,supplier_id,po_number,status,total,expected_at) VALUES (?,?,?,?,'received',?,NOW())",
            [req.user.business_id, activeBranchId, supplier_id || null, finalPoNumber, totalAmount]
          );
          poId = pr.insertId;
        } else {
          poId = existPo[0].id;
          await conn.execute(
            "UPDATE purchase_orders SET total=total+?, supplier_id=COALESCE(?, supplier_id) WHERE id=?",
            [totalAmount, supplier_id || null, poId]
          );
        }
        await conn.execute(
          "INSERT INTO purchase_order_items (po_id,product_id,description,ordered_qty,received_qty,unit_cost,total) VALUES (?,?,?,?,?,?,?)",
          [
            poId,
            productInfo.product_id,
            productInfo.product_name,
            actualQuantity,
            actualQuantity,
            cost_price || 0,
            totalAmount
          ]
        );
        const insertedDevices = [];
        if (productInfo.product_type === "serialized") {
          const imeiList = validItems.map((it) => it.imei.trim());
          const lowerImeis = imeiList.map((s) => s.toLowerCase());
          const duplicateInBatch = lowerImeis.find((s, idx) => lowerImeis.indexOf(s) !== idx);
          if (duplicateInBatch) {
            await conn.rollback();
            return res.status(400).json({ error: `Double-scan detected: Duplicate IMEI "${duplicateInBatch}" in current batch.` });
          }
          for (const item of validItems) {
            const cleanImei = item.imei.trim();
            const [existing] = await conn.execute(
              "SELECT id, imei, status FROM devices WHERE (imei = ? OR imei_serial = ?) AND business_id = ? LIMIT 1",
              [cleanImei, cleanImei, req.user.business_id]
            );
            if (existing.length > 0) {
              const dev = existing[0];
              await conn.rollback();
              return res.status(400).json({ error: `IMEI "${cleanImei}" already exists in inventory (Status: ${dev.status}).` });
            }
          }
          for (const item of validItems) {
            const cleanImei = item.imei.trim();
            let itemGb = item.gb || null;
            if (!itemGb && productInfo.product_name) {
              const gbMatch = productInfo.product_name.match(/\b(\d+\s*(?:GB|TB))\b/i);
              if (gbMatch) itemGb = gbMatch[1].replace(/\s+/g, "").toUpperCase();
            }
            const itemCondition = item.condition?.trim() || null;
            const itemColor = item.color || null;
            await conn.execute(
              "INSERT INTO devices (business_id,branch_id,user_id,sku_id,imei,cost_price,selling_price,color,gb,`condition`,po_number,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,'in_stock')",
              [req.user.business_id, activeBranchId, req.userId, sku_id, cleanImei, cost_price, selling_price, itemColor, itemGb, itemCondition, finalPoNumber]
            );
            const deviceIdRow = (await conn.execute("SELECT LAST_INSERT_ID() as id"))[0];
            const insertedDevId = deviceIdRow[0]?.id || deviceIdRow?.insertId;
            insertedDevices.push({
              id: insertedDevId,
              imei: cleanImei,
              color: itemColor || "",
              gb: itemGb || "",
              condition: itemCondition,
              cost_price: Number(cost_price) || 0,
              selling_price: Number(selling_price) || 0
            });
            const imeiLogDesc = `IMEI: ${cleanImei}${itemGb ? ` (${itemGb})` : ""} added to inventory via PO: ${finalPoNumber}`;
            await conn.execute(
              "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [insertedDevId, req.userId, "Device Created", imeiLogDesc]
            );
            await conn.execute(
              "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [sku_id, req.userId, "Device Created", `Device with IMEI ${cleanImei} added to inventory`]
            );
            await recordAudit(req, {
              conn,
              branch_id: activeBranchId,
              device_id: insertedDevId,
              product_id: productInfo.product_id,
              activity_type: ACTIVITY_TYPES.DEVICE_CREATED,
              description: `IMEI: ${cleanImei} (${productInfo.product_name}) added to inventory`,
              reference_type: "device",
              reference_id: insertedDevId,
              reference_link: `/devices/${insertedDevId}`,
              metadata: { imei: cleanImei, po_number: finalPoNumber, sku_id }
            });
            await conn.execute(
              "INSERT INTO branch_stock (branch_id,sku_id,quantity) VALUES (?,?,1) ON DUPLICATE KEY UPDATE quantity=quantity+1",
              [activeBranchId, sku_id]
            );
          }
        } else {
          await conn.execute(
            "INSERT INTO branch_stock (branch_id,sku_id,quantity) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)",
            [activeBranchId, sku_id, quantity]
          );
          const priceChanges = [];
          const nextCost = cost_price !== void 0 && cost_price !== null ? Number(cost_price) : Number(productInfo.prev_cost || 0);
          const nextSelling = selling_price !== void 0 && selling_price !== null ? Number(selling_price) : Number(productInfo.prev_selling || 0);
          if (Math.abs(nextCost - Number(productInfo.prev_cost || 0)) > 1e-3) {
            priceChanges.push(`Cost: \u20AC${Number(productInfo.prev_cost || 0).toFixed(2)} -> \u20AC${nextCost.toFixed(2)}`);
          }
          if (selling_price !== void 0 && selling_price !== null && Math.abs(nextSelling - Number(productInfo.prev_selling || 0)) > 1e-3) {
            priceChanges.push(`Price: \u20AC${Number(productInfo.prev_selling || 0).toFixed(2)} -> \u20AC${nextSelling.toFixed(2)}`);
          }
          if (priceChanges.length > 0) {
            await conn.execute(
              "UPDATE product_skus SET cost_price = ?, selling_price = ? WHERE id = ?",
              [nextCost, nextSelling, sku_id]
            );
          }
          const priceSuffix = priceChanges.length > 0 ? ` [${priceChanges.join(", ")}]` : "";
          const stockDesc = `Added ${actualQuantity} unit(s) of "${productInfo.product_name}" via PO: ${finalPoNumber} (Unit Cost: \u20AC${Number(cost_price || 0).toFixed(2)})${priceSuffix}`;
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [sku_id, req.userId, ACTIVITY_TYPES.STOCK_ADDED, stockDesc]
          );
          await recordAudit(req, {
            conn,
            branch_id: activeBranchId,
            product_id: productInfo.product_id,
            activity_type: ACTIVITY_TYPES.STOCK_ADDED,
            description: stockDesc,
            reference_type: "product",
            reference_id: productInfo.product_id,
            reference_link: `/products/${productInfo.product_id}`,
            metadata: { sku_id, po_id: poId, po_number: finalPoNumber, quantity: actualQuantity, unit_cost: Number(cost_price || 0), price_changes: priceChanges }
          });
        }
        await conn.execute(
          "INSERT INTO inventory_movements (business_id,branch_id,sku_id,movement_type,quantity,unit_cost,reference_type,reference_id,created_by) VALUES (?,?,?,?,?,?,?,?,?)",
          [req.user.business_id, activeBranchId, sku_id, "purchase", quantity || items?.length || 0, cost_price || 0, "purchase_order", poId, req.userId || null]
        );
        await conn.commit();
        res.json({ success: true, devices: typeof insertedDevices !== "undefined" ? insertedDevices : [] });
      } catch (e) {
        await conn.rollback();
        console.error("[inventory/add] Error:", e.message, e.sql || "");
        next(e);
      } finally {
        conn.release();
      }
    });
    batchAddDevicesSchema = z9.object({
      branch_id: z9.number().or(z9.string().transform(Number)).optional(),
      supplier_id: z9.number().or(z9.string().transform(Number)),
      po_number: z9.string().optional(),
      items: z9.array(z9.object({
        sku_id: z9.number().or(z9.string().transform(Number)),
        imei: z9.string().min(1, "IMEI/Serial is required"),
        cost_price: z9.number().or(z9.string().transform(Number)).optional(),
        selling_price: z9.number().or(z9.string().transform(Number)).optional(),
        color: z9.string().optional(),
        gb: z9.string().optional(),
        condition: z9.string().optional()
      })).min(1, "At least one device is required")
    });
    router8.post("/batch-add-devices", async (req, res, next) => {
      let data;
      try {
        data = batchAddDevicesSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { branch_id, supplier_id, po_number, items } = data;
      if (!supplier_id) {
        return res.status(400).json({ error: "Supplier is required when adding batch inventory." });
      }
      const activeBranchId = branch_id || req.user.branch_id;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const skuIds = [...new Set(items.map((i) => i.sku_id))];
        const [skuRows] = await conn.query(`
      SELECT s.id as sku_id, s.sku_code, s.barcode, p.id as product_id, p.name as product_name, p.product_type
      FROM product_skus s JOIN products p ON s.product_id=p.id 
      WHERE s.id IN (?) AND p.business_id=?
    `, [skuIds, req.user.business_id]);
        const skuMap = new Map(skuRows.map((r) => [r.sku_id, r]));
        const imeiList = items.map((it) => it.imei.trim());
        const lowerImeis = imeiList.map((s) => s.toLowerCase());
        const duplicateInBatch = lowerImeis.find((s, idx) => lowerImeis.indexOf(s) !== idx);
        if (duplicateInBatch) {
          await conn.rollback();
          return res.status(400).json({ error: `Double-scan detected: Duplicate IMEI "${duplicateInBatch}" in current batch.` });
        }
        for (const item of items) {
          const cleanImei = item.imei.trim();
          const [existing] = await conn.execute(
            "SELECT id, imei, status FROM devices WHERE (imei = ? OR imei_serial = ?) AND business_id = ? LIMIT 1",
            [cleanImei, cleanImei, req.user.business_id]
          );
          if (existing.length > 0) {
            const dev = existing[0];
            await conn.rollback();
            return res.status(400).json({ error: `IMEI "${cleanImei}" already exists in inventory (Status: ${dev.status}).` });
          }
        }
        let finalPoNumber = po_number?.trim();
        if (!finalPoNumber) {
          const [lastPo] = await conn.execute("SELECT id FROM purchase_orders WHERE business_id=? ORDER BY id DESC LIMIT 1", [req.user.business_id]);
          const nextSerial = String((lastPo[0]?.id || 0) + 1).padStart(2, "0");
          finalPoNumber = `PO${nextSerial}`;
        }
        const totalBatchCost = items.reduce((sum, it) => sum + (Number(it.cost_price) || 0), 0);
        const [existPo] = await conn.execute("SELECT id FROM purchase_orders WHERE po_number=? AND business_id=?", [finalPoNumber, req.user.business_id]);
        let poId;
        if (existPo.length === 0) {
          const [pr] = await conn.execute(
            "INSERT INTO purchase_orders (business_id,branch_id,supplier_id,po_number,status,total,expected_at) VALUES (?,?,?,?,'received',?,NOW())",
            [req.user.business_id, activeBranchId, supplier_id || null, finalPoNumber, totalBatchCost]
          );
          poId = pr.insertId;
        } else {
          poId = existPo[0].id;
          await conn.execute(
            "UPDATE purchase_orders SET total=total+?, supplier_id=COALESCE(?, supplier_id) WHERE id=?",
            [totalBatchCost, supplier_id || null, poId]
          );
        }
        const productGroups = /* @__PURE__ */ new Map();
        for (const item of items) {
          const skuInfo = skuMap.get(item.sku_id);
          if (!skuInfo) throw new Error(`SKU ID ${item.sku_id} not found`);
          const existingGrp = productGroups.get(skuInfo.product_id) || { count: 0, cost: 0, name: skuInfo.product_name };
          existingGrp.count += 1;
          existingGrp.cost += Number(item.cost_price) || 0;
          productGroups.set(skuInfo.product_id, existingGrp);
        }
        for (const [prodId, grp] of productGroups.entries()) {
          const avgCost = grp.count > 0 ? grp.cost / grp.count : 0;
          await conn.execute(
            "INSERT INTO purchase_order_items (po_id,product_id,description,ordered_qty,received_qty,unit_cost,total) VALUES (?,?,?,?,?,?,?)",
            [poId, prodId, grp.name, grp.count, grp.count, avgCost, grp.cost]
          );
        }
        const insertedDevices = [];
        for (const item of items) {
          const skuInfo = skuMap.get(item.sku_id);
          const cleanImei = item.imei.trim();
          const itemCost = Number(item.cost_price) || 0;
          const itemSelling = Number(item.selling_price) || 0;
          const itemCondition = item.condition?.trim() || null;
          const [devResult] = await conn.execute(
            "INSERT INTO devices (business_id,branch_id,user_id,sku_id,imei,cost_price,selling_price,color,gb,`condition`,po_number,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,'in_stock')",
            [req.user.business_id, activeBranchId, req.userId, item.sku_id, cleanImei, itemCost, itemSelling, item.color || null, item.gb || null, itemCondition, finalPoNumber]
          );
          const insertedDevId = devResult.insertId;
          insertedDevices.push({
            id: insertedDevId,
            sku_id: item.sku_id,
            product_name: skuInfo.product_name,
            sku_code: skuInfo.sku_code,
            barcode: skuInfo.barcode || skuInfo.sku_code,
            imei: cleanImei,
            color: item.color || "",
            gb: item.gb || "",
            condition: itemCondition || "",
            cost_price: itemCost,
            selling_price: itemSelling
          });
          const imeiLogDesc = `IMEI: ${cleanImei} (${skuInfo.product_name} ${item.gb || ""} ${item.color || ""} ${item.condition || ""}) added via Batch PO: ${finalPoNumber}`;
          await conn.execute(
            "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [insertedDevId, req.userId, "Device Created", imeiLogDesc]
          );
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [item.sku_id, req.userId, "Device Created", `Device with IMEI ${cleanImei} added to inventory`]
          );
          await recordAudit(req, {
            conn,
            branch_id: activeBranchId,
            device_id: insertedDevId,
            product_id: skuInfo.product_id,
            activity_type: ACTIVITY_TYPES.DEVICE_CREATED,
            description: `IMEI: ${cleanImei} (${skuInfo.product_name}) added to inventory`,
            reference_type: "device",
            reference_id: insertedDevId,
            reference_link: `/devices/${insertedDevId}`,
            metadata: { imei: cleanImei, po_number: finalPoNumber, sku_id: item.sku_id }
          });
          await conn.execute(
            "INSERT INTO branch_stock (branch_id,sku_id,quantity) VALUES (?,?,1) ON DUPLICATE KEY UPDATE quantity=quantity+1",
            [activeBranchId, item.sku_id]
          );
          await conn.execute(
            "INSERT INTO inventory_movements (business_id,branch_id,sku_id,device_id,movement_type,quantity,unit_cost,reference_type,reference_id) VALUES (?,?,?,?,?,?,?,?,?)",
            [req.user.business_id, activeBranchId, item.sku_id, insertedDevId, "purchase", 1, itemCost, "purchase_order", poId]
          );
        }
        await conn.commit();
        res.json({ success: true, po_number: finalPoNumber, devices: insertedDevices });
      } catch (e) {
        await conn.rollback();
        console.error("[inventory/batch-add-devices] Error:", e.message);
        next(e);
      } finally {
        conn.release();
      }
    });
    router8.get("/purchase-orders", async (req, res, next) => {
      try {
        const isSuper = req.user.role === "superadmin";
        const sql = `
      SELECT po.*, s.name as supplier_name FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id=s.id
      WHERE po.business_id=? ${!isSuper ? "AND po.branch_id=?" : ""}
      ORDER BY po.created_at DESC
    `;
        const params = !isSuper ? [req.user.business_id, req.user.branch_id] : [req.user.business_id];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router8.get("/purchase-orders/by-number/:number", async (req, res, next) => {
      try {
        const po = await queryOne("SELECT id FROM purchase_orders WHERE po_number=? AND business_id=?", [req.params.number, req.user.business_id]);
        if (!po) return res.status(404).json({ error: "Purchase order not found" });
        res.json(po);
      } catch (e) {
        next(e);
      }
    });
    router8.get("/purchase-orders/:id", async (req, res, next) => {
      try {
        const po = await queryOne(`
      SELECT po.*, s.name as supplier_name, s.email as supplier_email FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id=s.id
      WHERE po.id=? AND po.business_id=?
    `, [req.params.id, req.user.business_id]);
        if (!po) return res.status(404).json({ error: "Purchase order not found" });
        const items = await query("SELECT * FROM purchase_order_items WHERE po_id=?", [req.params.id]);
        res.json({ ...po, items });
      } catch (e) {
        next(e);
      }
    });
    router8.get("/devices/check-imei", async (req, res, next) => {
      const { imei } = req.query;
      if (!imei || String(imei).trim() === "") {
        return res.json({ exists: false });
      }
      try {
        const cleanImei = String(imei).trim();
        const branchId = req.query.branch_id ? Number(req.query.branch_id) : req.user.branch_id;
        const params = [cleanImei, cleanImei, req.user.business_id];
        let branchClause = "";
        if (branchId) {
          branchClause = " AND d.branch_id = ?";
          params.push(branchId);
        }
        const device = await queryOne(`
      SELECT d.id, d.imei, d.imei_serial, d.status, d.branch_id, d.user_id, d.condition, d.gb, d.color,
             COALESCE(p.name, 'Standard Mobile Device') as product_name, s.sku_code, b.name as branch_name, u.name as user_name
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id = s.id
      LEFT JOIN products p ON (d.product_id = p.id OR s.product_id = p.id)
      LEFT JOIN branches b ON d.branch_id = b.id
      LEFT JOIN users u ON d.user_id = u.id
      WHERE (d.imei = ? OR d.imei_serial = ?) AND d.business_id = ?${branchClause}
      LIMIT 1
    `, params);
        if (device) {
          return res.json({ exists: true, device });
        }
        return res.json({ exists: false });
      } catch (e) {
        console.error("[CheckIMEI] Error:", e.message);
        next(e);
      }
    });
    router8.get("/devices/stats", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const branchId = req.query.branch_id ? Number(req.query.branch_id) : req.user.branch_id;
        const params = [businessId];
        let branchClause = "";
        if (branchId) {
          branchClause = " AND branch_id = ?";
          params.push(branchId);
        }
        const rows = await query(`
      SELECT 
        COUNT(*) as total_devices,
        SUM(CASE WHEN status = 'in_stock' THEN 1 ELSE 0 END) as in_stock_devices
      FROM devices
      WHERE business_id = ?${branchClause}
    `, params);
        res.json(rows[0] || { total_devices: 0, in_stock_devices: 0 });
      } catch (e) {
        next(e);
      }
    });
    router8.get("/devices/sample-csv", async (req, res) => {
      const sampleContent = `"Serial Number / IMEI","Product Name","Category","Brand / Manufacturer","Storage","Color","Condition","Cost Price","Selling Price","Stock Status","IMEI Status","Carrier / Lock","Created Date"
"R5GL3253R8Y","Galaxy Tab A11+ X230 WI-FI","Tablets","Samsung","128GB","Silver","New",150.00,219.00,"in_stock","Clean","Unlocked","2026-08-07 10:11:45"
"R5GL3253Q8B","Galaxy Tab A11+ X230 WI-FI","Tablets","Samsung","128GB","Graphite","New",150.00,219.00,"in_stock","Clean","Unlocked","2026-08-07 10:13:18"
"353014119037244","iPhone 12 mini","Mobile Phones","Apple","128GB","Black","Grade A",160.00,245.00,"in_stock","Clean","Unlocked","2026-07-25 09:50:02"
"351500437920378","iPhone 13","Mobile Phones","Apple","128GB","Midnight","Grade A",220.00,330.00,"in_stock","Clean","Unlocked","2026-08-05 16:04:32"`;
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", 'attachment; filename="standard_serial_products.csv"');
      res.send(sampleContent);
    });
    router8.get("/devices/export-csv", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const branchId = req.query.branch_id ? Number(req.query.branch_id) : req.user.branch_id;
        const status = req.query.status || "all";
        let sql = `
      SELECT 
        COALESCE(d.imei_serial, d.imei, '') as serial_number,
        COALESCE(p.name, 'Standard Mobile Device') as product_name,
        COALESCE(c.name, 'Mobile Devices') as category_name,
        COALESCE(m.name, '') as manufacturer_name,
        COALESCE(d.gb, '') as storage,
        COALESCE(d.color, '') as color,
        COALESCE(d.\`condition\`, '') as physical_condition,
        COALESCE(d.cost_price, 0) as cost_price,
        COALESCE(d.selling_price, s.selling_price, 0) as selling_price,
        COALESCE(d.status, 'in_stock') as status,
        COALESCE(d.imei_status, 'Clean') as imei_status,
        COALESCE(d.carrier, 'Unlocked') as carrier,
        DATE_FORMAT(COALESCE(d.created_at, d.date_added, NOW()), '%Y-%m-%d %H:%i:%s') as created_date
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id = s.id
      LEFT JOIN products p ON (d.product_id = p.id OR s.product_id = p.id)
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id = m.id
      WHERE d.business_id = ?
    `;
        const params = [businessId];
        if (branchId) {
          sql += " AND d.branch_id = ?";
          params.push(branchId);
        }
        if (status !== "all") {
          sql += " AND d.status = ?";
          params.push(status);
        }
        sql += " ORDER BY d.created_at DESC";
        const rows = await query(sql, params);
        const escapeCsv = sanitizeCsvCell;
        let csvContent = `"Serial Number / IMEI","Product Name","Category","Brand / Manufacturer","Storage","Color","Condition","Cost Price","Selling Price","Stock Status","IMEI Status","Carrier / Lock","Created Date"
`;
        for (const row of rows) {
          const line = [
            escapeCsv(row.serial_number),
            escapeCsv(row.product_name || "Standard Mobile Device"),
            escapeCsv(row.category_name),
            escapeCsv(row.manufacturer_name),
            escapeCsv(row.storage),
            escapeCsv(row.color),
            escapeCsv(row.physical_condition),
            Number(row.cost_price || 0).toFixed(2),
            Number(row.selling_price || 0).toFixed(2),
            escapeCsv(row.status),
            escapeCsv(row.imei_status),
            escapeCsv(row.carrier),
            escapeCsv(row.created_date)
          ].join(",");
          csvContent += line + "\n";
        }
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename="serial_products_${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.csv"`);
        res.send(csvContent);
      } catch (e) {
        console.error("[ExportSerialProducts] Error:", e.message);
        next(e);
      }
    });
    router8.post("/devices/import-csv", async (req, res, next) => {
      const { items, duplicateHandling = "overwrite" } = req.body;
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "No serial product items provided" });
      }
      const businessId = req.user.business_id;
      const branchId = req.user.branch_id || 1;
      const userId = req.user.id || req.userId || 1;
      const branchPrefix = await getBranchPrefix(branchId);
      let imported = 0;
      let updated = 0;
      let skipped = 0;
      const errors = [];
      const conn = await pool.getConnection();
      try {
        await conn.query("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
        await conn.query("SET collation_connection = 'utf8mb4_unicode_ci'");
        await conn.beginTransaction();
        for (let i = 0; i < items.length; i++) {
          const row = items[i];
          const serialNumber = String(row.serial_number || row.serial || row.imei || "").trim();
          const productName = String(row.product_name || row.product || "Standard Mobile Device").trim();
          const categoryName = String(row.category_name || row.category || "").trim();
          const manufacturerName = String(row.manufacturer_name || row.manufacturer || row.brand || "").trim();
          const storage = String(row.storage || row.gb || "").trim();
          const color = String(row.color || "").trim();
          const condition = String(row.physical_condition || row.condition || "").trim() || null;
          const costPrice = parseFloat(row.cost_price || 0) || 0;
          const sellingPrice = parseFloat(row.selling_price || row.price || 0) || 0;
          const stockStatus = String(row.status || "in_stock").trim() || "in_stock";
          const imeiStatus = String(row.imei_status || "Clean").trim() || "Clean";
          const carrier = String(row.carrier || row.unlocked || "Unlocked").trim() || "Unlocked";
          const createdDate = row.created_date || row.created_at || null;
          if (!serialNumber) {
            errors.push(`Row ${i + 1}: Skipped - Serial number is missing`);
            skipped++;
            continue;
          }
          try {
            let categoryId = null;
            if (categoryName) {
              const [cr] = await conn.execute(
                "SELECT id FROM categories WHERE business_id = ? AND name COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci LIMIT 1",
                [businessId, categoryName]
              );
              if (cr.length > 0) {
                categoryId = cr[0].id;
              } else {
                const [ins] = await conn.execute(
                  "INSERT INTO categories (business_id, name) VALUES (?, ?)",
                  [businessId, categoryName]
                );
                categoryId = ins.insertId;
              }
            }
            let manufacturerId = null;
            if (manufacturerName) {
              const [mr] = await conn.execute(
                "SELECT id FROM manufacturers WHERE business_id = ? AND name COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci LIMIT 1",
                [businessId, manufacturerName]
              );
              if (mr.length > 0) {
                manufacturerId = mr[0].id;
              } else {
                const [ins] = await conn.execute(
                  "INSERT INTO manufacturers (business_id, name) VALUES (?, ?)",
                  [businessId, manufacturerName]
                );
                manufacturerId = ins.insertId;
              }
            }
            const [prodRows] = await conn.execute(
              "SELECT id FROM products WHERE business_id = ? AND name COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL LIMIT 1",
              [businessId, productName]
            );
            let productId;
            if (prodRows.length > 0) {
              productId = prodRows[0].id;
              if (categoryId || manufacturerId) {
                await conn.execute(
                  "UPDATE products SET category_id = COALESCE(?, category_id), manufacturer_id = COALESCE(?, manufacturer_id) WHERE id = ?",
                  [categoryId, manufacturerId, productId]
                );
              }
            } else {
              const [insProd] = await conn.execute(
                "INSERT INTO products (business_id, category_id, manufacturer_id, name, product_type, allow_overselling) VALUES (?, ?, ?, ?, ?, ?)",
                [businessId, categoryId, manufacturerId, productName, "serialized", 1]
              );
              productId = insProd.insertId;
            }
            const [skuRows] = await conn.execute(
              "SELECT id FROM product_skus WHERE product_id = ? LIMIT 1",
              [productId]
            );
            let skuId;
            if (skuRows.length > 0) {
              skuId = skuRows[0].id;
              if (sellingPrice > 0 || costPrice > 0) {
                await conn.execute(
                  "UPDATE product_skus SET selling_price = COALESCE(NULLIF(?, 0), selling_price), cost_price = COALESCE(NULLIF(?, 0), cost_price) WHERE id = ?",
                  [sellingPrice, costPrice, skuId]
                );
              }
            } else {
              const skuCode = `${branchPrefix}-${String(productId).padStart(5, "0")}`;
              const [insSku] = await conn.execute(
                "INSERT INTO product_skus (product_id, sku_code, barcode, cost_price, selling_price) VALUES (?, ?, ?, ?, ?)",
                [productId, skuCode, skuCode, costPrice, sellingPrice]
              );
              skuId = insSku.insertId;
            }
            const [existDevice] = await conn.execute(
              "SELECT id FROM devices WHERE (imei COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci OR imei_serial COLLATE utf8mb4_unicode_ci = ? COLLATE utf8mb4_unicode_ci) AND business_id = ? LIMIT 1",
              [serialNumber, serialNumber, businessId]
            );
            if (existDevice.length > 0) {
              const existingId = existDevice[0].id;
              if (duplicateHandling === "overwrite") {
                await conn.execute(`
              UPDATE devices 
              SET business_id = ?, branch_id = ?, user_id = COALESCE(user_id, ?), product_id = ?, sku_id = ?, gb = ?, color = ?, \`condition\` = ?, cost_price = ?, selling_price = ?, status = ?, imei_status = ?, carrier = ?
              WHERE id = ? AND business_id = ?
            `, [businessId, branchId, userId, productId, skuId, storage, color, condition, costPrice, sellingPrice, stockStatus, imeiStatus, carrier, existingId, businessId]);
                const overwriteDesc = `[IMEI: ${serialNumber}] Overwritten via Standard CSV import`;
                await conn.execute(
                  "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                  [existingId, userId, ACTIVITY_TYPES.DEVICE_UPDATED, overwriteDesc]
                );
                await recordAudit(req, {
                  conn,
                  business_id: businessId,
                  branch_id: branchId,
                  user_id: userId,
                  device_id: existingId,
                  product_id: productId,
                  activity_type: ACTIVITY_TYPES.DEVICE_UPDATED,
                  description: overwriteDesc,
                  reference_type: "device",
                  reference_id: existingId,
                  reference_link: `/devices/${existingId}`,
                  metadata: { imei: serialNumber, sku_id: skuId, source: "csv_import" }
                });
                updated++;
              } else {
                skipped++;
              }
            } else {
              const [insDev] = await conn.execute(`
            INSERT INTO devices 
              (business_id, branch_id, user_id, product_id, sku_id, imei, imei_serial, gb, color, \`condition\`, cost_price, selling_price, status, imei_status, carrier, created_at, date_added)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), COALESCE(?, NOW()))
          `, [businessId, branchId, userId, productId, skuId, serialNumber, serialNumber, storage, color, condition, costPrice, sellingPrice, stockStatus, imeiStatus, carrier, createdDate, createdDate]);
              const deviceId = insDev.insertId;
              if (stockStatus === "in_stock") {
                await conn.execute(
                  "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE quantity = quantity + 1",
                  [branchId, skuId]
                );
              }
              await conn.execute(
                "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
                [deviceId, userId, ACTIVITY_TYPES.DEVICE_CREATED, "Imported via Standard CSV"]
              );
              await recordAudit(req, {
                conn,
                business_id: businessId,
                branch_id: branchId,
                user_id: userId,
                device_id: deviceId,
                product_id: productId,
                activity_type: ACTIVITY_TYPES.DEVICE_CREATED,
                description: `IMEI: ${serialNumber} (${productName}) imported via CSV`,
                reference_type: "device",
                reference_id: deviceId,
                reference_link: `/devices/${deviceId}`,
                metadata: { imei: serialNumber, sku_id: skuId, source: "csv_import" }
              });
              imported++;
            }
          } catch (rowErr) {
            console.error(`Row ${i + 1} error:`, rowErr.message);
            errors.push(`Row ${i + 1} (${serialNumber}): ${rowErr.message}`);
          }
        }
        await conn.commit();
        res.json({
          success: true,
          total: items.length,
          imported,
          updated,
          skipped,
          errorsCount: errors.length,
          errors: errors.slice(0, 10)
        });
      } catch (err) {
        await conn.rollback();
        console.error("[ImportSerialProducts] Error:", err.message);
        res.status(500).json({ error: err.message || "Failed to import serial products" });
      } finally {
        conn.release();
      }
    });
    router8.get("/devices/search", async (req, res, next) => {
      const { q, imei, branch_id, status } = req.query;
      const searchVal = q || imei;
      try {
        const branchId = branch_id ? Number(branch_id) : req.user.branch_id;
        let sql = `
      SELECT 
        d.*, 
        COALESCE(p.name, 'Standard Mobile Device') as product_name, 
        COALESCE(c.name, 'Mobile Devices') as category_name,
        COALESCE(m.name, '') as manufacturer_name,
        s.sku_code, 
        s.barcode,
        b.name as branch_name,
        u.name as user_name
      FROM devices d 
      LEFT JOIN product_skus s ON d.sku_id=s.id
      LEFT JOIN products p ON (d.product_id=p.id OR s.product_id=p.id)
      LEFT JOIN categories c ON p.category_id=c.id
      LEFT JOIN manufacturers m ON p.manufacturer_id=m.id
      LEFT JOIN branches b ON d.branch_id=b.id 
      LEFT JOIN users u ON d.user_id=u.id
      WHERE d.business_id=?
    `;
        const params = [req.user.business_id];
        if (branchId) {
          sql += " AND d.branch_id=?";
          params.push(branchId);
        }
        if (status && status !== "all") {
          sql += " AND d.status=?";
          params.push(status);
        }
        if (searchVal && String(searchVal).trim() !== "") {
          sql += " AND (d.imei LIKE ? OR p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ? OR d.imei_serial LIKE ?)";
          const term = `%${String(searchVal).trim()}%`;
          params.push(term, term, term, term, term);
        }
        sql += " ORDER BY d.id DESC LIMIT 50";
        res.json(await query(sql, params));
      } catch (e) {
        console.error("[SearchDevices] Error:", e.message);
        next(e);
      }
    });
    router8.get("/devices/:id", async (req, res, next) => {
      try {
        const branchId = req.user.branch_id;
        const params = [req.params.id, req.user.business_id];
        let branchClause = "";
        if (branchId) {
          branchClause = " AND d.branch_id=?";
          params.push(branchId);
        }
        const device = await queryOne(`
      SELECT d.*, COALESCE(p.name, 'Standard Mobile Device') as product_name, s.sku_code, s.barcode,
             b.name as branch_name, bz.name as business_name,
             u.name as user_name, u.email as user_email
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id=s.id
      LEFT JOIN products p ON (d.product_id=p.id OR s.product_id=p.id)
      LEFT JOIN branches b ON d.branch_id=b.id
      LEFT JOIN businesses bz ON d.business_id=bz.id
      LEFT JOIN users u ON d.user_id=u.id
      WHERE d.id=? AND d.business_id=?${branchClause}
    `, params);
        if (!device) return res.status(404).json({ error: "Device not found" });
        res.json(device);
      } catch (e) {
        next(e);
      }
    });
    updateDeviceSchema = z9.object({
      sku_id: z9.union([z9.number(), z9.string()]).nullable().optional().transform((v) => v === null || v === void 0 || v === "" ? void 0 : Number(v)),
      color: z9.string().nullable().optional(),
      gb: z9.union([z9.string(), z9.number()]).nullable().optional().transform((v) => v === null || v === void 0 ? v : String(v)),
      ram: z9.union([z9.string(), z9.number()]).nullable().optional().transform((v) => v === null || v === void 0 ? v : String(v)),
      condition: z9.string().nullable().optional(),
      cost_price: z9.union([z9.number(), z9.string()]).nullable().optional().transform((v) => v === null || v === void 0 || v === "" ? null : Number(v)),
      selling_price: z9.union([z9.number(), z9.string()]).nullable().optional().transform((v) => v === null || v === void 0 || v === "" ? null : Number(v)),
      unlocked: z9.union([z9.string(), z9.boolean(), z9.number()]).nullable().optional().transform((v) => v === null || v === void 0 ? v : String(v)),
      imei_status: z9.string().nullable().optional(),
      carrier: z9.string().nullable().optional()
    });
    router8.put("/devices/:id", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const data = updateDeviceSchema.parse(req.body);
        const { sku_id, color, gb, ram, condition, cost_price, selling_price, unlocked, imei_status, carrier } = data;
        const branchId = req.user.branch_id;
        const oldParams = [req.params.id, req.user.business_id];
        let oldBranchClause = "";
        if (branchId) {
          oldBranchClause = " AND d.branch_id=?";
          oldParams.push(branchId);
        }
        const [oldRows] = await conn.execute(
          `SELECT d.*, COALESCE(p.name, 'Standard Mobile Device') as product_name 
       FROM devices d 
       LEFT JOIN product_skus s ON d.sku_id=s.id 
       LEFT JOIN products p ON (d.product_id=p.id OR s.product_id=p.id) 
       WHERE d.id=? AND d.business_id=?${oldBranchClause}`,
          oldParams
        );
        const old = oldRows[0];
        if (!old) {
          await conn.rollback();
          return res.status(404).json({ error: "Device not found or access denied" });
        }
        let targetSkuId = old.sku_id;
        let oldModelName = old.product_name || "";
        let newModelName = oldModelName;
        const changes = [];
        if (sku_id !== void 0 && Number(sku_id) !== Number(old.sku_id)) {
          const [targetSkuRows] = await conn.execute(
            `SELECT s.id, p.name as product_name, p.product_type 
         FROM product_skus s 
         JOIN products p ON s.product_id=p.id 
         WHERE s.id=? AND p.business_id=?`,
            [sku_id, req.user.business_id]
          );
          const targetSku = targetSkuRows[0];
          if (!targetSku) {
            await conn.rollback();
            return res.status(400).json({ error: "Selected product variant was not found." });
          }
          targetSkuId = targetSku.id;
          newModelName = targetSku.product_name;
          if (Number(old.sku_id) !== Number(targetSkuId)) {
            changes.push(`Model Changed: ${oldModelName} -> ${newModelName}`);
            if (old.status === "in_stock") {
              await conn.execute(
                "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, -1) ON DUPLICATE KEY UPDATE quantity = GREATEST(0, quantity - 1)",
                [old.branch_id || req.user.branch_id || 1, old.sku_id]
              );
              await conn.execute(
                "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE quantity = quantity + 1",
                [old.branch_id || req.user.branch_id || 1, targetSkuId]
              );
            }
          }
        }
        const newColor = color !== void 0 ? color : old.color;
        const newGb = gb !== void 0 ? gb : old.gb;
        const newRam = ram !== void 0 ? ram : old.ram;
        const newCondition = condition !== void 0 ? condition : old.condition;
        const newCostPrice = cost_price !== void 0 ? cost_price : old.cost_price;
        const newSellingPrice = selling_price !== void 0 ? selling_price : old.selling_price;
        const newUnlocked = unlocked !== void 0 ? unlocked : old.unlocked;
        const newImeiStatus = imei_status !== void 0 ? imei_status : old.imei_status;
        const newCarrier = carrier !== void 0 ? carrier : old.carrier;
        const updateParams = [
          targetSkuId,
          newColor,
          newGb,
          newRam,
          newCondition,
          newCostPrice,
          newSellingPrice,
          newUnlocked,
          newImeiStatus,
          newCarrier,
          req.params.id,
          req.user.business_id
        ];
        let updateBranchClause = "";
        if (branchId) {
          updateBranchClause = " AND branch_id=?";
          updateParams.push(branchId);
        }
        await conn.execute(`
      UPDATE devices SET 
        sku_id=?, color=?, gb=?, ram=?, \`condition\`=?, cost_price=?, selling_price=?, 
        unlocked=?, imei_status=?, carrier=?
      WHERE id=? AND business_id=?${updateBranchClause}
    `, updateParams);
        const attrDiff = diffFields(
          old,
          { color, gb, ram, condition, cost_price, selling_price, unlocked, imei_status, carrier },
          [
            { key: "color", label: "Color" },
            { key: "gb", label: "GB" },
            { key: "ram", label: "RAM" },
            { key: "condition", label: "Condition" },
            { key: "cost_price", label: "Cost", currency: true },
            { key: "selling_price", label: "Selling", currency: true },
            { key: "unlocked", label: "Unlocked" },
            { key: "imei_status", label: "IMEI Status" },
            { key: "carrier", label: "Carrier" }
          ]
        );
        const allChanges = [...changes, ...attrDiff.changes];
        const userId = req.user?.id || req.userId || 1;
        if (allChanges.length > 0) {
          const imeiTag = old.imei || old.imei_serial || "N/A";
          const changeDesc = `[IMEI: ${imeiTag}] ${allChanges.join(", ")}`;
          await conn.execute(
            "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [req.params.id, userId, ACTIVITY_TYPES.DEVICE_UPDATED, changeDesc]
          );
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [targetSkuId, userId, ACTIVITY_TYPES.DEVICE_UPDATED, changeDesc]
          );
          await recordAudit(req, {
            conn,
            branch_id: old.branch_id || req.user.branch_id,
            device_id: Number(req.params.id),
            product_id: old.product_id,
            user_id: userId,
            activity_type: ACTIVITY_TYPES.DEVICE_UPDATED,
            description: changeDesc,
            reference_type: "device",
            reference_id: Number(req.params.id),
            reference_link: `/devices/${req.params.id}`,
            metadata: Object.keys(attrDiff.diff).length > 0 ? { diff: attrDiff.diff } : null
          });
        }
        await conn.commit();
        res.json({ success: true, sku_id: targetSkuId, product_name: newModelName });
      } catch (e) {
        await conn.rollback();
        console.error("[UpdateDevice] Error:", e);
        next(e);
      } finally {
        conn.release();
      }
    });
    router8.get("/devices/:id/activity", async (req, res, next) => {
      try {
        const branchId = req.user.branch_id;
        const checkParams = [req.params.id, req.user.business_id];
        let branchClause = "";
        if (branchId) {
          branchClause = " AND branch_id=?";
          checkParams.push(branchId);
        }
        const dev = await queryOne(`SELECT id FROM devices WHERE id=? AND business_id=?${branchClause}`, checkParams);
        if (!dev) return res.status(404).json({ error: "Device not found or access denied" });
        const deviceId = Number(req.params.id);
        const activities = await query(`
      SELECT 
        'log' as source,
        al.id,
        al.user_id,
        COALESCE(NULLIF(TRIM(al.activity_type), ''), 'Activity') as activity,
        COALESCE(al.description, '') as details,
        al.created_at,
        COALESCE(NULLIF(NULLIF(TRIM(al.user_name), ''), 'null'), u.name, 'System') as user_name
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE al.device_id = ? AND al.business_id = ?

      UNION ALL

      SELECT 
        'device' as source,
        a.id,
        a.user_id,
        COALESCE(NULLIF(TRIM(a.activity), ''), 'Activity') as activity,
        COALESCE(a.details, '') as details,
        a.created_at,
        COALESCE(u.name, 'System') as user_name
      FROM device_activity a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE a.device_id = ?
        AND NOT EXISTS (
          SELECT 1 FROM activity_logs al2
          WHERE al2.device_id = a.device_id
            AND al2.business_id = ?
            AND al2.activity_type = a.activity
            AND ABS(TIMESTAMPDIFF(SECOND, al2.created_at, a.created_at)) <= 2
        )

      ORDER BY created_at DESC
    `, [deviceId, req.user.business_id, deviceId, req.user.business_id]);
        res.json(activities);
      } catch (e) {
        next(e);
      }
    });
    deviceActivitySchema = z9.object({
      activity: z9.string().optional(),
      details: z9.string().optional()
    });
    router8.post("/devices/:id/activity", async (req, res, next) => {
      try {
        const data = deviceActivitySchema.parse(req.body);
        const { activity, details } = data;
        const branchId = req.user.branch_id;
        const checkParams = [req.params.id, req.user.business_id];
        let branchClause = "";
        if (branchId) {
          branchClause = " AND branch_id=?";
          checkParams.push(branchId);
        }
        const device = await queryOne(`SELECT id, branch_id, sku_id FROM devices WHERE id=? AND business_id=?${branchClause}`, checkParams);
        if (!device) return res.status(404).json({ error: "Device not found or access denied" });
        await execute(
          "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
          [req.params.id, req.userId, activity || ACTIVITY_TYPES.NOTE_ADDED, details || ""]
        );
        await recordAudit(req, {
          branch_id: device.branch_id || req.user.branch_id,
          device_id: Number(req.params.id),
          activity_type: activity || ACTIVITY_TYPES.NOTE_ADDED,
          description: details || "",
          reference_type: "device",
          reference_id: Number(req.params.id),
          reference_link: `/devices/${req.params.id}`
        });
        res.json({ success: true });
      } catch (e) {
        next(e);
      }
    });
    router8.delete("/devices/:id", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const branchId = req.user.branch_id;
        const delParams = [req.params.id, req.user.business_id];
        let delBranchClause = "";
        if (branchId) {
          delBranchClause = " AND d.branch_id=?";
          delParams.push(branchId);
        }
        const [oldRows] = await conn.execute(
          `SELECT d.*, COALESCE(p.name, 'Standard Mobile Device') as product_name, p.id as product_id, s.id as sku_id 
       FROM devices d 
       LEFT JOIN product_skus s ON d.sku_id=s.id 
       LEFT JOIN products p ON (d.product_id=p.id OR s.product_id=p.id) 
       WHERE d.id=? AND d.business_id=?${delBranchClause}`,
          delParams
        );
        const dev = oldRows[0];
        if (!dev) {
          await conn.rollback();
          return res.status(404).json({ error: "Device not found or access denied" });
        }
        const cleanImei = dev.imei || dev.imei_serial || "N/A";
        const deleteMsg = `Device with IMEI/Serial "${cleanImei}" (${dev.product_name}) deleted from inventory (Status was: ${dev.status})`;
        await conn.execute(
          "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
          [dev.sku_id, req.userId, "Device Deleted", deleteMsg]
        );
        await recordAudit(req, {
          conn,
          branch_id: dev.branch_id || req.user.branch_id,
          device_id: dev.id,
          product_id: dev.product_id,
          activity_type: ACTIVITY_TYPES.DEVICE_DELETED,
          description: deleteMsg,
          reference_type: "product",
          reference_id: dev.product_id,
          reference_link: dev.product_id ? `/products/${dev.product_id}` : null,
          metadata: { imei: cleanImei, previous_status: dev.status }
        });
        if (dev.status === "in_stock") {
          await conn.execute(
            "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, -1) ON DUPLICATE KEY UPDATE quantity = GREATEST(0, quantity - 1)",
            [dev.branch_id || req.user.branch_id || 1, dev.sku_id]
          );
        }
        const finalDelParams = [req.params.id, req.user.business_id];
        let finalDelClause = "";
        if (branchId) {
          finalDelClause = " AND branch_id=?";
          finalDelParams.push(branchId);
        }
        await conn.execute(`DELETE FROM devices WHERE id=? AND business_id=?${finalDelClause}`, finalDelParams);
        await conn.commit();
        res.json({ success: true });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router8.get("/devices", async (req, res, next) => {
      const status = req.query.status || "all";
      const branchId = req.query.branch_id ? Number(req.query.branch_id) : req.user.branch_id;
      try {
        let filterClause = "";
        const params = [req.user.business_id];
        let statusClause = "";
        if (status && status !== "all") {
          statusClause = "AND d.status=?";
          params.push(status);
        }
        if (branchId) {
          filterClause = "AND d.branch_id=?";
          params.push(branchId);
        }
        const sql = `
      SELECT d.id, d.business_id, d.branch_id, d.user_id, d.sku_id, d.imei, d.imei_serial, d.color, d.gb, d.ram,
             d.\`condition\`, d.po_number, d.status, d.cost_price, d.selling_price, d.created_at,
             COALESCE(p.name, 'Standard Mobile Device') as product_name, s.sku_code,
             (
               SELECT inv.invoice_number
               FROM invoice_items ii
               JOIN invoices inv ON ii.invoice_id = inv.id
               WHERE ii.device_id = d.id
                 AND inv.status != 'refunded'
                 AND COALESCE(ii.refunded_quantity, 0) < ii.quantity
               ORDER BY inv.created_at DESC, ii.id DESC
               LIMIT 1
             ) as invoice_number,
             b.name as branch_name, u.name as user_name
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id=s.id
      LEFT JOIN products p ON (d.product_id=p.id OR s.product_id=p.id)
      LEFT JOIN branches b ON d.branch_id=b.id
      LEFT JOIN users u ON d.user_id=u.id
      WHERE d.business_id=? ${statusClause} ${filterClause}
      ORDER BY d.created_at DESC
    `;
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router8.get("/transfers/destinations", async (req, res, next) => {
      try {
        const sql = `
      SELECT b.id as branch_id, b.name as branch_name, b.business_id,
             bz.name as business_name, bz.city as business_city
      FROM branches b
      JOIN businesses bz ON b.business_id = bz.id
      WHERE b.deleted_at IS NULL AND bz.deleted_at IS NULL
        AND TRIM(COALESCE(b.name, bz.name, '')) != ''
      ORDER BY COALESCE(NULLIF(TRIM(b.name), ''), TRIM(bz.name)) ASC
    `;
        const rows = await query(sql);
        res.json(rows);
      } catch (e) {
        next(e);
      }
    });
    transferItemSchema = z9.object({
      device_id: z9.number().or(z9.string().transform(Number)).optional().nullable(),
      sku_id: z9.number().or(z9.string().transform(Number)).optional().nullable(),
      product_name: z9.string().optional().nullable(),
      sku_code: z9.string().optional().nullable(),
      imei: z9.string().optional().nullable(),
      serial_number: z9.string().optional().nullable(),
      quantity: z9.number().or(z9.string().transform(Number)).optional().default(1),
      cost_price: z9.number().or(z9.string().transform(Number)).optional().nullable(),
      selling_price: z9.number().or(z9.string().transform(Number)).optional().nullable(),
      color: z9.string().optional().nullable(),
      gb: z9.string().optional().nullable(),
      condition: z9.string().optional().nullable(),
      notes: z9.string().optional().nullable()
    });
    transferSchema = transferItemSchema.extend({
      to_branch_id: z9.number().or(z9.string().transform(Number)),
      items: z9.array(transferItemSchema).optional()
    });
    router8.get("/transfers/search-items", async (req, res, next) => {
      const q = String(req.query.q || "").trim();
      if (q.length < 1) return res.json([]);
      try {
        const businessId = req.user.business_id;
        const branchId = req.user.branch_id;
        const term = `%${q}%`;
        const deviceParams = [businessId];
        let branchFilter = "";
        if (branchId) {
          branchFilter = " AND d.branch_id = ?";
          deviceParams.push(branchId);
        }
        deviceParams.push(term, term, term, term, term);
        const devicesSql = `
      SELECT 
        d.id,
        d.id as device_id,
        d.sku_id,
        d.imei,
        d.imei_serial,
        d.color,
        d.gb,
        d.\`condition\`,
        d.status,
        COALESCE(d.cost_price, s.cost_price, 0) as cost_price,
        COALESCE(d.selling_price, s.selling_price, 0) as selling_price,
        COALESCE(p.name, 'Standard Mobile Device') as product_name,
        s.sku_code,
        s.barcode,
        'device' as item_type,
        1 as stock_quantity
      FROM devices d
      LEFT JOIN product_skus s ON d.sku_id = s.id
      LEFT JOIN products p ON (d.product_id = p.id OR s.product_id = p.id)
      WHERE d.business_id = ?
        AND d.status IN ('in_stock', 'available')
        ${branchFilter}
        AND (d.imei LIKE ? OR d.imei_serial LIKE ? OR p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ?)
      ORDER BY d.id DESC
      LIMIT 35
    `;
        const stockParams = [branchId || 0, businessId, term, term, term];
        const stockSql = `
      SELECT 
        NULL as id,
        NULL as device_id,
        s.id as sku_id,
        p.id as product_id,
        NULL as imei,
        NULL as imei_serial,
        NULL as color,
        NULL as gb,
        NULL as \`condition\`,
        'in_stock' as status,
        COALESCE(s.cost_price, 0) as cost_price,
        COALESCE(s.selling_price, p.base_unit_price, 0) as selling_price,
        p.name as product_name,
        s.sku_code,
        s.barcode,
        p.product_type,
        'stock' as item_type,
        COALESCE(bs.quantity, 0) as stock_quantity
      FROM product_skus s
      JOIN products p ON s.product_id = p.id
      LEFT JOIN branch_stock bs ON (bs.sku_id = s.id AND bs.branch_id = ?)
      WHERE p.business_id = ?
        AND p.deleted_at IS NULL
        AND COALESCE(p.product_type, 'stock') != 'serialized'
        AND (p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ?)
      ORDER BY COALESCE(bs.quantity, 0) DESC, p.name ASC
      LIMIT 25
    `;
        const [deviceRows, stockRows] = await Promise.all([
          query(devicesSql, deviceParams),
          query(stockSql, stockParams)
        ]);
        res.json([...deviceRows, ...stockRows]);
      } catch (e) {
        console.error("[GET /api/transfers/search-items] Error:", e.message);
        next(e);
      }
    });
    router8.post("/transfers/resolve-bulk", async (req, res, next) => {
      try {
        const rawCodes = Array.isArray(req.body?.codes) ? req.body.codes : [];
        const codes = Array.from(new Set(rawCodes.map((c) => String(c || "").trim()).filter(Boolean)));
        if (codes.length === 0) {
          return res.json({ matched: [], notFound: [] });
        }
        const businessId = req.user.business_id;
        const branchId = req.user.branch_id;
        const matched = [];
        const notFound = [];
        for (const code of codes) {
          const devParams = [businessId, code, code];
          let branchClause = "";
          if (branchId) {
            branchClause = " AND d.branch_id = ?";
            devParams.push(branchId);
          }
          const dev = await queryOne(
            `SELECT d.id, d.id as device_id, d.sku_id, d.imei, d.imei_serial, d.color, d.gb, d.\`condition\`, d.status,
                COALESCE(d.cost_price, s.cost_price, 0) as cost_price,
                COALESCE(d.selling_price, s.selling_price, 0) as selling_price,
                COALESCE(p.name, 'Standard Mobile Device') as product_name,
                s.sku_code, s.barcode
         FROM devices d
         LEFT JOIN product_skus s ON d.sku_id = s.id
         LEFT JOIN products p ON (d.product_id = p.id OR s.product_id = p.id)
         WHERE d.business_id = ? AND (d.imei = ? OR d.imei_serial = ?)${branchClause}
         ORDER BY FIELD(d.status, 'in_stock', 'available') DESC, d.id DESC
         LIMIT 1`,
            devParams
          );
          if (dev) {
            if (dev.status === "in_stock" || dev.status === "available") {
              matched.push({ ...dev, item_type: "device", stock_quantity: 1, quantity: 1 });
            } else {
              notFound.push(`${code} (Status: ${dev.status})`);
            }
            continue;
          }
          const sku = await queryOne(
            `SELECT NULL as id, NULL as device_id, s.id as sku_id, p.id as product_id,
                COALESCE(s.cost_price, 0) as cost_price,
                COALESCE(s.selling_price, p.base_unit_price, 0) as selling_price,
                p.name as product_name, s.sku_code, s.barcode, p.product_type,
                COALESCE(bs.quantity, 0) as stock_quantity
         FROM product_skus s
         JOIN products p ON s.product_id = p.id
         LEFT JOIN branch_stock bs ON (bs.sku_id = s.id AND bs.branch_id = ?)
         WHERE p.business_id = ? AND p.deleted_at IS NULL
           AND COALESCE(p.product_type, 'stock') != 'serialized'
           AND (s.sku_code = ? OR s.barcode = ?)
         LIMIT 1`,
            [branchId || 0, businessId, code, code]
          );
          if (sku) {
            matched.push({ ...sku, item_type: "stock", quantity: 1 });
          } else {
            notFound.push(code);
          }
        }
        res.json({ matched, notFound });
      } catch (e) {
        next(e);
      }
    });
    router8.post("/transfers", async (req, res, next) => {
      let data;
      try {
        data = transferSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { to_branch_id, notes, items } = data;
      const sourceBranchId = req.user.branch_id;
      const sourceBusinessId = req.user.business_id;
      if (!sourceBranchId) return res.status(400).json({ error: "Active branch context is required to dispatch a transfer" });
      if (!to_branch_id) return res.status(400).json({ error: "Destination branch is required" });
      if (Number(to_branch_id) === Number(sourceBranchId)) {
        return res.status(400).json({ error: "Source and destination branches must be different" });
      }
      const transferItems = Array.isArray(items) && items.length > 0 ? items : [data];
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [destBranchRows] = await conn.execute(
          "SELECT b.id, b.business_id, b.name as branch_name, bz.name as business_name FROM branches b JOIN businesses bz ON b.business_id=bz.id WHERE b.id=?",
          [to_branch_id]
        );
        const destBranch = destBranchRows[0];
        if (!destBranch) throw new Error("Destination branch does not exist");
        const createdIds = [];
        for (const item of transferItems) {
          const dispatched = await dispatchSingleTransferItem(
            conn,
            item,
            sourceBusinessId,
            sourceBranchId,
            Number(to_branch_id),
            req.userId,
            notes
          );
          createdIds.push(dispatched.transferId);
          const imeiTag = dispatched.imei ? ` [IMEI: ${dispatched.imei}]` : "";
          const destLabel = destBranch.branch_name || destBranch.business_name;
          const desc = `Transfer #${dispatched.transferId}: Dispatched ${dispatched.productName}${imeiTag} (Qty: ${item.quantity || 1}) to ${destLabel}`;
          if (dispatched.deviceId) {
            await conn.execute(
              "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [dispatched.deviceId, req.userId, ACTIVITY_TYPES.TRANSFER_DISPATCHED, desc]
            );
          }
          if (dispatched.skuId) {
            await conn.execute(
              "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
              [dispatched.skuId, req.userId, ACTIVITY_TYPES.TRANSFER_DISPATCHED, desc]
            );
          }
          await recordAudit(req, {
            conn,
            branch_id: sourceBranchId,
            device_id: dispatched.deviceId,
            product_id: dispatched.productId,
            activity_type: ACTIVITY_TYPES.TRANSFER_DISPATCHED,
            description: desc,
            reference_type: dispatched.deviceId ? "device" : "device_transfer",
            reference_id: dispatched.deviceId || dispatched.transferId,
            reference_link: dispatched.deviceId ? `/devices/${dispatched.deviceId}` : null,
            metadata: { to_branch_id: Number(to_branch_id), quantity: item.quantity || 1, imei: dispatched.imei }
          });
        }
        await conn.commit();
        res.json({
          success: true,
          id: createdIds[0],
          ids: createdIds,
          count: createdIds.length
        });
      } catch (e) {
        await conn.rollback();
        console.error("[POST /api/transfers] Error:", e.message);
        res.status(400).json({ error: e.message });
      } finally {
        conn.release();
      }
    });
    router8.get("/transfers/incoming-pending", async (req, res, next) => {
      try {
        const businessId = req.user.business_id;
        const branchId = req.user.branch_id;
        if (!businessId) return res.json([]);
        const params = [businessId];
        let branchClause = "";
        if (branchId) {
          branchClause = "AND t.to_branch_id = ?";
          params.push(Number(branchId));
        }
        const rows = await query(`
      SELECT t.id, t.quantity, t.notes, t.created_at, t.device_id,
             fb.name as from_branch_name, fbz.name as from_business_name,
             tb.name as to_branch_name,
             d.imei, d.imei_serial,
             COALESCE(t.product_name, p.name, 'Stock Item') as product_name,
             COALESCE(t.sku_code, s.sku_code, '') as sku_code,
             u.name as initiated_by_name
      FROM device_transfers t
      JOIN branches tb ON t.to_branch_id = tb.id
      LEFT JOIN branches fb ON t.from_branch_id = fb.id
      LEFT JOIN businesses fbz ON fb.business_id = fbz.id
      LEFT JOIN devices d ON t.device_id = d.id
      LEFT JOIN product_skus s ON COALESCE(d.sku_id, t.sku_id) = s.id
      LEFT JOIN products p ON s.product_id = p.id
      LEFT JOIN users u ON t.initiated_by = u.id
      WHERE t.status = 'in_transit'
        AND tb.business_id = ?
        ${branchClause}
      ORDER BY t.created_at DESC
      LIMIT 25
    `, params);
        res.json(rows);
      } catch (e) {
        next(e);
      }
    });
    router8.get("/transfers", async (req, res, next) => {
      try {
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        const sql = `
      SELECT t.*,
             fb.name as from_branch_name, fb.business_id as from_business_id,
             fbz.name as from_business_name,
             tb.name as to_branch_name, tb.business_id as to_business_id,
             tbz.name as to_business_name,
             d.imei, d.imei_serial, d.color, d.gb, d.\`condition\`, COALESCE(d.cost_price, s.cost_price, 0) as cost_price, COALESCE(d.selling_price, s.selling_price, 0) as selling_price,
             COALESCE(t.product_name, p.name, 'Stock Item') as product_name,
             COALESCE(t.sku_code, s.sku_code, '') as sku_code,
             u.name as initiated_by_name
      FROM device_transfers t
      LEFT JOIN branches fb ON t.from_branch_id=fb.id
      LEFT JOIN businesses fbz ON fb.business_id=fbz.id
      LEFT JOIN branches tb ON t.to_branch_id=tb.id
      LEFT JOIN businesses tbz ON tb.business_id=tbz.id
      LEFT JOIN devices d ON t.device_id=d.id
      LEFT JOIN product_skus s ON COALESCE(d.sku_id, t.sku_id)=s.id
      LEFT JOIN products p ON s.product_id=p.id
      LEFT JOIN users u ON t.initiated_by=u.id
      WHERE (
        ${isSuper ? "1=1" : "(fb.business_id = ? OR tb.business_id = ?)"}
      )
      ORDER BY t.created_at DESC
    `;
        const params = isSuper ? [] : [req.user.business_id, req.user.business_id];
        res.json(await query(sql, params));
      } catch (e) {
        if (e.message?.includes("Unknown column")) {
          try {
            const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
            const fallbackSql = `
          SELECT t.*,
                 fb.name as from_branch_name, fb.business_id as from_business_id,
                 fbz.name as from_business_name,
                 tb.name as to_branch_name, tb.business_id as to_business_id,
                 tbz.name as to_business_name,
                 d.imei, d.imei_serial, d.color, d.gb, d.\`condition\`, COALESCE(d.cost_price, s.cost_price, 0) as cost_price, COALESCE(d.selling_price, s.selling_price, 0) as selling_price,
                 COALESCE(p.name, 'Stock Item') as product_name,
                 COALESCE(s.sku_code, '') as sku_code,
                 u.name as initiated_by_name
          FROM device_transfers t
          LEFT JOIN branches fb ON t.from_branch_id=fb.id
          LEFT JOIN businesses fbz ON fb.business_id=fbz.id
          LEFT JOIN branches tb ON t.to_branch_id=tb.id
          LEFT JOIN businesses tbz ON tb.business_id=tbz.id
          LEFT JOIN devices d ON t.device_id=d.id
          LEFT JOIN product_skus s ON COALESCE(d.sku_id, t.sku_id)=s.id
          LEFT JOIN products p ON s.product_id=p.id
          LEFT JOIN users u ON t.initiated_by=u.id
          WHERE (
            ${isSuper ? "1=1" : "(fb.business_id = ? OR tb.business_id = ?)"}
          )
          ORDER BY t.created_at DESC
        `;
            const params = isSuper ? [] : [req.user.business_id, req.user.business_id];
            return res.json(await query(fallbackSql, params));
          } catch (err) {
            return next(err);
          }
        }
        next(e);
      }
    });
    router8.put("/transfers/:id/complete", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [tr] = await conn.execute(
          `SELECT t.*, fb.business_id as from_business_id, tb.business_id as to_business_id,
              d.imei, d.imei_serial, d.color, d.gb, d.\`condition\`, COALESCE(d.cost_price, s.cost_price, 0) as cost_price, COALESCE(d.selling_price, s.selling_price, 0) as selling_price,
              p.name as joined_product_name, s.sku_code as joined_sku_code,
              p.category_id as source_category_id, p.manufacturer_id as source_manufacturer_id,
              p.product_type as source_product_type
       FROM device_transfers t
       JOIN branches fb ON t.from_branch_id=fb.id
       JOIN branches tb ON t.to_branch_id=tb.id
       LEFT JOIN devices d ON t.device_id=d.id
       LEFT JOIN product_skus s ON COALESCE(d.sku_id, t.sku_id)=s.id
       LEFT JOIN products p ON s.product_id=p.id
       WHERE t.id=?
       FOR UPDATE`,
          [req.params.id]
        );
        const transfer = tr[0];
        if (!transfer) throw new Error("Transfer not found");
        if (transfer.status === "completed") throw new Error("Transfer already completed");
        if (transfer.status === "cancelled") throw new Error("Cannot complete a cancelled transfer");
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        if (!isSuper && Number(transfer.to_business_id) !== Number(req.user.business_id)) {
          await conn.rollback();
          return res.status(403).json({ error: "Access denied: Only the destination business can receive this transfer." });
        }
        const destBusinessId = transfer.to_business_id;
        const destBranchId = transfer.to_branch_id;
        const isCrossBusiness = Number(transfer.from_business_id) !== Number(destBusinessId);
        const resolvedProductName = transfer.product_name || transfer.joined_product_name || (transfer.device_id ? `Transferred Device #${transfer.device_id}` : "Transferred Item");
        const resolvedSkuCode = transfer.sku_code || transfer.joined_sku_code || resolvedProductName.replace(/[^a-zA-Z0-9]/g, "-").toUpperCase().substring(0, 30);
        let destSkuId = isCrossBusiness ? null : transfer.sku_id;
        let destProductId = null;
        if (isCrossBusiness) {
          const [existingSkuRows] = await conn.execute(
            `SELECT s.id as sku_id, s.product_id, p.name as product_name 
         FROM product_skus s 
         JOIN products p ON s.product_id = p.id 
         WHERE p.business_id = ? AND p.deleted_at IS NULL 
           AND (s.sku_code = ? OR s.barcode = ? OR s.sku_code = ? OR s.barcode = ?)
         LIMIT 1`,
            [destBusinessId, resolvedSkuCode, resolvedSkuCode, transfer.sku_code || "", transfer.sku_code || ""]
          );
          if (existingSkuRows.length > 0) {
            destSkuId = existingSkuRows[0].sku_id;
            destProductId = existingSkuRows[0].product_id;
          }
          if (!destProductId && resolvedProductName) {
            const cleanTargetName = resolvedProductName.trim().replace(/\s+/g, " ");
            const [destProdRows] = await conn.execute(
              "SELECT id, product_type FROM products WHERE business_id=? AND deleted_at IS NULL AND LOWER(TRIM(name))=LOWER(TRIM(?)) LIMIT 1",
              [destBusinessId, cleanTargetName]
            );
            if (destProdRows.length > 0) {
              destProductId = destProdRows[0].id;
            } else {
              const normalizeProdName = (str) => str.toLowerCase().replace(/^(apple|samsung)\s+/i, "").replace(/[^a-z0-9]/g, "");
              const targetNorm = normalizeProdName(cleanTargetName);
              if (targetNorm.length >= 3) {
                const [allDestProds] = await conn.execute(
                  "SELECT id, name FROM products WHERE business_id=? AND deleted_at IS NULL",
                  [destBusinessId]
                );
                const fuzzyMatch = allDestProds.find(
                  (p) => normalizeProdName(String(p.name || "")) === targetNorm
                );
                if (fuzzyMatch) {
                  destProductId = fuzzyMatch.id;
                }
              }
            }
          }
          if (destProductId && !destSkuId) {
            const [prodSkus] = await conn.execute(
              "SELECT id, sku_code FROM product_skus WHERE product_id=? AND (sku_code=? OR ? IS NULL) LIMIT 1",
              [destProductId, resolvedSkuCode, resolvedSkuCode]
            );
            if (prodSkus.length > 0) {
              destSkuId = prodSkus[0].id;
            } else {
              const [allProdSkus] = await conn.execute(
                "SELECT id, sku_code FROM product_skus WHERE product_id=? ORDER BY id ASC",
                [destProductId]
              );
              if (allProdSkus.length > 0) {
                destSkuId = allProdSkus[0].id;
              } else {
                try {
                  const [sIns] = await conn.execute(
                    "INSERT INTO product_skus (product_id, sku_code, cost_price, selling_price) VALUES (?, ?, ?, ?)",
                    [destProductId, resolvedSkuCode, transfer.cost_price || 0, transfer.selling_price || 0]
                  );
                  destSkuId = sIns.insertId;
                } catch (skuErr) {
                  const uniqueSku = `${resolvedSkuCode}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
                  const [sIns] = await conn.execute(
                    "INSERT INTO product_skus (product_id, sku_code, cost_price, selling_price) VALUES (?, ?, ?, ?)",
                    [destProductId, uniqueSku, transfer.cost_price || 0, transfer.selling_price || 0]
                  );
                  destSkuId = sIns.insertId;
                }
              }
            }
          }
          if (!destProductId && resolvedProductName) {
            let destCategoryId = null;
            let destManufacturerId = null;
            if (transfer.source_category_id) {
              const [srcCat] = await conn.execute("SELECT name FROM categories WHERE id=?", [transfer.source_category_id]);
              if (srcCat.length > 0) {
                const catName = srcCat[0].name;
                const [destCat] = await conn.execute(
                  "SELECT id FROM categories WHERE business_id=? AND LOWER(TRIM(name))=LOWER(TRIM(?))",
                  [destBusinessId, catName]
                );
                if (destCat.length > 0) {
                  destCategoryId = destCat[0].id;
                } else {
                  const [catIns] = await conn.execute(
                    "INSERT INTO categories (business_id, name) VALUES (?, ?)",
                    [destBusinessId, catName]
                  );
                  destCategoryId = catIns.insertId;
                }
              }
            }
            if (transfer.source_manufacturer_id) {
              const [srcMfg] = await conn.execute("SELECT name FROM manufacturers WHERE id=?", [transfer.source_manufacturer_id]);
              if (srcMfg.length > 0) {
                const mfgName = srcMfg[0].name;
                const [destMfg] = await conn.execute(
                  "SELECT id FROM manufacturers WHERE business_id=? AND LOWER(TRIM(name))=LOWER(TRIM(?))",
                  [destBusinessId, mfgName]
                );
                if (destMfg.length > 0) {
                  destManufacturerId = destMfg[0].id;
                } else {
                  const [mfgIns] = await conn.execute(
                    "INSERT INTO manufacturers (business_id, name) VALUES (?, ?)",
                    [destBusinessId, mfgName]
                  );
                  destManufacturerId = mfgIns.insertId;
                }
              }
            }
            const [pIns] = await conn.execute(
              "INSERT INTO products (business_id, name, product_type, category_id, manufacturer_id, allow_overselling) VALUES (?, ?, ?, ?, ?, 1)",
              [
                destBusinessId,
                resolvedProductName,
                transfer.source_product_type || (transfer.device_id ? "serialized" : "stock"),
                destCategoryId,
                destManufacturerId
              ]
            );
            destProductId = pIns.insertId;
            try {
              const [sIns] = await conn.execute(
                "INSERT INTO product_skus (product_id, sku_code, cost_price, selling_price) VALUES (?, ?, ?, ?)",
                [destProductId, resolvedSkuCode, transfer.cost_price || 0, transfer.selling_price || 0]
              );
              destSkuId = sIns.insertId;
            } catch (skuErr) {
              const uniqueSku = `${resolvedSkuCode}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
              const [sIns] = await conn.execute(
                "INSERT INTO product_skus (product_id, sku_code, cost_price, selling_price) VALUES (?, ?, ?, ?)",
                [destProductId, uniqueSku, transfer.cost_price || 0, transfer.selling_price || 0]
              );
              destSkuId = sIns.insertId;
            }
          }
        }
        if (transfer.device_id) {
          if (isCrossBusiness) {
            await conn.execute(
              "UPDATE devices SET business_id=?, branch_id=?, user_id=?, sku_id=?, status='in_stock' WHERE id=?",
              [destBusinessId, destBranchId, req.userId, destSkuId || transfer.sku_id, transfer.device_id]
            );
          } else {
            await conn.execute(
              "UPDATE devices SET branch_id=?, user_id=?, status='in_stock' WHERE id=? AND business_id=?",
              [destBranchId, req.userId, transfer.device_id, destBusinessId]
            );
          }
          if (destSkuId) {
            await conn.execute(
              "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE quantity=quantity+1",
              [destBranchId, destSkuId]
            );
          }
        } else if (destSkuId) {
          await conn.execute(
            "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity=quantity+?",
            [destBranchId, destSkuId, transfer.quantity || 1, transfer.quantity || 1]
          );
        }
        if (destSkuId) {
          try {
            await conn.execute(
              `INSERT INTO inventory_movements 
           (business_id, branch_id, sku_id, movement_type, quantity, unit_cost, reference_type, reference_id) 
           VALUES (?, ?, ?, 'transfer_in', ?, ?, 'device_transfers', ?)`,
              [destBusinessId, destBranchId, destSkuId, transfer.quantity || 1, transfer.cost_price || 0, transfer.id]
            );
          } catch (imErr) {
            console.warn("[PUT /api/transfers/:id/complete] Inventory movement warning:", imErr.message);
          }
        }
        try {
          await conn.execute("UPDATE device_transfers SET status='completed', completed_at=NOW() WHERE id=?", [transfer.id]);
        } catch (uErr) {
          if (uErr.message?.includes("Unknown column")) {
            await conn.execute("UPDATE device_transfers SET status='completed' WHERE id=?", [transfer.id]);
          } else {
            throw uErr;
          }
        }
        const imeiTag = transfer.imei || transfer.imei_serial ? ` [IMEI: ${transfer.imei || transfer.imei_serial}]` : "";
        const receiveDesc = `Transfer #${transfer.id}: Received ${resolvedProductName}${imeiTag} (Qty: ${transfer.quantity || 1})`;
        if (transfer.device_id) {
          await conn.execute(
            "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [transfer.device_id, req.userId, ACTIVITY_TYPES.TRANSFER_RECEIVED, receiveDesc]
          );
        }
        if (destSkuId) {
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [destSkuId, req.userId, ACTIVITY_TYPES.TRANSFER_RECEIVED, receiveDesc]
          );
        }
        await recordAudit(req, {
          conn,
          business_id: destBusinessId,
          branch_id: destBranchId,
          device_id: transfer.device_id || null,
          product_id: destProductId || null,
          activity_type: ACTIVITY_TYPES.TRANSFER_RECEIVED,
          description: receiveDesc,
          reference_type: transfer.device_id ? "device" : "device_transfer",
          reference_id: transfer.device_id || transfer.id,
          reference_link: transfer.device_id ? `/devices/${transfer.device_id}` : null
        });
        await conn.commit();
        res.json({ success: true, message: "Transfer received and inventory synchronized" });
      } catch (e) {
        await conn.rollback();
        console.error("[PUT /api/transfers/:id/complete] Error:", e.message);
        res.status(400).json({ error: e.message });
      } finally {
        conn.release();
      }
    });
    router8.put("/transfers/:id/cancel", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [tr] = await conn.execute(
          `SELECT t.*, fb.business_id as from_business_id, tb.business_id as to_business_id,
              d.imei, d.imei_serial, s.product_id as resolved_product_id
       FROM device_transfers t
       JOIN branches fb ON t.from_branch_id=fb.id
       JOIN branches tb ON t.to_branch_id=tb.id
       LEFT JOIN devices d ON t.device_id=d.id
       LEFT JOIN product_skus s ON COALESCE(d.sku_id, t.sku_id)=s.id
       WHERE t.id=?
       FOR UPDATE`,
          [req.params.id]
        );
        const transfer = tr[0];
        if (!transfer) throw new Error("Transfer not found");
        if (transfer.status === "completed") throw new Error("Cannot cancel a completed transfer");
        if (transfer.status === "cancelled") throw new Error("Transfer is already cancelled");
        const isSuper = req.user.role === "superadmin" || req.user.role === "developer";
        if (!isSuper && Number(transfer.from_business_id) !== Number(req.user.business_id)) {
          await conn.rollback();
          return res.status(403).json({ error: "Access denied: Only the dispatching business can cancel this transfer." });
        }
        await conn.execute("UPDATE device_transfers SET status='cancelled' WHERE id=?", [transfer.id]);
        if (transfer.device_id) {
          await conn.execute("UPDATE devices SET status='in_stock' WHERE id=? AND business_id=?", [transfer.device_id, transfer.from_business_id]);
          if (transfer.sku_id) {
            await conn.execute(
              "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE quantity=quantity+1",
              [transfer.from_branch_id, transfer.sku_id]
            );
          }
        } else if (transfer.sku_id) {
          await conn.execute(
            "INSERT INTO branch_stock (branch_id, sku_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)",
            [transfer.from_branch_id, transfer.sku_id, transfer.quantity || 1]
          );
        }
        const cancelImeiTag = transfer.imei || transfer.imei_serial ? ` [IMEI: ${transfer.imei || transfer.imei_serial}]` : "";
        const cancelDesc = `Transfer #${transfer.id}: Cancelled dispatch of ${transfer.product_name || "Item"}${cancelImeiTag} (Qty: ${transfer.quantity || 1})`;
        if (transfer.device_id) {
          await conn.execute(
            "INSERT INTO device_activity (device_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [transfer.device_id, req.userId, ACTIVITY_TYPES.TRANSFER_CANCELLED, cancelDesc]
          );
        }
        if (transfer.sku_id) {
          await conn.execute(
            "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [transfer.sku_id, req.userId, ACTIVITY_TYPES.TRANSFER_CANCELLED, cancelDesc]
          );
        }
        await recordAudit(req, {
          conn,
          business_id: transfer.from_business_id,
          branch_id: transfer.from_branch_id,
          device_id: transfer.device_id || null,
          product_id: transfer.resolved_product_id || null,
          activity_type: ACTIVITY_TYPES.TRANSFER_CANCELLED,
          description: cancelDesc,
          reference_type: transfer.device_id ? "device" : "device_transfer",
          reference_id: transfer.device_id || transfer.id,
          reference_link: transfer.device_id ? `/devices/${transfer.device_id}` : null
        });
        await conn.commit();
        res.json({ success: true, message: "Transfer cancelled and stock restored to origin branch" });
      } catch (e) {
        await conn.rollback();
        next(e);
      } finally {
        conn.release();
      }
    });
    router8.get("/transfers/device/:imei", async (req, res, next) => {
      try {
        const q = req.params.imei;
        const device = await queryOne(
          `SELECT d.*, COALESCE(p.name, 'Standard Mobile Device') as product_name, s.sku_code
       FROM devices d
       LEFT JOIN product_skus s ON d.sku_id = s.id
       LEFT JOIN products p ON (d.product_id = p.id OR s.product_id = p.id)
       WHERE (d.imei=? OR d.imei_serial=?) AND d.business_id=?`,
          [q, q, req.user.business_id]
        );
        if (!device) return res.status(404).json({ error: "No device found with this IMEI or Serial" });
        const transfers = await query(`
      SELECT t.*,
             fb.name as from_branch_name, fbz.name as from_business_name,
             tb.name as to_branch_name, tbz.name as to_business_name,
             u.name as initiated_by_name
      FROM device_transfers t
      LEFT JOIN branches fb ON t.from_branch_id=fb.id
      LEFT JOIN businesses fbz ON fb.business_id=fbz.id
      LEFT JOIN branches tb ON t.to_branch_id=tb.id
      LEFT JOIN businesses tbz ON tb.business_id=tbz.id
      LEFT JOIN users u ON t.initiated_by=u.id
      WHERE t.device_id=? ORDER BY t.created_at DESC
    `, [device.id]);
        const currentBranch = await queryOne("SELECT b.*, bz.name as business_name FROM branches b JOIN businesses bz ON b.business_id=bz.id WHERE b.id=?", [device.branch_id]);
        res.json({ device, currentBranch, transfers });
      } catch (e) {
        next(e);
      }
    });
    router8.get("/repairs", async (req, res, next) => {
      try {
        const isSuper = req.user.role === "superadmin";
        const sql = `
      SELECT j.*, c.name as customer_name, c.phone as customer_phone FROM jobs j
      LEFT JOIN customers c ON j.customer_id=c.id
      WHERE j.business_id=? ${!isSuper ? "AND j.branch_id=?" : ""}
      ORDER BY j.created_at DESC
    `;
        const params = !isSuper ? [req.user.business_id, req.user.branch_id] : [req.user.business_id];
        res.json(await query(sql, params));
      } catch (e) {
        next(e);
      }
    });
    router8.get("/repairs/:id", async (req, res, next) => {
      try {
        const [rows] = await pool.execute(
          `SELECT j.*, c.name as customer_name, c.phone as customer_phone, c.email as customer_email
       FROM jobs j LEFT JOIN customers c ON j.customer_id=c.id
       WHERE j.id=? AND j.business_id=?`,
          [req.params.id, req.user.business_id]
        );
        const job = rows[0];
        if (!job) return res.status(404).json({ error: "Repair job not found" });
        const searchNote1 = `%#${job.id}%`;
        const searchNote2 = `%Job ${job.id}%`;
        const invoices = await query(
          `SELECT DISTINCT i.id, i.invoice_number, i.grand_total, i.paid_amount, i.status, i.created_at,
              (SELECT GROUP_CONCAT(CONCAT(p.method, ': \u20AC', FORMAT(p.amount,2)) SEPARATOR ', ') FROM payments p WHERE p.invoice_id=i.id) as payment_summary
       FROM invoices i
       JOIN invoice_items ii ON ii.invoice_id=i.id
       WHERE i.business_id=? 
         AND (ii.notes LIKE ? OR ii.notes LIKE ? ${job.customer_id ? "OR (i.type='repair' AND i.customer_id=?)" : ""})
         AND i.grand_total > 0
       ORDER BY i.created_at DESC`,
          job.customer_id ? [req.user.business_id, searchNote1, searchNote2, job.customer_id] : [req.user.business_id, searchNote1, searchNote2]
        );
        res.json({ ...job, invoices });
      } catch (e) {
        next(e);
      }
    });
    createRepairSchema = z9.object({
      customer_id: z9.number().nullable().optional(),
      customer_name: z9.string().optional(),
      first_name: z9.string().optional(),
      last_name: z9.string().optional(),
      phone: z9.string().optional(),
      email: z9.string().optional().nullable(),
      device_model: z9.string().optional(),
      issue: z9.string().optional(),
      status: z9.string().optional(),
      total_quote: z9.number().or(z9.string().transform(Number)).optional(),
      deposit_paid: z9.number().or(z9.string().transform(Number)).optional(),
      remaining_balance: z9.number().or(z9.string().transform(Number)).optional(),
      payment_method: z9.string().optional()
    });
    router8.post("/repairs", async (req, res, next) => {
      const conn = await pool.getConnection();
      try {
        const data = createRepairSchema.parse(req.body);
        const {
          customer_id,
          customer_name,
          phone,
          email,
          device_model,
          issue,
          status,
          total_quote,
          deposit_paid,
          remaining_balance,
          payment_method,
          first_name,
          last_name
        } = data;
        await conn.beginTransaction();
        let finalCustomerId = customer_id;
        if (!finalCustomerId && (phone || customer_name || first_name)) {
          const existingRows = phone ? (await conn.execute(
            "SELECT id, email FROM customers WHERE phone = ? AND business_id = ? AND deleted_at IS NULL LIMIT 1",
            [phone, req.user.business_id]
          ))[0] : [];
          if (existingRows.length > 0) {
            finalCustomerId = existingRows[0].id;
            if (email && !existingRows[0].email) {
              await conn.execute("UPDATE customers SET email = ? WHERE id = ?", [email, finalCustomerId]);
            }
          } else {
            const combinedName = customer_name?.trim() || `${first_name || ""} ${last_name || ""}`.trim() || (phone ? `Customer (${phone})` : "Walk-in Customer");
            const [newCust] = await conn.execute(
              "INSERT INTO customers (business_id, branch_id, name, first_name, last_name, phone, email) VALUES (?, ?, ?, ?, ?, ?, ?)",
              [req.user.business_id, req.user.branch_id, combinedName, first_name || combinedName, last_name || "", phone || "", email || null]
            );
            finalCustomerId = newCust.insertId;
          }
        }
        const [r] = await conn.execute(
          `INSERT INTO jobs (
        business_id, branch_id, customer_id, device_model, issue, status, 
        total_quote, deposit_paid, remaining_balance, payment_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            req.user.business_id,
            req.user.branch_id,
            finalCustomerId || null,
            device_model,
            issue,
            status || "new",
            total_quote || 0,
            deposit_paid || 0,
            remaining_balance || 0,
            payment_method || null
          ]
        );
        const jobId = r.insertId;
        if (finalCustomerId) {
          await conn.execute(
            "INSERT INTO customer_activity (customer_id, user_id, activity, details) VALUES (?, ?, ?, ?)",
            [finalCustomerId, req.userId, "Repair Job Created", `New repair job for ${device_model}: ${issue}`]
          );
        }
        await conn.commit();
        res.json({ id: jobId, customer_id: finalCustomerId });
      } catch (e) {
        await conn.rollback();
        console.error("[POST /api/repairs] Error:", e.message);
        next(e);
      } finally {
        conn.release();
      }
    });
    updateRepairSchema = z9.object({
      status: z9.string().optional(),
      device_model: z9.string().optional(),
      issue: z9.string().optional(),
      notes: z9.string().optional(),
      total_quote: z9.number().or(z9.string().transform(Number)).optional(),
      customer_name: z9.string().optional(),
      customer_phone: z9.string().optional().nullable(),
      customer_email: z9.string().optional().nullable()
    });
    router8.put("/repairs/:id", async (req, res, next) => {
      let data;
      try {
        data = updateRepairSchema.parse(req.body);
      } catch (e) {
        return next(e);
      }
      const { status, device_model, issue, notes, total_quote, customer_name, customer_phone, customer_email } = data;
      const jobId = req.params.id;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [rows] = await conn.execute(
          "SELECT * FROM jobs WHERE id = ? AND business_id = ?",
          [jobId, req.user.business_id]
        );
        const job = rows[0];
        if (!job) throw new Error("Repair job not found or access denied.");
        const updates = [];
        const values = [];
        if (status) {
          updates.push("status = ?");
          values.push(status);
        }
        if (device_model !== void 0 && device_model.trim()) {
          updates.push("device_model = ?");
          values.push(device_model.trim());
        }
        if (issue !== void 0) {
          updates.push("issue = ?");
          values.push(issue.trim());
        }
        if (customer_name !== void 0 || customer_phone !== void 0 || customer_email !== void 0) {
          if (job.customer_id) {
            const custUpdates = [];
            const custValues = [];
            if (customer_name !== void 0) {
              const trimmedName = customer_name.trim() || "Walk-in Customer";
              const parts = trimmedName.split(/\s+/);
              const firstName = parts[0] || trimmedName;
              const lastName = parts.slice(1).join(" ");
              custUpdates.push("name = ?", "first_name = ?", "last_name = ?");
              custValues.push(trimmedName, firstName, lastName);
            }
            if (customer_phone !== void 0) {
              custUpdates.push("phone = ?");
              custValues.push((customer_phone || "").trim());
            }
            if (customer_email !== void 0) {
              custUpdates.push("email = ?");
              custValues.push((customer_email || "").trim() || null);
            }
            if (custUpdates.length > 0) {
              custValues.push(job.customer_id, req.user.business_id);
              await conn.execute(
                `UPDATE customers SET ${custUpdates.join(", ")} WHERE id = ? AND business_id = ?`,
                custValues
              );
            }
          } else {
            const trimmedName = (customer_name || "").trim() || "Walk-in Customer";
            const parts = trimmedName.split(/\s+/);
            const firstName = parts[0] || trimmedName;
            const lastName = parts.slice(1).join(" ");
            const phoneVal = (customer_phone || "").trim();
            const emailVal = (customer_email || "").trim() || null;
            const [newCust] = await conn.execute(
              "INSERT INTO customers (business_id, branch_id, name, first_name, last_name, phone, email) VALUES (?, ?, ?, ?, ?, ?, ?)",
              [req.user.business_id, job.branch_id || req.user.branch_id, trimmedName, firstName, lastName, phoneVal, emailVal]
            );
            const newCustomerId = newCust.insertId;
            updates.push("customer_id = ?");
            values.push(newCustomerId);
          }
        }
        if (total_quote !== void 0) {
          const newQuote = Math.max(0, Number(total_quote) || 0);
          const currentDeposit = Number(job.deposit_paid || 0);
          const newRemaining = Math.max(0, newQuote - currentDeposit);
          updates.push("total_quote = ?", "remaining_balance = ?");
          values.push(newQuote, newRemaining);
        }
        if (notes && notes.trim()) {
          const timestamp = (/* @__PURE__ */ new Date()).toLocaleString("en-IE", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
          });
          const newNote = `[${timestamp}] ${notes.trim()}`;
          const existingNotes = job.notes ? job.notes + "\n" + newNote : newNote;
          updates.push("notes = ?");
          values.push(existingNotes);
        }
        if (updates.length) {
          values.push(jobId, req.user.business_id);
          await conn.execute(
            `UPDATE jobs SET ${updates.join(", ")} WHERE id = ? AND business_id = ?`,
            values
          );
        }
        await conn.commit();
        res.json({ success: true });
      } catch (e) {
        await conn.rollback();
        console.error("[PUT /api/repairs/:id] Error:", e.message);
        next(e);
      } finally {
        conn.release();
      }
    });
    router8.get("/search", async (req, res, next) => {
      const q = req.query.q;
      const type = req.query.type;
      if (!q || q.length < 2) return res.json([]);
      try {
        const isSuper = req.user.role === "superadmin";
        if (type === "customers") {
          const sql = `SELECT * FROM customers WHERE (name LIKE ? OR phone LIKE ? OR email LIKE ?)
                    AND business_id=? ${!isSuper ? "AND branch_id=?" : ""} AND deleted_at IS NULL LIMIT 15`;
          const params = !isSuper ? [`%${q}%`, `%${q}%`, `%${q}%`, req.user.business_id, req.user.branch_id] : [`%${q}%`, `%${q}%`, `%${q}%`, req.user.business_id];
          return res.json(await query(sql, params));
        }
        const products = await query(`
      SELECT s.id, p.name as product_name, s.sku_code, s.barcode, 
             COALESCE(s.selling_price, p.base_unit_price, 0) as selling_price,
             p.product_type, p.allow_overselling,
             (SELECT SUM(quantity) FROM branch_stock WHERE sku_id=s.id ${!isSuper ? "AND branch_id=?" : ""}) as total_stock
      FROM product_skus s JOIN products p ON s.product_id=p.id
      WHERE (p.name LIKE ? OR s.sku_code LIKE ? OR s.barcode LIKE ?) AND p.business_id=? AND p.deleted_at IS NULL LIMIT 15
    `, !isSuper ? [req.user.branch_id, `%${q}%`, `%${q}%`, `%${q}%`, req.user.business_id] : [`%${q}%`, `%${q}%`, `%${q}%`, req.user.business_id]);
        const devices = await query(`
      SELECT s.id, p.name as product_name, s.sku_code, s.barcode, 
             COALESCE(d.selling_price, s.selling_price, p.base_unit_price, 0) as selling_price,
             p.product_type, p.allow_overselling, d.imei, d.id as device_id, 1 as total_stock
      FROM devices d JOIN product_skus s ON d.sku_id=s.id
      JOIN products p ON s.product_id=p.id
      WHERE (d.imei LIKE ? OR p.name LIKE ? OR s.sku_code LIKE ?) 
      AND d.business_id=? ${!isSuper ? "AND d.branch_id=?" : ""} 
      AND d.status='in_stock' 
      AND d.imei IS NOT NULL AND d.imei != ''
      LIMIT 15
    `, !isSuper ? [`%${q}%`, `%${q}%`, `%${q}%`, req.user.business_id, req.user.branch_id] : [`%${q}%`, `%${q}%`, `%${q}%`, req.user.business_id]);
        const results = [...devices];
        for (const p of products) {
          const normalizedType = (p.product_type || "").toLowerCase().trim();
          if (normalizedType === "serialized") continue;
          if (!results.some((r) => r.id === p.id)) {
            results.push(p);
          }
        }
        res.json(results);
      } catch (e) {
        next(e);
      }
    });
    inventory_default = router8;
  }
});

// server.ts
init_env();
init_mysql();
init_auth();
init_security();
import express from "express";
import dotenv3 from "dotenv";
import fs from "fs";
import { ZodError } from "zod";

// src/controllers/productImportController.ts
init_schemas();

// src/repositories/baseRepository.ts
init_mysql();
async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
    }
    throw err;
  } finally {
    conn.release();
  }
}

// src/services/productImportService.ts
async function importProductsBatch(businessId, branchId, products) {
  const effectiveBranchId = branchId || 1;
  await withTransaction(async (conn) => {
    for (const p of products) {
      let categoryId = null;
      if (p.category_name) {
        const [cr] = await conn.execute(
          "SELECT id FROM categories WHERE business_id=? AND name=?",
          [businessId, p.category_name]
        );
        if (cr.length > 0) {
          categoryId = cr[0].id;
        } else {
          const [ins] = await conn.execute(
            "INSERT INTO categories (business_id,name) VALUES (?,?)",
            [businessId, p.category_name]
          );
          categoryId = ins.insertId;
        }
      }
      let manufacturerId = null;
      if (p.manufacturer_name) {
        const [mr] = await conn.execute(
          "SELECT id FROM manufacturers WHERE business_id=? AND name=?",
          [businessId, p.manufacturer_name]
        );
        if (mr.length > 0) {
          manufacturerId = mr[0].id;
        } else {
          const [ins] = await conn.execute(
            "INSERT INTO manufacturers (business_id,name) VALUES (?,?)",
            [businessId, p.manufacturer_name]
          );
          manufacturerId = ins.insertId;
        }
      }
      let productType = "stock";
      if (p.product_type === "Mobile Devices") productType = "serialized";
      else if (p.product_type === "Labor/Services") productType = "service";
      const allowOverselling = p.allow_overselling === "Yes" || p.allow_overselling === true || p.allow_overselling === 1 ? 1 : 0;
      const [pr] = await conn.execute(
        "SELECT id FROM products WHERE business_id=? AND name=?",
        [businessId, p.product_name]
      );
      let productId;
      let isNewProduct = false;
      if (pr.length > 0) {
        productId = pr[0].id;
        await conn.execute(
          "UPDATE products SET category_id=?,manufacturer_id=?,product_type=?,allow_overselling=? WHERE id=?",
          [categoryId, manufacturerId, productType, allowOverselling, productId]
        );
      } else {
        const [ins] = await conn.execute(
          "INSERT INTO products (business_id,category_id,manufacturer_id,name,product_type,allow_overselling) VALUES (?,?,?,?,?,?)",
          [businessId, categoryId, manufacturerId, p.product_name, productType, allowOverselling]
        );
        productId = ins.insertId;
        isNewProduct = true;
      }
      const costPrice = parseFloat(String(p.cost_price)) || 0;
      const sellingPrice = parseFloat(String(p.selling_price)) || 0;
      const [sr] = await conn.execute(
        "SELECT id FROM product_skus WHERE product_id=? AND sku_code=?",
        [productId, p.sku]
      );
      let skuId;
      if (sr.length > 0) {
        skuId = sr[0].id;
        await conn.execute(
          "UPDATE product_skus SET cost_price=?,selling_price=? WHERE id=?",
          [costPrice, sellingPrice, skuId]
        );
      } else {
        const [ins] = await conn.execute(
          "INSERT INTO product_skus (product_id,sku_code,cost_price,selling_price) VALUES (?,?,?,?)",
          [productId, p.sku, costPrice, sellingPrice]
        );
        skuId = ins.insertId;
      }
      const quantity = parseInt(String(p.current_inventory), 10) || 0;
      await conn.execute(
        "INSERT INTO branch_stock (sku_id,branch_id,quantity) VALUES (?,?,?) ON DUPLICATE KEY UPDATE quantity=VALUES(quantity)",
        [skuId, effectiveBranchId, quantity]
      );
      const actType = isNewProduct ? "Product Imported" : "Product Updated";
      const actDesc = isNewProduct ? `Product "${p.product_name}" imported with SKU ${p.sku}${quantity > 0 ? ` (Initial Stock: ${quantity})` : ""}` : `Product "${p.product_name}" updated via batch import (SKU ${p.sku}, Stock: ${quantity})`;
      await conn.execute(
        "INSERT INTO product_activity (sku_id, user_id, activity, details) VALUES (?, NULL, ?, ?)",
        [skuId, actType, actDesc]
      );
      await conn.execute(
        `INSERT INTO activity_logs (business_id, branch_id, product_id, user_id, user_name, activity_type, description, reference_type, reference_id, reference_link, created_at)
         VALUES (?, ?, ?, NULL, 'System', ?, ?, 'product', ?, ?, NOW())`,
        [businessId, effectiveBranchId, productId, actType, actDesc, productId, `/products/${productId}`]
      );
    }
  });
}

// src/controllers/productImportController.ts
async function handleImportProducts(req, res, next) {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const { products } = importProductsPayloadSchema.parse(req.body);
    await importProductsBatch(req.user.business_id, req.user.branch_id, products);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

// server.ts
dotenv3.config();
function logError(message, error) {
  const errObj = error instanceof Error ? error : new Error(String(error));
  const entry = `[${(/* @__PURE__ */ new Date()).toISOString()}] ${message}: ${errObj.message}
${errObj.stack || ""}

`;
  try {
    fs.appendFileSync("server_errors.log", entry);
  } catch {
  }
}
process.on("unhandledRejection", (reason) => {
  console.error("[Unhandled Rejection]", reason);
  logError("Unhandled Promise Rejection", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[Uncaught Exception]", err);
  logError("Uncaught Exception", err);
});
async function startServer() {
  try {
    await initSchema();
    await seedData();
    await ensureSuperAdmin();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[MySQL] Failed to initialise on startup:", msg);
    logError("MySQL init failed on startup", err);
  }
  const app = express();
  const PORT = env.PORT;
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: "10mb" }));
  const { default: authRouter, adminRouter: adminRouter2 } = await Promise.resolve().then(() => (init_auth(), auth_exports));
  const { default: publicRouter } = await Promise.resolve().then(() => (init_public(), public_exports));
  const { default: productsRouter } = await Promise.resolve().then(() => (init_products(), products_exports));
  const { default: customersRouter } = await Promise.resolve().then(() => (init_customers(), customers_exports));
  const { default: invoicesRouter } = await Promise.resolve().then(() => (init_invoices(), invoices_exports));
  const { default: reportsRouter } = await Promise.resolve().then(() => (init_reports(), reports_exports));
  const { default: settingsRouter } = await Promise.resolve().then(() => (init_settings(), settings_exports));
  const { default: inventoryRouter } = await Promise.resolve().then(() => (init_inventory(), inventory_exports));
  app.get("/api/health", async (_req, res) => {
    try {
      const { pool: pool2, ensureConnectedPool: ensureConnectedPool2 } = await Promise.resolve().then(() => (init_mysql(), mysql_exports));
      await ensureConnectedPool2();
      await pool2.query("SELECT 1 as ok");
      res.json({
        status: "ok",
        database: "connected",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (err) {
      const errObj = err;
      res.status(500).json({
        status: "error",
        database: "disconnected",
        error: env.NODE_ENV === "production" ? "Database unavailable" : errObj?.message,
        code: errObj?.code,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  });
  app.use("/api/auth", authRouter);
  app.use("/api/public", publicRouter);
  app.use("/api", requireAuthAsync);
  app.use("/api/admin", adminRouter2);
  app.use("/api/products", productsRouter);
  app.use("/api/customers", customersRouter);
  app.use("/api/invoices", invoicesRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/inventory", inventoryRouter);
  app.use("/api", settingsRouter);
  app.use("/api", inventoryRouter);
  app.post("/api/import-products", requireAuthAsync, handleImportProducts);
  const path3 = await import("path");
  const { fileURLToPath } = await import("url");
  const __dirname = path3.dirname(fileURLToPath(import.meta.url));
  const distDir = path3.join(__dirname, "dist");
  const distIndex = path3.join(distDir, "index.html");
  if (fs.existsSync(distIndex) || env.NODE_ENV === "production") {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(distIndex);
    });
  } else {
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      const msg = viteErr instanceof Error ? viteErr.message : String(viteErr);
      console.warn("[Vite] Dev middleware not available, falling back to static files:", msg);
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(distIndex);
      });
    }
  }
  app.use((err, _req, res, _next) => {
    if (err instanceof ZodError || err?.name === "ZodError") {
      return res.status(400).json({
        error: "Validation Error",
        details: err.errors || err.issues
      });
    }
    logError("Unhandled API Error", err);
    console.error("[Global Error Handler]", err);
    const isDbError = Boolean(
      err?.code && typeof err.code === "string" && (err.code.startsWith("ER_") || ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "PROTOCOL_CONNECTION_LOST"].includes(err.code))
    );
    const safeMessage = isDbError ? "Database operation failed" : err?.message || "Internal Server Error";
    const explicitStatus = Number(err?.status);
    const status = explicitStatus >= 400 && explicitStatus < 500 ? explicitStatus : 500;
    res.status(status).json({
      error: safeMessage,
      ...env.NODE_ENV !== "production" ? { details: err?.message, code: err?.code } : {}
    });
  });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`\u2713 Server running on port ${PORT}`);
  });
}
startServer().catch((err) => {
  logError("Server startup failed", err);
  console.error("Fatal startup error:", err);
  try {
    const fallbackApp = express();
    const fallbackPort = Number(process.env.PORT) || 3e3;
    fallbackApp.get("*", (_req, res) => {
      res.status(503).json({
        error: "Application starting or database unavailable",
        details: err instanceof Error ? err.message : String(err)
      });
    });
    fallbackApp.listen(fallbackPort, "0.0.0.0", () => {
      console.log(`Fallback server active on port ${fallbackPort}`);
    });
  } catch {
  }
});
