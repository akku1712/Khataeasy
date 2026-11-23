/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  UserProfile,
  Shop,
  Customer,
  CustomerTransaction,
  Supplier,
  SupplierTransaction,
  Product,
  StockMovement,
  Bill,
  CashbookEntry,
  DailyCashSummary,
  ShopExpense,
  PersonalTransaction,
  BillReminder,
  ShoppingList,
  SavingsGoal,
  BorrowedLentRecord,
  AuditLog,
  PlanConfig,
  SyncOperation,
  AppMode,
  CatalogueItemType,
  CatalogueSuggestion,
} from '../types';
import {
  MASTER_CATEGORIES,
  MASTER_CATALOGUE_ITEMS,
  MasterCatalogueCategory,
  MasterCatalogueItem,
} from '../data/masterCatalogue';
import {
  PREVIEW_BILL_REMINDERS,
  PREVIEW_BILLS,
  PREVIEW_BORROWED_LENT,
  PREVIEW_CASHBOOK,
  PREVIEW_CUSTOMER_TXS,
  PREVIEW_CUSTOMERS,
  PREVIEW_PERSONAL_TXS,
  PREVIEW_PRODUCTS,
  PREVIEW_SAVINGS_GOALS,
  PREVIEW_SHOP,
  PREVIEW_SHOP_EXPENSES,
  PREVIEW_SHOPPING_LISTS,
  PREVIEW_SUPPLIER_TXS,
  PREVIEW_SUPPLIERS,
} from './preview/mockData';

const STORAGE_KEYS = {
  USER_PROFILE: 'khata_user_profile',
  SHOPS: 'khata_shops',
  ACTIVE_SHOP_ID: 'khata_active_shop_id',
  CUSTOMERS: 'khata_customers',
  CUSTOMER_TRANSACTIONS: 'khata_customer_txs',
  SUPPLIERS: 'khata_suppliers',
  SUPPLIER_TRANSACTIONS: 'khata_supplier_txs',
  PRODUCTS: 'khata_products',
  STOCK_MOVEMENTS: 'khata_stock_movements',
  BILLS: 'khata_bills',
  CASHBOOK_ENTRIES: 'khata_cashbook_entries',
  SHOP_EXPENSES: 'khata_shop_expenses',
  PERSONAL_TRANSACTIONS: 'khata_personal_txs',
  BILL_REMINDERS: 'khata_bill_reminders',
  SHOPPING_LISTS: 'khata_shopping_lists',
  SAVINGS_GOALS: 'khata_savings_goals',
  BORROWED_LENT: 'khata_borrowed_lent',
  AUDIT_LOGS: 'khata_audit_logs',
  SYNC_QUEUE: 'khata_sync_queue',
  PLANS: 'khata_plans_config',
  DOWNLOADED_CATEGORIES: 'khata_downloaded_categories',
  CATALOGUE_SUGGESTIONS: 'khata_catalogue_suggestions',
};

// Clean fresh local user (no dummy profile pre-populated)
export const CLEAN_GUEST_USER: UserProfile = {
  id: 'guest_local',
  name: '',
  phoneNumber: '',
  email: '',
  isGuest: true,
  isDemoMode: false,
  authProvider: 'guest',
  language: 'en',
  preferredMode: 'shop',
  usageScope: 'shop',
  hasCompletedOnboarding: false,
  activeShopId: 'shop_default',
  isShopOwner: true,
  role: 'owner',
  plan: 'free',
  hasCloudPlus: false,
  createdAt: new Date().toISOString(),
};

export const CLEAN_DEFAULT_SHOP: Shop = {
  id: 'shop_default',
  name: 'My Shop',
  ownerId: 'guest_local',
  category: 'Kirana / General Store',
  phoneNumber: '',
  address: '',
  isGstEnabled: false,
  currency: 'INR',
  createdAt: new Date().toISOString(),
};

// Backwards-compatible aliases (empty by default for production)
export const DEFAULT_USER: UserProfile = CLEAN_GUEST_USER;
export const DEFAULT_SHOPS: Shop[] = [CLEAN_DEFAULT_SHOP];
export const DEFAULT_CUSTOMERS: Customer[] = [];
export const DEFAULT_CUSTOMER_TRANSACTIONS: CustomerTransaction[] = [];
export const DEFAULT_SUPPLIERS: Supplier[] = [];
export const DEFAULT_SUPPLIER_TRANSACTIONS: SupplierTransaction[] = [];
export const DEFAULT_PRODUCTS: Product[] = [];
export const DEFAULT_BILLS: Bill[] = [];
export const DEFAULT_CASHBOOK: CashbookEntry[] = [];
export const DEFAULT_SHOP_EXPENSES: ShopExpense[] = [];
export const DEFAULT_PERSONAL_TRANSACTIONS: PersonalTransaction[] = [];
export const DEFAULT_BILL_REMINDERS: BillReminder[] = [];
export const DEFAULT_SHOPPING_LISTS: ShoppingList[] = [];
export const DEFAULT_SAVINGS_GOALS: SavingsGoal[] = [];
export const DEFAULT_BORROWED_LENT: BorrowedLentRecord[] = [];
export const DEFAULT_AUDIT_LOGS: AuditLog[] = [];

// Official Owner-Approved Subscription Tiers (₹49/mo and ₹399/yr only)
export const DEFAULT_PLANS: PlanConfig[] = [
  {
    id: 'free',
    title: 'Free Basic Plan',
    priceInRupees: 0,
    billingPeriod: 'free',
    maxCustomers: 50,
    hasInventory: false,
    hasAdvancedReports: false,
    hasAutomaticReminders: false,
    hasMultiDevice: false,
    hasGstBilling: false,
    hasAds: true,
    hasCloudPlus: false,
  },
  {
    id: 'premium_monthly',
    title: 'Premium Monthly',
    priceInRupees: 49,
    billingPeriod: 'monthly',
    maxCustomers: 999999,
    hasInventory: true,
    hasAdvancedReports: true,
    hasAutomaticReminders: true,
    hasMultiDevice: true,
    hasGstBilling: true,
    hasAds: false,
    hasCloudPlus: true,
  },
  {
    id: 'premium_yearly',
    title: 'Premium Yearly (Best Value)',
    priceInRupees: 399,
    billingPeriod: 'yearly',
    maxCustomers: 999999,
    hasInventory: true,
    hasAdvancedReports: true,
    hasAutomaticReminders: true,
    hasMultiDevice: true,
    hasGstBilling: true,
    hasAds: false,
    hasCloudPlus: true,
  },
];

function readStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
    return defaultValue;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Error writing ${key} to storage:`, err);
  }
}

/**
 * Storage Service - Single Authoritative Source of Truth
 */
export class StorageService {
  private static instance: StorageService;

  private constructor() {
    this.initDefaults();
  }

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  public initDefaults() {
    if (!localStorage.getItem(STORAGE_KEYS.USER_PROFILE)) {
      writeStorage(STORAGE_KEYS.USER_PROFILE, CLEAN_GUEST_USER);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SHOPS)) {
      writeStorage(STORAGE_KEYS.SHOPS, [CLEAN_DEFAULT_SHOP]);
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACTIVE_SHOP_ID)) {
      writeStorage(STORAGE_KEYS.ACTIVE_SHOP_ID, CLEAN_DEFAULT_SHOP.id);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) {
      writeStorage(STORAGE_KEYS.CUSTOMERS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CUSTOMER_TRANSACTIONS)) {
      writeStorage(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SUPPLIERS)) {
      writeStorage(STORAGE_KEYS.SUPPLIERS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SUPPLIER_TRANSACTIONS)) {
      writeStorage(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
      writeStorage(STORAGE_KEYS.PRODUCTS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.BILLS)) {
      writeStorage(STORAGE_KEYS.BILLS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CASHBOOK_ENTRIES)) {
      writeStorage(STORAGE_KEYS.CASHBOOK_ENTRIES, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SHOP_EXPENSES)) {
      writeStorage(STORAGE_KEYS.SHOP_EXPENSES, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PERSONAL_TRANSACTIONS)) {
      writeStorage(STORAGE_KEYS.PERSONAL_TRANSACTIONS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.BILL_REMINDERS)) {
      writeStorage(STORAGE_KEYS.BILL_REMINDERS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SHOPPING_LISTS)) {
      writeStorage(STORAGE_KEYS.SHOPPING_LISTS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SAVINGS_GOALS)) {
      writeStorage(STORAGE_KEYS.SAVINGS_GOALS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.BORROWED_LENT)) {
      writeStorage(STORAGE_KEYS.BORROWED_LENT, []);
    }
    // Always enforce canonical Free / ₹49mo / ₹399yr plan config (strip deprecated cloud_plus if present)
    const existingPlans = readStorage<PlanConfig[]>(STORAGE_KEYS.PLANS, []);
    if (existingPlans.length === 0 || existingPlans.some(p => (p.id as string) === 'cloud_plus')) {
      writeStorage(STORAGE_KEYS.PLANS, DEFAULT_PLANS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS)) {
      writeStorage(STORAGE_KEYS.AUDIT_LOGS, []);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SYNC_QUEUE)) {
      writeStorage(STORAGE_KEYS.SYNC_QUEUE, []);
    }
  }

  // --- User Profile & Mode ---
  public getUser(): UserProfile {
    return readStorage<UserProfile>(STORAGE_KEYS.USER_PROFILE, CLEAN_GUEST_USER);
  }

  public updateUser(partial: Partial<UserProfile>): UserProfile {
    const current = this.getUser();
    const updated = { ...current, ...partial, updatedAt: new Date().toISOString() };
    writeStorage(STORAGE_KEYS.USER_PROFILE, updated);
    this.addAuditLog('USER_UPDATED', 'user', updated.id, `Profile updated: ${updated.name || updated.id}`);
    return updated;
  }

  /**
   * Binds an authenticated user ID cleanly while preserving real user records
   * and stripping any temporary guest demo rows.
   */
  public bindAuthenticatedUser(uid: string, profileUpdates: Partial<UserProfile>, initialShop?: Partial<Shop>): UserProfile {
    const current = this.getUser();
    const wasDemo = Boolean(current.isDemoMode);
    if (wasDemo) {
      this.clearGuestDemoData();
    }

    const updated: UserProfile = {
      ...current,
      ...profileUpdates,
      id: uid,
      isGuest: false,
      isDemoMode: false,
      updatedAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.USER_PROFILE, updated);

    // Ensure active shop belongs to this UID cleanly
    const shops = this.getShops();
    if (initialShop && initialShop.name) {
      const existingDefault = shops.find(s => s.id === 'shop_default' && s.name === 'My Shop');
      if (existingDefault) {
        const merged: Shop = {
          ...existingDefault,
          ...initialShop,
          ownerId: uid,
          updatedAt: new Date().toISOString(),
        };
        const nextShops = shops.map(s => (s.id === 'shop_default' ? merged : s));
        writeStorage(STORAGE_KEYS.SHOPS, nextShops);
        writeStorage(STORAGE_KEYS.ACTIVE_SHOP_ID, merged.id);
        updated.activeShopId = merged.id;
        writeStorage(STORAGE_KEYS.USER_PROFILE, updated);
      } else if (!shops.some(s => s.name === initialShop.name && s.ownerId === uid)) {
        const createdShop = this.createShop(
          initialShop.name,
          initialShop.category || 'Kirana / General Store',
          initialShop.phoneNumber || updated.phoneNumber || '',
          initialShop.address || '',
          initialShop.upiId,
          initialShop.gstNumber,
          initialShop
        );
        updated.activeShopId = createdShop.id;
        writeStorage(STORAGE_KEYS.USER_PROFILE, updated);
      }
    } else {
      const migratedShops = shops.map(s =>
        s.ownerId === 'guest_local' || s.ownerId === 'user_101' ? { ...s, ownerId: uid } : s
      );
      writeStorage(STORAGE_KEYS.SHOPS, migratedShops);
    }

    return updated;
  }

  /**
   * Signs out user session while preserving local SQLite/offline business records intact.
   */
  public logoutPreserveLocalData(): UserProfile {
    const current = this.getUser();
    const guestProfile: UserProfile = {
      ...current,
      id: 'guest_local',
      isGuest: true,
      authProvider: 'guest',
      activeSessionId: undefined,
      plan: 'free',
      hasCloudPlus: false,
      updatedAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.USER_PROFILE, guestProfile);
    this.addAuditLog('USER_LOGOUT', 'user', current.id, 'User signed out; local records preserved.');
    return guestProfile;
  }

  public setMode(mode: AppMode): UserProfile {
    return this.updateUser({ preferredMode: mode });
  }

  // --- Shops ---
  public getActiveShop(): Shop {
    const shops = readStorage<Shop[]>(STORAGE_KEYS.SHOPS, [CLEAN_DEFAULT_SHOP]);
    const activeId = readStorage<string>(STORAGE_KEYS.ACTIVE_SHOP_ID, CLEAN_DEFAULT_SHOP.id);
    return shops.find(s => s.id === activeId) || shops[0] || CLEAN_DEFAULT_SHOP;
  }

  public getShops(): Shop[] {
    return readStorage<Shop[]>(STORAGE_KEYS.SHOPS, [CLEAN_DEFAULT_SHOP]);
  }

  public createShop(
    name: string,
    category: string,
    phoneNumber: string,
    address: string,
    upiId?: string,
    gstNumber?: string,
    extra?: Partial<Shop>
  ): Shop {
    const shops = this.getShops();
    const user = this.getUser();
    const newShop: Shop = {
      ...extra,
      id: `shop_${Date.now()}`,
      name,
      ownerId: user.id,
      category,
      phoneNumber,
      address,
      upiId,
      gstNumber,
      isGstEnabled: !!gstNumber,
      currency: 'INR',
      createdAt: new Date().toISOString(),
    };
    shops.push(newShop);
    writeStorage(STORAGE_KEYS.SHOPS, shops);
    writeStorage(STORAGE_KEYS.ACTIVE_SHOP_ID, newShop.id);
    this.updateUser({ activeShopId: newShop.id });
    this.addAuditLog('SHOP_CREATED', 'user', newShop.id, `Created shop: ${name}`);
    return newShop;
  }

  // --- Customers ---
  public getCustomers(shopId?: string): Customer[] {
    const targetShopId = shopId || this.getActiveShop().id;
    const all = readStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    return all.filter(c => c.shopId === targetShopId);
  }

  public getCustomerById(id: string): Customer | undefined {
    const all = readStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    return all.find(c => c.id === id);
  }

  public addCustomer(
    name: string,
    phoneNumber: string,
    address?: string,
    openingBalancePaise: number = 0,
    dueDate?: string
  ): Customer {
    const shop = this.getActiveShop();
    const user = this.getUser();
    const plan = this.getPlanConfig(user.plan);
    const existing = this.getCustomers(shop.id);

    if (existing.length >= plan.maxCustomers && user.plan === 'free') {
      throw new Error(`Free plan limit reached (${plan.maxCustomers} customers). Please upgrade to Premium.`);
    }

    const newCustomer: Customer = {
      id: `cust_${Date.now()}`,
      shopId: shop.id,
      name,
      phoneNumber,
      address,
      openingBalancePaise,
      currentBalancePaise: openingBalancePaise,
      dueDate,
      isOverdue: dueDate ? new Date(dueDate) < new Date() : false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const all = readStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    all.push(newCustomer);
    writeStorage(STORAGE_KEYS.CUSTOMERS, all);
    this.queueSync('customer', 'create', newCustomer);
    this.addAuditLog('CUSTOMER_CREATED', 'customer', newCustomer.id, `Added customer: ${name}`);
    return newCustomer;
  }

  // --- Customer Transactions ---
  public getCustomerTransactions(customerId?: string): CustomerTransaction[] {
    const all = readStorage<CustomerTransaction[]>(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, DEFAULT_CUSTOMER_TRANSACTIONS);
    if (customerId) {
      return all.filter(t => t.customerId === customerId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
    const shop = this.getActiveShop();
    return all.filter(t => t.shopId === shop.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public addCustomerTransaction(
    customerId: string,
    type: 'UDHAAR' | 'JAMA',
    amountPaise: number,
    date: string,
    description?: string,
    paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'OTHER' = 'CASH'
  ): CustomerTransaction {
    const shop = this.getActiveShop();
    const user = this.getUser();
    const customer = this.getCustomerById(customerId);
    if (!customer) throw new Error('Customer not found');

    const delta = type === 'UDHAAR' ? amountPaise : -amountPaise;
    const newBalancePaise = customer.currentBalancePaise + delta;

    const newTx: CustomerTransaction = {
      id: `ctx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      customerId,
      shopId: shop.id,
      type,
      amountPaise,
      date,
      description: description ? description.slice(0, 80) : undefined,
      paymentMode,
      createdBy: user.id,
      balanceAfterPaise: newBalancePaise,
      syncStatus: 'synced',
      createdAt: new Date().toISOString(),
    };

    // Update customer balance
    const allCustomers = readStorage<Customer[]>(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    const custIndex = allCustomers.findIndex(c => c.id === customerId);
    if (custIndex !== -1) {
      allCustomers[custIndex].currentBalancePaise = newBalancePaise;
      allCustomers[custIndex].updatedAt = new Date().toISOString();
      writeStorage(STORAGE_KEYS.CUSTOMERS, allCustomers);
    }

    // Save transaction
    const allTxs = readStorage<CustomerTransaction[]>(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, DEFAULT_CUSTOMER_TRANSACTIONS);
    allTxs.unshift(newTx);
    writeStorage(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, allTxs);

    // If JAMA and Cash, automatically record in Cashbook
    if (type === 'JAMA' && paymentMode === 'CASH') {
      this.addCashbookEntry('CASH_IN', 'CUSTOMER_JAMA', amountPaise, `Customer Jama: ${customer.name}`, newTx.id);
    }

    this.queueSync('customerTransaction', 'create', newTx);
    this.addAuditLog(
      type === 'UDHAAR' ? 'UDHAAR_GIVEN' : 'JAMA_RECEIVED',
      'customer',
      customerId,
      `${type} of ₹${(amountPaise / 100).toFixed(2)} for ${customer.name}`
    );
    return newTx;
  }

  // --- Suppliers ---
  public getSuppliers(shopId?: string): Supplier[] {
    const targetShopId = shopId || this.getActiveShop().id;
    const all = readStorage<Supplier[]>(STORAGE_KEYS.SUPPLIERS, DEFAULT_SUPPLIERS);
    return all.filter(s => s.shopId === targetShopId);
  }

  public getSupplierById(id: string): Supplier | undefined {
    const all = readStorage<Supplier[]>(STORAGE_KEYS.SUPPLIERS, DEFAULT_SUPPLIERS);
    return all.find(s => s.id === id);
  }

  public addSupplier(name: string, phoneNumber: string, address?: string, category?: string, openingBalancePaise: number = 0): Supplier {
    const shop = this.getActiveShop();
    const newSupplier: Supplier = {
      id: `sup_${Date.now()}`,
      shopId: shop.id,
      name,
      phoneNumber,
      address,
      category,
      openingBalancePaise,
      currentBalancePaise: openingBalancePaise,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const all = readStorage<Supplier[]>(STORAGE_KEYS.SUPPLIERS, DEFAULT_SUPPLIERS);
    all.push(newSupplier);
    writeStorage(STORAGE_KEYS.SUPPLIERS, all);
    this.queueSync('supplier', 'create', newSupplier);
    this.addAuditLog('SUPPLIER_CREATED', 'supplier', newSupplier.id, `Added supplier: ${name}`);
    return newSupplier;
  }

  public getSupplierTransactions(supplierId?: string): SupplierTransaction[] {
    const all = readStorage<SupplierTransaction[]>(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, DEFAULT_SUPPLIER_TRANSACTIONS);
    if (supplierId) {
      return all.filter(t => t.supplierId === supplierId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
    const shop = this.getActiveShop();
    return all.filter(t => t.shopId === shop.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public addSupplierTransaction(
    supplierId: string,
    type: 'PURCHASE' | 'PAYMENT',
    amountPaise: number,
    date: string,
    description?: string,
    billNumber?: string,
    paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' = 'CASH'
  ): SupplierTransaction {
    const shop = this.getActiveShop();
    const user = this.getUser();
    const supplier = this.getSupplierById(supplierId);
    if (!supplier) throw new Error('Supplier not found');

    const delta = type === 'PURCHASE' ? amountPaise : -amountPaise;
    const newBalancePaise = supplier.currentBalancePaise + delta;

    const newTx: SupplierTransaction = {
      id: `stx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      supplierId,
      shopId: shop.id,
      type,
      amountPaise,
      date,
      description: description ? description.slice(0, 80) : undefined,
      billNumber,
      paymentMode,
      createdBy: user.id,
      balanceAfterPaise: newBalancePaise,
      syncStatus: 'synced',
      createdAt: new Date().toISOString(),
    };

    const allSuppliers = readStorage<Supplier[]>(STORAGE_KEYS.SUPPLIERS, DEFAULT_SUPPLIERS);
    const supIndex = allSuppliers.findIndex(s => s.id === supplierId);
    if (supIndex !== -1) {
      allSuppliers[supIndex].currentBalancePaise = newBalancePaise;
      allSuppliers[supIndex].updatedAt = new Date().toISOString();
      writeStorage(STORAGE_KEYS.SUPPLIERS, allSuppliers);
    }

    const allTxs = readStorage<SupplierTransaction[]>(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, DEFAULT_SUPPLIER_TRANSACTIONS);
    allTxs.unshift(newTx);
    writeStorage(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, allTxs);

    // If PAYMENT in Cash, record in cashbook
    if (type === 'PAYMENT' && paymentMode === 'CASH') {
      this.addCashbookEntry('CASH_OUT', 'SUPPLIER_PAYMENT', amountPaise, `Supplier Payment: ${supplier.name}`, newTx.id);
    }

    this.queueSync('supplierTransaction', 'create', newTx);
    this.addAuditLog(
      type === 'PURCHASE' ? 'SUPPLIER_PURCHASE' : 'SUPPLIER_PAYMENT',
      'supplier',
      supplierId,
      `${type} of ₹${(amountPaise / 100).toFixed(2)} with ${supplier.name}`
    );
    return newTx;
  }

  // --- Inventory & Stock ---
  public getProducts(shopId?: string): Product[] {
    const targetShopId = shopId || this.getActiveShop().id;
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    return all.filter(p => p.shopId === targetShopId);
  }

  public getProductById(id: string): Product | undefined {
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    return all.find(p => p.id === id);
  }

  public addProduct(product: Omit<Product, 'id' | 'updatedAt' | 'shopId'>): Product {
    const shop = this.getActiveShop();
    const newProd: Product = {
      ...product,
      id: `prod_${Date.now()}`,
      shopId: shop.id,
      updatedAt: new Date().toISOString(),
    };
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    all.push(newProd);
    writeStorage(STORAGE_KEYS.PRODUCTS, all);

    if (newProd.itemType !== 'SERVICE' && newProd.isStockTracked !== false && newProd.availableQuantity > 0) {
      this.recordStockMovement(newProd.id, newProd.name, 'IN', newProd.availableQuantity, newProd.availableQuantity, 'Initial stock setup');
    }
    this.queueSync('product', 'create', newProd);
    return newProd;
  }

  public updateProduct(id: string, updates: Partial<Product>): Product {
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    const index = all.findIndex(p => p.id === id);
    if (index === -1) throw new Error('Product not found');
    const updated: Product = {
      ...all[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    all[index] = updated;
    writeStorage(STORAGE_KEYS.PRODUCTS, all);
    this.queueSync('product', 'update', updated);
    return updated;
  }

  public deleteProduct(id: string): void {
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    const updated = all.filter(p => p.id !== id);
    writeStorage(STORAGE_KEYS.PRODUCTS, updated);
    this.queueSync('product', 'delete', { id });
  }

  public adjustProductStock(
    productId: string,
    action: 'ADD' | 'REDUCE' | 'SET',
    quantity: number,
    reason?: string
  ): Product {
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    const prod = all.find(p => p.id === productId);
    if (!prod) throw new Error('Product not found');

    if (prod.itemType === 'SERVICE' || prod.isStockTracked === false) {
      // Services and untracked items do not track quantity
      return prod;
    }

    const currentQty = prod.availableQuantity || 0;
    let newQty: number;
    let change: number;
    let moveType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'SET';

    if (action === 'ADD') {
      change = Math.abs(quantity);
      newQty = currentQty + change;
      moveType = 'IN';
    } else if (action === 'REDUCE') {
      change = -Math.abs(quantity);
      newQty = Math.max(0, currentQty - Math.abs(quantity));
      moveType = 'OUT';
    } else {
      // SET current count
      newQty = Math.max(0, quantity);
      change = newQty - currentQty;
      moveType = 'SET';
    }

    prod.availableQuantity = newQty;
    prod.updatedAt = new Date().toISOString();
    writeStorage(STORAGE_KEYS.PRODUCTS, all);

    this.recordStockMovement(
      prod.id,
      prod.name,
      moveType,
      change,
      newQty,
      reason || `Stock manual adjustment (${action})`
    );
    this.queueSync('product', 'update', prod);
    return prod;
  }

  public updateProductStock(
    productId: string,
    quantityChange: number,
    type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'DAMAGE' | 'SET',
    reason?: string,
    referenceId?: string
  ): Product {
    const all = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    const prod = all.find(p => p.id === productId);
    if (!prod) throw new Error('Product not found');

    // Skip quantity deduction for services or untracked products
    if (prod.itemType === 'SERVICE' || prod.isStockTracked === false) {
      return prod;
    }

    const effectiveChange = type === 'OUT' || type === 'DAMAGE' ? -Math.abs(quantityChange) : Math.abs(quantityChange);
    const newQty = Math.max(0, prod.availableQuantity + effectiveChange);
    prod.availableQuantity = newQty;
    prod.updatedAt = new Date().toISOString();
    writeStorage(STORAGE_KEYS.PRODUCTS, all);

    this.recordStockMovement(prod.id, prod.name, type, effectiveChange, newQty, reason, referenceId);
    return prod;
  }

  // --- Master Catalogue Offline Management ---
  public getDownloadedCategories(): string[] {
    return readStorage<string[]>(STORAGE_KEYS.DOWNLOADED_CATEGORIES, ['kirana']);
  }

  public downloadCategory(categoryId: string): void {
    const downloaded = this.getDownloadedCategories();
    if (!downloaded.includes(categoryId)) {
      downloaded.push(categoryId);
      writeStorage(STORAGE_KEYS.DOWNLOADED_CATEGORIES, downloaded);
      this.addAuditLog('CATALOGUE_DOWNLOADED', 'inventory', categoryId, `Downloaded category ${categoryId}`);
    }
  }

  public removeDownloadedCategory(categoryId: string): void {
    const downloaded = this.getDownloadedCategories().filter(c => c !== categoryId);
    writeStorage(STORAGE_KEYS.DOWNLOADED_CATEGORIES, downloaded);
  }

  public getAllMasterCategories(): MasterCatalogueCategory[] {
    return MASTER_CATEGORIES;
  }

  public getMasterItems(categoryId?: string, search?: string): MasterCatalogueItem[] {
    let items = MASTER_CATALOGUE_ITEMS;
    if (categoryId && categoryId !== 'all') {
      items = items.filter(i => i.categoryId === categoryId);
    }
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      items = items.filter(
        i =>
          i.name.toLowerCase().includes(q) ||
          i.categoryName.toLowerCase().includes(q) ||
          (i.brand && i.brand.toLowerCase().includes(q)) ||
          i.searchKeywords.some(k => k.toLowerCase().includes(q))
      );
    }
    return items;
  }

  public adoptMasterItem(
    masterItemId: string,
    customPricePaise?: number,
    isStockTracked?: boolean,
    initialStock?: number
  ): Product {
    const master = MASTER_CATALOGUE_ITEMS.find(i => i.id === masterItemId);
    if (!master) throw new Error('Master catalogue item not found');

    const shop = this.getActiveShop();
    const existing = this.getProducts(shop.id).find(p => p.masterItemId === masterItemId || p.name === master.name);
    if (existing) {
      return existing; // already adopted
    }

    const isTracked = isStockTracked !== undefined ? isStockTracked : master.isTrackedByDefault;
    const pricePaise = customPricePaise !== undefined ? customPricePaise : (master.referencePricePaise || 0);

    const newProd = this.addProduct({
      name: master.name,
      sku: `${master.categoryId.toUpperCase().slice(0, 4)}-${Date.now().toString().slice(-4)}`,
      category: master.categoryName,
      itemType: master.itemType,
      unit: (master.defaultUnit as any) || 'pcs',
      purchasePricePaise: Math.round(pricePaise * 0.8), // default 20% margin
      sellingPricePaise: pricePaise,
      availableQuantity: isTracked ? (initialStock || 0) : 0,
      isStockTracked: isTracked,
      lowStockThreshold: 5,
      masterItemId: master.id,
      brand: master.brand,
      isActive: true,
    });

    return newProd;
  }

  public suggestMasterItem(
    name: string,
    category: string,
    itemType: CatalogueItemType,
    unit: string
  ): CatalogueSuggestion {
    const shop = this.getActiveShop();
    const suggestion: CatalogueSuggestion = {
      id: `sug_${Date.now()}`,
      shopId: shop.id,
      name,
      category,
      itemType,
      unit,
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<CatalogueSuggestion[]>(STORAGE_KEYS.CATALOGUE_SUGGESTIONS, []);
    all.unshift(suggestion);
    writeStorage(STORAGE_KEYS.CATALOGUE_SUGGESTIONS, all);
    return suggestion;
  }

  public getSuggestions(): CatalogueSuggestion[] {
    const shop = this.getActiveShop();
    const all = readStorage<CatalogueSuggestion[]>(STORAGE_KEYS.CATALOGUE_SUGGESTIONS, []);
    return all.filter(s => s.shopId === shop.id);
  }

  public recordStockMovement(
    productId: string,
    productName: string,
    type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'DAMAGE' | 'SET',
    quantityChange: number,
    quantityAfter: number,
    reason?: string,
    referenceId?: string
  ): StockMovement {
    const shop = this.getActiveShop();
    const movement: StockMovement = {
      id: `sm_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      productId,
      productName,
      shopId: shop.id,
      type,
      quantityChange,
      quantityAfter,
      reason,
      referenceId,
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<StockMovement[]>(STORAGE_KEYS.STOCK_MOVEMENTS, []);
    all.unshift(movement);
    writeStorage(STORAGE_KEYS.STOCK_MOVEMENTS, all);
    return movement;
  }

  public getStockMovements(productId?: string): StockMovement[] {
    const all = readStorage<StockMovement[]>(STORAGE_KEYS.STOCK_MOVEMENTS, []);
    const shop = this.getActiveShop();
    if (productId) {
      return all.filter(m => m.productId === productId && m.shopId === shop.id);
    }
    return all.filter(m => m.shopId === shop.id);
  }

  // --- Billing / POS ---
  public getBills(shopId?: string): Bill[] {
    const targetShopId = shopId || this.getActiveShop().id;
    const all = readStorage<Bill[]>(STORAGE_KEYS.BILLS, DEFAULT_BILLS);
    return all.filter(b => b.shopId === targetShopId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public addBill(billData: Omit<Bill, 'id' | 'billNumber' | 'createdAt' | 'shopId'>): Bill {
    const shop = this.getActiveShop();
    const existingBills = this.getBills(shop.id);
    const nextNum = existingBills.length + 1;
    const billNumber = `INV-${new Date().getFullYear()}-${nextNum.toString().padStart(4, '0')}`;

    const newBill: Bill = {
      ...billData,
      id: `bill_${Date.now()}`,
      billNumber,
      shopId: shop.id,
      createdAt: new Date().toISOString(),
    };

    // 1. Deduct sold quantities from inventory exactly once
    newBill.items.forEach(item => {
      if (item.productId) {
        try {
          this.updateProductStock(item.productId, item.quantity, 'OUT', `Sold in Bill ${billNumber}`, newBill.id);
        } catch (e) {
          console.warn(`Could not deduct stock for product ${item.productId}:`, e);
        }
      }
    });

    // 2. If Udhaar payment and customer selected, record Udhaar transaction against customer
    if (newBill.paymentMethod === 'UDHAAR' && newBill.customerId) {
      this.addCustomerTransaction(
        newBill.customerId,
        'UDHAAR',
        newBill.finalAmountPaise,
        newBill.date,
        `Credit Bill ${billNumber}`
      );
    }

    // 3. If Cash payment, record in Cashbook
    if (newBill.paymentMethod === 'CASH') {
      this.addCashbookEntry('CASH_IN', 'CASH_SALE', newBill.finalAmountPaise, `Cash Sale: ${billNumber}`, newBill.id);
    } else if (newBill.paymentMethod === 'SPLIT' && newBill.splitDetails?.cashPaise) {
      this.addCashbookEntry('CASH_IN', 'CASH_SALE', newBill.splitDetails.cashPaise, `Split Cash Sale: ${billNumber}`, newBill.id);
    }

    const allBills = readStorage<Bill[]>(STORAGE_KEYS.BILLS, DEFAULT_BILLS);
    allBills.unshift(newBill);
    writeStorage(STORAGE_KEYS.BILLS, allBills);

    this.queueSync('bill', 'create', newBill);
    this.addAuditLog('BILL_CREATED', 'billing', newBill.id, `Created bill ${billNumber} for ₹${(newBill.finalAmountPaise / 100).toFixed(2)}`);
    return newBill;
  }

  public cancelBill(billId: string, reason: string): Bill {
    const allBills = readStorage<Bill[]>(STORAGE_KEYS.BILLS, DEFAULT_BILLS);
    const bill = allBills.find(b => b.id === billId);
    if (!bill) throw new Error('Bill not found');
    if (bill.status === 'CANCELLED') throw new Error('Bill is already cancelled');

    bill.status = 'CANCELLED';
    bill.cancellationReason = reason;
    bill.cancelledAt = new Date().toISOString();

    // 1. Restore product inventory
    bill.items.forEach(item => {
      if (item.productId) {
        try {
          this.updateProductStock(item.productId, item.quantity, 'IN', `Cancelled Bill ${bill.billNumber}: ${reason}`, bill.id);
        } catch (e) {
          console.warn(`Could not restore stock for product ${item.productId}:`, e);
        }
      }
    });

    // 2. If it was Udhaar, reverse the customer balance by adding offsetting JAMA entry
    if (bill.paymentMethod === 'UDHAAR' && bill.customerId) {
      this.addCustomerTransaction(
        bill.customerId,
        'JAMA',
        bill.finalAmountPaise,
        new Date().toISOString().slice(0, 10),
        `Reversal for Cancelled Bill ${bill.billNumber}`,
        'OTHER'
      );
    }

    // 3. If it was Cash, reverse from Cashbook
    if (bill.paymentMethod === 'CASH') {
      this.addCashbookEntry('CASH_OUT', 'OTHER_OUT', bill.finalAmountPaise, `Reversal for Cancelled Bill ${bill.billNumber}`, bill.id);
    } else if (bill.paymentMethod === 'SPLIT' && bill.splitDetails?.cashPaise) {
      this.addCashbookEntry('CASH_OUT', 'OTHER_OUT', bill.splitDetails.cashPaise, `Reversal for Cancelled Bill ${bill.billNumber}`, bill.id);
    }

    writeStorage(STORAGE_KEYS.BILLS, allBills);
    this.queueSync('bill', 'update', bill);
    this.addAuditLog('BILL_CANCELLED', 'billing', bill.id, `Cancelled bill ${bill.billNumber}. Reason: ${reason}`);
    return bill;
  }

  // --- Daily Cashbook ---
  public getCashbookEntries(date?: string, shopId?: string): CashbookEntry[] {
    const targetShopId = shopId || this.getActiveShop().id;
    const all = readStorage<CashbookEntry[]>(STORAGE_KEYS.CASHBOOK_ENTRIES, DEFAULT_CASHBOOK);
    const shopEntries = all.filter(e => e.shopId === targetShopId);
    if (date) {
      return shopEntries.filter(e => e.date === date).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return shopEntries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public addCashbookEntry(
    entryOrType: ('CASH_IN' | 'CASH_OUT') | Omit<CashbookEntry, 'id' | 'createdAt'>,
    category?: CashbookEntry['category'],
    amountPaise?: number,
    description?: string,
    referenceId?: string,
    date?: string
  ): CashbookEntry {
    const shop = this.getActiveShop();
    let entry: CashbookEntry;
    if (typeof entryOrType === 'object') {
      entry = {
        ...entryOrType,
        id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        shopId: entryOrType.shopId || shop.id,
        createdAt: new Date().toISOString(),
      };
    } else {
      entry = {
        id: `cb_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        shopId: shop.id,
        date: date || new Date().toISOString().slice(0, 10),
        type: entryOrType,
        category: category!,
        amountPaise: amountPaise!,
        description: description || '',
        referenceId,
        createdAt: new Date().toISOString(),
      };
    }

    const all = readStorage<CashbookEntry[]>(STORAGE_KEYS.CASHBOOK_ENTRIES, DEFAULT_CASHBOOK);
    all.unshift(entry);
    writeStorage(STORAGE_KEYS.CASHBOOK_ENTRIES, all);
    this.queueSync('cashbook', 'create', entry);
    return entry;
  }

  // --- Shop Expenses ---
  public getShopExpenses(shopId?: string): ShopExpense[] {
    const targetShopId = shopId || this.getActiveShop().id;
    const all = readStorage<ShopExpense[]>(STORAGE_KEYS.SHOP_EXPENSES, DEFAULT_SHOP_EXPENSES);
    return all.filter(e => e.shopId === targetShopId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public addShopExpense(expense: Omit<ShopExpense, 'id' | 'createdAt' | 'shopId'>): ShopExpense {
    const shop = this.getActiveShop();
    const newExp: ShopExpense = {
      ...expense,
      id: `sexp_${Date.now()}`,
      shopId: shop.id,
      createdAt: new Date().toISOString(),
    };

    const all = readStorage<ShopExpense[]>(STORAGE_KEYS.SHOP_EXPENSES, DEFAULT_SHOP_EXPENSES);
    all.unshift(newExp);
    writeStorage(STORAGE_KEYS.SHOP_EXPENSES, all);

    // If paid by cash, record in cashbook
    if (newExp.paymentMethod === 'CASH') {
      this.addCashbookEntry('CASH_OUT', 'SHOP_EXPENSE', newExp.amountPaise, `Shop Expense: ${newExp.category} - ${newExp.description || ''}`, newExp.id, newExp.date);
    }

    this.queueSync('shopExpense', 'create', newExp);
    this.addAuditLog('EXPENSE_ADDED', 'shopExpense', newExp.id, `Recorded ${newExp.category} expense ₹${(newExp.amountPaise / 100).toFixed(2)}`);
    return newExp;
  }

  // --- Personal Mode Storage ---
  public getPersonalTransactions(userId?: string): PersonalTransaction[] {
    const targetUserId = userId || this.getUser().id;
    const all = readStorage<PersonalTransaction[]>(STORAGE_KEYS.PERSONAL_TRANSACTIONS, DEFAULT_PERSONAL_TRANSACTIONS);
    return all.filter(t => t.userId === targetUserId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public addPersonalTransaction(tx: Omit<PersonalTransaction, 'id' | 'createdAt' | 'userId'>): PersonalTransaction {
    const user = this.getUser();
    const newTx: PersonalTransaction = {
      ...tx,
      id: `ptx_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      userId: user.id,
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<PersonalTransaction[]>(STORAGE_KEYS.PERSONAL_TRANSACTIONS, DEFAULT_PERSONAL_TRANSACTIONS);
    all.unshift(newTx);
    writeStorage(STORAGE_KEYS.PERSONAL_TRANSACTIONS, all);
    this.queueSync('personalTx', 'create', newTx);
    return newTx;
  }

  public getBillReminders(userId?: string): BillReminder[] {
    const targetUserId = userId || this.getUser().id;
    const all = readStorage<BillReminder[]>(STORAGE_KEYS.BILL_REMINDERS, DEFAULT_BILL_REMINDERS);
    return all.filter(r => r.userId === targetUserId).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }

  public addBillReminder(reminder: Omit<BillReminder, 'id' | 'createdAt' | 'userId' | 'isPaid'>): BillReminder {
    const user = this.getUser();
    const newRem: BillReminder = {
      ...reminder,
      id: `rem_${Date.now()}`,
      userId: user.id,
      isPaid: false,
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<BillReminder[]>(STORAGE_KEYS.BILL_REMINDERS, DEFAULT_BILL_REMINDERS);
    all.unshift(newRem);
    writeStorage(STORAGE_KEYS.BILL_REMINDERS, all);
    this.queueSync('billReminder', 'create', newRem);
    return newRem;
  }

  public toggleBillReminderPaid(reminderId: string): BillReminder {
    const all = readStorage<BillReminder[]>(STORAGE_KEYS.BILL_REMINDERS, DEFAULT_BILL_REMINDERS);
    const rem = all.find(r => r.id === reminderId);
    if (!rem) throw new Error('Reminder not found');
    rem.isPaid = !rem.isPaid;
    rem.paidDate = rem.isPaid ? new Date().toISOString().slice(0, 10) : undefined;
    writeStorage(STORAGE_KEYS.BILL_REMINDERS, all);
    return rem;
  }

  public getShoppingLists(userId?: string): ShoppingList[] {
    const targetUserId = userId || this.getUser().id;
    const all = readStorage<ShoppingList[]>(STORAGE_KEYS.SHOPPING_LISTS, DEFAULT_SHOPPING_LISTS);
    return all.filter(l => l.userId === targetUserId);
  }

  public addShoppingList(title: string, type: ShoppingList['type']): ShoppingList {
    const user = this.getUser();
    const newList: ShoppingList = {
      id: `list_${Date.now()}`,
      userId: user.id,
      title,
      type,
      items: [],
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<ShoppingList[]>(STORAGE_KEYS.SHOPPING_LISTS, DEFAULT_SHOPPING_LISTS);
    all.push(newList);
    writeStorage(STORAGE_KEYS.SHOPPING_LISTS, all);
    return newList;
  }

  public toggleShoppingItem(listId: string, itemId: string): void {
    const all = readStorage<ShoppingList[]>(STORAGE_KEYS.SHOPPING_LISTS, DEFAULT_SHOPPING_LISTS);
    const list = all.find(l => l.id === listId);
    if (list) {
      const item = list.items.find(i => i.id === itemId);
      if (item) {
        item.isCompleted = !item.isCompleted;
        writeStorage(STORAGE_KEYS.SHOPPING_LISTS, all);
      }
    }
  }

  public addShoppingItem(listId: string, text: string, quantity?: string): void {
    const all = readStorage<ShoppingList[]>(STORAGE_KEYS.SHOPPING_LISTS, DEFAULT_SHOPPING_LISTS);
    const list = all.find(l => l.id === listId);
    if (list) {
      list.items.push({
        id: `item_${Date.now()}`,
        text: text.trim(),
        quantity: quantity?.trim() || undefined,
        isCompleted: false,
      });
      writeStorage(STORAGE_KEYS.SHOPPING_LISTS, all);
    }
  }

  public getSavingsGoals(userId?: string): SavingsGoal[] {
    const targetUserId = userId || this.getUser().id;
    const all = readStorage<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS, DEFAULT_SAVINGS_GOALS);
    return all.filter(g => g.userId === targetUserId);
  }

  public addSavingsGoal(goal: Omit<SavingsGoal, 'id' | 'createdAt' | 'userId'>): SavingsGoal {
    const user = this.getUser();
    const newGoal: SavingsGoal = {
      ...goal,
      id: `goal_${Date.now()}`,
      userId: user.id,
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS, DEFAULT_SAVINGS_GOALS);
    all.push(newGoal);
    writeStorage(STORAGE_KEYS.SAVINGS_GOALS, all);
    return newGoal;
  }

  public updateSavingsGoalProgress(goalId: string, additionalSavedPaise: number): SavingsGoal {
    const all = readStorage<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS, DEFAULT_SAVINGS_GOALS);
    const goal = all.find(g => g.id === goalId);
    if (!goal) throw new Error('Goal not found');
    goal.currentSavedPaise = Math.max(0, goal.currentSavedPaise + additionalSavedPaise);
    writeStorage(STORAGE_KEYS.SAVINGS_GOALS, all);
    return goal;
  }

  public getBorrowedLentRecords(userId?: string): BorrowedLentRecord[] {
    const targetUserId = userId || this.getUser().id;
    const all = readStorage<BorrowedLentRecord[]>(STORAGE_KEYS.BORROWED_LENT, DEFAULT_BORROWED_LENT);
    return all.filter(r => r.userId === targetUserId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  public addBorrowedLentRecord(record: Omit<BorrowedLentRecord, 'id' | 'createdAt' | 'userId' | 'repaidPaise' | 'isSettled'>): BorrowedLentRecord {
    const user = this.getUser();
    const newRecord: BorrowedLentRecord = {
      ...record,
      id: `bl_${Date.now()}`,
      userId: user.id,
      repaidPaise: 0,
      isSettled: false,
      createdAt: new Date().toISOString(),
    };
    const all = readStorage<BorrowedLentRecord[]>(STORAGE_KEYS.BORROWED_LENT, DEFAULT_BORROWED_LENT);
    all.unshift(newRecord);
    writeStorage(STORAGE_KEYS.BORROWED_LENT, all);
    return newRecord;
  }

  public recordBorrowedLentRepayment(id: string, amountPaise: number): BorrowedLentRecord {
    const all = readStorage<BorrowedLentRecord[]>(STORAGE_KEYS.BORROWED_LENT, DEFAULT_BORROWED_LENT);
    const record = all.find(r => r.id === id);
    if (!record) throw new Error('Record not found');

    const newRepaid = Math.min(record.amountPaise, record.repaidPaise + amountPaise);
    record.repaidPaise = newRepaid;
    record.isSettled = newRepaid >= record.amountPaise;
    writeStorage(STORAGE_KEYS.BORROWED_LENT, all);
    return record;
  }

  // --- Daily Cash Summaries ---
  public getDailyCashSummaries(): DailyCashSummary[] {
    return readStorage<DailyCashSummary[]>('khata_daily_cash_summaries', []);
  }

  public saveDailyCashSummary(summary: DailyCashSummary): void {
    const all = this.getDailyCashSummaries();
    const idx = all.findIndex(s => s.date === summary.date);
    if (idx >= 0) {
      all[idx] = summary;
    } else {
      all.unshift(summary);
    }
    writeStorage('khata_daily_cash_summaries', all);
  }

  // --- Deletion & Creation Aliases ---
  public deletePersonalTransaction(id: string): void {
    const all = readStorage<PersonalTransaction[]>(STORAGE_KEYS.PERSONAL_TRANSACTIONS, DEFAULT_PERSONAL_TRANSACTIONS);
    writeStorage(STORAGE_KEYS.PERSONAL_TRANSACTIONS, all.filter(t => t.id !== id));
  }

  public deleteBillReminder(id: string): void {
    const all = readStorage<BillReminder[]>(STORAGE_KEYS.BILL_REMINDERS, DEFAULT_BILL_REMINDERS);
    writeStorage(STORAGE_KEYS.BILL_REMINDERS, all.filter(r => r.id !== id));
  }

  public createShoppingList(title: string, category: any): ShoppingList {
    return this.addShoppingList(title, category);
  }

  public addShoppingListItem(listId: string, item: any): void {
    this.addShoppingItem(listId, item.name || item.text || '', item.quantity);
  }

  public toggleShoppingListItem(listId: string, itemId: string): void {
    this.toggleShoppingItem(listId, itemId);
  }

  public deleteShoppingListItem(listId: string, itemId: string): void {
    const all = readStorage<ShoppingList[]>(STORAGE_KEYS.SHOPPING_LISTS, DEFAULT_SHOPPING_LISTS);
    const list = all.find(l => l.id === listId);
    if (list) {
      list.items = list.items.filter(i => i.id !== itemId);
      writeStorage(STORAGE_KEYS.SHOPPING_LISTS, all);
    }
  }

  public deleteShoppingList(listId: string): void {
    const all = readStorage<ShoppingList[]>(STORAGE_KEYS.SHOPPING_LISTS, DEFAULT_SHOPPING_LISTS);
    writeStorage(STORAGE_KEYS.SHOPPING_LISTS, all.filter(l => l.id !== listId));
  }

  public createSavingsGoal(goal: any): SavingsGoal {
    return this.addSavingsGoal(goal);
  }

  public deleteSavingsGoal(id: string): void {
    const all = readStorage<SavingsGoal[]>(STORAGE_KEYS.SAVINGS_GOALS, DEFAULT_SAVINGS_GOALS);
    writeStorage(STORAGE_KEYS.SAVINGS_GOALS, all.filter(g => g.id !== id));
  }

  public deleteBorrowedLentRecord(id: string): void {
    const all = readStorage<BorrowedLentRecord[]>(STORAGE_KEYS.BORROWED_LENT, DEFAULT_BORROWED_LENT);
    writeStorage(STORAGE_KEYS.BORROWED_LENT, all.filter(r => r.id !== id));
  }

  // --- Plans & Config ---
  public getPlans(): PlanConfig[] {
    return readStorage<PlanConfig[]>(STORAGE_KEYS.PLANS, DEFAULT_PLANS);
  }

  public getPlanConfig(planId: string): PlanConfig {
    const plans = this.getPlans();
    return plans.find(p => p.id === planId) || plans[0];
  }

  public updatePlanPrice(planId: string, newPriceRupees: number): void {
    const plans = this.getPlans();
    const p = plans.find(x => x.id === planId);
    if (p) {
      p.priceInRupees = newPriceRupees;
      writeStorage(STORAGE_KEYS.PLANS, plans);
      this.addAuditLog('PLAN_PRICE_UPDATED', 'plan', planId, `Updated ${p.title} price to ₹${newPriceRupees}`);
    }
  }

  // --- Sync & Audit ---
  public getSyncQueue(): SyncOperation[] {
    return readStorage<SyncOperation[]>(STORAGE_KEYS.SYNC_QUEUE, []);
  }

  private queueSync(entity: SyncOperation['entity'], action: SyncOperation['action'], data: any) {
    const queue = this.getSyncQueue();
    queue.push({
      id: `op_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      entity,
      action,
      data,
    });
    writeStorage(STORAGE_KEYS.SYNC_QUEUE, queue);
  }

  public clearSyncQueue() {
    writeStorage(STORAGE_KEYS.SYNC_QUEUE, []);
  }

  public getAuditLogs(): AuditLog[] {
    return readStorage<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []).slice(0, 50);
  }

  public addAuditLog(action: string, targetType: AuditLog['targetType'], targetId: string, details: string) {
    const user = this.getUser();
    const log: AuditLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      action,
      actorId: user.id,
      actorName: user.name || 'Local User',
      targetType,
      targetId,
      details,
      timestamp: new Date().toISOString(),
    };
    const logs = readStorage<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []);
    logs.unshift(log);
    writeStorage(STORAGE_KEYS.AUDIT_LOGS, logs.slice(0, 100));
  }

  // --- Full Backup & Restore ---
  public getFullBackupData() {
    return {
      user: this.getUser(),
      shops: this.getShops(),
      customers: readStorage(STORAGE_KEYS.CUSTOMERS, []),
      customerTransactions: readStorage(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, []),
      suppliers: readStorage(STORAGE_KEYS.SUPPLIERS, []),
      supplierTransactions: readStorage(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, []),
      products: readStorage(STORAGE_KEYS.PRODUCTS, []),
      stockMovements: readStorage(STORAGE_KEYS.STOCK_MOVEMENTS, []),
      bills: readStorage(STORAGE_KEYS.BILLS, []),
      cashbook: readStorage(STORAGE_KEYS.CASHBOOK_ENTRIES, []),
      shopExpenses: readStorage(STORAGE_KEYS.SHOP_EXPENSES, []),
      personalTransactions: readStorage(STORAGE_KEYS.PERSONAL_TRANSACTIONS, []),
      billReminders: readStorage(STORAGE_KEYS.BILL_REMINDERS, []),
      shoppingLists: readStorage(STORAGE_KEYS.SHOPPING_LISTS, []),
      savingsGoals: readStorage(STORAGE_KEYS.SAVINGS_GOALS, []),
      borrowedLent: readStorage(STORAGE_KEYS.BORROWED_LENT, []),
      plans: this.getPlans(),
    };
  }

  public restoreFromBackup(backupData: any): boolean {
    try {
      if (!backupData || !backupData.customers) {
        throw new Error('Invalid backup file format');
      }
      if (backupData.user) writeStorage(STORAGE_KEYS.USER_PROFILE, backupData.user);
      if (backupData.shops) writeStorage(STORAGE_KEYS.SHOPS, backupData.shops);
      if (backupData.customers) writeStorage(STORAGE_KEYS.CUSTOMERS, backupData.customers);
      if (backupData.customerTransactions) writeStorage(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, backupData.customerTransactions);
      if (backupData.suppliers) writeStorage(STORAGE_KEYS.SUPPLIERS, backupData.suppliers);
      if (backupData.supplierTransactions) writeStorage(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, backupData.supplierTransactions);
      if (backupData.products) writeStorage(STORAGE_KEYS.PRODUCTS, backupData.products);
      if (backupData.stockMovements) writeStorage(STORAGE_KEYS.STOCK_MOVEMENTS, backupData.stockMovements);
      if (backupData.bills) writeStorage(STORAGE_KEYS.BILLS, backupData.bills);
      if (backupData.cashbook) writeStorage(STORAGE_KEYS.CASHBOOK_ENTRIES, backupData.cashbook);
      if (backupData.shopExpenses) writeStorage(STORAGE_KEYS.SHOP_EXPENSES, backupData.shopExpenses);
      if (backupData.personalTransactions) writeStorage(STORAGE_KEYS.PERSONAL_TRANSACTIONS, backupData.personalTransactions);
      if (backupData.billReminders) writeStorage(STORAGE_KEYS.BILL_REMINDERS, backupData.billReminders);
      if (backupData.shoppingLists) writeStorage(STORAGE_KEYS.SHOPPING_LISTS, backupData.shoppingLists);
      if (backupData.savingsGoals) writeStorage(STORAGE_KEYS.SAVINGS_GOALS, backupData.savingsGoals);
      if (backupData.borrowedLent) writeStorage(STORAGE_KEYS.BORROWED_LENT, backupData.borrowedLent);

      this.addAuditLog('DATA_RESTORED', 'backup', 'backup_import', 'Restored data from external JSON backup.');
      return true;
    } catch (e) {
      console.error('Backup restore failed:', e);
      return false;
    }
  }

  /**
   * Explicitly loads realistic Frontend Preview / Demo records across Shop & Personal modes.
   * Never syncs to Cloudflare D1 and is cleared cleanly upon real registration/login.
   */
  public loadGuestDemoData(markOnboardingComplete: boolean = false): void {
    const user = this.getUser();
    const existingShops = this.getShops().filter(s => s.id !== PREVIEW_SHOP.id);
    writeStorage(STORAGE_KEYS.SHOPS, [...existingShops, PREVIEW_SHOP]);
    writeStorage(STORAGE_KEYS.ACTIVE_SHOP_ID, PREVIEW_SHOP.id);

    const mergeNonDemo = <T extends { id: string }>(key: string, demoRows: T[]) => {
      const existing = readStorage<T[]>(key, []).filter(row => !row.id.startsWith('demo_'));
      writeStorage(key, [...existing, ...demoRows]);
    };

    mergeNonDemo(STORAGE_KEYS.CUSTOMERS, PREVIEW_CUSTOMERS);
    mergeNonDemo(STORAGE_KEYS.CUSTOMER_TRANSACTIONS, PREVIEW_CUSTOMER_TXS);
    mergeNonDemo(STORAGE_KEYS.SUPPLIERS, PREVIEW_SUPPLIERS);
    mergeNonDemo(STORAGE_KEYS.SUPPLIER_TRANSACTIONS, PREVIEW_SUPPLIER_TXS);
    mergeNonDemo(STORAGE_KEYS.PRODUCTS, PREVIEW_PRODUCTS);
    mergeNonDemo(STORAGE_KEYS.BILLS, PREVIEW_BILLS);
    mergeNonDemo(STORAGE_KEYS.CASHBOOK_ENTRIES, PREVIEW_CASHBOOK);
    mergeNonDemo(STORAGE_KEYS.SHOP_EXPENSES, PREVIEW_SHOP_EXPENSES);

    const uid = user.id || 'guest_local';
    mergeNonDemo(
      STORAGE_KEYS.PERSONAL_TRANSACTIONS,
      PREVIEW_PERSONAL_TXS.map(t => ({ ...t, userId: uid }))
    );
    mergeNonDemo(
      STORAGE_KEYS.BILL_REMINDERS,
      PREVIEW_BILL_REMINDERS.map(r => ({ ...r, userId: uid }))
    );
    mergeNonDemo(
      STORAGE_KEYS.SHOPPING_LISTS,
      PREVIEW_SHOPPING_LISTS.map(l => ({ ...l, userId: uid }))
    );
    mergeNonDemo(
      STORAGE_KEYS.SAVINGS_GOALS,
      PREVIEW_SAVINGS_GOALS.map(g => ({ ...g, userId: uid }))
    );
    mergeNonDemo(
      STORAGE_KEYS.BORROWED_LENT,
      PREVIEW_BORROWED_LENT.map(b => ({ ...b, userId: uid }))
    );

    this.updateUser({
      isDemoMode: true,
      name: user.name || 'Preview Merchant',
      activeShopId: PREVIEW_SHOP.id,
      ...(markOnboardingComplete ? { hasCompletedOnboarding: true } : {}),
    });
  }

  public clearGuestDemoData(): void {
    const shops = this.getShops().filter(s => s.id !== PREVIEW_SHOP.id);
    const nextShops = shops.length > 0 ? shops : [CLEAN_DEFAULT_SHOP];
    writeStorage(STORAGE_KEYS.SHOPS, nextShops);
    writeStorage(STORAGE_KEYS.ACTIVE_SHOP_ID, nextShops[0].id);

    const stripDemo = (key: string) => {
      const existing = readStorage<Array<{ id: string }>>(key, []).filter(row => !row.id.startsWith('demo_'));
      writeStorage(key, existing);
    };

    [
      STORAGE_KEYS.CUSTOMERS,
      STORAGE_KEYS.CUSTOMER_TRANSACTIONS,
      STORAGE_KEYS.SUPPLIERS,
      STORAGE_KEYS.SUPPLIER_TRANSACTIONS,
      STORAGE_KEYS.PRODUCTS,
      STORAGE_KEYS.BILLS,
      STORAGE_KEYS.CASHBOOK_ENTRIES,
      STORAGE_KEYS.SHOP_EXPENSES,
      STORAGE_KEYS.PERSONAL_TRANSACTIONS,
      STORAGE_KEYS.BILL_REMINDERS,
      STORAGE_KEYS.SHOPPING_LISTS,
      STORAGE_KEYS.SAVINGS_GOALS,
      STORAGE_KEYS.BORROWED_LENT,
    ].forEach(stripDemo);

    const user = this.getUser();
    if (user.isDemoMode || user.activeShopId === PREVIEW_SHOP.id) {
      writeStorage(STORAGE_KEYS.USER_PROFILE, {
        ...user,
        isDemoMode: false,
        activeShopId: nextShops[0].id,
      });
    }
  }

  /**
   * Alias preserved for compatibility; clears only guest demo data without deleting real accounts.
   */
  public resetToSampleData(): void {
    this.clearGuestDemoData();
  }
}
