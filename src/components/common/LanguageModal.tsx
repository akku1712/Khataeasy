/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, Check } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../i18n/translations';
import { LanguageCode } from '../../types';

interface LanguageModalProps {
  isOpen: boolean;
  currentLanguage: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onClose: () => void;
}

export const LanguageModal: React.FC<LanguageModalProps> = ({
  isOpen,
  currentLanguage,
  onSelectLanguage,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Choose Language / भाषा चुनें</h2>
            <p className="text-xs text-slate-500 mt-0.5">Select your preferred Indian language</p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-4 overflow-y-auto pr-1">
          {SUPPORTED_LANGUAGES.map(lang => {
            const isSelected = currentLanguage === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => {
                  onSelectLanguage(lang.code);
                  onClose();
                }}
                className={`flex items-start justify-between p-3.5 rounded-2xl border transition-all text-left ${
                  isSelected
                    ? 'border-purple-600 bg-purple-50/80 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/80'
                }`}
              >
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {lang.nativeLabel}
                  </div>
                  <div className="text-xs font-medium text-slate-600">
                    {lang.label}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {lang.subtext}
                  </div>
                </div>

                {isSelected && (
                  <div className="w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="pt-2 text-center text-xs text-slate-500">
          More languages (Gujarati, Punjabi, Odia, Assamese) coming soon.
        </div>
      </div>
    </div>
  );
};
