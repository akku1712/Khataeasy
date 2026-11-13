/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Volume2,
  ArrowRight,
  UserCheck,
  Edit2,
  HelpCircle,
  Phone,
  Package,
  Boxes,
  Plus,
  Minus,
  Layers,
} from 'lucide-react';
import { LanguageCode, UserProfile, Customer, Supplier, TransactionType, Product } from '../../types';
import { formatCurrency, rupeesToPaise, paiseToRupees } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';
import {
  parseVoiceInput,
  ParsedVoiceKhata,
  parseVoiceStock,
  ParsedVoiceStock,
  isStockVoiceCommand,
} from '../../services/voice/speechParser';

interface UniversalVoiceModalProps {
  isOpen: boolean;
  user: UserProfile;
  customers: Customer[];
  suppliers: Supplier[];
  products?: Product[];
  mode: 'shop' | 'personal';
  onClose: () => void;
  onSaveCustomerTransaction: (params: {
    customerId: string;
    customerName: string;
    type: TransactionType;
    amountPaise: number;
    paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';
    description: string;
    date: string;
  }) => void;
  onSavePersonalTransaction?: (params: {
    type: 'EXPENSE' | 'INCOME';
    category: string;
    amountPaise: number;
    description: string;
    date: string;
  }) => void;
  onAdjustStock?: (params: {
    productId: string;
    productName: string;
    action: 'ADD' | 'REDUCE' | 'SET';
    quantity: number;
    reason: string;
  }) => void;
}

