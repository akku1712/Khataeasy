/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Check, ArrowRight, Store, User, HardDriveDownload, Sparkles } from 'lucide-react';
import { AppMode, LanguageCode } from '../../types';
import { SUPPORTED_LANGUAGES, getTranslation } from '../../i18n/translations';
import { MASTER_CATEGORIES, MASTER_CATALOGUE_ITEMS } from '../../data/masterCatalogue';
import { isBackendConfigured } from '../../services/api/cloudflareClient';

interface OnboardingFlowProps {
  currentLanguage?: LanguageCode;
  initialLanguage?: LanguageCode;
  onComplete: (language: LanguageCode, mode: AppMode, selectedCategoryIds?: string[]) => void;
  onOpenAuth?: () => void;
  onExplorePreview?: (language: LanguageCode) => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  currentLanguage,
  initialLanguage,
  onComplete,
  onOpenAuth,
  onExplorePreview,
}) => {
  const [step, setStep] = useState<'language' | 'mode' | 'catalogue'>('language');
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(currentLanguage || initialLanguage || 'en');
  const [selectedMode, setSelectedMode] = useState<AppMode>('shop');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(['kirana']);

  const t = getTranslation(selectedLang);

  const handleContinueLanguage = () => {
    setStep('mode');
  };

  const handleContinueMode = () => {
    if (selectedMode === 'shop') {
      setStep('catalogue');
    } else {
      onComplete(selectedLang, 'personal');
    }
  };

  const toggleCategory = (catId: string) => {
    setSelectedCategoryIds(prev =>
      prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]
    );
  };

  const stepNumber = step === 'language' ? 1 : step === 'mode' ? 2 : 3;
  const totalSteps = selectedMode === 'shop' ? 3 : 2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Step Progress Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              ₹
            </div>
            <div>
              <span className="font-extrabold text-slate-900 text-sm">KhataEasy</span>
              <div className="text-[10px] text-slate-400">
                Step {stepNumber} of {totalSteps}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className={`w-7 h-1.5 rounded-full ${step === 'language' ? 'bg-purple-600' : 'bg-emerald-500'}`} />
            <div className={`w-7 h-1.5 rounded-full ${step === 'mode' ? 'bg-purple-600' : step === 'catalogue' ? 'bg-emerald-500' : 'bg-slate-200'}`} />
            {selectedMode === 'shop' && (
              <div className={`w-7 h-1.5 rounded-full ${step === 'catalogue' ? 'bg-purple-600' : 'bg-slate-200'}`} />
            )}
          </div>
        </div>

        {/* SCREEN 1: Language Selection */}
        {step === 'language' && (
          <div className="flex-1 flex flex-col justify-between overflow-y-auto pt-4 space-y-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {t.chooseLanguageTitle}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {t.chooseLanguageSub}
              </p>

              <div className="grid grid-cols-2 gap-2.5 mt-5">
                {SUPPORTED_LANGUAGES.map(lang => {
                  const isSelected = selectedLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setSelectedLang(lang.code)}
                      className={`flex flex-col items-start p-3.5 rounded-2xl border transition-all text-left relative min-h-[76px] justify-between ${
                        isSelected
                          ? 'border-purple-600 bg-purple-50/80 shadow-xs ring-2 ring-purple-600/20'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className="text-base font-extrabold text-slate-900">
                          {lang.nativeLabel}
                        </span>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-slate-500 font-medium">{lang.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                {!isBackendConfigured() && onExplorePreview && (
                  <button
                    type="button"
                    onClick={() => onExplorePreview(selectedLang)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Preview Sample Store</span>
                  </button>
                )}
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="text-xs font-bold text-purple-700 hover:text-purple-900 underline"
                  >
                    Sign In / Register
                  </button>
                )}
              </div>
              <button
                onClick={handleContinueLanguage}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm shadow-md shadow-purple-600/20 transition-all active:scale-[0.98]"
              >
                <span>{t.continueBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 2: Select Your Mode */}
        {step === 'mode' && (
          <div className="flex-1 flex flex-col justify-between overflow-y-auto pt-4 space-y-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {t.selectModeTitle}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {t.selectModeSub}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-5">
                {/* Option A: Shop Mode */}
                <button
                  type="button"
                  onClick={() => setSelectedMode('shop')}
                  className={`p-4 rounded-3xl border-2 transition-all flex flex-col justify-between text-left group min-h-[170px] ${
                    selectedMode === 'shop'
                      ? 'border-purple-600 bg-purple-50/70 shadow-md ring-2 ring-purple-600/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div>
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center mb-3 shadow-xs">
                      <Store className="w-6 h-6" />
                    </div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-base text-slate-900 group-hover:text-purple-700 transition-colors">
                        {t.shopModeTitle}
                      </h3>
                      {selectedMode === 'shop' && (
                        <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
                      {t.shopModeSub}
                    </p>
                  </div>
                  <div className="mt-3 text-[11px] font-bold text-purple-700">
                    {t.navKhata} · {t.navBilling} · {t.navInventory}
                  </div>
                </button>

                {/* Option B: Personal Mode */}
                <button
                  type="button"
                  onClick={() => setSelectedMode('personal')}
                  className={`p-4 rounded-3xl border-2 transition-all flex flex-col justify-between text-left group min-h-[170px] ${
                    selectedMode === 'personal'
                      ? 'border-emerald-600 bg-emerald-50/70 shadow-md ring-2 ring-emerald-600/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div>
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-center mb-3 shadow-xs">
                      <User className="w-6 h-6" />
                    </div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-black text-base text-slate-900 group-hover:text-emerald-700 transition-colors">
                        {t.personalModeTitle}
                      </h3>
                      {selectedMode === 'personal' && (
                        <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
                      {t.personalModeSub}
                    </p>
                  </div>
                  <div className="mt-3 text-[11px] font-bold text-emerald-700">
                    {t.budget} · {t.navBillReminders} · {t.navShoppingLists}
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('language')}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                &larr; Back
              </button>

              <button
                onClick={handleContinueMode}
                className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm shadow-md shadow-purple-600/20 transition-all active:scale-[0.98]"
              >
                <span>{t.continueBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 3: Optional Shop Category Offline Catalogue Pack */}
        {step === 'catalogue' && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden pt-4 space-y-3">
            <div className="shrink-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <HardDriveDownload className="w-5 h-5 text-purple-600" />
                {t.downloadCategories}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick your business type to download ready-made items &amp; services offline (optional).
              </p>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {MASTER_CATEGORIES.map(cat => {
                const isSel = selectedCategoryIds.includes(cat.id);
                const count = MASTER_CATALOGUE_ITEMS.filter(i => i.categoryId === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between gap-2 ${
                      isSel
                        ? 'border-purple-600 bg-purple-50/80 ring-1 ring-purple-600/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-900 truncate">{cat.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {count} items · {cat.packageSizeKb} KB
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        isSel ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-300'
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onComplete(selectedLang, 'shop', [])}
                className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Skip for now
              </button>

              <button
                onClick={() => onComplete(selectedLang, 'shop', selectedCategoryIds)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-600/20 transition-all"
              >
                <span>Get Started ({selectedCategoryIds.length})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
