/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Volume2,
  ArrowRight,
  RotateCcw
} from 'lucide-react';
import { LanguageCode, UserProfile } from '../../types';
import { formatCurrency, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface VoiceDraft {
  type: 'EXPENSE' | 'INCOME';
  category: string;
  amountRupees: number;
  description: string;
  date: string;
}

interface VoiceEntryModalProps {
  isOpen: boolean;
  user: UserProfile;
  onClose: () => void;
  onConfirmDraft: (draft: {
    type: 'EXPENSE' | 'INCOME';
    category: any;
    amountPaise: number;
    description: string;
    date: string;
  }) => void;
}

export const VoiceEntryModal: React.FC<VoiceEntryModalProps> = ({
  isOpen,
  user,
  onClose,
  onConfirmDraft,
}) => {
  if (!isOpen) return null;

  const t = getTranslation(user.language);

  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(user.language);
  const [parsedDraft, setParsedDraft] = useState<VoiceDraft | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Map LanguageCode to speech recognition BCP-47
  const langCodeMap: Record<LanguageCode, string> = {
    en: 'en-IN',
    hi: 'hi-IN',
    te: 'te-IN',
    ta: 'ta-IN',
    kn: 'kn-IN',
    ml: 'ml-IN',
    mr: 'mr-IN',
    bn: 'bn-IN',
  };

  // Speech Recognition setup
  useEffect(() => {
    let recognition: any = null;

    if (isListening) {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setErrorMsg('Voice speech recognition not supported in this browser. Please type below.');
        setIsListening(false);
        return;
      }

      try {
        recognition = new SpeechRecognition();
        recognition.lang = langCodeMap[selectedLang] || 'en-IN';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
          setErrorMsg(null);
        };

        recognition.onresult = (event: any) => {
          const text = event.results[0][0].transcript;
          setSpokenText(text);
          parseSpeechIntoDraft(text);
          setIsListening(false);
        };

        recognition.onerror = (event: any) => {
          setErrorMsg('Could not hear clearly. Try speaking closer or typing below.');
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognition.start();
      } catch (err) {
        setErrorMsg('Microphone access denied or unavailable.');
        setIsListening(false);
      }
    }

    return () => {
      if (recognition) {
        recognition.stop();
      }
    };
  }, [isListening, selectedLang]);

  // Natural language parser for Indian spending expressions
  const parseSpeechIntoDraft = (raw: string) => {
    const text = raw.toLowerCase().trim();
    const today = new Date().toISOString().slice(0, 10);

    // Extract numbers: e.g. 500, 1500, etc.
    const numberMatch = text.match(/\b\d+(\.\d{1,2})?\b/);
    const amount = numberMatch ? parseFloat(numberMatch[0]) : 100;

    // Detect type: Income vs Expense
    let type: 'EXPENSE' | 'INCOME' = 'EXPENSE';
    if (
      text.includes('salary') ||
      text.includes('got') ||
      text.includes('received') ||
      text.includes('vachindi') ||
      text.includes('aaya') ||
      text.includes('varavu') ||
      text.includes('income')
    ) {
      type = 'INCOME';
    }

    // Detect category
    let category = 'Other';
    if (text.includes('grocery') || text.includes('vegetable') || text.includes('sabzi') || text.includes('kirana') || text.includes('kooragayalu')) {
      category = 'Groceries';
    } else if (text.includes('petrol') || text.includes('diesel') || text.includes('fuel')) {
      category = 'Fuel';
    } else if (text.includes('milk') || text.includes('doodh') || text.includes('paalu')) {
      category = 'Groceries';
    } else if (text.includes('power') || text.includes('current') || text.includes('electricity') || text.includes('bijli')) {
      category = 'Electricity';
    } else if (text.includes('mobile') || text.includes('recharge') || text.includes('phone')) {
      category = 'Mobile recharge';
    } else if (text.includes('salary') || text.includes('jeetham') || text.includes('vetan')) {
      category = 'Salary';
    } else if (text.includes('rent') || text.includes('kirayi') || text.includes('bada')) {
      category = 'Rent';
    } else if (text.includes('doctor') || text.includes('medicine') || text.includes('medical') || text.includes('hospital')) {
      category = 'Healthcare';
    } else if (text.includes('hotel') || text.includes('food') || text.includes('tea') || text.includes('tiffin') || text.includes('dinner')) {
      category = 'Dining';
    } else if (type === 'INCOME') {
      category = 'Salary';
    } else {
      category = 'Shopping';
    }

    setParsedDraft({
      type,
      category,
      amountRupees: amount,
      description: raw,
      date: today,
    });
  };

  const handleManualParse = () => {
    if (spokenText.trim()) {
      parseSpeechIntoDraft(spokenText);
    }
  };

  const handleConfirm = () => {
    if (!parsedDraft) return;
    onConfirmDraft({
      type: parsedDraft.type,
      category: parsedDraft.category,
      amountPaise: rupeesToPaise(parsedDraft.amountRupees),
      description: parsedDraft.description,
      date: parsedDraft.date,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">Multilingual Voice Entry</h3>
              <p className="text-[11px] text-slate-500">Speak naturally in your mother tongue</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language selector chips */}
        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1.5">
            Speaking Language
          </label>
          <div className="grid grid-cols-4 gap-1">
            {[
              { code: 'en' as const, label: 'English' },
              { code: 'hi' as const, label: 'हिन्दी' },
              { code: 'te' as const, label: 'తెలుగు' },
              { code: 'ta' as const, label: 'தமிழ்' },
              { code: 'kn' as const, label: 'ಕನ್ನಡ' },
              { code: 'ml' as const, label: 'മലയാളം' },
              { code: 'mr' as const, label: 'मराठी' },
              { code: 'bn' as const, label: 'বাংলা' },
            ].map(l => (
              <button
                key={l.code}
                onClick={() => setSelectedLang(l.code)}
                className={`py-1 text-xs font-bold rounded-xl transition-all ${
                  selectedLang === l.code
                    ? 'bg-purple-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* Large Mic Button */}
        <div className="py-4 text-center">
          <button
            onClick={() => setIsListening(!isListening)}
            className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center transition-all shadow-lg ${
              isListening
                ? 'bg-rose-500 text-white ring-8 ring-rose-200 animate-pulse scale-105'
                : 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white hover:scale-105 shadow-purple-500/30'
            }`}
          >
            {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
          </button>
          <p className="font-bold text-xs text-slate-700 mt-3">
            {isListening ? 'Listening now... Speak your transaction' : 'Tap to Start Speaking'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            e.g. "Vegetables 150 rupees" or "Petrol 500" or "Got salary 25000"
          </p>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Spoken Text / Typing fallback */}
        <div>
          <label className="text-xs font-semibold text-slate-700 mb-1 block">
            Spoken / Typed Text
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={spokenText}
              onChange={e => setSpokenText(e.target.value)}
              placeholder="e.g. Spent 350 on petrol today"
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            <button
              onClick={handleManualParse}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
            >
              Parse
            </button>
          </div>
        </div>

        {/* PARSED DRAFT REQUIRING EXPLICIT CONFIRMATION */}
        {parsedDraft && (
          <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-purple-200/60">
              <span className="font-bold text-xs text-purple-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Proposed Entry Draft
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.2 rounded-full bg-purple-200 text-purple-800">
                {parsedDraft.type}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500 text-[10px] block">Category:</span>
                <span className="font-bold text-slate-800">{parsedDraft.category}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] block">Amount:</span>
                <span className="font-black text-purple-800 text-sm">
                  {formatCurrency(rupeesToPaise(parsedDraft.amountRupees))}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 text-[10px] block">Note:</span>
                <span className="font-medium text-slate-700 text-[11px]">
                  "{parsedDraft.description}"
                </span>
              </div>
            </div>

            <p className="text-[10px] text-slate-500 pt-1">
              Please review the draft above before confirming to avoid recording errors.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!parsedDraft}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-40 shadow-sm shadow-purple-500/20"
          >
            Confirm &amp; Save
          </button>
        </div>
      </div>
    </div>
  );
};
