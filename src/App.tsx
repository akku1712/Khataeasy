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
  BorrowedLentRecord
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
import { ReportsView } from './components/reports/ReportsView';
import { ReminderModal } from './components/reminders/ReminderModal';
import { PassbookBackupView } from './components/passbook/PassbookBackupView';
import { PassbookPrintModal } from './components/passbook/PassbookPrintModal';
import { SubscriptionModal } from './components/subscription/SubscriptionModal';
import { AdminConsoleView } from './components/admin/AdminConsoleView';

// Personal Mode Views
import { PersonalDashboard } from './components/personal/PersonalDashboard';
import { PersonalExpenseTracker } from './components/personal/PersonalExpenseTracker';
import { BillRemindersView } from './components/personal/BillRemindersView';
import { ShoppingListsView } from './components/personal/ShoppingListsView';
import { SavingsGoalsView } from './components/personal/SavingsGoalsView';
import { EverydayCalculatorsView } from './components/personal/EverydayCalculatorsView';
import { BorrowedLentView } from './components/personal/BorrowedLentView';
import { VoiceEntryModal } from './components/personal/VoiceEntryModal';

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
  const [isAdminConsoleOpen, setIsAdminConsoleOpen] = useState(false);
  const [isVoiceEntryOpen, setIsVoiceEntryOpen] = useState(false);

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

  // Inventory Modals
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [stockInOutProduct, setStockInOutProduct] = useState<Product | null>(null);
  const [stockInOutType, setStockInOutType] = useState<'IN' | 'OUT'>('IN');

  // Refresh helper
  const reloadData = () => {
    setUser(storage.getUser());
    setShop(storage.getActiveShop());
    setShops(storage.getShops());
    setCustomers(storage.getCustomers());
    setCustomerTxs(storage.getCustomerTransactions());
    setSuppliers(storage.getSuppliers());
    setSupplierTxs(storage.getSupplierTransactions());
    setProducts(storage.getProducts());
    setStockMovements(storage.getStockMovements());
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
  };

  // Online / Offline Listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setTimeout(() => {
        storage.clearSyncQueue();
        setPendingSyncCount(0);
      }, 1000);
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
      if (isVoiceEntryOpen) {
        setIsVoiceEntryOpen(false);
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
    isVoiceEntryOpen,
    isPlansModalOpen,
    reminderCustomer,
    passbookCustomer,
    isSupplierTxModalOpen,
    isAddProductOpen,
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
  const handleCompleteOnboarding = (language: LanguageCode, mode: AppMode) => {
    const updated = storage.updateUser({
      language,
      preferredMode: mode,
      hasCompletedOnboarding: true,
    });
    setUser(updated);
    setCurrentTab(mode === 'personal' ? 'p_home' : 'home');
    reloadData();
  };

  // Language update
  const handleSelectLanguage = (lang: LanguageCode) => {
    const updated = storage.updateUser({ language: lang });
    setUser(updated);
  };

  // Plan update
  const handleSelectPlan = (plan: PlanType) => {
    const updated = storage.updateUser({
      plan,
      hasCloudPlus: plan === 'cloud_plus' || plan === 'premium_monthly' || plan === 'premium_yearly',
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

  // Inventory handlers
  const handleAddProductSubmit = (prod: Omit<Product, 'id' | 'updatedAt' | 'shopId'>) => {
    storage.addProduct(prod);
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

  // Shop Switch & Settings
  const handleSelectShop = (shopId: string) => {
    localStorage.setItem('khata_active_shop_id', JSON.stringify(shopId));
    storage.updateUser({ activeShopId: shopId });
    reloadData();
  };

  const handleCreateShop = (name: string, category: string, phone: string, address: string) => {
    storage.createShop(name, category, phone, address);
    reloadData();
  };

  const handleUpdatePlanPrice = (planId: string, price: number) => {
    storage.updatePlanPrice(planId, price);
    reloadData();
  };

  const handleResetSampleData = () => {
    storage.resetToSampleData();
    reloadData();
  };

  // --- 1. Onboarding Gate ---
  if (!user.hasCompletedOnboarding) {
    return (
      <OnboardingFlow
        initialLanguage={user.language}
        onComplete={handleCompleteOnboarding}
      />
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
        onOpenAdmin={() => setIsAdminConsoleOpen(true)}
        onOpenPlans={() => setIsPlansModalOpen(true)}
        onOpenShopSwitch={() => setIsProfileModalOpen(true)}
        onToggleMode={handleToggleMode}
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

          {/* Tab: Inventory */}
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
              onOpenVoiceEntry={() => setIsVoiceEntryOpen(true)}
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
          {currentTab === 'settings' && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Settings &amp; Preferences</h2>
                <p className="text-xs text-slate-500 mb-4">
                  Manage active profile, shop details, app language, mode and cloud backup.
                </p>

                <div className="space-y-2.5">
                  <button
                    onClick={() => handleToggleMode(isShopMode ? 'personal' : 'shop')}
                    className="w-full p-3.5 rounded-2xl bg-purple-50 hover:bg-purple-100 border border-purple-200 flex items-center justify-between text-xs font-bold text-purple-900 transition-colors"
                  >
                    <span>Switch Mode (Currently: {isShopMode ? 'Shop Mode' : 'Personal Mode'})</span>
                    <span className="text-purple-700 font-extrabold">Switch &rarr;</span>
                  </button>

                  <button
                    onClick={() => setIsProfileModalOpen(true)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                  >
                    <span>Edit Profile &amp; Manage Shops</span>
                    <span className="text-purple-700">Open &rarr;</span>
                  </button>

                  <button
                    onClick={() => setIsLanguageModalOpen(true)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                  >
                    <span>Change Language ({user.language.toUpperCase()})</span>
                    <span className="text-purple-700">Change &rarr;</span>
                  </button>

                  <button
                    onClick={() => setIsPlansModalOpen(true)}
                    className="w-full p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800 transition-colors"
                  >
                    <span>Subscription Plan ({user.plan.replace('_', ' ')})</span>
                    <span className="text-purple-700">Manage &rarr;</span>
                  </button>

                  <button
                    onClick={() => setIsAdminConsoleOpen(true)}
                    className="w-full p-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center justify-between text-xs font-bold text-rose-900 transition-colors"
                  >
                    <span>Platform Admin Console</span>
                    <span className="text-rose-700">Access &rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          )}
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
        onOpenAdmin={() => setIsAdminConsoleOpen(true)}
        onResetData={handleResetSampleData}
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
        onOpenAdmin={() => setIsAdminConsoleOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onOpenVoiceEntry={() => setIsVoiceEntryOpen(true)}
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

      {/* Multilingual Voice Assistant Modal */}
      <VoiceEntryModal
        isOpen={isVoiceEntryOpen}
        user={user}
        onClose={() => setIsVoiceEntryOpen(false)}
        onConfirmDraft={draft => {
          if (isShopMode) {
            handleAddShopExpense({
              shopId: shop.id,
              date: draft.date,
              category: draft.category as any,
              amountPaise: draft.amountPaise,
              description: draft.description,
              paymentMethod: 'UPI',
            });
          } else {
            handleAddPersonalTx({
              userId: user.id,
              date: draft.date,
              type: draft.type,
              category: draft.category,
              amountPaise: draft.amountPaise,
              description: draft.description,
            });
          }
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

      {/* Admin Console View */}
      {isAdminConsoleOpen && (
        <AdminConsoleView
          user={user}
          shops={shops}
          plans={plans}
          auditLogs={auditLogs}
          onClose={() => setIsAdminConsoleOpen(false)}
          onUpdatePlanPrice={handleUpdatePlanPrice}
        />
      )}
    </div>
  );
}
