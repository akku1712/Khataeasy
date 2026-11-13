/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * SQLite Local-First Schema Definitions for KhataEasy
 * All monetary values are strictly stored in INTEGER PAISE (1 INR = 100 paise)
 */

export const SQLITE_SCHEMA_VERSION = 1;

export const SQL_CREATE_TABLES = `
-- Schema Migrations Table
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

-- Shops Table
CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  category TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  address TEXT NOT NULL,
  upi_id TEXT,
  gst_number TEXT,
  is_gst_enabled INTEGER DEFAULT 0,
  currency TEXT DEFAULT 'INR',
  created_at TEXT NOT NULL
);

-- Customers Table
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  address TEXT,
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  is_overdue INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customers_shop ON customers(shop_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone_number);

-- Customer Transactions (Append-Only Ledger)
CREATE TABLE IF NOT EXISTS customer_transactions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'UDHAAR' (given) | 'JAMA' (received)
  amount_paise INTEGER NOT NULL,
  date TEXT NOT NULL,
  description TEXT,
  payment_mode TEXT DEFAULT 'CASH',
  created_by TEXT NOT NULL,
  balance_after_paise INTEGER NOT NULL,
  sync_status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);
CREATE INDEX IF NOT EXISTS idx_cust_tx_customer ON customer_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_cust_tx_shop ON customer_transactions(shop_id);
CREATE INDEX IF NOT EXISTS idx_cust_tx_date ON customer_transactions(date);

-- Suppliers Table
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  address TEXT,
  category TEXT,
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_suppliers_shop ON suppliers(shop_id);

-- Supplier Transactions
CREATE TABLE IF NOT EXISTS supplier_transactions (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'PURCHASE' | 'PAYMENT'
  amount_paise INTEGER NOT NULL,
  date TEXT NOT NULL,
  bill_number TEXT,
  description TEXT,
  payment_mode TEXT DEFAULT 'CASH',
  created_by TEXT NOT NULL,
  balance_after_paise INTEGER NOT NULL,
  sync_status TEXT DEFAULT 'pending',
  created_at TEXT NOT NULL,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
);
CREATE INDEX IF NOT EXISTS idx_supp_tx_supplier ON supplier_transactions(supplier_id);
CREATE INDEX IF NOT EXISTS idx_supp_tx_shop ON supplier_transactions(shop_id);

-- Inventory Products & Services (My Catalogue) Table
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  hindi_name TEXT,
  sku TEXT NOT NULL,
  barcode TEXT,
  category TEXT,
  item_type TEXT DEFAULT 'PRODUCT', -- 'PRODUCT' | 'SERVICE'
  unit TEXT NOT NULL,
  purchase_price_paise INTEGER NOT NULL DEFAULT 0,
  selling_price_paise INTEGER NOT NULL DEFAULT 0,
  available_quantity REAL NOT NULL DEFAULT 0,
  is_stock_tracked INTEGER NOT NULL DEFAULT 1,
  low_stock_threshold REAL NOT NULL DEFAULT 5,
  master_item_id TEXT,
  brand TEXT,
  expiry_date TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id);

-- Downloaded Master Categories Table
CREATE TABLE IF NOT EXISTS downloaded_categories (
  category_id TEXT PRIMARY KEY,
  category_name TEXT NOT NULL,
  downloaded_at TEXT NOT NULL
);

-- Catalogue Suggestions Queue Table
CREATE TABLE IF NOT EXISTS catalogue_suggestions (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  item_type TEXT NOT NULL,
  unit TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Stock Movements (Audit Trail of all inventory changes)
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'IN' | 'OUT' | 'ADJUSTMENT' | 'DAMAGE' | 'SET'
  quantity_change REAL NOT NULL,
  quantity_after REAL NOT NULL,
  reason TEXT,
  reference_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stock_prod ON stock_movements(product_id);

-- POS Bills Table
CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  bill_number TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  customer_id TEXT,
  customer_name TEXT,
  date TEXT NOT NULL,
  items_json TEXT NOT NULL,
  subtotal_paise INTEGER NOT NULL,
  discount_paise INTEGER NOT NULL DEFAULT 0,
  tax_paise INTEGER NOT NULL DEFAULT 0,
  final_amount_paise INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  split_details_json TEXT,
  is_gst_bill INTEGER DEFAULT 0,
  notes TEXT,
  status TEXT DEFAULT 'COMPLETED', -- 'COMPLETED' | 'CANCELLED'
  cancellation_reason TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bills_shop ON bills(shop_id);
CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(date);

-- Daily Cashbook Table
CREATE TABLE IF NOT EXISTS cashbook (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  date TEXT NOT NULL,
  type TEXT NOT NULL, -- 'CASH_IN' | 'CASH_OUT'
  category TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  description TEXT NOT NULL,
  reference_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cashbook_shop_date ON cashbook(shop_id, date);

-- Shop Expenses Table
CREATE TABLE IF NOT EXISTS shop_expenses (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  date TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  description TEXT,
  payment_method TEXT DEFAULT 'CASH',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_expenses_shop ON shop_expenses(shop_id);

-- Personal Transactions Table
CREATE TABLE IF NOT EXISTS personal_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'EXPENSE' | 'INCOME'
  category TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  date TEXT NOT NULL,
  payment_method TEXT DEFAULT 'CASH',
  description TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_personal_user ON personal_transactions(user_id);

-- Personal Bill Reminders Table
CREATE TABLE IF NOT EXISTS bill_reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  repeat_frequency TEXT DEFAULT 'once',
  auto_remind INTEGER DEFAULT 1,
  is_paid INTEGER DEFAULT 0,
  paid_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

-- Shopping Lists Table
CREATE TABLE IF NOT EXISTS shopping_lists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT,
  type TEXT,
  items_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Savings Goals Table
CREATE TABLE IF NOT EXISTS savings_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  target_amount_paise INTEGER NOT NULL,
  current_saved_paise INTEGER NOT NULL DEFAULT 0,
  target_date TEXT,
  category TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);

-- Personal Borrowed & Lent Table
CREATE TABLE IF NOT EXISTS borrowed_lent (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL, -- 'LENT' | 'BORROWED'
  person_name TEXT NOT NULL,
  phone_number TEXT,
  amount_paise INTEGER NOT NULL,
  repaid_paise INTEGER NOT NULL DEFAULT 0,
  date TEXT NOT NULL,
  due_date TEXT,
  description TEXT,
  notes TEXT,
  is_settled INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

-- Incremental Cloud Sync Outbox Queue
CREATE TABLE IF NOT EXISTS khata_sync_queue (
  id TEXT PRIMARY KEY,
  entity TEXT NOT NULL,
  action TEXT NOT NULL, -- 'create' | 'update' | 'delete'
  data_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  retry_count INTEGER DEFAULT 0,
  last_error TEXT,
  status TEXT DEFAULT 'pending' -- 'pending' | 'syncing' | 'synced' | 'failed'
);
CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON khata_sync_queue(status, created_at);
`;
