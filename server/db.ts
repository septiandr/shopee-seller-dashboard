import { Database } from "bun:sqlite";
import fs from "node:fs";
import path from "node:path";

export const BASE_DIR = path.resolve(import.meta.dir, "..");
export const CONFIG_FILE = path.join(BASE_DIR, "config.json");
export const DB_FILE = path.join(BASE_DIR, "shopee_ledger.db");

export interface AppConfig {
  hpp_cover: number;
  hpp_bolt: number;
  extra_bubble_cost: number;
  shopee_admin_fee_pct: number;
  shopee_process_fee_flat: number;
  shopee_gratis_ongkir_xtra_pct: number;
  shopee_promo_auto_topup_pct: number;
  shopee_pph22_pct: number;
  watch_folder: string;
  watch_folder_iklan: string;
  port: number;
  product_target_roas: Record<string, number>;
  shopee_partner_id?: string;
  shopee_partner_key?: string;
  shopee_env?: "sandbox" | "live";
  [key: string]: unknown;
}

export function loadConfig(): AppConfig {
  const defaultCfg: AppConfig = {
    hpp_cover: 6000,
    hpp_bolt: 2000,
    extra_bubble_cost: 0,
    shopee_admin_fee_pct: 8.25,
    shopee_process_fee_flat: 1250,
    shopee_gratis_ongkir_xtra_pct: 5.5,
    shopee_promo_auto_topup_pct: 3.33,
    shopee_pph22_pct: 0.5,
    watch_folder: path.join(process.env.HOME || "", "Downloads", "penjualan"),
    watch_folder_iklan: path.join(process.env.HOME || "", "Downloads", "iklan"),
    port: 8000,
    product_target_roas: {},
  };

  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const raw = fs.readFileSync(CONFIG_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      return { ...defaultCfg, ...parsed };
    } catch {
      // fallback to default
    }
  }
  return defaultCfg;
}

export function saveConfig(cfg: AppConfig): void {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), "utf-8");
}

let _db: Database | null = null;

export function getDb(): Database {
  if (!_db) {
    _db = new Database(DB_FILE);
    _db.exec("PRAGMA journal_mode = WAL;");
  }
  return _db;
}

