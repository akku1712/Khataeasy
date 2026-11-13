/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'mr' | 'bn';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  subtext: string;
}

export type AppMode = 'shop' | 'personal';
export type UsageScope = 'shop' | 'personal' | 'both';

export type UserRole =
  | 'owner'
  | 'admin'
  | 'staff'
  | 'customer'
  | 'supplier'
  | 'superadmin'
  | 'support_admin'
  | 'finance_admin'
  | 'operations_admin';

export type PlanType = 'free' | 'premium_monthly' | 'premium_yearly';

export interface UserProfile {
  id: string;
  name: string;
  phoneNumber: string;
  email?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  isGuest?: boolean;
  isDemoMode?: boolean;
  authProvider?: 'phone' | 'email' | 'google' | 'guest';
  language: LanguageCode;
  preferredMode: AppMode;
  usageScope?: UsageScope;
  hasCompletedOnboarding: boolean;
  activeShopId?: string;
  activeSessionId?: string;
  isShopOwner: boolean;
  role: UserRole;
  plan: PlanType;
  planExpiryDate?: string;
  hasCloudPlus: boolean; // Kept only as legacy boolean derived from paid plans (no separate Cloud Plus plan)
  acceptedTermsAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Shop {
  id: string;
  name: string;
  ownerId: string;
  category: string;
  additionalCategories?: string[];
  phoneNumber: string;
  address: string;
  state?: string;
  city?: string;
  pinCode?: string;
  upiId?: string;
  gstNumber?: string;
  isGstEnabled?: boolean;
  currency: string;
  createdAt: string;
  updatedAt?: string;
}

// --- Customer Khata ---
export interface Customer {
  id: string;
  shopId: string;
  ownerId?: string;
  name: string;
  phoneNumber: string;
  address?: string;
  openingBalancePaise: number; // positive = customer owes shop (Udhaar), negative = shop owes customer (Advance)
  currentBalancePaise: number; // calculated balance in integer paise
  dueDate?: string; // ISO date string YYYY-MM-DD
  isOverdue?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = 'UDHAAR' | 'JAMA'; // UDHAAR = Money Given/Credit; JAMA = Money Received

export interface CustomerTransaction {
  id: string;
  customerId: string;
  shopId: string;
  ownerId?: string;
  type: TransactionType;
  amountPaise: number; // stored strictly in integer paise
  date: string; // ISO string
  description?: string; // max 80 chars
  paymentMode?: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'OTHER';
  createdBy: string;
  balanceAfterPaise: number;
  syncStatus: 'synced' | 'pending';
  createdAt: string;
}

// --- Supplier Khata ---
export type SupplierTxType = 'PURCHASE' | 'PAYMENT';

export interface Supplier {
  id: string;
  shopId: string;
  ownerId?: string;
  name: string;
  phoneNumber: string;
  address?: string;
  category?: string;
  openingBalancePaise: number; // positive = we owe supplier
  currentBalancePaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierTransaction {
  id: string;
  supplierId: string;
  shopId: string;
  ownerId?: string;
  type: SupplierTxType;
  amountPaise: number; // stored in integer paise
  date: string;
  billNumber?: string;
  description?: string;
  paymentMode?: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
  createdBy: string;
  balanceAfterPaise: number;
  syncStatus: 'synced' | 'pending';
  createdAt: string;
}

// --- Master & My Catalogue & Inventory ---
export type ProductUnit =
  | 'kg'
  | 'g'
  | 'litre'
  | 'ml'
  | 'packet'
  | 'pcs'
  | 'box'
  | 'dozen'
  | 'metre'
  | 'set'
  | 'tin'
  | 'bottle'
  | 'pair'
  | 'service'
  | 'job'
  | 'visit'
  | 'other';
export type CatalogueItemType = 'PRODUCT' | 'SERVICE';

export interface Product {
  id: string;
  shopId: string;
  ownerId?: string;
  name: string;
  hindiName?: string;
  sku: string;
  barcode?: string;
  category?: string;
  itemType?: CatalogueItemType; // 'PRODUCT' or 'SERVICE' (services do not track inventory)
  unit: ProductUnit;
  purchasePricePaise: number;
  sellingPricePaise: number;
  availableQuantity: number;
  isStockTracked?: boolean; // false for untracked or service items
  lowStockThreshold: number;
  masterItemId?: string;
  brand?: string;
  expiryDate?: string;
  isActive?: boolean;
  updatedAt: string;
}

export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'DAMAGE' | 'SET';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  shopId: string;
  ownerId?: string;
  type: StockMovementType;
  quantityChange: number;
  quantityAfter: number;
  reason?: string;
  referenceId?: string;
  createdAt: string;
}

export interface CatalogueCategoryInfo {
  id: string;
  name: string;
  hindiName: string;
  description: string;
  iconName: string;
  estimatedCount: number;
  packageSizeKb: number;
  isDownloaded?: boolean;
  downloadedAt?: string;
}

export interface CatalogueSuggestion {
  id: string;
  shopId: string;
  ownerId?: string;
  name: string;
  category: string;
  itemType: CatalogueItemType;
  unit: string;
  createdAt: string;
}

// --- Billing / POS ---
export type BillPaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'UDHAAR' | 'SPLIT';

export interface BillItem {
  productId?: string;
  productName: string;
  unit: string;
  quantity: number;
  pricePaise: number;
  discountPaise?: number;
  gstRatePercent?: number; // 0, 5, 12, 18, 28
  taxPaise?: number;
  totalPaise: number;
}

export interface Bill {
  id: string;
  billNumber: string;
  shopId: string;
  ownerId?: string;
  customerId?: string;
  customerName?: string;
  date: string;
  items: BillItem[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  finalAmountPaise: number;
  paymentMethod: BillPaymentMethod;
  splitDetails?: { cashPaise: number; upiPaise: number };
  isGstBill: boolean;
  notes?: string;
  status?: 'COMPLETED' | 'CANCELLED';
  cancellationReason?: string;
  cancelledAt?: string;
  createdAt: string;
}

// --- Daily Cashbook ---
export type CashbookCategory =
  | 'CASH_SALE'
  | 'CUSTOMER_JAMA'
  | 'SUPPLIER_PAYMENT'
  | 'SHOP_EXPENSE'
  | 'OTHER_IN'
  | 'OTHER_OUT';

export interface CashbookEntry {
  id: string;
  shopId: string;
  ownerId?: string;
  date: string; // YYYY-MM-DD
  type: 'CASH_IN' | 'CASH_OUT';
  category: CashbookCategory;
  amountPaise: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

export interface DailyCashSummary {
  date: string;
  shopId?: string;
  ownerId?: string;
  openingCashPaise: number;
  cashReceivedPaise: number;
  cashPaidPaise: number;
  expectedClosingPaise: number;
  actualClosingPaise?: number;
  differencePaise?: number;
}

// --- Shop Expenses ---
export type ShopExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Water'
  | 'Staff salary'
  | 'Transport'
  | 'Maintenance'
  | 'Packaging'
  | 'Internet and phone'
  | 'Other';

export interface ShopExpense {
  id: string;
  shopId: string;
  ownerId?: string;
  date: string;
  category: ShopExpenseCategory;
  amountPaise: number;
  description?: string;
  paymentMethod: 'CASH' | 'UPI' | 'BANK' | 'CARD';
  createdAt: string;
}

// --- Personal Mode Types ---
export type PersonalExpenseCategory =
  | 'Groceries'
  | 'Rent'
  | 'Electricity'
  | 'Water'
  | 'Mobile recharge'
  | 'Internet'
  | 'Education'
  | 'Healthcare'
  | 'Transport'
  | 'Fuel'
  | 'Shopping'
  | 'Dining'
  | 'Entertainment'
  | 'Investments'
  | 'Travel'
  | 'Other';

export type PersonalIncomeCategory =
  | 'Salary'
  | 'Business'
  | 'Freelance'
  | 'Investments'
  | 'Gift'
  | 'Other';

export interface PersonalTransaction {
  id: string;
  userId: string;
  type: 'EXPENSE' | 'INCOME';
  category: PersonalExpenseCategory | PersonalIncomeCategory;
  amountPaise: number;
  date: string;
  paymentMethod?: 'CASH' | 'UPI' | 'BANK' | 'CARD';
  description?: string;
  createdAt: string;
}

export type BillReminderCategory =
  | 'Electricity'
  | 'Water'
  | 'Mobile'
  | 'Mobile recharge'
  | 'Broadband'
  | 'Rent'
  | 'School fees'
  | 'DTH'
  | 'Gas Cylinder'
  | 'Insurance'
  | 'Loan EMI'
  | 'Credit Card'
  | 'Subscription'
  | 'Other';

export interface BillReminder {
  id: string;
  userId: string;
  title: string;
  category: BillReminderCategory;
  amountPaise: number;
  dueDate: string;
  repeatFrequency?: 'once' | 'monthly' | 'yearly';
  autoRemind?: boolean;
  isPaid: boolean;
  paidDate?: string;
  notes?: string;
  createdAt: string;
}

export interface ShoppingListItem {
  id: string;
  name?: string;
  text?: string;
  quantity?: string;
  estimatedPricePaise?: number;
  isCompleted: boolean;
}

export interface ShoppingList {
  id: string;
  userId: string;
  title: string;
  category?: 'Grocery' | 'Household' | 'To-Do' | 'Festival' | 'Other' | string;
  type?: 'grocery' | 'household' | 'todo' | 'custom' | string;
  items: ShoppingListItem[];
  createdAt: string;
}

export type SavingsGoalCategory =
  | 'Emergency Fund'
  | 'Emergency fund'
  | 'Vehicle'
  | 'House Renovation'
  | 'Household purchase'
  | 'Vacation'
  | 'Gold'
  | 'Child Education'
  | 'Education'
  | 'Festival shopping'
  | 'Travel'
  | 'Wedding'
  | 'Gadget'
  | 'Other';

export interface SavingsGoal {
  id: string;
  userId: string;
  title: string;
  targetAmountPaise: number;
  targetPaise?: number;
  currentSavedPaise: number;
  targetDate?: string;
  category: SavingsGoalCategory;
  notes?: string;
  createdAt: string;
}

export interface BorrowedLentRecord {
  id: string;
  userId: string;
  type: 'LENT' | 'BORROWED'; // LENT = Money I Lent; BORROWED = Money I Borrowed
  personName: string;
  phoneNumber?: string;
  amountPaise: number;
  repaidPaise: number;
  date: string;
  dueDate?: string;
  description?: string;
  notes?: string;
  isSettled: boolean;
  createdAt: string;
}

// --- Admin & Platform ---
export interface AuditLog {
  id: string;
  action: string;
  actorId: string;
  actorName: string;
  targetType:
    | 'customer'
    | 'supplier'
    | 'billing'
    | 'inventory'
    | 'personal'
    | 'plan'
    | 'backup'
    | 'user'
    | 'shopExpense'
    | 'admin';
  targetId?: string;
  details: string;
  timestamp: string;
}

export interface PlanConfig {
  id: PlanType;
  title: string;
  priceInRupees: number;
  billingPeriod: 'free' | 'monthly' | 'yearly';
  maxCustomers: number;
  hasInventory: boolean;
  hasAdvancedReports: boolean;
  hasAutomaticReminders: boolean;
  hasMultiDevice: boolean;
  hasGstBilling: boolean;
  hasVoiceEntry: boolean;
  hasAds: boolean;
  hasCloudPlus: boolean;
}

export interface SyncOperation {
  id: string;
  timestamp: number;
  entity:
    | 'customer'
    | 'customerTransaction'
    | 'supplier'
    | 'supplierTransaction'
    | 'product'
    | 'bill'
    | 'cashbook'
    | 'shopExpense'
    | 'personalTx'
    | 'billReminder'
    | 'shoppingList'
    | 'savingsGoal'
    | 'borrowedLent';
  action: 'create' | 'update' | 'delete';
  data: any;
}
