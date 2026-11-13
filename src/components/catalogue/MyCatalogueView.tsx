/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Search,
  Plus,
  Check,
  Package,
  Wrench,
  HardDriveDownload,
  Sparkles,
  X,
  Send
} from 'lucide-react';
import { Product, UserProfile, CatalogueItemType } from '../../types';
import {
  MASTER_CATEGORIES,
  MASTER_CATALOGUE_ITEMS,
  MasterCatalogueItem
} from '../../data/masterCatalogue';
import { formatCurrency } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface MyCatalogueViewProps {
  isOpen: boolean;
  user: UserProfile;
  myProducts: Product[];
  downloadedCategories: string[];
  onAdoptItem: (masterItemId: string) => void;
  onOpenDownloadModal: () => void;
  onSuggestItem: (name: string, category: string, itemType: CatalogueItemType, unit: string) => void;
  onClose: () => void;
}

export const MyCatalogueView: React.FC<MyCatalogueViewProps> = ({
  isOpen,
  user,
  myProducts,
  downloadedCategories,
  onAdoptItem,
  onOpenDownloadModal,
  onSuggestItem,
  onClose,
}) => {
  const t = getTranslation(user.language);

  const [selectedCat, setSelectedCat] = useState<string>(downloadedCategories[0] || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestForm, setShowSuggestForm] = useState(false);

  // Suggestion form state
  const [sugName, setSugName] = useState('');
  const [sugCategory, setSugCategory] = useState('Kirana / General Store');
  const [sugType, setSugType] = useState<CatalogueItemType>('PRODUCT');
  const [sugUnit, setSugUnit] = useState('pcs');
  const [sugSuccess, setSugSuccess] = useState(false);

  if (!isOpen) return null;

  const filteredMaster = MASTER_CATALOGUE_ITEMS.filter(item => {
    if (selectedCat !== 'all' && item.categoryId !== selectedCat) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        item.name.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q)) ||
        item.searchKeywords.some(k => k.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const isAdopted = (masterItem: MasterCatalogueItem) =>
    myProducts.some(
      p => p.masterItemId === masterItem.id || p.name.toLowerCase() === masterItem.name.toLowerCase()
    );

  const handleSuggestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sugName.trim()) return;
    onSuggestItem(sugName.trim(), sugCategory, sugType, sugUnit);
    setSugName('');
    setSugSuccess(true);
    setTimeout(() => {
      setSugSuccess(false);
      setShowSuggestForm(false);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-600" />
              <span>{t.masterCatalogue || 'KhataEasy Master Catalogue'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              Pick common Indian products &amp; services across 13 shop categories — works 100% offline
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenDownloadModal}
              className="px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <HardDriveDownload className="w-4 h-4" />
              <span>Offline Packs ({downloadedCategories.length}/13)</span>
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Category Pills */}
        <div className="space-y-2.5 pt-3 shrink-0">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search products, brands or services (e.g. atta, bulb, haircut, pvc pipe)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>
            <button
              onClick={() => setShowSuggestForm(!showSuggestForm)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shrink-0"
            >
              + {t.suggestItem || 'Suggest Item'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setSelectedCat('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                selectedCat === 'all'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({MASTER_CATALOGUE_ITEMS.length})
            </button>
            {MASTER_CATEGORIES.map(cat => {
              const isActive = selectedCat === cat.id;
              const isDownloaded = downloadedCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCat(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1 ${
                    isActive
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>{cat.name}</span>
                  {isDownloaded && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-300' : 'bg-emerald-500'}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Suggest Item Form */}
        {showSuggestForm && (
          <form onSubmit={handleSuggestSubmit} className="mt-3 p-3.5 rounded-2xl bg-purple-50 border border-purple-200 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-purple-900">
                Suggest a Product or Service to Master Catalogue
              </span>
              {sugSuccess && (
                <span className="text-xs font-bold text-emerald-700">Saved! Thank you.</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                required
                value={sugName}
                onChange={e => setSugName(e.target.value)}
                placeholder="Product or Service name"
                className="sm:col-span-2 px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs"
              />
              <select
                value={sugCategory}
                onChange={e => setSugCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-purple-200 bg-white text-xs"
              >
                {MASTER_CATEGORIES.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <select
                  value={sugType}
                  onChange={e => setSugType(e.target.value as CatalogueItemType)}
                  className="flex-1 px-2 py-1.5 rounded-xl border border-purple-200 bg-white text-xs"
                >
                  <option value="PRODUCT">Product</option>
                  <option value="SERVICE">Service</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Send className="w-3 h-3" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto mt-3 pr-1 divide-y divide-slate-100">
          {filteredMaster.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No catalogue items match "{searchQuery}". Try Suggest Item above.
            </div>
          ) : (
            filteredMaster.map(item => {
              const adopted = isAdopted(item);
              const isService = item.itemType === 'SERVICE';
              return (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isService
                          ? 'bg-indigo-50 text-indigo-600'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isService ? <Wrench className="w-4 h-4" /> : <Package className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                          {item.name}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                            isService
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isService ? (t.serviceLabel || 'Service') : 'Product'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{item.categoryName}</span>
                        <span>•</span>
                        <span>Unit: {item.defaultUnit}</span>
                        {item.referencePricePaise ? (
                          <>
                            <span>•</span>
                            <span className="font-semibold text-slate-700">
                              Ref: {formatCurrency(item.referencePricePaise)}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => !adopted && onAdoptItem(item.id)}
                    disabled={adopted}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1 transition-colors ${
                      adopted
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : 'bg-purple-600 hover:bg-purple-700 text-white shadow-xs cursor-pointer'
                    }`}
                  >
                    {adopted ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>In My Shop</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
