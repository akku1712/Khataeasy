/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, ShieldCheck, FileText } from 'lucide-react';

interface LegalModalProps {
  isOpen: boolean;
  docType: 'privacy' | 'terms';
  onClose: () => void;
  onSwitchDoc?: (docType: 'privacy' | 'terms') => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  docType,
  onClose,
  onSwitchDoc,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              {docType === 'privacy' ? <ShieldCheck className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {docType === 'privacy' ? 'KhataEasy Privacy Policy' : 'KhataEasy Terms of Service'}
              </h2>
              <p className="text-[11px] text-slate-500">bsmofficial.in · Package: com.khataeasy.app</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {onSwitchDoc && (
          <div className="flex gap-2 pt-3 shrink-0 text-xs font-bold">
            <button
              type="button"
              onClick={() => onSwitchDoc('privacy')}
              className={`px-3 py-1.5 rounded-xl border ${
                docType === 'privacy'
                  ? 'bg-purple-50 border-purple-500 text-purple-800'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitchDoc('terms')}
              className={`px-3 py-1.5 rounded-xl border ${
                docType === 'terms'
                  ? 'bg-purple-50 border-purple-500 text-purple-800'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Terms of Service
            </button>
          </div>
        )}

        <div className="overflow-y-auto py-4 space-y-3 text-xs text-slate-700 leading-relaxed flex-1 pr-1">
          {docType === 'privacy' ? (
            <>
              <p>
                <strong>1. Local-First Data Ownership:</strong> KhataEasy stores your shop khata, supplier records, bills, inventory, and personal expense entries locally on your device. On the Free Plan, your financial ledger rows are never uploaded to cloud servers.
              </p>
              <p>
                <strong>2. Account &amp; Authentication Information:</strong> When you register or sign in using Firebase Authentication (Mobile OTP, Email/Password, or Google), we store your User ID, display name, phone number, email, language preference, usage mode, and shop profile metadata to manage your account and single-active-device session protection.
              </p>
              <p>
                <strong>3. Paid Cloud Sync (₹49/month or ₹399/year):</strong> Active paid subscribers receive encrypted Firestore cloud backup strictly scoped to their authenticated UID so only the account owner can access their ledgers.
              </p>
              <p>
                <strong>4. Voice Entries &amp; Privacy:</strong> Voice parsing runs using on-device speech recognition and local rule-based parsing without selling or sharing audio or business ledger data with third-party advertisers.
              </p>
              <p>
                <strong>5. Export &amp; Account Control:</strong> You can export your full ledger data in JSON/PDF/CSV formats anytime from Passbook &amp; Backup, or request account deletion by contacting <span className="font-semibold">support@bsmofficial.in</span>.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>1. Acceptance of Terms:</strong> By creating an account or using KhataEasy (com.khataeasy.app), you agree to maintain accurate financial records for your business or household and comply with applicable Indian laws.
              </p>
              <p>
                <strong>2. Single Active Device Session Policy:</strong> To protect business ledger accuracy, each authenticated account maintains one active primary session at a time. Signing in from a new phone supersedes the previous session while preserving unsynced local records safely on the previous phone.
              </p>
              <p>
                <strong>3. Free &amp; Paid Plans:</strong> KhataEasy offers a Free Local-First plan (₹0) and optional Paid Subscriptions (₹49/month or ₹399/year). Subscription pricing is governed exclusively by published plan terms; unauthorized entitlement tampering is prohibited.
              </p>
              <p>
                <strong>4. User Responsibility &amp; Backups:</strong> Free-tier users who use local-only storage are encouraged to regularly save JSON/PDF backups from the Passbook section before changing or resetting phones.
              </p>
              <p>
                <strong>5. Contact &amp; Support:</strong> Official support and grievance inquiries may be sent to <span className="font-semibold">support@bsmofficial.in</span> (bsmofficial.in).
              </p>
            </>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
