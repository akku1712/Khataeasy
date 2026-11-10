/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  User,
  Store,
  Phone,
  Globe2,
  Sparkles,
  ShieldAlert,
  RotateCcw,
  Plus
} from 'lucide-react';
import { Shop, UserProfile, UserRole } from '../../types';
import { getTranslation, SUPPORTED_LANGUAGES } from '../../i18n/translations';

interface ProfileModalProps {
  user: UserProfile;
  shop: Shop;
  shops: Shop[];
  isOpen: boolean;
  onClose: () => void;
  onUpdateUser: (partial: Partial<UserProfile>) => void;
  onSelectShop: (shopId: string) => void;
  onCreateShop: (name: string, category: string, phone: string, address: string) => void;
  onOpenPlans: () => void;
  onOpenAdmin: () => void;
  onResetData: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  shop,
  shops,
  isOpen,
  onClose,
  onUpdateUser,
  onSelectShop,
  onCreateShop,
  onOpenPlans,
  onOpenAdmin,
  onResetData,
}) => {
  if (!isOpen) return null;
  const t = getTranslation(user.language);

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phoneNumber);
  const [showCreateShop, setShowCreateShop] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [newShopCategory, setNewShopCategory] = useState('General Store');
  const [newShopAddress, setNewShopAddress] = useState('');
  const [savedMessage, setSavedMessage] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({ name: name.trim(), phoneNumber: phone.trim() });
    setSavedMessage(true);
    setTimeout(() => setSavedMessage(false), 2000);
  };

  const handleCreateNewShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShopName.trim()) return;
    onCreateShop(newShopName.trim(), newShopCategory, phone, newShopAddress.trim());
    setShowCreateShop(false);
    setNewShopName('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
              <User className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{t.profile}</h2>
              <p className="text-xs text-slate-500">Business account &amp; multi-shop manager</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-4 my-4 pr-1 flex-1">
          {savedMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              Profile details updated!
            </div>
          )}

          {/* User Form */}
          <form onSubmit={handleSaveProfile} className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Personal Information
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Your Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Mobile Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
              >
                Save Info
              </button>
            </div>
          </form>

          {/* Active Shop Selector / Switcher */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                My Shops ({shops.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateShop(!showCreateShop)}
                className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Shop</span>
              </button>
            </div>

            {showCreateShop ? (
              <form onSubmit={handleCreateNewShop} className="space-y-2.5 pt-2 border-t border-slate-200">
                <input
                  type="text"
                  required
                  value={newShopName}
                  onChange={e => setNewShopName(e.target.value)}
                  placeholder="New Shop Name (e.g. Sharma Textiles)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                />
                <input
                  type="text"
                  value={newShopCategory}
                  onChange={e => setNewShopCategory(e.target.value)}
                  placeholder="Category (e.g. Kirana, Cloth, Hardware)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                />
                <input
                  type="text"
                  value={newShopAddress}
                  onChange={e => setNewShopAddress(e.target.value)}
                  placeholder="Shop Address"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCreateShop(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
                  >
                    Create &amp; Switch
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                {shops.map(s => {
                  const isCurrent = s.id === shop.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => onSelectShop(s.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                        isCurrent
                          ? 'border-purple-600 bg-purple-50/80 shadow-2xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-xs text-slate-900">{s.name}</div>
                        <div className="text-[11px] text-slate-500">{s.category} · {s.phoneNumber}</div>
                      </div>
                      {isCurrent && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-600 text-white">
                          Current
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Plan & Shortcuts */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-500 block">Subscription Plan</span>
              <span className="text-sm font-extrabold text-purple-900 capitalize">
                {user.plan.replace('_', ' ')}
              </span>
            </div>
            <button
              onClick={() => {
                onClose();
                onOpenPlans();
              }}
              className="px-3.5 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition-colors"
            >
              Change Plan
            </button>
          </div>

          {/* Reset Demo Data Action */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Want to start fresh with demo data?</span>
            <button
              onClick={() => {
                if (confirm('Are you sure you want to reset all data back to the clean starter sample state?')) {
                  onResetData();
                  onClose();
                }
              }}
              className="flex items-center gap-1 font-bold text-rose-600 hover:text-rose-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sample Data</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