export function nowLocalTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function todayLocalDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function initAllTables(): void {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT NOT NULL,
      order_status TEXT,
      tracking_no TEXT,
      shipping_option TEXT,
      payment_method TEXT,
      order_created_at TEXT,
      order_paid_at TEXT,
      order_completed_at TEXT,
      product_name TEXT,
      variation_name TEXT,
      model_type TEXT,
      has_bolt INTEGER DEFAULT 0,
      pack_type TEXT,
      qty INTEGER DEFAULT 1,
      price_unit REAL DEFAULT 0,
      subtotal REAL DEFAULT 0,
      seller_discount REAL DEFAULT 0,
      seller_voucher REAL DEFAULT 0,
      shopee_voucher REAL DEFAULT 0,
      total_payment REAL DEFAULT 0,
      net_revenue REAL DEFAULT 0,
      shopee_admin_fee REAL DEFAULT 0,
      shopee_process_fee REAL DEFAULT 0,
      shopee_gratis_ongkir_xtra REAL DEFAULT 0,
      shopee_promo_fee REAL DEFAULT 0,
      shopee_pph22 REAL DEFAULT 0,
      total_shopee_deductions REAL DEFAULT 0,
      net_payout REAL DEFAULT 0,
      hpp_cover_unit REAL DEFAULT 6000,
      hpp_bolt_unit REAL DEFAULT 0,
      total_hpp_cover REAL DEFAULT 0,
      total_hpp_bolt REAL DEFAULT 0,
      total_hpp REAL DEFAULT 0,
      profit REAL DEFAULT 0,
      margin_pct REAL DEFAULT 0,
      buyer_username TEXT,
      recipient_name TEXT,
      city TEXT,
      province TEXT,
      raw_address TEXT,
      source_file TEXT,
      imported_at TEXT,
      UNIQUE(order_no, product_name, variation_name)
    );
  `);

  const orderCols = (db.query("PRAGMA table_info(orders)").all() as { name: string }[]).map((c) => c.name);
  const ensureCols: [string, string][] = [
    ["shopee_admin_fee", "REAL DEFAULT 0"],
    ["shopee_process_fee", "REAL DEFAULT 0"],
    ["shopee_gratis_ongkir_xtra", "REAL DEFAULT 0"],
    ["shopee_promo_fee", "REAL DEFAULT 0"],
    ["shopee_pph22", "REAL DEFAULT 0"],
    ["total_shopee_deductions", "REAL DEFAULT 0"],
    ["net_payout", "REAL DEFAULT 0"],
    ["actual_settlement", "REAL DEFAULT NULL"],
    ["settlement_date", "TEXT DEFAULT NULL"],
  ];
  for (const [colName, colType] of ensureCols) {
    if (!orderCols.includes(colName)) {
      db.exec(`ALTER TABLE orders ADD COLUMN ${colName} ${colType}`);
    }
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_order_no ON orders(order_no);
    CREATE INDEX IF NOT EXISTS idx_order_created_at ON orders(order_created_at);
    CREATE INDEX IF NOT EXISTS idx_order_status ON orders(order_status);
    CREATE INDEX IF NOT EXISTS idx_has_bolt ON orders(has_bolt);
    CREATE INDEX IF NOT EXISTS idx_model_type ON orders(model_type);

    CREATE TABLE IF NOT EXISTS import_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT UNIQUE,
      file_path TEXT,
      file_size INTEGER,
      file_mtime REAL,
      imported_at TEXT,
      total_rows INTEGER,
      inserted_rows INTEGER,
      updated_rows INTEGER
    );

    CREATE TABLE IF NOT EXISTS shopee_ads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ad_name TEXT NOT NULL,
      ad_status TEXT,
      ad_type TEXT,
      product_id TEXT NOT NULL,
      bidding_mode TEXT,
      placement TEXT,
      period_raw TEXT NOT NULL,
      period_start TEXT,
      period_end TEXT,
      target_roas REAL,
      impressions INTEGER DEFAULT 0,
      clicks INTEGER DEFAULT 0,
      ctr_pct REAL DEFAULT 0,
      add_to_cart INTEGER DEFAULT 0,
      conversions INTEGER DEFAULT 0,
      direct_conversions INTEGER DEFAULT 0,
      units_sold INTEGER DEFAULT 0,
      direct_units_sold INTEGER DEFAULT 0,
      ad_gmv REAL DEFAULT 0,
      direct_gmv REAL DEFAULT 0,
      ad_spend REAL DEFAULT 0,
      actual_roas REAL DEFAULT 0,
      direct_roas REAL DEFAULT 0,
      acos_pct REAL DEFAULT 0,
      direct_acos_pct REAL DEFAULT 0,
      cpc REAL DEFAULT 0,
      cpa REAL DEFAULT 0,
      voucher_amount REAL DEFAULT 0,
      source_file TEXT,
      imported_at TEXT,
      UNIQUE(product_id, period_raw)
    );
    CREATE INDEX IF NOT EXISTS idx_ads_period ON shopee_ads(period_raw);
    CREATE INDEX IF NOT EXISTS idx_ads_product_id ON shopee_ads(product_id);

    CREATE TABLE IF NOT EXISTS ads_import_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT UNIQUE,
      file_path TEXT,
      file_size INTEGER,
      file_mtime REAL,
      imported_at TEXT,
      total_rows INTEGER,
      inserted_rows INTEGER,
      updated_rows INTEGER
    );

    CREATE TABLE IF NOT EXISTS balance_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_date TEXT NOT NULL,
      tx_type TEXT,
      description TEXT NOT NULL,
      order_no TEXT,
      direction TEXT,
      amount REAL NOT NULL,
      status TEXT,
      final_balance REAL,
      source_file TEXT,
      imported_at TEXT,
      UNIQUE(tx_date, description, amount)
    );
    CREATE INDEX IF NOT EXISTS idx_bt_tx_date ON balance_transactions(tx_date);
    CREATE INDEX IF NOT EXISTS idx_bt_order_no ON balance_transactions(order_no);

    CREATE TABLE IF NOT EXISTS balance_import_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT UNIQUE,
      file_path TEXT,
      file_size INTEGER,
      file_mtime REAL,
      imported_at TEXT,
      total_rows INTEGER,
      inserted_rows INTEGER
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_date TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS shopee_auth (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      env TEXT NOT NULL DEFAULT 'sandbox',
      partner_id TEXT NOT NULL,
      shop_id TEXT NOT NULL UNIQUE,
      shop_name TEXT,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      is_active INTEGER DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS resi_print_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_no TEXT NOT NULL,
      order_no TEXT,
      recipient TEXT,
      filename TEXT NOT NULL,
      page_num INTEGER DEFAULT 1,
      printed_at TEXT NOT NULL,
      deleted_after_print INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_resi_history_tracking ON resi_print_history(tracking_no);
    CREATE INDEX IF NOT EXISTS idx_resi_history_order ON resi_print_history(order_no);
    CREATE INDEX IF NOT EXISTS idx_resi_history_printed_at ON resi_print_history(printed_at);
  `);

  // Migrate legacy single-shop shopee_auth (with CHECK (id = 1)) to multi-shop schema
  const authTableDef = db
    .query("SELECT sql FROM sqlite_master WHERE type='table' AND name='shopee_auth'")
    .get() as { sql?: string } | null;
  if (authTableDef?.sql && authTableDef.sql.includes("CHECK")) {
    db.exec(`
      CREATE TABLE shopee_auth_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        env TEXT NOT NULL DEFAULT 'sandbox',
        partner_id TEXT NOT NULL,
        shop_id TEXT NOT NULL UNIQUE,
        shop_name TEXT,
        access_token TEXT NOT NULL,
        refresh_token TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        is_active INTEGER DEFAULT 1,
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      INSERT INTO shopee_auth_new (env, partner_id, shop_id, shop_name, access_token, refresh_token, expires_at, is_active, updated_at)
      SELECT env, partner_id, shop_id, shop_name, access_token, refresh_token, expires_at, 1, updated_at FROM shopee_auth;
      DROP TABLE shopee_auth;
      ALTER TABLE shopee_auth_new RENAME TO shopee_auth;
    `);
  }

  // Ensure shop_id column exists on orders, shopee_ads, balance_transactions, expenses
  for (const tbl of ["orders", "shopee_ads", "balance_transactions", "expenses"]) {
    const cols = (db.query(`PRAGMA table_info(${tbl})`).all() as { name: string }[]).map((c) => c.name);
    if (!cols.includes("shop_id")) {
      db.exec(`ALTER TABLE ${tbl} ADD COLUMN shop_id TEXT DEFAULT ''`);
    }
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_shop_id ON orders(shop_id);
    CREATE INDEX IF NOT EXISTS idx_ads_shop_id ON shopee_ads(shop_id);
  `);

  // Backfill existing unlabeled rows to the primary connected shop_id if available
  const firstShop = db.query("SELECT shop_id FROM shopee_auth ORDER BY id ASC LIMIT 1").get() as { shop_id: string } | null;
  if (firstShop?.shop_id) {
    for (const tbl of ["orders", "shopee_ads", "balance_transactions", "expenses"]) {
      db.query(`UPDATE ${tbl} SET shop_id = ? WHERE shop_id IS NULL OR shop_id = ''`).run(firstShop.shop_id);
    }
  }
}
