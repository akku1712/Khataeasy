/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { StorageService } from './services/storage';
import {
  UserProfile,
  Shop,
  Customer,
  CustomerTransaction,
  Supplier,
  SupplierTransaction,
  Product,
  StockMovement,
  PlanConfig,
  AuditLog,
  LanguageCode,
  PlanType,
  TransactionType,
  SupplierTxType,
  StockMovementType,
  AppMode,
  Bill,
  CashbookEntry,
  DailyCashSummary,
  ShopExpense,
  PersonalTransaction,
  BillReminder,
  ShoppingList,
  SavingsGoal,
  BorrowedLentRecord,
  CatalogueItemType
} from './types';
import { getTranslation } from './i18n/translations';

// Onboarding
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';

// Common Components
import { TopBar } from './components/common/TopBar';
import { BottomTabBar, DesktopSidebar, TabType } from './components/common/BottomTabBar';
import { LanguageModal } from './components/common/LanguageModal';
import { ProfileModal } from './components/common/ProfileModal';
import { MoreMenuModal } from './components/common/MoreMenuModal';

// Shop Mode Views
import { HomeDashboard } from './components/dashboard/HomeDashboard';
import { CustomerListView } from './components/customer/CustomerListView';
import { CustomerDetailModal } from './components/customer/CustomerDetailModal';
import { AddCustomerModal } from './components/customer/AddCustomerModal';
import { TransactionFlowModal } from './components/customer/TransactionFlowModal';
import { SupplierListView } from './components/supplier/SupplierListView';
import { SupplierDetailModal } from './components/supplier/SupplierDetailModal';
import { AddSupplierModal } from './components/supplier/AddSupplierModal';
import { AddSupplierTxModal } from './components/supplier/AddSupplierTxModal';
import { BillingView } from './components/billing/BillingView';
import { DailyCashbookView } from './components/cashbook/DailyCashbookView';
import { ShopExpensesView } from './components/expenses/ShopExpensesView';
import { InventoryView } from './components/inventory/InventoryView';
import { AddProductModal } from './components/inventory/AddProductModal';
import { StockInOutModal } from './components/inventory/StockInOutModal';
import { ManualStockModal } from './components/inventory/ManualStockModal';
import { CatalogueDownloadModal } from './components/catalogue/CatalogueDownloadModal';
import { MyCatalogueView } from './components/catalogue/MyCatalogueView';
import { ReportsView } from './components/reports/ReportsView';
import { ReminderModal } from './components/reminders/ReminderModal';
import { PassbookBackupView } from './components/passbook/PassbookBackupView';
import { PassbookPrintModal } from './components/passbook/PassbookPrintModal';
import { SubscriptionModal } from './components/subscription/SubscriptionModal';

// Personal Mode Views
import { PersonalDashboard } from './components/personal/PersonalDashboard';
import { PersonalExpenseTracker } from './components/personal/PersonalExpenseTracker';
import { BillRemindersView } from './components/personal/BillRemindersView';
import { ShoppingListsView } from './components/personal/ShoppingListsView';
import { SavingsGoalsView } from './components/personal/SavingsGoalsView';
import { EverydayCalculatorsView } from './components/personal/EverydayCalculatorsView';
import { BorrowedLentView } from './components/personal/BorrowedLentView';
import { AuthModal } from './components/auth/AuthModal';
import { authService } from './services/auth/authService';
import { apiRequest, isBackendConfigured } from './services/api/cloudflareClient';
import { syncEngine } from './services/sync/syncEngine';
import { fetchCloudCataloguePackage } from './services/catalogue/catalogueSync';