export const UniversalVoiceModal: React.FC<UniversalVoiceModalProps> = ({
  isOpen,
  user,
  customers,
  suppliers,
  products = [],
  mode,
  onClose,
  onSaveCustomerTransaction,
  onSavePersonalTransaction,
  onAdjustStock,
}) => {
  if (!isOpen) return null;

  const t = getTranslation(user.language);

  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(user.language);
  const [parsedDraft, setParsedDraft] = useState<ParsedVoiceKhata | null>(null);
  const [parsedStockDraft, setParsedStockDraft] = useState<ParsedVoiceStock | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable confirmation fields (Khata)
  const [editTargetName, setEditTargetName] = useState('');
  const [editAmountRupees, setEditAmountRupees] = useState<string>('0');
  const [editTxType, setEditTxType] = useState<TransactionType>('UDHAAR');
  const [editPaymentMode, setEditPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE'>('CASH');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  // Editable confirmation fields (Stock)
  const [editStockQty, setEditStockQty] = useState<string>('1');
  const [editStockAction, setEditStockAction] = useState<'ADD' | 'REDUCE' | 'SET'>('ADD');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  // Map LanguageCode to speech recognition BCP-47
  const langCodeMap: Record<LanguageCode, string> = {
    en: 'en-IN',
    hi: 'hi-IN',
    te: 'te-IN',
    ta: 'ta-IN',
    kn: 'kn-IN',
    ml: 'ml-IN',
    mr: 'mr-IN',
    bn: 'bn-IN',
  };

  // Start speech recognition
  useEffect(() => {
    let recognition: any = null;

    if (isListening) {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setErrorMsg('Microphone API not supported on this device/browser. Please type your phrase below.');
        setIsListening(false);
        return;
      }

      try {
        recognition = new SpeechRecognition();
        recognition.lang = langCodeMap[selectedLang] || 'en-IN';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
          setErrorMsg(null);
        };

        recognition.onresult = (event: any) => {
          const text = event.results[0][0].transcript;
          setSpokenText(text);
          handleRunParser(text);
          setIsListening(false);
        };

        recognition.onerror = () => {
          setErrorMsg('Could not hear clearly. Please speak closer to microphone or type below.');
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognition.start();
      } catch (err) {
        setErrorMsg('Microphone access denied or unavailable.');
        setIsListening(false);
      }
    }

    return () => {
      if (recognition) {
        recognition.stop();
      }
    };
  }, [isListening, selectedLang]);

  const handleRunParser = (text: string) => {
    if (!text.trim()) return;

    // Check if spoken command is a stock update in Shop Mode
    if (mode === 'shop' && products.length > 0 && isStockVoiceCommand(text, products)) {
      const stock = parseVoiceStock(text, selectedLang, products);
      setParsedStockDraft(stock);
      setParsedDraft(null);
      setEditTargetName(stock.productName);
      setEditStockQty(stock.quantity.toString());
      setEditStockAction(stock.action);
      setSelectedProductId(stock.matchedProductId || null);
      return;
    }

    // Default: Customer or Supplier Khata entry
    setParsedStockDraft(null);
    const draft = parseVoiceInput(text, selectedLang, mode, customers, suppliers);
    setParsedDraft(draft);
    setEditTargetName(draft.targetName);
    setEditAmountRupees(draft.amountRupees.toString());
    setEditTxType(draft.txType === 'JAMA' ? 'JAMA' : 'UDHAAR');
    setEditPaymentMode(draft.paymentMode);
    setSelectedCustomerId(draft.matchedCustomerId || null);
  };

  const handleSelectAmbiguousCustomer = (customer: { id: string; name: string }) => {
    setSelectedCustomerId(customer.id);
    setEditTargetName(customer.name);
    if (parsedDraft) {
      setParsedDraft({
        ...parsedDraft,
        matchedCustomerId: customer.id,
        ambiguousCandidates: undefined,
      });
    }
  };

  const handleSelectAmbiguousProduct = (product: { id: string; name: string }) => {
    setSelectedProductId(product.id);
    setEditTargetName(product.name);
    if (parsedStockDraft) {
      setParsedStockDraft({
        ...parsedStockDraft,
        matchedProductId: product.id,
        ambiguousProducts: undefined,
      });
    }
  };

  const handleConfirmAndSave = () => {
    // 1. Stock Confirmation
    if (parsedStockDraft && onAdjustStock) {
      const qty = parseFloat(editStockQty) || 0;
      if (qty <= 0 && editStockAction !== 'SET') {
        setErrorMsg('Please specify a valid quantity greater than 0');
        return;
      }
      let finalProdId = selectedProductId;
      if (!finalProdId) {
        const found = products.find(p => p.name.toLowerCase() === editTargetName.toLowerCase());
        if (found) finalProdId = found.id;
      }
      if (!finalProdId) {
        setErrorMsg('Product not found in inventory. Please select or add the product first.');
        return;
      }
      onAdjustStock({
        productId: finalProdId,
        productName: editTargetName,
        action: editStockAction,
        quantity: qty,
        reason: parsedStockDraft.reason || spokenText || 'Voice stock update',
      });
      onClose();
      return;
    }

    // 2. Khata Confirmation
    const amountNum = parseFloat(editAmountRupees) || 0;
    if (amountNum <= 0) {
      setErrorMsg('Please specify a valid amount greater than ₹0');
      return;
    }

    if (mode === 'shop') {
      let finalCustId = selectedCustomerId;

      // If no matched customer, find or create
      if (!finalCustId) {
        const found = customers.find(c => c.name.toLowerCase() === editTargetName.toLowerCase());
        finalCustId = found ? found.id : 'temp_' + Date.now();
      }

      onSaveCustomerTransaction({
        customerId: finalCustId,
        customerName: editTargetName,
        type: editTxType,
        amountPaise: rupeesToPaise(amountNum),
        paymentMode: editPaymentMode,
        description: parsedDraft?.notes || spokenText || 'Voice entry',
        date: parsedDraft?.date || new Date().toISOString().slice(0, 10),
      });
    } else if (onSavePersonalTransaction) {
      onSavePersonalTransaction({
        type: parsedDraft?.txType === 'INCOME' ? 'INCOME' : 'EXPENSE',
        category: editTargetName || 'Other',
        amountPaise: rupeesToPaise(amountNum),
        description: parsedDraft?.notes || spokenText || 'Voice entry',
        date: parsedDraft?.date || new Date().toISOString().slice(0, 10),
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                {mode === 'shop' ? 'Voice Khata (Shop)' : 'Voice Entry (Personal)'}
              </h3>
              <p className="text-[11px] text-slate-500">Fast, local, offline voice entry in 8 languages</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language selector chips */}
        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
            Speaking Language
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { code: 'hi' as const, label: 'हिन्दी' },
              { code: 'en' as const, label: 'English' },
              { code: 'te' as const, label: 'తెలుగు' },
              { code: 'ta' as const, label: 'தமிழ்' },
              { code: 'kn' as const, label: 'ಕನ್ನಡ' },
              { code: 'ml' as const, label: 'മലയാളം' },
              { code: 'mr' as const, label: 'मराठी' },
              { code: 'bn' as const, label: 'বাংলা' },
            ].map(l => (
              <button
                key={l.code}
                onClick={() => setSelectedLang(l.code)}
                className={`py-1.5 px-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  selectedLang === l.code
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* Large Animated Mic Button */}
        <div className="py-2 text-center">
          <button
            onClick={() => setIsListening(!isListening)}
            className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center transition-all shadow-lg cursor-pointer ${
              isListening
                ? 'bg-rose-500 text-white ring-8 ring-rose-200 animate-pulse scale-105'
                : 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white hover:scale-105 shadow-purple-500/30'
            }`}
          >
            {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
          </button>
          <p className="font-bold text-sm text-slate-800 mt-2.5">
            {isListening ? 'Listening now... Speak your transaction' : 'Tap to Speak'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {mode === 'shop'
              ? 'e.g. "Ramesh ko 500 udhaar" or "Tata Salt 10 packet add stock"'
              : 'e.g. "Spent 350 on petrol" or "Salary received 25000"'}
          </p>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span className="flex-1">{errorMsg}</span>
          </div>
        )}

        {/* Spoken Text / Manual Typing Box */}
        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1">
            Heard / Typed Transcript
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={spokenText}
              onChange={e => setSpokenText(e.target.value)}
              placeholder="e.g. Ramesh 500 udhaar"
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            <button
              onClick={() => handleRunParser(spokenText)}
              className="px-4 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs transition-colors"
            >
              Parse
            </button>
          </div>
        </div>

        {/* AMBIGUOUS CUSTOMER DISAMBIGUATION PICKER */}
        {parsedDraft?.ambiguousCandidates && parsedDraft.ambiguousCandidates.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
              <HelpCircle className="w-4 h-4 text-amber-600" />
              <span>Multiple customers match "{parsedDraft.targetName}". Pick one:</span>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {parsedDraft.ambiguousCandidates.map(c => (
                <button
                  key={c.id}
                  onClick={() => handleSelectAmbiguousCustomer(c)}
                  className="w-full flex items-center justify-between p-2 rounded-xl bg-white border border-amber-200 text-left hover:bg-amber-100/50 transition-colors"
                >
                  <div>
                    <div className="font-bold text-xs text-slate-800">{c.name}</div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Phone className="w-2.5 h-2.5" />
                      {c.phone}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Balance</div>
                    <div className="text-xs font-bold text-slate-700">
                      {formatCurrency(c.balancePaise)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MANDATORY EDITABLE CONFIRMATION PREVIEW SCREEN */}
        {parsedDraft && (
          <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-purple-200/60">
              <span className="font-extrabold text-xs text-purple-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Review &amp; Confirm Entry
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-200 text-purple-900">
                {editTxType}
              </span>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Customer / Entity Name
                </label>
                <input
                  type="text"
                  value={editTargetName}
                  onChange={e => setEditTargetName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-purple-200 bg-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  value={editAmountRupees}
                  onChange={e => setEditAmountRupees(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-black text-purple-900 rounded-lg border border-purple-200 bg-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Type
                </label>
                <select
                  value={editTxType}
                  onChange={e => setEditTxType(e.target.value as TransactionType)}
                  className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-purple-200 bg-white"
                >
                  <option value="UDHAAR">Udhaar (Gave / Credit)</option>
                  <option value="JAMA">Jama (Received / Payment)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Payment Mode
                </label>
                <select
                  value={editPaymentMode}
                  onChange={e => setEditPaymentMode(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-purple-200 bg-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
            </div>

            <p className="text-[10px] text-slate-500 italic pt-1">
              KhataEasy never saves voice entries automatically. Please inspect and tap Confirm below.
            </p>
          </div>
        )}

        {/* AMBIGUOUS STOCK PRODUCT DISAMBIGUATION PICKER */}
        {parsedStockDraft?.ambiguousProducts && parsedStockDraft.ambiguousProducts.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
              <Boxes className="w-4 h-4 text-emerald-600" />
              <span>Multiple products match "{parsedStockDraft.productName}". Pick one:</span>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {parsedStockDraft.ambiguousProducts.map(p => (
                <button
                  key={p.id}
                  onClick={() => handleSelectAmbiguousProduct(p)}
                  className="w-full flex items-center justify-between p-2 rounded-xl bg-white border border-emerald-200 text-left hover:bg-emerald-100/50 transition-colors"
                >
                  <div>
                    <div className="font-bold text-xs text-slate-800">{p.name}</div>
                    <div className="text-[10px] text-slate-500">Unit: {p.unit}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Current Stock</div>
                    <div className="text-xs font-bold text-emerald-700">
                      {p.currentStock} {p.unit}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MANDATORY EDITABLE STOCK CONFIRMATION PREVIEW SCREEN */}
        {parsedStockDraft && (
          <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-200/60">
              <span className="font-extrabold text-xs text-emerald-950 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-emerald-600" />
                Review &amp; Update Stock
              </span>
              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                editStockAction === 'ADD'
                  ? 'bg-emerald-200 text-emerald-900'
                  : editStockAction === 'REDUCE'
                  ? 'bg-rose-200 text-rose-900'
                  : 'bg-blue-200 text-blue-900'
              }`}>
                {editStockAction === 'ADD' ? '+ Add Stock' : editStockAction === 'REDUCE' ? '- Reduce Stock' : '= Set Count'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="col-span-2">
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Product / Item Name
                </label>
                <input
                  type="text"
                  value={editTargetName}
                  onChange={e => setEditTargetName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-emerald-200 bg-white"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Action
                </label>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => setEditStockAction('ADD')}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      editStockAction === 'ADD'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    + Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStockAction('REDUCE')}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      editStockAction === 'REDUCE'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    - Reduce
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStockAction('SET')}
                    className={`py-1.5 px-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      editStockAction === 'SET'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    = Set
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Quantity ({parsedStockDraft.unit || 'units'})
                </label>
                <input
                  type="number"
                  step="any"
                  value={editStockQty}
                  onChange={e => setEditStockQty(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-black text-emerald-900 rounded-lg border border-emerald-200 bg-white"
                />
              </div>
            </div>

            <p className="text-[10px] text-slate-500 italic pt-1">
              KhataEasy updates local stock and creates an audit movement trail upon confirmation.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2.5 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmAndSave}
            disabled={!parsedDraft && !parsedStockDraft}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white disabled:opacity-40 shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              parsedStockDraft
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                : 'bg-purple-600 hover:bg-purple-700 shadow-purple-500/20'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{parsedStockDraft ? 'Confirm Stock Update' : 'Confirm & Save'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
