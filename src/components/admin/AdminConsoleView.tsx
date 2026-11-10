/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ShieldAlert,
  Users,
  Store,
  CreditCard,
  Database,
  Lock,
  Activity,
  Sliders,
  FileCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles
} from 'lucide-react';
import { AuditLog, PlanConfig, Shop, UserProfile, UserRole } from '../../types';
import { formatCurrency } from '../../utils/money';
import { StorageService } from '../../services/storage';

interface AdminConsoleViewProps {
  user: UserProfile;
  shops: Shop[];
  plans: PlanConfig[];
  auditLogs: AuditLog[];
  onClose: () => void;
  onUpdatePlanPrice: (planId: string, price: number) => void;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  user,
  shops,
  plans,
  auditLogs,
  onClose,
  onUpdatePlanPrice,
}) => {
  const [adminRole, setAdminRole] = useState<UserRole>('superadmin');
  const [activeModule, setActiveModule] = useState<'dashboard' | 'users' | 'shops' | 'plans' | 'audit'>('dashboard');
  const [monthlyPriceInput, setMonthlyPriceInput] = useState(
    plans.find(p => p.id === 'premium_monthly')?.priceInRupees.toString() || '29'
  );
  const [yearlyPriceInput, setYearlyPriceInput] = useState(
    plans.find(p => p.id === 'premium_yearly')?.priceInRupees.toString() || '199'
  );
  const [cloudPlusPriceInput, setCloudPlusPriceInput] = useState(
    plans.find(p => p.id === 'cloud_plus')?.priceInRupees.toString() || '99'
  );
  const [savedPriceMessage, setSavedPriceMessage] = useState(false);

  // Admin simulated user roster
  const simulatedUsers = [
    { id: 'usr_01', name: 'Rajesh Sharma', phone: '9876543210', role: 'owner', shopName: 'Sharma Kirana Store', plan: user.plan, status: 'Active' },
    { id: 'usr_02', name: 'Ganesh Patel', phone: '9822114455', role: 'owner', shopName: 'Patel Wholesalers', plan: 'premium_yearly', status: 'Active' },
    { id: 'usr_03', name: 'Anil Gupta', phone: '9811223344', role: 'staff', shopName: 'Gupta Medical Store', plan: 'free', status: 'Active' },
    { id: 'usr_04', name: 'Venkatesh Rao', phone: '9900112233', role: 'owner', shopName: 'Rao Provisions', plan: 'premium_monthly', status: 'Active' },
    { id: 'usr_05', name: 'Kavita Sundaram', phone: '9844556677', role: 'owner', shopName: 'Sundaram Textiles', plan: 'cloud_plus', status: 'Active' },
  ];

  const handleSavePrices = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePlanPrice('premium_monthly', parseInt(monthlyPriceInput, 10) || 29);
    onUpdatePlanPrice('premium_yearly', parseInt(yearlyPriceInput, 10) || 199);
    onUpdatePlanPrice('cloud_plus', parseInt(cloudPlusPriceInput, 10) || 99);
    setSavedPriceMessage(true);
    setTimeout(() => setSavedPriceMessage(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 text-slate-100 rounded-3xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl border border-slate-800 flex flex-col max-h-[95vh] overflow-hidden">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-800 gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">KhataEasy Admin Console</h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-900/60 text-rose-300 border border-rose-700/50">
                  {adminRole.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-400">Restricted operational &amp; platform governance</p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {/* Role Switcher */}
            <select
              value={adminRole}
              onChange={e => setAdminRole(e.target.value as UserRole)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 border border-slate-700 focus:outline-none"
            >
              <option value="superadmin">Role: Super Admin</option>
              <option value="support_admin">Role: Support Admin</option>
              <option value="finance_admin">Role: Finance Admin</option>
            </select>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Admin Navigation Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-3 border-b border-slate-800 text-xs shrink-0">
          {[
            { id: 'dashboard' as const, label: 'Dashboard & Metrics', icon: Activity },
            { id: 'users' as const, label: 'User Directory', icon: Users },
            { id: 'shops' as const, label: 'Shop Records', icon: Store },
            { id: 'plans' as const, label: 'Plan & Remote Config', icon: Sliders },
            { id: 'audit' as const, label: 'Security & Audit Logs', icon: FileCheck },
          ].map(mod => {
            const Icon = mod.icon;
            const isActive = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                onClick={() => setActiveModule(mod.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-purple-600 text-white shadow-2xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{mod.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto space-y-4 my-4 pr-1 flex-1 text-slate-200">
          {/* Module 1: Dashboard & KPI Metrics */}
          {activeModule === 'dashboard' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
                  <span className="text-[11px] font-bold text-slate-400 uppercase block">Registered Users</span>
                  <div className="text-xl sm:text-2xl font-black text-white mt-1 tabular-nums">14,280</div>
                  <div className="text-[10px] text-emerald-400 mt-1">+18% this month</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
                  <span className="text-[11px] font-bold text-slate-400 uppercase block">Active Shops</span>
                  <div className="text-xl sm:text-2xl font-black text-white mt-1 tabular-nums">8,920</div>
                  <div className="text-[10px] text-emerald-400 mt-1">Kirana &amp; Retailers</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
                  <span className="text-[11px] font-bold text-slate-400 uppercase block">Paid Subscribers</span>
                  <div className="text-xl sm:text-2xl font-black text-purple-400 mt-1 tabular-nums">2,410</div>
                  <div className="text-[10px] text-slate-400 mt-1">₹29/mo &amp; ₹199/yr</div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
                  <span className="text-[11px] font-bold text-slate-400 uppercase block">Estimated MRR</span>
                  <div className="text-xl sm:text-2xl font-black text-emerald-400 mt-1 tabular-nums">₹3,42,000</div>
                  <div className="text-[10px] text-slate-400 mt-1">Monthly Recurring</div>
                </div>
              </div>

              {/* System Health Strip */}
              <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-bold text-white">Platform Health: 99.8% Uptime</span>
                  <span className="text-slate-400">· Offline Sync Queue latency: &lt; 200ms</span>
                </div>
                <div className="text-slate-400">
                  Firebase Firestore Enterprise · Cloud Functions ready
                </div>
              </div>
            </div>
          )}

          {/* Module 2: User Directory */}
          {activeModule === 'users' && (
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
              <h3 className="text-sm font-bold text-white mb-3">Registered Users Directory</h3>
              <div className="divide-y divide-slate-700/80 text-xs">
                {simulatedUsers.map(u => (
                  <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-white">{u.name}</div>
                      <div className="text-[11px] text-slate-400">{u.phone} · Shop: {u.shopName}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-900/60 text-purple-300 border border-purple-700/40">
                        {u.plan}
                      </span>
                      <div className="text-[10px] text-emerald-400 mt-0.5">{u.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Module 3: Shop Records */}
          {activeModule === 'shops' && (
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
              <h3 className="text-sm font-bold text-white mb-3">Registered Merchant Shops</h3>
              <div className="divide-y divide-slate-700/80 text-xs">
                {shops.map(s => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-white">{s.name}</div>
                      <div className="text-[11px] text-slate-400">{s.category} · {s.address}</div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-slate-300">{s.phoneNumber}</span>
                      <div className="text-[10px] text-slate-400">ID: {s.id}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Module 4: Plan Management & Remote Pricing */}
          {activeModule === 'plans' && (
            <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">Subscription &amp; Pricing Configuration</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Remote config: Update consumer pricing across all active mobile and web instances.
                </p>
              </div>

              {savedPriceMessage && (
                <div className="p-3 rounded-xl bg-emerald-950 border border-emerald-800 text-xs text-emerald-300 font-bold">
                  Plan pricing updated and published to configuration store!
                </div>
              )}

              <form onSubmit={handleSavePrices} className="space-y-3.5 max-w-md">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Premium Monthly Price (₹)
                  </label>
                  <input
                    type="number"
                    value={monthlyPriceInput}
                    onChange={e => setMonthlyPriceInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Premium Yearly Price (₹)
                  </label>
                  <input
                    type="number"
                    value={yearlyPriceInput}
                    onChange={e => setYearlyPriceInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Cloud Plus Backup Addon (₹/year)
                  </label>
                  <input
                    type="number"
                    value={cloudPlusPriceInput}
                    onChange={e => setCloudPlusPriceInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
                >
                  Save &amp; Publish Pricing
                </button>
              </form>
            </div>
          )}

          {/* Module 5: Security & Audit Logs */}
          {activeModule === 'audit' && (
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700">
              <h3 className="text-sm font-bold text-white mb-3">Immutable Audit &amp; Security Logs</h3>
              <div className="divide-y divide-slate-700/80 text-xs font-mono">
                {auditLogs.map(log => (
                  <div key={log.id} className="py-2 flex items-start justify-between gap-3">
                    <div>
                      <span className="text-purple-400 font-bold">[{log.action}]</span>{' '}
                      <span className="text-slate-300">{log.details}</span>
                      <div className="text-[10px] text-slate-500">
                        Actor: {log.actorName} ({log.actorId})
                      </div>
                    </div>
                    <div className="text-right text-[10px] text-slate-400 shrink-0">
                      {log.timestamp.slice(0, 19).replace('T', ' ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