export default function App() {
  const storage = StorageService.getInstance();

  // App-wide state
  const [user, setUser] = useState<UserProfile>(storage.getUser());
  const [shop, setShop] = useState<Shop>(storage.getActiveShop());
  const [shops, setShops] = useState<Shop[]>(storage.getShops());
  const [customers, setCustomers] = useState<Customer[]>(storage.getCustomers());
  const [customerTxs, setCustomerTxs] = useState<CustomerTransaction[]>(storage.getCustomerTransactions());
  const [suppliers, setSuppliers] = useState<Supplier[]>(storage.getSuppliers());
  const [supplierTxs, setSupplierTxs] = useState<SupplierTransaction[]>(storage.getSupplierTransactions());
  const [products, setProducts] = useState<Product[]>(storage.getProducts());
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(storage.getStockMovements());
  const [plans, setPlans] = useState<PlanConfig[]>(storage.getPlans());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(storage.getAuditLogs());
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(storage.getSyncQueue().length);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  // Shop Business Extension State
  const [bills, setBills] = useState<Bill[]>(storage.getBills());
  const [cashbookEntries, setCashbookEntries] = useState<CashbookEntry[]>(storage.getCashbookEntries());
  const [cashSummaries, setCashSummaries] = useState<DailyCashSummary[]>(storage.getDailyCashSummaries());
  const [shopExpenses, setShopExpenses] = useState<ShopExpense[]>(storage.getShopExpenses());

  // Personal Mode State
  const [personalTxs, setPersonalTxs] = useState<PersonalTransaction[]>(storage.getPersonalTransactions());
  const [billReminders, setBillReminders] = useState<BillReminder[]>(storage.getBillReminders());
  const [shoppingLists, setShoppingLists] = useState<ShoppingList[]>(storage.getShoppingLists());
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>(storage.getSavingsGoals());
  const [borrowedLentRecords, setBorrowedLentRecords] = useState<BorrowedLentRecord[]>(storage.getBorrowedLentRecords());

  // Active Tab
  const [currentTab, setCurrentTab] = useState<TabType>(() => {
    return user.preferredMode === 'personal' ? 'p_home' : 'home';
  });

  // Modals visibility
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isPlansModalOpen, setIsPlansModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authModalPurpose, setAuthModalPurpose] = useState('Sign In to KhataEasy');
  const [sessionValid, setSessionValid] = useState<boolean>(() => authService.checkSessionValidity().isValid);
  const [activeAnnouncement, setActiveAnnouncement] = useState<string | null>(null);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportFeedback, setSupportFeedback] = useState<string | null>(null);

  // Customer Modals & Unified Transaction Flow
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isTransactionFlowOpen, setIsTransactionFlowOpen] = useState(false);
  const [txFlowType, setTxFlowType] = useState<TransactionType>('UDHAAR');
  const [txFlowInitialCustomer, setTxFlowInitialCustomer] = useState<Customer | null>(null);

  const [reminderCustomer, setReminderCustomer] = useState<Customer | null>(null);
  const [passbookCustomer, setPassbookCustomer] = useState<Customer | null>(null);

  // Supplier Modals
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [supplierTxModalSupplier, setSupplierTxModalSupplier] = useState<Supplier | null>(null);
  const [supplierTxModalType, setSupplierTxModalType] = useState<SupplierTxType>('PURCHASE');
  const [isSupplierTxModalOpen, setIsSupplierTxModalOpen] = useState(false);

  // Inventory & Catalogue Modals
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [stockInOutProduct, setStockInOutProduct] = useState<Product | null>(null);
  const [stockInOutType, setStockInOutType] = useState<'IN' | 'OUT'>('IN');
  const [manualStockProduct, setManualStockProduct] = useState<Product | null>(null);
  const [downloadedCategories, setDownloadedCategories] = useState<string[]>(storage.getDownloadedCategories());
  const [isCatalogueDownloadOpen, setIsCatalogueDownloadOpen] = useState(false);
  const [isMyCatalogueOpen, setIsMyCatalogueOpen] = useState(false);

  const runSync = async (targetUser?: UserProfile) => {
    const activeUser = targetUser || storage.getUser();
    const result = await syncEngine.processQueue(activeUser);
    setPendingSyncCount(result.pendingCount);
  };

  // Refresh helper
  const reloadData = () => {
    const freshUser = storage.getUser();
    setUser(freshUser);
    setShop(storage.getActiveShop());
    setShops(storage.getShops());
    setCustomers(storage.getCustomers());
    setCustomerTxs(storage.getCustomerTransactions());
    setSuppliers(storage.getSuppliers());
    setSupplierTxs(storage.getSupplierTransactions());
    setProducts(storage.getProducts());
    setStockMovements(storage.getStockMovements());
    setDownloadedCategories(storage.getDownloadedCategories());
    setBills(storage.getBills());
    setCashbookEntries(storage.getCashbookEntries());
    setCashSummaries(storage.getDailyCashSummaries());
    setShopExpenses(storage.getShopExpenses());
    setPersonalTxs(storage.getPersonalTransactions());
    setBillReminders(storage.getBillReminders());
    setShoppingLists(storage.getShoppingLists());
    setSavingsGoals(storage.getSavingsGoals());
    setBorrowedLentRecords(storage.getBorrowedLentRecords());
    setPlans(storage.getPlans());
    setAuditLogs(storage.getAuditLogs());
    setPendingSyncCount(storage.getSyncQueue().length);
    if (!freshUser.isGuest && freshUser.plan !== 'free' && navigator.onLine) {
      runSync(freshUser).catch(() => {});
    }
  };

  // Cloudflare Bootstrap + Auth State Observer (runs cleanly with zero backend in Frontend Preview Mode)
  useEffect(() => {
    if (navigator.onLine && isBackendConfigured()) {
      apiRequest<{
        announcement?: { isActive?: boolean; message?: string } | null;
        pricing?: { monthlyRupees?: number; yearlyRupees?: number } | null;
      }>('/api/bootstrap/public')
        .then(data => {
          if (data?.announcement?.isActive && typeof data.announcement.message === 'string' && data.announcement.message.trim()) {
            setActiveAnnouncement(data.announcement.message.trim());
          }
          if (data?.pricing) {
            if (typeof data.pricing.monthlyRupees === 'number') {
              storage.updatePlanPrice('premium_monthly', data.pricing.monthlyRupees);
            }
            if (typeof data.pricing.yearlyRupees === 'number') {
              storage.updatePlanPrice('premium_yearly', data.pricing.yearlyRupees);
            }
            setPlans(storage.getPlans());
          }
        })
        .catch(() => {});
    }

    const unsubscribeAuth = authService.observeAuthState((syncedProfile, isSessValid) => {
      setSessionValid(isSessValid);
      if (syncedProfile) {
        reloadData();
      } else {
        setUser(storage.getUser());
      }
    });

    return () => {
      unsubscribeAuth();
    };
  }, []);

  // Online / Offline Listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      runSync().catch(() => {});
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Android Native Integration (Status Bar, Back Navigation)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    // Configure Status Bar
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#ffffff' }).catch(() => {});

    // Android Hardware Back Button Listener
    const backListenerPromise = CapacitorApp.addListener('backButton', () => {
      // 1. Close any open modal in order of priority
      if (selectedCustomer) {
        setSelectedCustomer(null);
        return;
      }
      if (selectedSupplier) {
        setSelectedSupplier(null);
        return;
      }
      if (isTransactionFlowOpen) {
        setIsTransactionFlowOpen(false);
        return;
      }
      if (isAddCustomerOpen) {
        setIsAddCustomerOpen(false);
        return;
      }
      if (isAddSupplierOpen) {
        setIsAddSupplierOpen(false);
        return;
      }
      if (isMoreMenuOpen) {
        setIsMoreMenuOpen(false);
        return;
      }
      if (isLanguageModalOpen) {
        setIsLanguageModalOpen(false);
        return;
      }
      if (isProfileModalOpen) {
        setIsProfileModalOpen(false);
        return;
      }
      if (isPlansModalOpen) {
        setIsPlansModalOpen(false);
        return;
      }
      if (reminderCustomer) {
        setReminderCustomer(null);
        return;
      }
      if (passbookCustomer) {
        setPassbookCustomer(null);
        return;
      }
      if (isSupplierTxModalOpen) {
        setIsSupplierTxModalOpen(false);
        return;
      }
      if (isAddProductOpen) {
        setIsAddProductOpen(false);
        return;
      }
      if (manualStockProduct) {
        setManualStockProduct(null);
        return;
      }
      if (isCatalogueDownloadOpen) {
        setIsCatalogueDownloadOpen(false);
        return;
      }
      if (isMyCatalogueOpen) {
        setIsMyCatalogueOpen(false);
        return;
      }
      // 2. If in non-home tab, return to home
      if (currentTab !== 'home' && currentTab !== 'p_home') {
        setCurrentTab(user.preferredMode === 'personal' ? 'p_home' : 'home');
        return;
      }
      // 3. If on home and nothing is open, exit app
      CapacitorApp.exitApp();
    });

    return () => {
      backListenerPromise.then(handle => handle.remove()).catch(() => {});
    };
  }, [
    selectedCustomer,
    selectedSupplier,
    isTransactionFlowOpen,
    isAddCustomerOpen,
    isAddSupplierOpen,
    isMoreMenuOpen,
    isLanguageModalOpen,
    isProfileModalOpen,
    isPlansModalOpen,
    reminderCustomer,
    passbookCustomer,
    isSupplierTxModalOpen,
    isAddProductOpen,
    manualStockProduct,
    isCatalogueDownloadOpen,
    isMyCatalogueOpen,
    currentTab,
    user.preferredMode
  ]);

  // Mode switching
  const handleToggleMode = (newMode: AppMode) => {
    const updated = storage.updateUser({ preferredMode: newMode });
    setUser(updated);
    if (newMode === 'personal') {
      setCurrentTab('p_home');
    } else {
      setCurrentTab('home');
    }
  };

  // Onboarding completion
  const handleCompleteOnboarding = (language: LanguageCode, mode: AppMode, selectedCategoryIds?: string[]) => {
    const updated = storage.updateUser({
      language,
      preferredMode: mode,
      hasCompletedOnboarding: true,
    });
    if (mode === 'shop' && selectedCategoryIds && selectedCategoryIds.length > 0) {
      selectedCategoryIds.forEach(catId => {
        storage.downloadCategory(catId);
        const catItems = storage.getMasterItems(catId).slice(0, 12);
        catItems.forEach(item => {
          try {
            storage.adoptMasterItem(item.id);
          } catch {
            // skip duplicate if already adopted
          }
        });
      });
    }
    setUser(updated);
    setCurrentTab(mode === 'personal' ? 'p_home' : 'home');
    reloadData();
  };

  // Language update
  const handleSelectLanguage = (lang: LanguageCode) => {
    const updated = storage.updateUser({ language: lang });
    setUser(updated);
  };

  // Plan update (Paid tiers require verified server entitlement; client only permits switching to Free)
  const handleSelectPlan = (plan: PlanType) => {
    if (plan !== 'free') return;
    const updated = storage.updateUser({
      plan: 'free',
      hasCloudPlus: false,
    });
    setUser(updated);
    setIsPlansModalOpen(false);
    reloadData();
  };

  // Customer handlers
  const handleAddCustomerSubmit = (
    name: string,
    phone: string,
    address?: string,
    openingBalancePaise: number = 0,
    dueDate?: string
  ): Customer => {
    const cust = storage.addCustomer(name, phone, address, openingBalancePaise, dueDate);
    reloadData();
    return cust;
  };

  const handleCustomerTxSubmit = (
    customerId: string,
    type: TransactionType,
    amountPaise: number,
    date: string,
    description?: string,
    paymentMode?: any
  ) => {
    try {
      storage.addCustomerTransaction(customerId, type, amountPaise, date, description, paymentMode);
      reloadData();
      setIsTransactionFlowOpen(false);
      setTxFlowInitialCustomer(null);
      const updatedCust = storage.getCustomerById(customerId);
      if (updatedCust && selectedCustomer?.id === customerId) {
        setSelectedCustomer(updatedCust);
      }
    } catch (err: any) {
      console.error('Error recording customer transaction:', err);
    }
  };

  // Supplier handlers
  const handleAddSupplierSubmit = (
    name: string,
    phone: string,
    address?: string,
    category?: string,
    openingBalancePaise: number = 0
  ) => {
    storage.addSupplier(name, phone, address, category, openingBalancePaise);
    reloadData();
  };

  const handleSupplierTxSubmit = (
    supplierId: string,
    type: SupplierTxType,
    amountPaise: number,
    date: string,
    description?: string,
    billNumber?: string,
    paymentMode?: any
  ) => {
    storage.addSupplierTransaction(supplierId, type, amountPaise, date, description, billNumber, paymentMode);
    reloadData();
    const updatedSup = storage.getSupplierById(supplierId);
    if (updatedSup) setSelectedSupplier(updatedSup);
  };

  // Billing / POS handler
  const handleCreateBill = (billData: Omit<Bill, 'id' | 'createdAt'>): Bill => {
    const bill = storage.addBill(billData);
    reloadData();
    return bill;
  };

  const handleCancelBill = (billId: string, reason: string) => {
    storage.cancelBill(billId, reason);
    reloadData();
  };

  // Cashbook handlers
  const handleAddCashbookEntry = (entry: Omit<CashbookEntry, 'id' | 'createdAt'>) => {
    storage.addCashbookEntry(entry);
    reloadData();
  };

  const handleUpdateCashSummary = (summary: DailyCashSummary) => {
    storage.saveDailyCashSummary(summary);
    reloadData();
  };

  // Shop Expense handler
  const handleAddShopExpense = (expense: Omit<ShopExpense, 'id' | 'createdAt'>) => {
    storage.addShopExpense(expense);
    reloadData();
  };

  // Personal Mode handlers
  const handleAddPersonalTx = (tx: Omit<PersonalTransaction, 'id' | 'createdAt'>) => {
    storage.addPersonalTransaction(tx);
    reloadData();
  };

  const handleDeletePersonalTx = (id: string) => {
    storage.deletePersonalTransaction(id);
    reloadData();
  };

  const handleAddBillReminder = (reminder: Omit<BillReminder, 'id' | 'createdAt'>) => {
    storage.addBillReminder(reminder);
    reloadData();
  };

  const handleToggleBillPaid = (id: string) => {
    storage.toggleBillReminderPaid(id);
    reloadData();
  };

  const handleDeleteBillReminder = (id: string) => {
    storage.deleteBillReminder(id);
    reloadData();
  };

  const handleCreateShoppingList = (title: string, category: ShoppingList['category']) => {
    storage.createShoppingList(title, category);
    reloadData();
  };

  const handleAddShoppingItem = (listId: string, item: any) => {
    storage.addShoppingListItem(listId, item);
    reloadData();
  };

  const handleToggleShoppingItem = (listId: string, itemId: string) => {
    storage.toggleShoppingListItem(listId, itemId);
    reloadData();
  };

  const handleDeleteShoppingItem = (listId: string, itemId: string) => {
    storage.deleteShoppingListItem(listId, itemId);
    reloadData();
  };

  const handleDeleteShoppingList = (listId: string) => {
    storage.deleteShoppingList(listId);
    reloadData();
  };

  const handleCreateSavingsGoal = (goal: Omit<SavingsGoal, 'id' | 'createdAt'>) => {
    storage.createSavingsGoal(goal);
    reloadData();
  };

  const handleUpdateSavingsGoalProgress = (id: string, deltaPaise: number) => {
    storage.updateSavingsGoalProgress(id, deltaPaise);
    reloadData();
  };

  const handleDeleteSavingsGoal = (id: string) => {
    storage.deleteSavingsGoal(id);
    reloadData();
  };

  const handleAddBorrowedLentRecord = (record: Omit<BorrowedLentRecord, 'id' | 'createdAt'>) => {
    storage.addBorrowedLentRecord(record);
    reloadData();
  };

  const handleRecordBorrowedLentRepayment = (id: string, repaymentPaise: number) => {
    storage.recordBorrowedLentRepayment(id, repaymentPaise);
    reloadData();
  };

  const handleDeleteBorrowedLentRecord = (id: string) => {
    storage.deleteBorrowedLentRecord(id);
    reloadData();
  };

  // Inventory & Catalogue handlers
  const handleAddProductSubmit = (prod: Omit<Product, 'id' | 'updatedAt' | 'shopId'>) => {
    storage.addProduct(prod);
    reloadData();
  };

  const handleUpdateProduct = (productId: string, updates: Partial<Product>) => {
    storage.updateProduct(productId, updates);
    reloadData();
  };

  const handleStockInOutSubmit = (
    productId: string,
    quantityChange: number,
    type: StockMovementType,
    reason?: string
  ) => {
    storage.updateProductStock(productId, quantityChange, type, reason);
    reloadData();
  };

  const handleManualStockSubmit = (
    productId: string,
    action: 'ADD' | 'REDUCE' | 'SET',
    quantity: number,
    reason?: string
  ) => {
    storage.adjustProductStock(productId, action, quantity, reason);
    reloadData();
  };

  const handleDownloadCategories = (categoryIds: string[], alsoAddAllToMyCatalogue: boolean) => {
    categoryIds.forEach(catId => {
      if (isOnline) {
        fetchCloudCataloguePackage(catId).catch(() => null);
      }
      storage.downloadCategory(catId);
      if (alsoAddAllToMyCatalogue) {
        const catItems = storage.getMasterItems(catId);
        catItems.forEach(item => {
          try {
            storage.adoptMasterItem(item.id);
          } catch {
            // skip if already exists
          }
        });
      }
    });
    reloadData();
  };

  const handleAdoptMasterItem = (masterItemId: string) => {
    storage.adoptMasterItem(masterItemId);
    reloadData();
  };

  const handleSuggestMasterItem = (
    name: string,
    category: string,
    itemType: CatalogueItemType,
    unit: string
  ) => {
    storage.suggestMasterItem(name, category, itemType, unit);
    reloadData();
  };

  // Shop Switch & Settings
  const handleSelectShop = (shopId: string) => {
    localStorage.setItem('khata_active_shop_id', JSON.stringify(shopId));
    storage.updateUser({ activeShopId: shopId });
    reloadData();
  };

  const handleCreateShop = (name: string, category: string, phone: string, address: string) => {
    const created = storage.createShop(name, category, phone, address);
    if (authService.isAuthenticated() && isBackendConfigured() && navigator.onLine) {
      apiRequest('/api/shops', {
        method: 'POST',
        body: created,
        token: authService.getAuthToken(),
      }).catch(() => {});
    }
    reloadData();
  };

  const handleOpenAuth = (mode: 'login' | 'register' | 'reset' = 'login', purpose?: string) => {
    setAuthModalMode(mode);
    setAuthModalPurpose(
      purpose ||
        (mode === 'register'
          ? 'Create Your KhataEasy Account'
          : 'Sign In to KhataEasy')
    );
    setIsAuthModalOpen(true);
  };

  const handleLogout = async () => {
    await authService.signOutAndPreserveLocal();
    setSessionValid(true);
    reloadData();
  };

  const handleLoadGuestDemo = () => {
    storage.loadGuestDemoData();
    reloadData();
  };

  const handleClearGuestDemo = () => {
    storage.clearGuestDemoData();
    reloadData();
  };

  // --- 1. Onboarding Gate ---
  if (!user.hasCompletedOnboarding) {
    return (
      <>
        <OnboardingFlow
          initialLanguage={user.language}
          onComplete={handleCompleteOnboarding}
          onOpenAuth={() => handleOpenAuth('login', 'Sign In to Existing Account')}
          onExplorePreview={lang => {
            storage.updateUser({ language: lang, preferredMode: 'shop' });
            storage.loadGuestDemoData(true);
            setCurrentTab('home');
            reloadData();
          }}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          initialMode={authModalMode}
          defaultLanguage={user.language}
          title={authModalPurpose}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={() => {
            setSessionValid(true);
            reloadData();
          }}
        />
      </>
    );
  }

  const isShopMode = user.preferredMode === 'shop';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Application Bar with Mode Switcher */}
      <TopBar
        user={user}
        shop={shop}
        isOnline={isOnline}
        pendingSyncCount={pendingSyncCount}
        onOpenLanguage={() => setIsLanguageModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onOpenPlans={() => setIsPlansModalOpen(true)}
        onOpenShopSwitch={() => setIsProfileModalOpen(true)}
        onToggleMode={handleToggleMode}
        onOpenAuth={() => handleOpenAuth('login')}
      />

      {/* Main Body Split: Sidebar on Desktop, Content Area */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <DesktopSidebar
          currentTab={currentTab}
          onChangeTab={tab => setCurrentTab(tab)}
          language={user.language}
          mode={user.preferredMode}
          onOpenPlans={() => setIsPlansModalOpen(true)}
          isPremium={user.plan !== 'free'}
        />

        <main className="flex-1 p-3.5 sm:p-6 pb-24 md:pb-12 max-w-5xl mx-auto w-full">
          {/* Active Admin Announcement Banner */}
          {activeAnnouncement && (
            <div className="mb-4 p-3 rounded-2xl bg-purple-50 border border-purple-200 text-purple-950 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold">{activeAnnouncement}</span>
              <button
                type="button"
                onClick={() => setActiveAnnouncement(null)}
                className="text-purple-700 font-bold hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Single Active Device Warning Banner if superseded */}
          {!sessionValid && (
            <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs shadow-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                <span>
                  <strong>Single Active Device Notice:</strong> Another phone logged in. Your local transactions remain safe and preserved on this device.
                </span>
              </div>
              <button
                onClick={async () => {
                  if (authService.isAuthenticated()) {
                    await authService.reclaimActiveDeviceSession();
                    setSessionValid(true);
                  } else {
                    handleOpenAuth('login', 'Re-verify this phone as your active device');
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-200 hover:bg-amber-300 font-bold text-amber-950 transition-colors shrink-0"
              >
                Re-verify Device
              </button>
            </div>
          )}

          {/* ================= SHOP MODE TABS ================= */}

          {/* Tab: Shop Home Dashboard */}
          {currentTab === 'home' && isShopMode && (
            <HomeDashboard
              user={user}
              customers={customers}
              suppliers={suppliers}
              transactions={customerTxs}
              onAddCustomer={() => setIsAddCustomerOpen(true)}
              onAddUdhaar={() => {
                setTxFlowInitialCustomer(null);
                setTxFlowType('UDHAAR');
                setIsTransactionFlowOpen(true);
              }}
              onAddJama={() => {
                setTxFlowInitialCustomer(null);
                setTxFlowType('JAMA');
                setIsTransactionFlowOpen(true);
              }}
              onAddSupplier={() => setIsAddSupplierOpen(true)}
              onOpenBilling={() => setCurrentTab('billing')}
              onAddStock={() => setCurrentTab('inventory')}
              onRecordExpense={() => setCurrentTab('expenses')}
              onViewReports={() => setCurrentTab('reports')}
              onSelectCustomer={cust => setSelectedCustomer(cust)}
              onViewAllCustomers={() => setCurrentTab('customers')}
              onSendReminder={cust => setReminderCustomer(cust)}
            />
          )}

          {/* Tab: Customers (My Khata) */}
          {currentTab === 'customers' && (
            <CustomerListView
              user={user}
              customers={customers}
              onSelectCustomer={cust => setSelectedCustomer(cust)}
              onAddCustomer={() => setIsAddCustomerOpen(true)}
              onSendReminder={cust => setReminderCustomer(cust)}
              onViewReports={() => setCurrentTab('reports')}
            />
          )}

          {/* Tab: Suppliers */}
          {currentTab === 'suppliers' && (
            <SupplierListView
              user={user}
              shop={shop}
              suppliers={suppliers}
              onSelectSupplier={sup => setSelectedSupplier(sup)}
              onAddSupplier={() => setIsAddSupplierOpen(true)}
            />
          )}

          {/* Tab: Billing / POS */}
          {currentTab === 'billing' && (
            <BillingView
              user={user}
              shop={shop}
              products={products}
              customers={customers}
              bills={bills}
              onCreateBill={handleCreateBill}
              onCancelBill={handleCancelBill}
              onAddCustomer={() => setIsAddCustomerOpen(true)}
            />
          )}

          {/* Tab: Daily Cashbook */}
          {currentTab === 'cashbook' && (
            <DailyCashbookView
              user={user}
              shop={shop}
              cashbookEntries={cashbookEntries}
              cashSummaries={cashSummaries}
              onAddEntry={handleAddCashbookEntry}
              onUpdateSummary={handleUpdateCashSummary}
            />
          )}

          {/* Tab: Shop Expenses & Profit Summary */}
          {currentTab === 'expenses' && (
            <ShopExpensesView
              user={user}
              shop={shop}
              expenses={shopExpenses}
              bills={bills}
              products={products}
              onAddExpense={handleAddShopExpense}
            />
          )}

          {/* Tab: Inventory & My Catalogue */}
          {currentTab === 'inventory' && (
            <InventoryView
              user={user}
              shop={shop}
              products={products}
              stockMovements={stockMovements}
              onAddProduct={() => setIsAddProductOpen(true)}
              onStockInOut={(prod, type) => {
                setStockInOutProduct(prod);
                setStockInOutType(type);
              }}
              onManualAdjustStock={prod => setManualStockProduct(prod)}
              onUpdateProduct={handleUpdateProduct}
              onOpenMasterCatalogue={() => setIsMyCatalogueOpen(true)}
              onOpenDownloadCatalogue={() => setIsCatalogueDownloadOpen(true)}
              onOpenPlans={() => setIsPlansModalOpen(true)}
            />
          )}

          {/* Tab: Reports (PDF Only) */}
          {currentTab === 'reports' && (
            <ReportsView
              user={user}
              shop={shop}
              customers={customers}
              customerTransactions={customerTxs}
              suppliers={suppliers}
              supplierTransactions={supplierTxs}
              onOpenPlans={() => setIsPlansModalOpen(true)}
              onPrintReport={() => window.print()}
            />
          )}

          {/* Tab: Passbook & Cloud Backup */}
          {currentTab === 'passbook' && (
            <PassbookBackupView
              user={user}
              shop={shop}
              customers={customers}
              suppliers={suppliers}
              customerTransactions={customerTxs}
              pendingSyncCount={pendingSyncCount}
              onRefreshData={reloadData}
              onOpenPlans={() => setIsPlansModalOpen(true)}
            />
          )}

          {/* ================= PERSONAL MODE TABS ================= */}

          {/* Tab: Personal Dashboard */}
          {currentTab === 'p_home' && !isShopMode && (
            <PersonalDashboard
              user={user}
              transactions={personalTxs}
              reminders={billReminders}
              savingsGoals={savingsGoals}
              onOpenAddExpense={() => setCurrentTab('p_expenses')}
              onOpenAddIncome={() => setCurrentTab('p_expenses')}
              onNavigateTab={tab => {
                if (tab === 'reminders') setCurrentTab('p_reminders');
                else if (tab === 'lists') setCurrentTab('p_lists');
                else if (tab === 'borrowed') setCurrentTab('p_borrowed');
                else if (tab === 'calculators') setCurrentTab('p_calculators');
                else if (tab === 'expenses') setCurrentTab('p_expenses');
              }}
              onMarkBillPaid={handleToggleBillPaid}
            />
          )}

          {/* Tab: Personal Expenses */}
          {currentTab === 'p_expenses' && (
            <PersonalExpenseTracker
              user={user}
              transactions={personalTxs}
              onAddTransaction={handleAddPersonalTx}
              onDeleteTransaction={handleDeletePersonalTx}
            />
          )}

          {/* Tab: Bill Due Dates */}
          {currentTab === 'p_reminders' && (
            <BillRemindersView
              user={user}
              reminders={billReminders}
              onAddReminder={handleAddBillReminder}
              onTogglePaid={handleToggleBillPaid}
              onDeleteReminder={handleDeleteBillReminder}
            />
          )}

          {/* Tab: Shopping Lists */}
          {currentTab === 'p_lists' && (
            <ShoppingListsView
              user={user}
              lists={shoppingLists}
              onCreateList={handleCreateShoppingList}
              onAddItem={handleAddShoppingItem}
              onToggleItem={handleToggleShoppingItem}
              onDeleteItem={handleDeleteShoppingItem}
              onDeleteList={handleDeleteShoppingList}
            />
          )}

          {/* Tab: Savings Goals */}
          {currentTab === 'p_savings' && (
            <SavingsGoalsView
              user={user}
              goals={savingsGoals}
              onCreateGoal={handleCreateSavingsGoal}
              onUpdateGoalProgress={handleUpdateSavingsGoalProgress}
              onDeleteGoal={handleDeleteSavingsGoal}
            />
          )}

          {/* Tab: Everyday Calculators */}
          {currentTab === 'p_calculators' && (
            <EverydayCalculatorsView user={user} />
          )}

          {/* Tab: Borrowed & Lent Money */}
          {currentTab === 'p_borrowed' && (
            <BorrowedLentView
              user={user}
              records={borrowedLentRecords}
              onAddRecord={handleAddBorrowedLentRecord}
              onRecordRepayment={handleRecordBorrowedLentRepayment}
              onDeleteRecord={handleDeleteBorrowedLentRecord}
            />
          )}

          {/* Settings Tab */}
          {currentTab === 'settings' && (() => {
            const t = getTranslation(user.language);
            return (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                  <h2 className="text-lg font-bold text-slate-900 mb-1">{t.settingsTitle}</h2>
                  <p className="text-xs text-slate-500 mb-4">
                    {t.settingsSubtitle}
                  </p>

                  <div className="space-y-2.5">
                    <button
                      onClick={() => handleToggleMode(isShopMode ? 'personal' : 'shop')}
                      className="w-full p-3.5 rounded-2xl bg-purple-50 hover:bg-purple-100 border border-purple-200 flex items-center justify-between text-xs font-bold text-purple-900 transition-colors"
                    >
                      <span>{t.switchMode} ({isShopMode ? t.shopModeTitle : t.personalModeTitle})</span>
                      <span className="text-purple-700 font-extrabold">{t.switchMode} &rarr;</span>
                    </button>

                    <button
                      onClick={() => setIsProfileModalOpen(true)}
                      className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                    >
                      <span>{t.profile}</span>
                      <span className="text-purple-700">{t.openLabel} &rarr;</span>
                    </button>

                    <button
                      onClick={() => setIsLanguageModalOpen(true)}
                      className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                    >
                      <span>{t.languageSettings} ({user.language.toUpperCase()})</span>
                      <span className="text-purple-700">{t.changeLabel} &rarr;</span>
                    </button>

                    {isShopMode && (
                      <>
                        <button
                          onClick={() => setIsMyCatalogueOpen(true)}
                          className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                        >
                          <span>{t.masterCatalogue}</span>
                          <span className="text-purple-700">{t.openLabel} &rarr;</span>
                        </button>

                        <button
                          onClick={() => setIsCatalogueDownloadOpen(true)}
                          className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                        >
                          <span>{t.downloadCategories} ({downloadedCategories.length}/13)</span>
                          <span className="text-purple-700">{t.manageLabel} &rarr;</span>
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => setIsPlansModalOpen(true)}
                      className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                    >
                      <span>{t.subscriptionPlan} ({user.plan.replace('_', ' ')})</span>
                      <span className="text-purple-700">{t.manageLabel} &rarr;</span>
                    </button>
                  </div>
                </div>

                {/* Help & Support Ticket Submission */}
                <form
                  onSubmit={async e => {
                    e.preventDefault();
                    if (!supportSubject.trim() || !supportMessage.trim()) return;
                    if (isBackendConfigured() && navigator.onLine) {
                      try {
                        await apiRequest('/api/support/tickets', {
                          method: 'POST',
                          body: {
                            subject: supportSubject.trim(),
                            message: supportMessage.trim(),
                            userEmail: user.email || undefined,
                          },
                          token: authService.getAuthToken(),
                        });
                        setSupportFeedback('Support ticket submitted to Owner Admin Console.');
                      } catch (err: any) {
                        setSupportFeedback(err?.message || 'Unable to submit ticket right now.');
                      }
                    } else {
                      setSupportFeedback('Preview Mode: Support ticket drafted locally (connect Cloudflare API in production to deliver).');
                    }
                    setSupportSubject('');
                    setSupportMessage('');
                  }}
                  className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3"
                >
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Help &amp; Owner Support</h3>
                    <p className="text-xs text-slate-500">Report a billing, sync, or catalogue issue directly.</p>
                  </div>
                  {supportFeedback && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      {supportFeedback}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={supportSubject}
                    onChange={e => setSupportSubject(e.target.value)}
                    placeholder="Issue subject (e.g., GST report format)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-purple-500"
                  />
                  <textarea
                    rows={3}
                    required
                    value={supportMessage}
                    onChange={e => setSupportMessage(e.target.value)}
                    placeholder="Describe your question or issue..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-purple-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
                    >
                      Submit Ticket
                    </button>
                  </div>
                </form>
              </div>
            );
          })()}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <BottomTabBar
        currentTab={currentTab}
        onChangeTab={tab => setCurrentTab(tab)}
        language={user.language}
        mode={user.preferredMode}
        onOpenMoreMenu={() => setIsMoreMenuOpen(true)}
      />

      {/* MODALS */}

      {/* Language Selector Modal */}
      <LanguageModal
        isOpen={isLanguageModalOpen}
        currentLanguage={user.language}
        onSelectLanguage={handleSelectLanguage}
        onClose={() => setIsLanguageModalOpen(false)}
      />

      {/* Profile & Shop Selector Modal */}
      <ProfileModal
        user={user}
        shop={shop}
        shops={shops}
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onUpdateUser={partial => {
          const updated = storage.updateUser(partial);
          setUser(updated);
        }}
        onSelectShop={handleSelectShop}
        onCreateShop={handleCreateShop}
        onOpenPlans={() => setIsPlansModalOpen(true)}
        onOpenAuth={mode => handleOpenAuth(mode || 'login')}
        onLogout={handleLogout}
        onLoadGuestDemo={handleLoadGuestDemo}
        onClearGuestDemo={handleClearGuestDemo}
      />

      {/* More Menu Mobile Drawer */}
      <MoreMenuModal
        isOpen={isMoreMenuOpen}
        user={user}
        language={user.language}
        mode={user.preferredMode}
        onClose={() => setIsMoreMenuOpen(false)}
        onSelectTab={tab => setCurrentTab(tab)}
        onToggleMode={handleToggleMode}
        onOpenLanguage={() => setIsLanguageModalOpen(true)}
        onOpenPlans={() => setIsPlansModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      />

      {/* Customer Detail Modal */}
      <CustomerDetailModal
        customer={selectedCustomer}
        shop={shop}
        user={user}
        transactions={customerTxs}
        isOpen={!!selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
        onAddUdhaar={cust => {
          setTxFlowInitialCustomer(cust);
          setTxFlowType('UDHAAR');
          setIsTransactionFlowOpen(true);
        }}
        onAddJama={cust => {
          setTxFlowInitialCustomer(cust);
          setTxFlowType('JAMA');
          setIsTransactionFlowOpen(true);
        }}
        onSendReminder={cust => setReminderCustomer(cust)}
        onPrintPassbook={cust => setPassbookCustomer(cust)}
      />

      {/* Add Customer Modal */}
      <AddCustomerModal
        isOpen={isAddCustomerOpen}
        language={user.language}
        onClose={() => setIsAddCustomerOpen(false)}
        onSubmit={handleAddCustomerSubmit}
      />

      {/* CRITICAL: Unified 3-Step Transaction Flow Modal (Customer Selection First -> Amount -> Confirmation) */}
      <TransactionFlowModal
        isOpen={isTransactionFlowOpen}
        type={txFlowType}
        initialCustomer={txFlowInitialCustomer}
        customers={customers}
        language={user.language}
        onClose={() => {
          setIsTransactionFlowOpen(false);
          setTxFlowInitialCustomer(null);
        }}
        onAddCustomer={handleAddCustomerSubmit}
        onSubmitTransaction={handleCustomerTxSubmit}
      />

      {/* Payment Reminder Preview Modal */}
      <ReminderModal
        customer={reminderCustomer}
        shop={shop}
        user={user}
        isOpen={!!reminderCustomer}
        onClose={() => setReminderCustomer(null)}
      />

      {/* Printable Passbook Modal */}
      <PassbookPrintModal
        customer={passbookCustomer}
        shop={shop}
        transactions={customerTxs}
        isOpen={!!passbookCustomer}
        onClose={() => setPassbookCustomer(null)}
      />

      {/* Supplier Detail Modal */}
      <SupplierDetailModal
        supplier={selectedSupplier}
        shop={shop}
        user={user}
        transactions={supplierTxs}
        isOpen={!!selectedSupplier}
        onClose={() => setSelectedSupplier(null)}
        onAddPurchase={sup => {
          setSupplierTxModalSupplier(sup);
          setSupplierTxModalType('PURCHASE');
          setIsSupplierTxModalOpen(true);
        }}
        onAddPayment={sup => {
          setSupplierTxModalSupplier(sup);
          setSupplierTxModalType('PAYMENT');
          setIsSupplierTxModalOpen(true);
        }}
      />

      {/* Add Supplier Modal */}
      <AddSupplierModal
        isOpen={isAddSupplierOpen}
        language={user.language}
        onClose={() => setIsAddSupplierOpen(false)}
        onSubmit={handleAddSupplierSubmit}
      />

      {/* Add Supplier Transaction Modal */}
      <AddSupplierTxModal
        supplier={supplierTxModalSupplier}
        type={supplierTxModalType}
        isOpen={isSupplierTxModalOpen}
        language={user.language}
        onClose={() => {
          setIsSupplierTxModalOpen(false);
          setSupplierTxModalSupplier(null);
        }}
        onSubmit={handleSupplierTxSubmit}
      />

      {/* Inventory: Add Product Modal */}
      <AddProductModal
        isOpen={isAddProductOpen}
        language={user.language}
        onClose={() => setIsAddProductOpen(false)}
        onSubmit={handleAddProductSubmit}
      />

      {/* Inventory: Stock In / Out Modal */}
      <StockInOutModal
        product={stockInOutProduct}
        type={stockInOutType}
        isOpen={!!stockInOutProduct}
        language={user.language}
        onClose={() => setStockInOutProduct(null)}
        onSubmit={handleStockInOutSubmit}
      />

      {/* Inventory: Manual + / - / = Stock Adjustment Modal */}
      <ManualStockModal
        product={manualStockProduct}
        isOpen={!!manualStockProduct}
        language={user.language}
        onClose={() => setManualStockProduct(null)}
        onSubmit={handleManualStockSubmit}
      />

      {/* Catalogue: Offline Category Pack Downloader */}
      <CatalogueDownloadModal
        isOpen={isCatalogueDownloadOpen}
        language={user.language}
        downloadedCategoryIds={downloadedCategories}
        onDownloadCategories={handleDownloadCategories}
        onClose={() => setIsCatalogueDownloadOpen(false)}
      />

      {/* Catalogue: Master Product & Service Browser */}
      <MyCatalogueView
        isOpen={isMyCatalogueOpen}
        user={user}
        myProducts={products}
        downloadedCategories={downloadedCategories}
        onAdoptItem={handleAdoptMasterItem}
        onOpenDownloadModal={() => {
          setIsMyCatalogueOpen(false);
          setIsCatalogueDownloadOpen(true);
        }}
        onSuggestItem={handleSuggestMasterItem}
        onClose={() => setIsMyCatalogueOpen(false)}
      />

      {/* Auth & Device Verification Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalMode}
        defaultLanguage={user.language}
        title={authModalPurpose}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={updated => {
          setUser(updated);
          setSessionValid(true);
          reloadData();
        }}
      />

      {/* Plans & Subscriptions Modal */}
      <SubscriptionModal
        user={user}
        plans={plans}
        isOpen={isPlansModalOpen}
        onClose={() => setIsPlansModalOpen(false)}
        onSelectPlan={handleSelectPlan}
      />
    </div>
  );
}
