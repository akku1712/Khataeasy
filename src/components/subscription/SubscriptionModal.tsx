/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Check, ShieldCheck, AlertCircle } from 'lucide-react';
import { PlanConfig, PlanType, UserProfile } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface SubscriptionModalProps {
  user: UserProfile;
  plans: PlanConfig[];
  isOpen: boolean;
  onClose: () => void;
  onSelectPlan: (plan: PlanType) => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  user,
  plans,
  isOpen,
  onClose,
  onSelectPlan,
}) => {
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);

  if (!isOpen) return null;
  const t = getTranslation(user.language);

  const monthlyPlan = plans.find(p => p.id === 'premium_monthly');
  const yearlyPlan = plans.find(p => p.id === 'premium_yearly');
  const monthlyPrice = monthlyPlan?.priceInRupees ?? 49;
  const yearlyPrice = yearlyPlan?.priceInRupees ?? 399;

  const featuresList = [
    { title: 'Customer Credit & Jama Tracking', free: 'Up to 50 Customers', pro: 'Unlimited Customers' },
    { title: 'Offline-First SQLite Speed', free: 'Local-Only (100% Private)', pro: 'Local + Encrypted Cloud Backup' },
    { title: 'Supplier Khata (Purchases & Payments)', free: 'Unlimited', pro: 'Unlimited' },
    { title: 'Point of Sale & Billing Invoices', free: 'Basic Billing', pro: 'Unlimited GST Bills & Instant Print' },
    { title: 'Inventory & Master Catalogue', free: 'Included (Basic)', pro: 'Full Access & Low-Stock Alerts' },
    { title: 'Multi-Device Session Security', free: 'Single Device Protection', pro: 'Single Device + Cloud Sync Recovery' },
    { title: 'Advertisements', free: 'Supported', pro: '100% Ad-Free Experience' },
  ];

  const handlePlanRequest = (plan: PlanType) => {
    if (plan === 'free') {
      onSelectPlan('free');
      return;
    }
    if (user.plan === plan) return;
    // Prevent unauthorized client-side self-activation without payment verification
    setCheckoutMessage(
      `Paid subscriptions (₹${plan === 'premium_monthly' ? monthlyPrice + '/month' : yearlyPrice + '/year'}) require verified payment checkout (Razorpay / Google Play Billing) and cannot be self-activated locally.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-slate-900">{t.subscriptionPlan}</span>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                Transparent Pricing
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Official KhataEasy plans: Free Forever, ₹{monthlyPrice}/month, or ₹{yearlyPrice}/year
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 my-4 pr-1 flex-1">
          {checkoutMessage && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <span>{checkoutMessage}</span>
            </div>
          )}

          {/* Plan Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Free Basic */}
            <div
              className={`p-4 rounded-2xl border flex flex-col justify-between transition-all ${
                user.plan === 'free'
                  ? 'border-purple-600 bg-purple-50/50 shadow-2xs'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase">Starter</span>
                <h3 className="text-base font-extrabold text-slate-900">Free Plan</h3>
                <div className="mt-2 text-2xl font-black text-slate-900">₹0</div>
                <div className="text-[11px] text-slate-400">Free forever · Local-only privacy</div>

                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Up to 50 Customers</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>100% Offline SQLite Storage</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Daily Cashbook &amp; POS Billing</span>
                  </li>
                </ul>
              </div>

              <button
                disabled={user.plan === 'free'}
                onClick={() => handlePlanRequest('free')}
                className={`mt-4 w-full py-2 rounded-xl text-xs font-bold transition-colors ${
                  user.plan === 'free'
                    ? 'bg-slate-200 text-slate-600 cursor-default'
                    : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {user.plan === 'free' ? 'Current Plan' : 'Free Plan'}
              </button>
            </div>

            {/* 2. Premium Monthly (₹49/mo) */}
            <div
              className={`p-4 rounded-2xl border flex flex-col justify-between transition-all ${
                user.plan === 'premium_monthly'
                  ? 'border-purple-600 bg-purple-50/50 shadow-2xs'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                <span className="text-xs font-bold text-purple-600 uppercase">Monthly</span>
                <h3 className="text-base font-extrabold text-slate-900">Premium Monthly</h3>
                <div className="mt-2 text-2xl font-black text-purple-900">
                  ₹{monthlyPrice}<span className="text-xs font-normal text-slate-500">/mo</span>
                </div>
                <div className="text-[11px] text-slate-400">Cancel anytime</div>

                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="font-semibold">Unlimited Customers</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>Encrypted Cloud Sync &amp; Backup</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>PDF Statements &amp; Business Reports</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => handlePlanRequest('premium_monthly')}
                className={`mt-4 w-full py-2 rounded-xl text-xs font-bold transition-colors ${
                  user.plan === 'premium_monthly'
                    ? 'bg-purple-100 text-purple-800'
                    : 'bg-purple-600 hover:bg-purple-700 text-white shadow-2xs'
                }`}
              >
                {user.plan === 'premium_monthly' ? 'Active' : `Choose Monthly (₹${monthlyPrice})`}
              </button>
            </div>

            {/* 3. Premium Yearly (₹399/yr) */}
            <div
              className={`p-4 rounded-2xl border-2 relative flex flex-col justify-between transition-all ${
                user.plan === 'premium_yearly'
                  ? 'border-purple-600 bg-purple-50/60 shadow-md'
                  : 'border-purple-400 bg-purple-50/20'
              }`}
            >
              <div className="absolute -top-2.5 right-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-xs">
                Best Value
              </div>

              <div>
                <span className="text-xs font-bold text-purple-700 uppercase">Annual Savings</span>
                <h3 className="text-base font-extrabold text-slate-900">Premium Yearly</h3>
                <div className="mt-2 text-2xl font-black text-purple-900">
                  ₹{yearlyPrice}<span className="text-xs font-normal text-slate-500">/year</span>
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold">Save 32% vs monthly (₹33/mo)</div>

                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="font-semibold">All Premium Features</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>Encrypted Cloud Backup Included</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>Ad-Free Experience</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => handlePlanRequest('premium_yearly')}
                className={`mt-4 w-full py-2 rounded-xl text-xs font-bold transition-all ${
                  user.plan === 'premium_yearly'
                    ? 'bg-purple-700 text-white'
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-xs'
                }`}
              >
                {user.plan === 'premium_yearly' ? 'Active' : `Choose Yearly (₹${yearlyPrice})`}
              </button>
            </div>
          </div>

          {/* Feature Comparison Table */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden text-xs">
            <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-slate-800">
              Feature Comparison Matrix
            </div>
            <div className="divide-y divide-slate-100">
              {featuresList.map((f, i) => (
                <div key={i} className="p-3 grid grid-cols-3 gap-2 items-center">
                  <div className="font-medium text-slate-800">{f.title}</div>
                  <div className="text-slate-500">{f.free}</div>
                  <div className="font-bold text-purple-700">{f.pro}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 leading-normal flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <span>
              Subscription entitlements are server-verified via Cloudflare Workers &amp; D1. Free tier users keep full offline functionality and free JSON/PDF exports forever.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
