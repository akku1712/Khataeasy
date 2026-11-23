-- KhataEasy Cloudflare D1 Initial Schema & Single-Owner Architecture
-- All monetary columns use INTEGER PAISE (1 INR = 100 paise)

-- 1. Consumer Users Table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone_number TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  block_reason TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  preferred_mode TEXT NOT NULL DEFAULT 'shop',
  usage_scope TEXT NOT NULL DEFAULT 'shop',
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium_monthly', 'premium_yearly')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'past_due', 'cancelled', 'expired')),
  plan_expiry_date TEXT,
  active_shop_id TEXT,
  active_session_id TEXT,
  accepted_terms_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- 2. Single-Owner Admin Account (strictly ONE row permitted via CHECK id = 'owner')
CREATE TABLE IF NOT EXISTS owner_account (
  id TEXT PRIMARY KEY CHECK (id = 'owner'),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Platform Owner',
  password_hash TEXT NOT NULL,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  email_verified INTEGER NOT NULL DEFAULT 1,
  password_changed_at TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 3. Authenticated Sessions (revocation + single-device tracking)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('user', 'owner')),
  token_hash TEXT NOT NULL UNIQUE,
  device_label TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_subject ON sessions(subject_id, subject_type);

-- 4. Email Verification & Password Reset Tokens
CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('user', 'owner')),
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'password_reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL
);

-- 5. Rate Limiting Table (D1 fixed-window counter)
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start_ms INTEGER NOT NULL
);

-- 6. Shops Table
CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  phone_number TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  state TEXT,
  city TEXT,
  pin_code TEXT,
  upi_id TEXT,
  gst_number TEXT,
  is_gst_enabled INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  is_suspended INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_shops_owner ON shops(owner_id);

-- 7. Customers & Customer Ledger
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone_number TEXT NOT NULL DEFAULT '',
  address TEXT,
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  is_overdue INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customers_shop ON customers(shop_id);

CREATE TABLE IF NOT EXISTS customer_transactions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('UDHAAR', 'JAMA')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  date TEXT NOT NULL,
  description TEXT,
  payment_mode TEXT NOT NULL DEFAULT 'CASH',
  balance_after_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cust_tx_customer ON customer_transactions(customer_id);

-- 8. Suppliers & Supplier Ledger
CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone_number TEXT NOT NULL DEFAULT '',
  address TEXT,
  category TEXT,
  opening_balance_paise INTEGER NOT NULL DEFAULT 0,
  current_balance_paise INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_suppliers_shop ON suppliers(shop_id);

CREATE TABLE IF NOT EXISTS supplier_transactions (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('PURCHASE', 'PAYMENT')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  date TEXT NOT NULL,
  bill_number TEXT,
  description TEXT,
  payment_mode TEXT NOT NULL DEFAULT 'CASH',
  balance_after_paise INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

-- 9. Products, Stock Movements, Bills, Cashbook, Shop Expenses
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  category TEXT,
  item_type TEXT NOT NULL DEFAULT 'PRODUCT',
  unit TEXT NOT NULL,
  purchase_price_paise INTEGER NOT NULL DEFAULT 0,
  selling_price_paise INTEGER NOT NULL DEFAULT 0,
  available_quantity REAL NOT NULL DEFAULT 0,
  is_stock_tracked INTEGER NOT NULL DEFAULT 1,
  low_stock_threshold REAL NOT NULL DEFAULT 5,
  brand TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  bill_number TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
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
  is_gst_bill INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'COMPLETED',
  cancellation_reason TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cashbook_entries (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('CASH_IN', 'CASH_OUT')),
  category TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  description TEXT,
  reference_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shop_expenses (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  date TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  description TEXT,
  payment_method TEXT NOT NULL DEFAULT 'CASH',
  created_at TEXT NOT NULL
);

-- 10. Personal Mode Records
CREATE TABLE IF NOT EXISTS personal_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_personal_records_user ON personal_records(user_id, entity_type);

-- 11. Sync Idempotency Keys (prevents duplicate financial commits on retries)
CREATE TABLE IF NOT EXISTS sync_idempotency_keys (
  op_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  entity TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'applied',
  processed_at TEXT NOT NULL
);

-- 12. Master Catalogue, Brands & Inventory Config (Owner-managed)
CREATE TABLE IF NOT EXISTS catalogue_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  hindi_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  icon_name TEXT NOT NULL DEFAULT 'Package',
  package_size_kb INTEGER NOT NULL DEFAULT 12,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS catalogue_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL,
  name TEXT NOT NULL,
  item_type TEXT NOT NULL DEFAULT 'PRODUCT',
  default_unit TEXT NOT NULL DEFAULT 'pcs',
  reference_price_paise INTEGER NOT NULL DEFAULT 0,
  brand TEXT,
  is_tracked_by_default INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category_id TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- 13. Owner Platform Settings, Announcements, Notifications, Tickets, Audit Logs
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'Announcement',
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_email TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  owner_reply TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'platform',
  target_id TEXT,
  details TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Seed canonical pricing & platform defaults
INSERT OR IGNORE INTO app_settings (key, value_json, updated_at) VALUES
  ('pricing', '{"monthlyRupees":49,"yearlyRupees":399}', '2026-01-01T00:00:00.000Z'),
  ('features', '{"gstBillingEnabled":true,"cloudSyncEnabled":true,"freeCustomerLimit":50}', '2026-01-01T00:00:00.000Z'),
  ('inventory_config', '{"defaultLowStockThreshold":5,"allowNegativeStock":false,"enableExpiryTracking":true,"enableBrands":true}', '2026-01-01T00:00:00.000Z'),
  ('maintenance', '{"enabled":false,"message":"Scheduled maintenance in progress. Offline mode remains available."}', '2026-01-01T00:00:00.000Z'),
  ('security', '{"requireEmailVerification":true,"maxSessionsPerUser":1,"rateLimitLoginPer15m":15,"rateLimitResetPerHour":5}', '2026-01-01T00:00:00.000Z');
