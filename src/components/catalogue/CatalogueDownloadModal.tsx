/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Download,
  CheckCircle2,
  Package,
  Store,
  ShoppingBag,
  Zap,
  Scissors,
  Sparkles,
  Wrench,
  Pill,
  Smartphone,
  Shirt,
  BookOpen,
  Car,
  Croissant,
  Droplets,
  HardDriveDownload,
  Check
} from 'lucide-react';
import { LanguageCode } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { MASTER_CATEGORIES, MASTER_CATALOGUE_ITEMS, MasterCatalogueCategory } from '../../data/masterCatalogue';

interface CatalogueDownloadModalProps {
  isOpen: boolean;
  language: LanguageCode;
  downloadedCategoryIds: string[];
  onDownloadCategories: (categoryIds: string[], alsoAddAllToMyCatalogue: boolean) => void;
  onClose: () => void;
}

const getCategoryIcon = (iconName: string) => {
  switch (iconName) {
    case 'ShoppingBag':
      return ShoppingBag;
    case 'Zap':
      return Zap;
    case 'Scissors':
      return Scissors;
    case 'Sparkles':
      return Sparkles;
    case 'Wrench':
      return Wrench;
    case 'Pill':
      return Pill;
    case 'Smartphone':
      return Smartphone;
    case 'Shirt':
      return Shirt;
    case 'BookOpen':
      return BookOpen;
    case 'Car':
      return Car;
    case 'Croissant':
      return Croissant;
    case 'Droplets':
      return Droplets;
    default:
      return Package;
  }
};

export const CatalogueDownloadModal: React.FC<CatalogueDownloadModalProps> = ({
  isOpen,
  language,
  downloadedCategoryIds,
  onDownloadCategories,
  onClose,
}) => {
  const t = getTranslation(language);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    downloadedCategoryIds.length > 0 ? downloadedCategoryIds : ['kirana']
  );
  const [adoptToShop, setAdoptToShop] = useState<boolean>(true);

  if (!isOpen) return null;

  const toggleCategory = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const totalSelectedItems = selectedIds.reduce((sum, id) => {
    const count = MASTER_CATALOGUE_ITEMS.filter(item => item.categoryId === id).length;
    return sum + count;
  }, 0);

  const totalSizeKb = selectedIds.reduce((sum, id) => {
    const cat = MASTER_CATEGORIES.find(c => c.id === id);
    return sum + (cat?.packageSizeKb || 8);
  }, 0);

  const handleConfirm = () => {
    if (selectedIds.length === 0) {
      onClose();
      return;
    }
    onDownloadCategories(selectedIds, adoptToShop);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <HardDriveDownload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                {t.downloadCategories || 'Offline Product & Service Catalogues'}
              </h2>
              <p className="text-xs text-slate-500">
                Select business categories to save offline for instant billing &amp; catalogue search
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

        {/* Category Grid */}
        <div className="flex-1 overflow-y-auto my-4 pr-1 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MASTER_CATEGORIES.map((cat: MasterCatalogueCategory) => {
              const Icon = getCategoryIcon(cat.iconName);
              const isSelected = selectedIds.includes(cat.id);
              const isAlreadyDownloaded = downloadedCategoryIds.includes(cat.id);
              const actualCount = MASTER_CATALOGUE_ITEMS.filter(i => i.categoryId === cat.id).length;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    isSelected
                      ? 'border-purple-600 bg-purple-50/70 ring-1 ring-purple-600/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                        {cat.name}
                      </span>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? 'bg-purple-600 border-purple-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{cat.description}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-[10px] font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {actualCount} items
                      </span>
                      <span className="text-slate-400">~{cat.packageSizeKb} KB</span>
                      {isAlreadyDownloaded && (
                        <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Saved Offline
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Option & Footer */}
        <div className="pt-3 border-t border-slate-100 space-y-3 shrink-0">
          <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={adoptToShop}
              onChange={e => setAdoptToShop(e.target.checked)}
              className="w-4 h-4 accent-purple-600 rounded"
            />
            <div className="text-xs">
              <span className="font-bold text-slate-800 block">
                Add items directly to My Catalogue
              </span>
              <span className="text-[11px] text-slate-500">
                You can edit prices, deactivate items, or toggle stock tracking anytime
              </span>
            </div>
          </label>

          <div className="flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <strong>{selectedIds.length}</strong> categories ·{' '}
              <strong>{totalSelectedItems}</strong> items (~{totalSizeKb} KB)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={selectedIds.length === 0}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-40 shadow-sm flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Offline ({selectedIds.length})</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
