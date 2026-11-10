/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Search,
  UserPlus,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Phone,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { Customer, LanguageCode, TransactionType } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { formatCurrency, rupeesToPaise } from '../../utils/money';

interface TransactionFlowModalProps {
  isOpen: boolean;
  type: TransactionType; // 'UDHAAR' = Give Credit; 'JAMA' = Take Payment
  initialCustomer?: Customer | null;
  customers: Customer[];
  language: LanguageCode;
  onClose: () => void;
  onAddCustomer: (name: string, phone: string, address?: string, openingBalancePaise?: number) => Customer;
  onSubmitTransaction: (
    customerId: string,
    type: TransactionType,
    amountPaise: number,
    date: string,
    description?: string,
    paymentMode?: any
  ) => void;
}

export const TransactionFlowModal: React.FC<TransactionFlowModalProps> = ({
  isOpen,
  type,
  initialCustomer,
  customers,
  language,
  onClose,
  onAddCustomer,
  onSubmitTransaction,
}) => {
  const t = getTranslation(language);
  const isUdhaar = type === 'UDHAAR';

  // Step management: 1: select_customer, 2: enter_amount, 3: confirm
  const [step, setStep] = useState<'select_customer' | 'enter_amount' | 'confirm'>('select_customer');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(initialCustomer || null);

  // Search & New Customer
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddNew, setShowAddNew] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');

  // Transaction Inputs
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE'>('CASH');
  const [error, setError] = useState('');

  // Pre-select if customer passed in
  useEffect(() => {
    if (initialCustomer) {
      setSelectedCustomer(initialCustomer);
      setStep('enter_amount');
    } else {
      setSelectedCustomer(null);
      setStep('select_customer');
    }
    setAmountStr('');
    setDescription('');
    setError('');
    setShowAddNew(false);
    setSearchTerm('');
  }, [initialCustomer, isOpen, type]);

  if (!isOpen) return null;

  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phoneNumber.includes(searchTerm)
  );

  const handleCreateAndSelectCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) {
      setError('Please enter customer name');
      return;
    }
    if (!newCustPhone.trim() || newCustPhone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }

    try {
      const created = onAddCustomer(newCustName.trim(), newCustPhone.trim(), newCustAddress.trim() || undefined, 0);
      setSelectedCustomer(created);
      setShowAddNew(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setError('');
      setStep('enter_amount');
    } catch (err: any) {
      setError(err.message || 'Error creating customer');
    }
  };

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) {
      setError('Please select a customer first');
      setStep('select_customer');
      return;
    }
    const paise = rupeesToPaise(amountStr);
    if (paise <= 0) {
      setError('Please enter an amount greater than ₹0');
      return;
    }
    if (description.length > 80) {
      setError('Description must be 80 characters or fewer');
      return;
    }

    setError('');
    setStep('confirm');
  };

  const handleFinalSubmit = () => {
    if (!selectedCustomer) return;
    const paise = rupeesToPaise(amountStr);
    if (paise <= 0) return;

    onSubmitTransaction(
      selectedCustomer.id,
      type,
      paise,
      date,
      description.trim() ? description.trim().slice(0, 80) : undefined,
      !isUdhaar ? paymentMode : undefined
    );

    onClose();
  };

  // Math for confirmation
  const enteredPaise = rupeesToPaise(amountStr || '0');
  const delta = isUdhaar ? enteredPaise : -enteredPaise;
  const balanceAfter = selectedCustomer ? selectedCustomer.currentBalancePaise + delta : 0;

  const quickChips = isUdhaar
    ? ['Monthly Groceries', 'Rice & Atta', 'Cooking Oil & Spices', 'Daily Milk & Bread', 'Personal Advance']
    : ['Cash on Counter', 'Google Pay / UPI', 'PhonePe', 'Bank Transfer', 'Full Balance Settlement'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                isUdhaar ? 'bg-rose-600' : 'bg-emerald-600'
              }`}
            >
              {isUdhaar ? (
                <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
              ) : (
                <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isUdhaar ? t.giveCredit : t.takePayment}
              </h2>
              <p className="text-xs text-slate-500">
                Step{' '}
                {step === 'select_customer' ? '1 of 3: Select Customer' : step === 'enter_amount' ? '2 of 3: Enter Amount' : '3 of 3: Confirm'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="my-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: Select or Create Customer */}
        {step === 'select_customer' && (
          <div className="flex-1 flex flex-col overflow-y-auto pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">{t.selectCustomer}</span>
              <button
                type="button"
                onClick={() => setShowAddNew(!showAddNew)}
                className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{showAddNew ? 'Cancel' : t.addNewCustomer}</span>
              </button>
            </div>

            {/* Inline Add Customer Form */}
            {showAddNew && (
              <form onSubmit={handleCreateAndSelectCustomer} className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2.5">
                <div className="font-bold text-xs text-purple-900">Add New Customer</div>
                <input
                  type="text"
                  required
                  value={newCustName}
                  onChange={e => setNewCustName(e.target.value)}
                  placeholder="Customer Name (e.g. Ramesh Kumar)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={newCustPhone}
                  onChange={e => setNewCustPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit Mobile Number"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
                <input
                  type="text"
                  value={newCustAddress}
                  onChange={e => setNewCustAddress(e.target.value)}
                  placeholder="Address (Optional)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddNew(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
                  >
                    Save &amp; Select
                  </button>
                </div>
              </form>
            )}

            {/* Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder={t.searchCustomerPlaceholder}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            {/* Customer List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-72">
              {filteredCustomers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No matching customers found. Tap "+ Add New Customer" above.
                </div>
              ) : (
                filteredCustomers.map(cust => (
                  <button
                    key={cust.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(cust);
                      setStep('enter_amount');
                    }}
                    className="w-full p-3 rounded-2xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/40 flex items-center justify-between text-left transition-all group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {cust.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 group-hover:text-purple-700 truncate">
                          {cust.name}
                        </div>
                        <div className="text-[11px] text-slate-500">{cust.phoneNumber}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-extrabold tabular-nums ${
                          cust.currentBalancePaise > 0
                            ? 'text-rose-600'
                            : cust.currentBalancePaise < 0
                            ? 'text-emerald-600'
                            : 'text-slate-600'
                        }`}
                      >
                        {formatCurrency(cust.currentBalancePaise)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {cust.currentBalancePaise > 0 ? "You'll Get" : cust.currentBalancePaise < 0 ? "You'll Give" : 'Settled'}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* STEP 2: Enter Amount & Details */}
        {step === 'enter_amount' && selectedCustomer && (
          <form onSubmit={handleProceedToConfirm} className="flex-1 flex flex-col justify-between overflow-y-auto pt-3 space-y-3.5">
            <div className="space-y-3">
              {/* Selected Customer Banner */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Selected Customer</span>
                  <div className="font-bold text-sm text-slate-900">{selectedCustomer.name}</div>
                  <div className="text-xs text-slate-500">{selectedCustomer.phoneNumber}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Current Balance</span>
                  <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(selectedCustomer.currentBalancePaise)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('select_customer')}
                    className="text-[11px] font-bold text-purple-700 hover:text-purple-900 underline"
                  >
                    Change Customer
                  </button>
                </div>
              </div>

              {/* Amount Field */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{t.amount} *</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-400">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    autoFocus
                    required
                    value={amountStr}
                    onChange={e => {
                      setAmountStr(e.target.value);
                      setError('');
                    }}
                    placeholder="0.00"
                    className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-2xl font-black tracking-tight focus:outline-none transition-all tabular-nums ${
                      isUdhaar
                        ? 'border-rose-200 focus:ring-2 focus:ring-rose-500/20 text-rose-700'
                        : 'border-emerald-200 focus:ring-2 focus:ring-emerald-500/20 text-emerald-700'
                    }`}
                  />
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{t.date}</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              {/* Payment Mode (for Jama) */}
              {!isUdhaar && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t.paymentMode}</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['CASH', 'UPI', 'BANK', 'CHEQUE'] as const).map(mode => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPaymentMode(mode)}
                        className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                          paymentMode === mode
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Description (max 80 chars) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">{t.optionalDescription}</label>
                  <span className="text-[11px] text-slate-400">{description.length}/80</span>
                </div>
                <input
                  type="text"
                  maxLength={80}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={t.descriptionPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {quickChips.map(chip => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setDescription(chip)}
                      className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('select_customer')}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                &larr; Choose Different Customer
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs"
              >
                <span>Review &amp; Confirm</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: Confirm Transaction Details */}
        {step === 'confirm' && selectedCustomer && (
          <div className="flex-1 flex flex-col justify-between overflow-y-auto pt-3 space-y-4">
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-purple-50/50 border border-slate-200 text-center space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  {isUdhaar ? 'Credit Being Given (Udhaar)' : 'Payment Being Received (Jama)'}
                </span>
                <div
                  className={`text-3xl font-black tabular-nums ${
                    isUdhaar ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {isUdhaar ? '-' : '+'} {formatCurrency(enteredPaise)}
                </div>
                <div className="text-xs text-slate-700 font-semibold">
                  Customer: <span className="font-extrabold text-slate-900">{selectedCustomer.name}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction Date:</span>
                  <span className="font-bold text-slate-800">{date}</span>
                </div>
                {!isUdhaar && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment Mode:</span>
                    <span className="font-bold text-slate-800">{paymentMode}</span>
                  </div>
                )}
                {description && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Note:</span>
                    <span className="font-semibold text-slate-800 max-w-[200px] truncate">{description}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 flex justify-between">
                  <span className="text-slate-500">Current Outstanding:</span>
                  <span className="font-bold tabular-nums text-slate-800">
                    {formatCurrency(selectedCustomer.currentBalancePaise)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-1">
                  <span className="text-purple-900">New Outstanding Balance:</span>
                  <span
                    className={`tabular-nums font-black ${
                      balanceAfter > 0 ? 'text-rose-700' : balanceAfter < 0 ? 'text-emerald-700' : 'text-slate-800'
                    }`}
                  >
                    {formatCurrency(balanceAfter)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Saved locally with offline durability and queued for cloud sync.</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('enter_amount')}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                &larr; Edit Details
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                className={`px-6 py-3 rounded-2xl font-bold text-sm text-white shadow-md active:scale-[0.98] transition-all ${
                  isUdhaar ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                }`}
              >
                {t.confirm}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
