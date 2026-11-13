/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  Search,
  ShoppingCart,
  User,
  CheckCircle2,
  Receipt,
  ArrowLeft,
  X,
  CreditCard,
  Banknote,
  Smartphone,
  BookOpen,
  Ban,
  AlertTriangle
} from 'lucide-react';
import {
  Bill,
  BillItem,
  BillPaymentMethod,
  Customer,
  Product,
  Shop,
  UserProfile
} from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface BillingViewProps {
  user: UserProfile;
  shop: Shop;
  products: Product[];
  customers: Customer[];
  bills: Bill[];
  onCreateBill: (billData: Omit<Bill, 'id' | 'createdAt'>) => Bill;
  onAddCustomer: () => void;
  onCancelBill?: (billId: string, reason: string) => void;
}

export const BillingView: React.FC<BillingViewProps> = ({
  user,
  shop,
  products,
  customers,
  bills,
  onCreateBill,
  onAddCustomer,
  onCancelBill,
}) => {
  const t = getTranslation(user.language);

  // Tab: 'create' or 'history'
  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [cancellingBill, setCancellingBill] = useState<Bill | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  // Billing state
  const [items, setItems] = useState<BillItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [discountRupees, setDiscountRupees] = useState<string>('0');
  const [paymentMethod, setPaymentMethod] = useState<BillPaymentMethod>('CASH');
  const [splitCashRupees, setSplitCashRupees] = useState<string>('');
  const [splitUpiRupees, setSplitUpiRupees] = useState<string>('');
  const [isGstBill, setIsGstBill] = useState<boolean>(shop.isGstEnabled || false);
  const [notes, setNotes] = useState<string>('');

  // Item selector modal / inline
  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  // Custom Item Modal
  const [isCustomItemOpen, setIsCustomItemOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customUnit, setCustomUnit] = useState('pcs');
  const [customPriceRupees, setCustomPriceRupees] = useState('');
  const [customGstRate, setCustomGstRate] = useState<number>(0);

  // Bill Success / Preview Modal
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);

  // Calculate totals
  const subtotalPaise = items.reduce((sum, item) => sum + item.totalPaise, 0);
  const discountPaise = rupeesToPaise(Number(discountRupees) || 0);
  const totalTaxPaise = items.reduce((sum, item) => sum + (item.taxPaise || 0), 0);
  const finalAmountPaise = Math.max(0, subtotalPaise - discountPaise);

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  // Add product from inventory
  const handleAddProduct = (prod: Product) => {
    const existingIndex = items.findIndex(item => item.productId === prod.id);
    const gstRate = isGstBill ? 18 : 0;
    const price = prod.sellingPricePaise;
    const tax = Math.round((price * gstRate) / 100);
    const itemTotal = price + (isGstBill ? tax : 0);

    if (existingIndex >= 0) {
      const updated = [...items];
      const cur = updated[existingIndex];
      const newQty = cur.quantity + 1;
      const newTax = Math.round((price * newQty * (cur.gstRatePercent || 0)) / 100);
      updated[existingIndex] = {
        ...cur,
        quantity: newQty,
        taxPaise: isGstBill ? newTax : 0,
        totalPaise: (price * newQty) + (isGstBill ? newTax : 0),
      };
      setItems(updated);
    } else {
      const newItem: BillItem = {
        productId: prod.id,
        productName: prod.name,
        unit: prod.unit,
        quantity: 1,
        pricePaise: prod.sellingPricePaise,
        gstRatePercent: gstRate,
        taxPaise: isGstBill ? tax : 0,
        totalPaise: itemTotal,
      };
      setItems([...items, newItem]);
    }
    setIsProductPickerOpen(false);
  };

  // Add custom non-inventory item
  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customPriceRupees) return;
    const pricePaise = rupeesToPaise(Number(customPriceRupees));
    const qty = Number(customQty) || 1;
    const taxPaise = isGstBill ? Math.round((pricePaise * qty * customGstRate) / 100) : 0;
    const totalPaise = (pricePaise * qty) + taxPaise;

    const newItem: BillItem = {
      productName: customName.trim(),
      unit: customUnit,
      quantity: qty,
      pricePaise,
      gstRatePercent: isGstBill ? customGstRate : 0,
      taxPaise,
      totalPaise,
    };
    setItems([...items, newItem]);
    setCustomName('');
    setCustomQty('1');
    setCustomPriceRupees('');
    setCustomGstRate(0);
    setIsCustomItemOpen(false);
  };

  const updateItemQuantity = (index: number, newQty: number) => {
    if (newQty <= 0) {
      setItems(items.filter((_, i) => i !== index));
      return;
    }
    const updated = [...items];
    const item = updated[index];
    const tax = isGstBill ? Math.round((item.pricePaise * newQty * (item.gstRatePercent || 0)) / 100) : 0;
    updated[index] = {
      ...item,
      quantity: newQty,
      taxPaise: tax,
      totalPaise: (item.pricePaise * newQty) + tax,
    };
    setItems(updated);
  };

  const [billingError, setBillingError] = useState<string>('');

  const handleCheckout = () => {
    if (items.length === 0) {
      setBillingError('Please add at least one item to the bill');
      return;
    }
    if (paymentMethod === 'UDHAAR' && !selectedCustomerId) {
      setBillingError('Please select a customer for Udhaar (Credit) billing');
      return;
    }
    setBillingError('');

    const billNumber = `INV-${new Date().getFullYear()}-${String(bills.length + 101).padStart(4, '0')}`;
    const today = new Date().toISOString();

    let splitDetails;
    if (paymentMethod === 'SPLIT') {
      const cash = rupeesToPaise(Number(splitCashRupees) || 0);
      const upi = rupeesToPaise(Number(splitUpiRupees) || 0);
      splitDetails = { cashPaise: cash, upiPaise: upi };
    }

    const bill = onCreateBill({
      billNumber,
      shopId: shop.id,
      customerId: selectedCustomerId || undefined,
      customerName: selectedCustomer ? selectedCustomer.name : undefined,
      date: today,
      items,
      subtotalPaise,
      discountPaise,
      taxPaise: totalTaxPaise,
      finalAmountPaise,
      paymentMethod,
      splitDetails,
      isGstBill,
      notes: notes.trim() || undefined,
    });

    // Reset form
    setItems([]);
    setSelectedCustomerId('');
    setDiscountRupees('0');
    setPaymentMethod('CASH');
    setSplitCashRupees('');
    setSplitUpiRupees('');
    setNotes('');

    // Show preview modal
    setPreviewBill(bill);
  };

  const filteredProducts = products.filter(
    p =>
      p.isActive !== false &&
      (p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
        p.sku.toLowerCase().includes(productSearch.toLowerCase()) ||
        (p.category && p.category.toLowerCase().includes(productSearch.toLowerCase())))
  );

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Top Header & Tab Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-purple-600" />
            Billing &amp; Point of Sale
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Quick item sales, inventory deduction, GST calculation &amp; instant bill printing
          </p>
        </div>

        <div className="flex p-1 bg-slate-100 rounded-2xl w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('create')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'create'
                ? 'bg-white text-purple-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create New Bill
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'history'
                ? 'bg-white text-purple-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bill History ({bills.length})
          </button>
        </div>
      </div>

      {activeTab === 'create' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Item builder (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Quick Action Buttons for adding items */}
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setIsProductPickerOpen(true)}
                className="flex-1 py-3 px-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm shadow-purple-500/20 transition-colors"
              >
                <Search className="w-4 h-4" />
                Select From Inventory
              </button>
              <button
                onClick={() => setIsCustomItemOpen(true)}
                className="py-3 px-4 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4 text-purple-600" />
                Custom Item
              </button>
            </div>

            {/* Items Table Card */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="font-bold text-sm text-slate-800">
                  Cart Items ({items.length})
                </span>
                {items.length > 0 && (
                  <button
                    onClick={() => setItems([])}
                    className="text-xs font-semibold text-rose-600 hover:text-rose-800"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <ShoppingCart className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-sm text-slate-600">No items added yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Select products from your inventory or add custom items to start billing
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <div key={idx} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-slate-900 truncate">
                          {item.productName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatCurrency(item.pricePaise)} / {item.unit}
                          {item.gstRatePercent ? ` • ${item.gstRatePercent}% GST` : ''}
                        </div>
                      </div>

                      {/* Quantity counter */}
                      <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
                        <button
                          onClick={() => updateItemQuantity(idx, item.quantity - 1)}
                          className="px-2.5 py-1 text-slate-600 hover:text-slate-900 font-bold text-sm"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-bold text-slate-800 min-w-[28px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateItemQuantity(idx, item.quantity + 1)}
                          className="px-2.5 py-1 text-slate-600 hover:text-slate-900 font-bold text-sm"
                        >
                          +
                        </button>
                      </div>

                      {/* Total */}
                      <div className="text-right min-w-[70px]">
                        <div className="font-black text-sm text-slate-900 tabular-nums">
                          {formatCurrency(item.totalPaise)}
                        </div>
                        <button
                          onClick={() => setItems(items.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-600 p-0.5 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bill Options Card */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-slate-800">Bill Configuration</h3>
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Apply GST Tax Rates</span>
                  <span className="text-[11px] text-slate-500">Enable GST calculations and tax breakdown</span>
                </div>
                <input
                  type="checkbox"
                  checked={isGstBill}
                  onChange={e => setIsGstBill(e.target.checked)}
                  className="w-5 h-5 accent-purple-600 rounded-md cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Optional Bill Notes / Terms
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="e.g. Goods once sold cannot be returned"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Customer, Payment & Checkout (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Customer Link Card */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-purple-600" />
                  Link Customer (Optional)
                </span>
                <button
                  onClick={onAddCustomer}
                  className="text-xs font-bold text-purple-600 hover:text-purple-800 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New
                </button>
              </div>

              <select
                value={selectedCustomerId}
                onChange={e => setSelectedCustomerId(e.target.value)}
                className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
              >
                <option value="">Walk-in Customer (Unlinked)</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phoneNumber}) - Bal: {formatCurrency(c.currentBalancePaise)}
                  </option>
                ))}
              </select>

              {paymentMethod === 'UDHAAR' && !selectedCustomerId && (
                <div className="p-2 rounded-xl bg-amber-50 text-amber-800 text-xs font-semibold border border-amber-200">
                  Customer must be selected for Udhaar (Credit) billing!
                </div>
              )}
            </div>

            {/* Payment Method Selector */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-sm text-slate-800">Payment Mode</h3>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'CASH' as BillPaymentMethod, label: 'Cash', icon: Banknote },
                  { id: 'UPI' as BillPaymentMethod, label: 'UPI / QR', icon: Smartphone },
                  { id: 'CARD' as BillPaymentMethod, label: 'Card / POS', icon: CreditCard },
                  { id: 'UDHAAR' as BillPaymentMethod, label: 'Udhaar (Credit)', icon: BookOpen },
                  { id: 'SPLIT' as BillPaymentMethod, label: 'Split (Cash+UPI)', icon: Receipt },
                ].map(pm => {
                  const Icon = pm.icon;
                  const isSel = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all ${
                        isSel
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[11px] font-bold">{pm.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Split inputs if SPLIT */}
              {paymentMethod === 'SPLIT' && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase">Cash Amount (₹)</label>
                    <input
                      type="number"
                      value={splitCashRupees}
                      onChange={e => setSplitCashRupees(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 uppercase">UPI Amount (₹)</label>
                    <input
                      type="number"
                      value={splitUpiRupees}
                      onChange={e => setSplitUpiRupees(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 mt-1"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Total Calculation & Checkout Button */}
            <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-lg space-y-3">
              <div className="space-y-1.5 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-white">{formatCurrency(subtotalPaise)}</span>
                </div>
                {isGstBill && (
                  <div className="flex justify-between">
                    <span>Total GST Tax:</span>
                    <span className="font-semibold text-white">{formatCurrency(totalTaxPaise)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span>Discount (₹):</span>
                  <input
                    type="number"
                    min="0"
                    value={discountRupees}
                    onChange={e => setDiscountRupees(e.target.value)}
                    className="w-20 px-2 py-0.5 text-xs rounded-lg bg-slate-800 text-white border border-slate-700 text-right focus:outline-none"
                  />
                </div>
                <div className="border-t border-slate-800 pt-2 flex items-center justify-between text-base sm:text-lg font-black text-white">
                  <span>Final Payable:</span>
                  <span className="text-emerald-400">{formatCurrency(finalAmountPaise)}</span>
                </div>
              </div>

              {billingError && (
                <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{billingError}</span>
                </div>
              )}

              <button
                onClick={handleCheckout}
                disabled={items.length === 0}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                Complete Bill &amp; Print
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Bill History Tab */
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
          <h2 className="font-bold text-base text-slate-900 mb-4">Past Bills &amp; Receipts</h2>
          {bills.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <Receipt className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="font-semibold text-slate-600">No bills generated yet</p>
              <p className="text-xs text-slate-400">Create your first bill to view history</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {bills.map(b => {
                const isCancelled = b.status === 'CANCELLED';
                return (
                  <div key={b.id} className={`py-3.5 flex items-center justify-between gap-3 ${isCancelled ? 'opacity-80 bg-rose-50/40 px-3 rounded-2xl border border-rose-100' : ''}`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-black text-sm ${isCancelled ? 'line-through text-slate-500' : 'text-slate-900'}`}>{b.billNumber}</span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {b.paymentMethod}
                        </span>
                        {isCancelled && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                            Cancelled
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {new Date(b.date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {b.customerName ? ` • Customer: ${b.customerName}` : ' • Walk-in'}
                        {isCancelled && b.cancellationReason && (
                          <span className="block text-rose-600 font-medium text-[11px] mt-0.5">
                            Reason: {b.cancellationReason}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                      <span className={`font-black text-sm sm:text-base tabular-nums ${isCancelled ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {formatCurrency(b.finalAmountPaise)}
                      </span>
                      {!isCancelled && onCancelBill && (
                        <button
                          onClick={() => {
                            setCancellingBill(b);
                            setCancelReason('');
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Cancel / Void Bill"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => setPreviewBill(b)}
                        className="p-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 transition-colors"
                        title="View & Print Bill"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CANCEL BILL MODAL */}
      {cancellingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-black text-base text-slate-900">Cancel &amp; Void Bill</h3>
                <p className="text-xs text-slate-500">{cancellingBill.billNumber}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Cancelling this bill will automatically restore product inventory stocks and create offsetting reversal entries on the customer or cashbook ledger.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Cancellation Reason *</label>
              <input
                type="text"
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="e.g. Customer returned goods / Billing error"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                autoFocus
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancellingBill(null)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
              >
                Keep Bill
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim()}
                onClick={() => {
                  if (onCancelBill && cancellingBill) {
                    onCancelBill(cancellingBill.id, cancelReason.trim());
                    setCancellingBill(null);
                  }
                }}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT PICKER MODAL */}
      {isProductPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 shadow-2xl border border-slate-100 flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Select Product from Inventory</h3>
              <button
                onClick={() => setIsProductPickerOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative my-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                placeholder="Search products by name or SKU..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div className="overflow-y-auto space-y-1.5 flex-1 pr-1">
              {filteredProducts.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No matching products in inventory.
                </div>
              ) : (
                filteredProducts.map(prod => {
                  const isService = prod.itemType === 'SERVICE';
                  const isTracked = !isService && prod.isStockTracked !== false;
                  return (
                    <button
                      key={prod.id}
                      onClick={() => handleAddProduct(prod)}
                      className="w-full p-3 rounded-2xl border border-slate-100 hover:border-purple-200 bg-slate-50/70 hover:bg-purple-50/50 flex items-center justify-between transition-colors text-left"
                    >
                      <div>
                        <div className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
                          <span>{prod.name}</span>
                          {isService && (
                            <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-sm bg-indigo-100 text-indigo-700">
                              {t.serviceLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isService
                            ? `${t.serviceLabel} · ${prod.unit}`
                            : isTracked
                            ? `Stock: ${prod.availableQuantity} ${prod.unit}`
                            : `${t.untrackedLabel} · ${prod.unit}`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-xs sm:text-sm text-purple-700">
                          {formatCurrency(prod.sellingPricePaise)}
                        </div>
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-sm">
                          + Add
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM ITEM MODAL */}
      {isCustomItemOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleAddCustomItem}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Add Custom Item</h3>
              <button
                type="button"
                onClick={() => setIsCustomItemOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
              <input
                type="text"
                required
                value={customName}
                onChange={e => setCustomName(e.target.value)}
                placeholder="e.g. Special Sweets Box"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  required
                  value={customQty}
                  onChange={e => setCustomQty(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                <select
                  value={customUnit}
                  onChange={e => setCustomUnit(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                >
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="litre">litre</option>
                  <option value="packet">packet</option>
                  <option value="box">box</option>
                  <option value="metre">metre</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Price per unit (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={customPriceRupees}
                onChange={e => setCustomPriceRupees(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>

            {isGstBill && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GST Rate</label>
                <select
                  value={customGstRate}
                  onChange={e => setCustomGstRate(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                  <option value={28}>28%</option>
                </select>
              </div>
            )}

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsCustomItemOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
              >
                Add Item
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BILL PREVIEW / PRINT MODAL */}
      {previewBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-black text-base text-slate-900">Tax Invoice &amp; Receipt</h3>
              </div>
              <button
                onClick={() => setPreviewBill(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Area */}
            <div id="printable-bill" className="overflow-y-auto py-4 space-y-4 text-slate-800 text-xs">
              {previewBill.status === 'CANCELLED' && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-center font-bold">
                  ⚠️ THIS INVOICE IS CANCELLED &amp; VOIDED
                  {previewBill.cancellationReason && (
                    <div className="text-[11px] font-normal text-rose-600 mt-0.5">
                      Reason: {previewBill.cancellationReason}
                    </div>
                  )}
                </div>
              )}
              <div className="text-center pb-3 border-b border-dashed border-slate-200">
                <h2 className="text-base sm:text-lg font-black text-slate-900">{shop.name}</h2>
                <p className="text-slate-500 text-[11px]">{shop.address}</p>
                <p className="text-slate-500 text-[11px]">Phone: {shop.phoneNumber}</p>
                {shop.gstNumber && (
                  <p className="text-purple-700 font-bold text-[10px]">GSTIN: {shop.gstNumber}</p>
                )}
              </div>

              <div className="flex justify-between text-[11px] pb-2 border-b border-slate-100">
                <div>
                  <span className="font-bold text-slate-600">Bill No:</span> {previewBill.billNumber}
                  <br />
                  <span className="font-bold text-slate-600">Date:</span>{' '}
                  {new Date(previewBill.date).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-600">Customer:</span>{' '}
                  {previewBill.customerName || 'Walk-in'}
                  <br />
                  <span className="font-bold text-slate-600">Mode:</span> {previewBill.paymentMethod}
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold">
                    <th className="py-1">Item</th>
                    <th className="py-1 text-center">Qty</th>
                    <th className="py-1 text-right">Rate</th>
                    <th className="py-1 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewBill.items.map((item, i) => (
                    <tr key={i} className="py-1.5">
                      <td className="py-1.5 font-medium text-slate-900">
                        {item.productName}
                        {item.gstRatePercent ? (
                          <span className="text-[9px] text-slate-400 block">GST {item.gstRatePercent}%</span>
                        ) : null}
                      </td>
                      <td className="py-1.5 text-center text-slate-600">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {formatCurrency(item.pricePaise)}
                      </td>
                      <td className="py-1.5 text-right font-bold text-slate-900">
                        {formatCurrency(item.totalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Bill Totals */}
              <div className="space-y-1 pt-2 border-t border-slate-200 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal:</span>
                  <span className="font-medium text-slate-900">{formatCurrency(previewBill.subtotalPaise)}</span>
                </div>
                {previewBill.discountPaise > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount:</span>
                    <span>-{formatCurrency(previewBill.discountPaise)}</span>
                  </div>
                )}
                {previewBill.taxPaise > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax (GST):</span>
                    <span>{formatCurrency(previewBill.taxPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-sm text-slate-900 pt-1 border-t border-dashed border-slate-200">
                  <span>Grand Total:</span>
                  <span className="text-purple-700">{formatCurrency(previewBill.finalAmountPaise)}</span>
                </div>
              </div>

              {previewBill.notes && (
                <div className="text-[10px] text-slate-500 italic text-center pt-2">
                  "{previewBill.notes}"
                </div>
              )}

              <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed border-slate-200">
                Thank you for your business! Powered by KhataEasy.
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex gap-2">
              <button
                onClick={() => setPreviewBill(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 flex items-center justify-center gap-1.5 shadow-sm shadow-purple-500/20"
              >
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
