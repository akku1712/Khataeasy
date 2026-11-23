/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Cloud,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  ShieldCheck,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { UserProfile, Shop, Customer, Supplier, CustomerTransaction } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { exportCompleteBackupJson } from '../../services/export';
import { StorageService } from '../../services/storage';

interface PassbookBackupViewProps {
  user: UserProfile;
  shop: Shop;
  customers: Customer[];
  suppliers: Supplier[];
  customerTransactions: CustomerTransaction[];
  pendingSyncCount: number;
  onRefreshData: () => void;
  onOpenPlans: () => void;
}

export const PassbookBackupView: React.FC<PassbookBackupViewProps> = ({
  user,
  shop,
  customers,
  suppliers,
  customerTransactions,
  pendingSyncCount,
  onRefreshData,
  onOpenPlans,
}) => {
  const t = getTranslation(user.language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupSuccess, setBackupSuccess] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  const storage = StorageService.getInstance();

  const handleDownloadFullJson = () => {
    const fullData = storage.getFullBackupData();
    exportCompleteBackupJson(fullData, shop.name);
    setBackupSuccess(true);
    setTimeout(() => setBackupSuccess(false), 3000);
  };


  const handleTriggerFileImport = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const raw = ev.target?.result as string;
        const parsed = JSON.parse(raw);
        const dataToRestore = parsed.data || parsed;
        const ok = storage.restoreFromBackup(dataToRestore);
        if (ok) {
          setRestoreMessage('Data restored successfully! Refreshing view...');
          setTimeout(() => {
            onRefreshData();
            setRestoreMessage(null);
          }, 1500);
        } else {
          setRestoreMessage('Failed to restore data. Unrecognized JSON schema.');
        }
      } catch (err) {
        setRestoreMessage('Error reading backup file. Please provide a valid KhataEasy JSON backup.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Top Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{t.passbookTitle}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Your data belongs to you. Free unlimited exports and phone restoration.
          </p>
        </div>

        <button
          onClick={handleDownloadFullJson}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-all shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{backupSuccess ? 'Backup Downloaded!' : t.backupNow}</span>
        </button>
      </div>

      {restoreMessage && (
        <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-900 animate-in fade-in">
          {restoreMessage}
        </div>
      )}

      {/* Cloud & Local Sync Status Card */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white shadow-md relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-purple-200 uppercase tracking-wider">
            <Cloud className="w-4 h-4 text-purple-400" />
            <span>{t.cloudSyncStatus}</span>
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            {user.isGuest
              ? 'Guest · Local Only'
              : user.plan === 'free'
              ? 'Free · 100% Local-First'
              : pendingSyncCount === 0
              ? 'Cloud Synced'
              : `${pendingSyncCount} Pending`}
          </span>
        </div>

        <div className="mt-3">
          <h2 className="text-xl sm:text-2xl font-black">
            {user.plan === 'free' || user.isGuest
              ? 'Local-First Protection Active'
              : 'Cloud Backup & Local Protection Active'}
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-lg leading-relaxed">
            {user.plan === 'free' || user.isGuest
              ? 'Your financial ledgers remain 100% private and local on this device. Save regular JSON or PDF backups before switching phones.'
              : 'Every transaction commits instantly to local SQLite first and syncs incrementally with idempotent protection to Cloudflare D1 when online.'}
          </p>
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Ownership: You can export your financial ledgers anytime.</span>
          </div>

          {user.plan === 'free' && (
            <button
              onClick={onOpenPlans}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/80 hover:bg-purple-600 text-white font-bold text-xs transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Upgrade (₹49/mo · ₹399/yr)</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 EXPORT OPTIONS GRID */}
      <div>
        <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3 px-1">
          Export Options
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Option 1: PDF Printable Passbook */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center mb-3">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">1. Printable Passbook</h3>
              <p className="text-xs text-slate-500 mt-1 leading-snug">
                Formatted physical ledger view ready for printing or saving as PDF.
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="mt-4 w-full py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors"
            >
              Print / Save PDF
            </button>
          </div>

          {/* Option 2: PDF Supplier Ledger */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
                <Printer className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">2. Supplier PDF Ledger</h3>
              <p className="text-xs text-slate-500 mt-1 leading-snug">
                Complete overview of supplier balances and payment history formatted for printing or PDF saving.
              </p>
            </div>
            <button
              onClick={() => window.print()}
              className="mt-4 w-full py-2 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 transition-colors"
            >
              Print / Save PDF
            </button>
          </div>

          {/* Option 3: Full Structured JSON Backup */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center mb-3">
                <Download className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">3. Full Backup (JSON)</h3>
              <p className="text-xs text-slate-500 mt-1 leading-snug">
                Complete database backup including customers, suppliers, expenses, and products.
              </p>
            </div>
            <button
              onClick={handleDownloadFullJson}
              className="mt-4 w-full py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors"
            >
              Download Full JSON
            </button>
          </div>

          {/* Option 4: Restore Backup to Phone */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3">
                <Upload className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">4. Restore from Backup</h3>
              <p className="text-xs text-slate-500 mt-1 leading-snug">
                Changed phones? Import your saved KhataEasy JSON backup file instantly.
              </p>
            </div>
            <button
              onClick={handleTriggerFileImport}
              className="mt-4 w-full py-2 rounded-xl text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors"
            >
              Select JSON File
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
