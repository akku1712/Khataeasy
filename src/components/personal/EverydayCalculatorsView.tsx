/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Calculator,
  Percent,
  Tag,
  Receipt,
  Landmark,
  ArrowRight,
  RotateCcw,
  Equal
} from 'lucide-react';
import { UserProfile } from '../../types';
import { formatCurrency, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

type CalculatorTab = 'basic' | 'percent' | 'discount' | 'gst' | 'emi';

export const EverydayCalculatorsView: React.FC<{ user: UserProfile }> = ({ user }) => {
  const t = getTranslation(user.language);
  const [activeTab, setActiveTab] = useState<CalculatorTab>('basic');

  // --- 1. Basic Calculator State ---
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [calcPrev, setCalcPrev] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<string | null>(null);
  const [resetNext, setResetNext] = useState(false);

  const handleDigit = (digit: string) => {
    if (calcDisplay === '0' || resetNext) {
      setCalcDisplay(digit);
      setResetNext(false);
    } else {
      setCalcDisplay(calcDisplay + digit);
    }
  };

  const handleOperator = (op: string) => {
    const cur = parseFloat(calcDisplay);
    if (calcPrev === null) {
      setCalcPrev(cur);
    } else if (calcOp) {
      const res = calculate(calcPrev, cur, calcOp);
      setCalcPrev(res);
      setCalcDisplay(String(res));
    }
    setCalcOp(op);
    setResetNext(true);
  };

  const calculate = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '×':
        return a * b;
      case '÷':
        return b !== 0 ? a / b : 0;
      default:
        return b;
    }
  };

  const handleEqual = () => {
    if (calcPrev !== null && calcOp) {
      const cur = parseFloat(calcDisplay);
      const res = calculate(calcPrev, cur, calcOp);
      setCalcDisplay(String(Number(res.toFixed(4))));
      setCalcPrev(null);
      setCalcOp(null);
      setResetNext(true);
    }
  };

  const handleClear = () => {
    setCalcDisplay('0');
    setCalcPrev(null);
    setCalcOp(null);
    setResetNext(false);
  };

  // --- 2. Percentage Calculator State ---
  const [percentRate, setPercentRate] = useState('15');
  const [percentBase, setPercentBase] = useState('2000');
  const percentResult = (Number(percentRate) / 100) * Number(percentBase) || 0;

  // --- 3. Discount Calculator State ---
  const [discOriginal, setDiscOriginal] = useState('1499');
  const [discPercent, setDiscPercent] = useState('20');
  const discSavings = (Number(discOriginal) * Number(discPercent)) / 100 || 0;
  const discFinal = Math.max(0, Number(discOriginal) - discSavings) || 0;

  // --- 4. GST Calculator State ---
  const [gstAmount, setGstAmount] = useState('5000');
  const [gstRate, setGstRate] = useState<number>(18);
  const [gstMode, setGstMode] = useState<'EXCLUSIVE' | 'INCLUSIVE'>('EXCLUSIVE');

  let gstNet = 0;
  let gstTax = 0;
  let gstTotal = 0;

  const rawGstAmount = Number(gstAmount) || 0;
  if (gstMode === 'EXCLUSIVE') {
    gstNet = rawGstAmount;
    gstTax = (rawGstAmount * gstRate) / 100;
    gstTotal = gstNet + gstTax;
  } else {
    gstTotal = rawGstAmount;
    gstNet = (rawGstAmount * 100) / (100 + gstRate);
    gstTax = gstTotal - gstNet;
  }
  const cgst = gstTax / 2;
  const sgst = gstTax / 2;

  // --- 5. Loan EMI Calculator State ---
  const [emiPrincipal, setEmiPrincipal] = useState('500000');
  const [emiRateAnnual, setEmiRateAnnual] = useState('10.5');
  const [emiMonths, setEmiMonths] = useState('60');

  const P = Number(emiPrincipal) || 0;
  const r = (Number(emiRateAnnual) || 0) / 12 / 100;
  const n = Number(emiMonths) || 1;

  let monthlyEmi = 0;
  let totalLoanPayment = 0;
  let totalInterest = 0;

  if (P > 0 && r > 0 && n > 0) {
    monthlyEmi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    totalLoanPayment = monthlyEmi * n;
    totalInterest = totalLoanPayment - P;
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
          <Calculator className="w-6 h-6 text-purple-600" />
          Everyday Financial Calculators
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Instant calculations for shopping discounts, GST tax, loan EMI &amp; percentages
        </p>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-100 rounded-2xl overflow-x-auto scrollbar-none">
        {[
          { id: 'basic' as const, label: 'Calculator', icon: Calculator },
          { id: 'discount' as const, label: 'Discount', icon: Tag },
          { id: 'gst' as const, label: 'GST Tax', icon: Receipt },
          { id: 'emi' as const, label: 'Loan EMI', icon: Landmark },
          { id: 'percent' as const, label: 'Percentage', icon: Percent },
        ].map(t => {
          const Icon = t.icon;
          const isSel = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 ${
                isSel ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. BASIC CALCULATOR */}
      {activeTab === 'basic' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs max-w-sm mx-auto space-y-3">
          {/* Display */}
          <div className="bg-slate-900 text-white rounded-2xl p-4 text-right">
            <div className="text-xs text-slate-400 min-h-[16px]">
              {calcPrev !== null ? `${calcPrev} ${calcOp}` : ''}
            </div>
            <div className="text-3xl font-black tracking-tight tabular-nums overflow-x-auto mt-1">
              {calcDisplay}
            </div>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-4 gap-2 pt-2">
            {['C', '±', '%', '÷'].map(btn => (
              <button
                key={btn}
                onClick={() => {
                  if (btn === 'C') handleClear();
                  if (btn === '±') setCalcDisplay(String(-parseFloat(calcDisplay)));
                  if (btn === '÷') handleOperator('÷');
                }}
                className="py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition-colors"
              >
                {btn}
              </button>
            ))}

            {['7', '8', '9', '×'].map(btn => (
              <button
                key={btn}
                onClick={() => (btn === '×' ? handleOperator('×') : handleDigit(btn))}
                className={`py-3 rounded-2xl font-bold text-sm transition-colors ${
                  btn === '×'
                    ? 'bg-purple-100 hover:bg-purple-200 text-purple-800'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200/60'
                }`}
              >
                {btn}
              </button>
            ))}

            {['4', '5', '6', '-'].map(btn => (
              <button
                key={btn}
                onClick={() => (btn === '-' ? handleOperator('-') : handleDigit(btn))}
                className={`py-3 rounded-2xl font-bold text-sm transition-colors ${
                  btn === '-'
                    ? 'bg-purple-100 hover:bg-purple-200 text-purple-800'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200/60'
                }`}
              >
                {btn}
              </button>
            ))}

            {['1', '2', '3', '+'].map(btn => (
              <button
                key={btn}
                onClick={() => (btn === '+' ? handleOperator('+') : handleDigit(btn))}
                className={`py-3 rounded-2xl font-bold text-sm transition-colors ${
                  btn === '+'
                    ? 'bg-purple-100 hover:bg-purple-200 text-purple-800'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border border-slate-200/60'
                }`}
              >
                {btn}
              </button>
            ))}

            <button
              onClick={() => handleDigit('0')}
              className="col-span-2 py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-900 font-bold text-sm border border-slate-200/60"
            >
              0
            </button>
            <button
              onClick={() => {
                if (!calcDisplay.includes('.')) setCalcDisplay(calcDisplay + '.');
              }}
              className="py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-900 font-bold text-sm border border-slate-200/60"
            >
              .
            </button>
            <button
              onClick={handleEqual}
              className="py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm shadow-sm"
            >
              =
            </button>
          </div>
        </div>
      )}

      {/* 2. DISCOUNT CALCULATOR */}
      {activeTab === 'discount' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs max-w-md mx-auto space-y-4">
          <h2 className="font-bold text-base text-slate-900">Discount &amp; Sale Calculator</h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Original Price (₹)
              </label>
              <input
                type="number"
                value={discOriginal}
                onChange={e => setDiscOriginal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Discount Percent (%)
              </label>
              <input
                type="number"
                value={discPercent}
                onChange={e => setDiscPercent(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {[10, 20, 30, 50].map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDiscPercent(String(p))}
                  className="py-1 text-xs font-bold rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100"
                >
                  {p}% OFF
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 pt-3">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">You Save:</span>
              <span className="font-bold text-emerald-600">
                {formatCurrency(rupeesToPaise(discSavings))}
              </span>
            </div>
            <div className="flex justify-between text-sm sm:text-base font-black text-slate-900 pt-2 border-t border-slate-200">
              <span>Final Price:</span>
              <span className="text-purple-700">
                {formatCurrency(rupeesToPaise(discFinal))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. GST CALCULATOR */}
      {activeTab === 'gst' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs max-w-md mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-slate-900">Indian GST Calculator</h2>
            <div className="flex p-0.5 bg-slate-100 rounded-xl text-xs font-bold">
              <button
                onClick={() => setGstMode('EXCLUSIVE')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  gstMode === 'EXCLUSIVE' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                + GST (Add)
              </button>
              <button
                onClick={() => setGstMode('INCLUSIVE')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  gstMode === 'INCLUSIVE' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                - GST (Remove)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount (₹)
            </label>
            <input
              type="number"
              value={gstAmount}
              onChange={e => setGstAmount(e.target.value)}
              className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">GST Slab</label>
            <div className="grid grid-cols-5 gap-1.5">
              {[3, 5, 12, 18, 28].map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setGstRate(r)}
                  className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                    gstRate === r
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {r}%
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Net Amount:</span>
              <span className="font-bold text-slate-800">
                {formatCurrency(rupeesToPaise(gstNet))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">CGST ({(gstRate / 2).toFixed(1)}%):</span>
              <span className="font-bold text-slate-700">
                {formatCurrency(rupeesToPaise(cgst))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">SGST ({(gstRate / 2).toFixed(1)}%):</span>
              <span className="font-bold text-slate-700">
                {formatCurrency(rupeesToPaise(sgst))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-semibold">Total Tax:</span>
              <span className="font-bold text-emerald-600">
                {formatCurrency(rupeesToPaise(gstTax))}
              </span>
            </div>
            <div className="flex justify-between text-sm sm:text-base font-black text-slate-900 pt-2 border-t border-slate-200">
              <span>Total Price:</span>
              <span className="text-purple-700">
                {formatCurrency(rupeesToPaise(gstTotal))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4. LOAN EMI CALCULATOR */}
      {activeTab === 'emi' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs max-w-md mx-auto space-y-4">
          <h2 className="font-bold text-base text-slate-900">Home / Personal / Bike Loan EMI</h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Loan Amount (Principal ₹)
              </label>
              <input
                type="number"
                value={emiPrincipal}
                onChange={e => setEmiPrincipal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Interest Rate (% p.a.)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={emiRateAnnual}
                  onChange={e => setEmiRateAnnual(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tenure (Months)
                </label>
                <input
                  type="number"
                  value={emiMonths}
                  onChange={e => setEmiMonths(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200"
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-700 to-indigo-800 text-white space-y-3">
            <div>
              <span className="text-[11px] text-purple-200 font-bold uppercase block">
                Monthly Loan EMI
              </span>
              <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                {formatCurrency(rupeesToPaise(monthlyEmi))}
              </span>
            </div>

            <div className="pt-2 border-t border-white/20 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-purple-200 text-[11px] block">Total Interest</span>
                <span className="font-bold tabular-nums">
                  {formatCurrency(rupeesToPaise(totalInterest))}
                </span>
              </div>
              <div>
                <span className="text-purple-200 text-[11px] block">Total Repayment</span>
                <span className="font-bold tabular-nums">
                  {formatCurrency(rupeesToPaise(totalLoanPayment))}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. PERCENTAGE CALCULATOR */}
      {activeTab === 'percent' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs max-w-md mx-auto space-y-4">
          <h2 className="font-bold text-base text-slate-900">Simple Percentage Calculator</h2>

          <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <span>What is</span>
            <input
              type="number"
              value={percentRate}
              onChange={e => setPercentRate(e.target.value)}
              className="w-20 px-2 py-1.5 rounded-xl border border-slate-200 text-center"
            />
            <span>% of</span>
            <input
              type="number"
              value={percentBase}
              onChange={e => setPercentBase(e.target.value)}
              className="w-28 px-2 py-1.5 rounded-xl border border-slate-200 text-center"
            />
            <span>?</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 text-center">
            <span className="text-xs text-slate-500 block">Result</span>
            <span className="text-2xl sm:text-3xl font-black text-purple-700 tabular-nums">
              {Number(percentResult.toFixed(2))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
