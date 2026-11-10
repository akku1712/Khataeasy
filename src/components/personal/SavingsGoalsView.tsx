/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Target,
  Plus,
  TrendingUp,
  Sparkles,
  Trash2,
  X,
  Coins,
  Shield,
  Car,
  Home,
  Plane,
  GraduationCap,
  Smartphone
} from 'lucide-react';
import { SavingsGoal, SavingsGoalCategory, UserProfile } from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface SavingsGoalsViewProps {
  user: UserProfile;
  goals: SavingsGoal[];
  onCreateGoal: (goal: Omit<SavingsGoal, 'id' | 'createdAt'>) => void;
  onUpdateGoalProgress: (id: string, deltaPaise: number) => void;
  onDeleteGoal: (id: string) => void;
}

export const SavingsGoalsView: React.FC<SavingsGoalsViewProps> = ({
  user,
  goals,
  onCreateGoal,
  onUpdateGoalProgress,
  onDeleteGoal,
}) => {
  const t = getTranslation(user.language);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SavingsGoalCategory>('Emergency Fund');
  const [targetRupees, setTargetRupees] = useState('');
  const [currentRupees, setCurrentRupees] = useState('0');
  const [targetDate, setTargetDate] = useState('');

  // Add Money Modal
  const [moneyModalGoal, setMoneyModalGoal] = useState<SavingsGoal | null>(null);
  const [deltaAmountRupees, setDeltaAmountRupees] = useState('');
  const [isDeposit, setIsDeposit] = useState(true);

  const totalTargetPaise = goals.reduce((sum, g) => sum + (g.targetAmountPaise || g.targetPaise || 0), 0);
  const totalSavedPaise = goals.reduce((sum, g) => sum + g.currentSavedPaise, 0);
  const overallProgressPercent = totalTargetPaise > 0 ? Math.round((totalSavedPaise / totalTargetPaise) * 100) : 0;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !targetRupees) return;

    const tPaise = rupeesToPaise(Number(targetRupees));
    onCreateGoal({
      userId: user.id,
      title: title.trim(),
      category,
      targetAmountPaise: tPaise,
      targetPaise: tPaise,
      currentSavedPaise: rupeesToPaise(Number(currentRupees) || 0),
      targetDate: targetDate || undefined,
    });

    setTitle('');
    setTargetRupees('');
    setCurrentRupees('0');
    setTargetDate('');
    setIsCreateOpen(false);
  };

  const handleUpdateMoney = (e: React.FormEvent) => {
    e.preventDefault();
    if (!moneyModalGoal || !deltaAmountRupees) return;
    const delta = rupeesToPaise(Number(deltaAmountRupees));
    onUpdateGoalProgress(moneyModalGoal.id, isDeposit ? delta : -delta);
    setMoneyModalGoal(null);
    setDeltaAmountRupees('');
  };

  const getCategoryIcon = (cat: SavingsGoalCategory) => {
    switch (cat) {
      case 'Emergency Fund':
        return <Shield className="w-5 h-5 text-emerald-600" />;
      case 'Vehicle':
        return <Car className="w-5 h-5 text-blue-600" />;
      case 'House Renovation':
        return <Home className="w-5 h-5 text-purple-600" />;
      case 'Vacation':
        return <Plane className="w-5 h-5 text-amber-600" />;
      case 'Gold':
        return <Coins className="w-5 h-5 text-yellow-600" />;
      case 'Child Education':
        return <GraduationCap className="w-5 h-5 text-indigo-600" />;
      case 'Gadget':
        return <Smartphone className="w-5 h-5 text-teal-600" />;
      default:
        return <Target className="w-5 h-5 text-slate-600" />;
    }
  };

  const categories: SavingsGoalCategory[] = [
    'Emergency Fund',
    'Vehicle',
    'House Renovation',
    'Vacation',
    'Gold',
    'Child Education',
    'Gadget',
    'Other',
  ];

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Target className="w-6 h-6 text-purple-600" />
            Savings Goals &amp; Piggy Bank
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Set aside money for family emergency fund, gold, vehicle, education &amp; travel
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="py-2.5 px-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-purple-500/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Create New Goal
        </button>
      </div>

      {/* Overview Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-purple-700 to-indigo-800 text-white shadow-lg space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-purple-200">
              Total Saved Across All Goals
            </span>
            <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums mt-0.5">
              {formatCurrency(totalSavedPaise)}
              <span className="text-sm font-normal text-purple-200 ml-2">
                of {formatCurrency(totalTargetPaise)} target
              </span>
            </div>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-emerald-300 tabular-nums">
            {overallProgressPercent}%
          </span>
        </div>

        <div className="w-full h-3 rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full bg-emerald-400 rounded-full transition-all duration-500"
            style={{ width: `${overallProgressPercent}%` }}
          />
        </div>
      </div>

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center text-slate-400 shadow-xs">
          <Target className="w-12 h-12 mx-auto mb-2 text-slate-300" />
          <p className="font-semibold text-slate-600">No savings goals created yet</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Create an emergency fund or target for your next purchase.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {goals.map(goal => {
            const target = goal.targetAmountPaise || goal.targetPaise || 1;
            const percent = Math.min(
              100,
              Math.round((goal.currentSavedPaise / target) * 100)
            );
            const remainingPaise = Math.max(0, target - goal.currentSavedPaise);
            return (
              <div
                key={goal.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-purple-50 flex items-center justify-center shrink-0">
                        {getCategoryIcon(goal.category)}
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-slate-900">{goal.title}</h3>
                        <span className="text-[11px] text-slate-500">{goal.category}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => onDeleteGoal(goal.id)}
                      className="p-1 rounded-lg text-slate-300 hover:text-rose-600 transition-colors"
                      title="Delete goal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Amounts */}
                  <div className="mt-4 flex items-baseline justify-between text-xs">
                    <span className="font-black text-lg text-purple-700 tabular-nums">
                      {formatCurrency(goal.currentSavedPaise)}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      Target: {formatCurrency(target)}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2 rounded-full bg-slate-100 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-600 to-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                    <span>{percent}% achieved</span>
                    <span>{formatCurrency(remainingPaise)} left to save</span>
                  </div>
                </div>

                {/* Quick Add / Withdraw */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">
                    {goal.targetDate ? `Target: ${goal.targetDate}` : 'Open ended'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => {
                        setMoneyModalGoal(goal);
                        setIsDeposit(false);
                      }}
                      className="px-2.5 py-1 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                    >
                      Withdraw
                    </button>
                    <button
                      onClick={() => {
                        setMoneyModalGoal(goal);
                        setIsDeposit(true);
                      }}
                      className="px-3 py-1 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs"
                    >
                      + Add Money
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE GOAL MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateSubmit}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Create Savings Goal</h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Goal Name</label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. 6-Month Emergency Fund, Royal Enfield Bike"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as SavingsGoalCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                {categories.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={targetRupees}
                  onChange={e => setTargetRupees(e.target.value)}
                  placeholder="e.g. 50000"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Already Saved (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={currentRupees}
                  onChange={e => setCurrentRupees(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Date (Optional)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={e => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
              >
                Create Goal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / WITHDRAW MONEY MODAL */}
      {moneyModalGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleUpdateMoney}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {isDeposit ? 'Add Money to Goal' : 'Withdraw from Goal'}
              </h3>
              <button
                type="button"
                onClick={() => setMoneyModalGoal(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 font-medium">Goal: {moneyModalGoal.title}</p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount to {isDeposit ? 'Add' : 'Withdraw'} (₹)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={deltaAmountRupees}
                onChange={e => setDeltaAmountRupees(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setMoneyModalGoal(null)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`flex-1 py-2 rounded-xl text-xs font-bold text-white ${
                  isDeposit ? 'bg-purple-600 hover:bg-purple-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {isDeposit ? 'Deposit' : 'Withdraw'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
