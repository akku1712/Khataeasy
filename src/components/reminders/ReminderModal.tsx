/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, MessageSquare, Copy, Check, ExternalLink, Share2, Phone } from 'lucide-react';
import { Customer, Shop, LanguageCode, UserProfile } from '../../types';
import { generateReminderText, getWhatsAppShareUrl, getSmsShareUrl } from '../../services/reminder';
import { formatCurrency } from '../../utils/money';
import { SUPPORTED_LANGUAGES } from '../../i18n/translations';

interface ReminderModalProps {
  customer: Customer | null;
  shop: Shop;
  user: UserProfile;
  isOpen: boolean;
  onClose: () => void;
}

export const ReminderModal: React.FC<ReminderModalProps> = ({
  customer,
  shop,
  user,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !customer) return null;

  const [reminderLang, setReminderLang] = useState<LanguageCode>(user.language);
  const [copied, setCopied] = useState(false);

  const messageText = generateReminderText(
    {
      customerName: customer.name,
      phoneNumber: customer.phoneNumber,
      amountPaise: customer.currentBalancePaise,
      shopName: shop.name,
      shopPhone: shop.phoneNumber,
      dueDate: customer.dueDate,
      upiId: shop.upiId,
    },
    reminderLang
  );

  const handleCopy = () => {
    navigator.clipboard?.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenWhatsApp = () => {
    const url = getWhatsAppShareUrl(customer.phoneNumber, messageText);
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenSms = () => {
    const url = getSmsShareUrl(customer.phoneNumber, messageText);
    window.location.href = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Payment Reminder</h2>
              <p className="text-xs text-slate-500">
                Send polite reminder to <span className="font-semibold text-slate-700">{customer.name}</span>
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

        <div className="space-y-4 my-4 overflow-y-auto pr-1">
          {/* Outstanding Banner */}
          <div className="p-3.5 rounded-2xl bg-purple-50/80 border border-purple-100 flex items-center justify-between">
            <span className="text-xs font-bold text-purple-900">Pending Amount:</span>
            <span className="text-lg font-black text-purple-800 tabular-nums">
              {formatCurrency(customer.currentBalancePaise)}
            </span>
          </div>

          {/* Language Switcher for message */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Message Language
            </label>
            <div className="grid grid-cols-4 gap-1">
              {SUPPORTED_LANGUAGES.map(lang => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setReminderLang(lang.code)}
                  className={`py-1.5 text-xs font-bold rounded-lg border transition-all ${
                    reminderLang === lang.code
                      ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Generated message preview */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Preview Message</label>
              <button
                type="button"
                onClick={handleCopy}
                className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={6}
              value={messageText}
              className="w-full p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Share Actions */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={handleOpenWhatsApp}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-xs transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </button>

            <button
              onClick={handleOpenSms}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-xs transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>Send SMS</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 leading-normal">
            Note: Payment gateway integration (Razorpay / UPI Collect) will be connected in future production updates.
          </div>
        </div>
      </div>
    </div>
  );
};
