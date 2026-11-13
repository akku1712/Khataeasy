/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Phone,
  Mail,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  X,
  Smartphone,
  UserPlus,
  LogIn,
  KeyRound,
  Store,
  User as UserIcon,
  Layers,
  RefreshCw
} from 'lucide-react';
import { ConfirmationResult } from 'firebase/auth';
import { authService, mapFirebaseAuthError, RegistrationPayload } from '../../services/auth/authService';
import { MASTER_CATEGORIES } from '../../data/masterCatalogue';
import { SUPPORTED_LANGUAGES } from '../../i18n/translations';
import { LanguageCode, UsageScope, UserProfile } from '../../types';
import { LegalModal } from '../common/LegalModal';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedUser: UserProfile) => void;
  initialMode?: 'login' | 'register' | 'reset';
  defaultLanguage?: LanguageCode;
  title?: string;
  subtitle?: string;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other'
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'login',
  defaultLanguage = 'en',
  title,
  subtitle,
}) => {
  const [authView, setAuthView] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [loginMethod, setLoginMethod] = useState<'phone' | 'email'>('email');
  const [registerMethod, setRegisterMethod] = useState<'email' | 'phone'>('email');

  // Common Auth Fields
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [usageScope, setUsageScope] = useState<UsageScope>('shop');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Optional Shop Registration Fields (not required for Personal Mode)
  const [shopName, setShopName] = useState('');
  const [primaryCategory, setPrimaryCategory] = useState(MASTER_CATEGORIES[0].id);
  const [additionalCategories, setAdditionalCategories] = useState<string[]>([]);
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [gstNumber, setGstNumber] = useState('');

  // OTP State (Real Firebase RecaptchaVerifier + ConfirmationResult)
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Feedback State
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAuthView(initialMode);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (!isOpen) return null;

  const toggleAdditionalCategory = (catName: string) => {
    setAdditionalCategories(prev =>
      prev.includes(catName) ? prev.filter(c => c !== catName) : [...prev, catName]
    );
  };

  const buildRegistrationPayload = (): RegistrationPayload | null => {
    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter your Full Name.');
      return null;
    }
    const cleanPhone = mobileNumber.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number (+91).');
      return null;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please accept the Terms of Service & Privacy Policy to continue.');
      return null;
    }
    if (usageScope === 'shop' || usageScope === 'both') {
      if (!shopName.trim()) {
        setErrorMsg('Please enter your Shop / Business Name.');
        return null;
      }
      if (pinCode.trim() && !/^\d{6}$/.test(pinCode.trim())) {
        setErrorMsg('PIN Code must be 6 digits.');
        return null;
      }
      if (
        gstNumber.trim() &&
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstNumber.trim().toUpperCase())
      ) {
        setErrorMsg('Please enter a valid 15-character GSTIN or leave it blank.');
        return null;
      }
    }

    const primaryCatObj = MASTER_CATEGORIES.find(c => c.id === primaryCategory);
    return {
      fullName: fullName.trim(),
      mobileNumber: cleanPhone,
      email: email.trim() || undefined,
      password: password || undefined,
      language,
      usageScope,
      acceptedTerms,
      shopName: usageScope === 'personal' ? undefined : shopName.trim(),
      primaryCategory: primaryCatObj?.name || primaryCategory,
      additionalCategories,
      state: stateName.trim() || undefined,
      city: city.trim() || undefined,
      address: address.trim() || undefined,
      pinCode: pinCode.trim() || undefined,
      gstNumber: gstNumber.trim().toUpperCase() || undefined,
    };
  };

  // --- Email Login ---
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.includes('@') || password.length < 6) {
      setErrorMsg('Enter a valid email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      const profile = await authService.loginWithEmail(email, password);
      onSuccess(profile);
      onClose();
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  // --- Email Registration ---
  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const payload = buildRegistrationPayload();
    if (!payload) return;

    if (!email.includes('@')) {
      setErrorMsg('Please enter a valid Email Address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const { user, verificationEmailSent } = await authService.registerWithEmail(payload);
      if (verificationEmailSent) {
        setInfoMsg(`Account created! Verification email sent to ${email.trim()}.`);
      }
      onSuccess(user);
      onClose();
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  // --- Phone OTP Send ---
  const handleSendPhoneOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (authView === 'register') {
      const payload = buildRegistrationPayload();
      if (!payload) return;
    } else {
      const cleanPhone = mobileNumber.replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        setErrorMsg('Please enter a valid 10-digit Indian mobile number (+91).');
        return;
      }
    }

    setIsLoading(true);
    try {
      const result = await authService.sendPhoneOtp(mobileNumber, 'khataeasy-recaptcha-container');
      setConfirmationResult(result);
      setOtpSent(true);
      setResendCooldown(60);
      setInfoMsg(`OTP SMS requested for +91 ${mobileNumber.replace(/\D/g, '')}.`);
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  // --- Phone OTP Verify ---
  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!confirmationResult) {
      setErrorMsg('Please request an OTP first.');
      return;
    }
    if (otp.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit OTP received via SMS.');
      return;
    }

    setIsLoading(true);
    try {
      const regPayload = authView === 'register' ? buildRegistrationPayload() || undefined : undefined;
      const profile = await authService.confirmPhoneOtp(confirmationResult, otp, regPayload);
      onSuccess(profile);
      onClose();
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  // --- Google Sign-In ---
  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const profile = await authService.loginWithGoogle({ language, usageScope });
      onSuccess(profile);
      onClose();
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  // --- Forgot Password ---
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.includes('@')) {
      setErrorMsg('Enter the email address associated with your account.');
      return;
    }
    setIsLoading(true);
    try {
      await authService.sendPasswordReset(email);
      setInfoMsg(`Password reset email sent to ${email.trim()}. Check your inbox/spam folder.`);
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const resolvedTitle =
    title ||
    (authView === 'register'
      ? 'Create Your KhataEasy Account'
      : authView === 'reset'
      ? 'Recover Account Password'
      : 'Sign In to KhataEasy');

  const resolvedSubtitle =
    subtitle ||
    (authView === 'register'
      ? 'Real Firebase account with single-device security'
      : authView === 'reset'
      ? 'Send a real password recovery link to your email'
      : 'Sync profile & protect your active device');

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs">
        <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-slate-900">{resolvedTitle}</h3>
                <p className="text-[11px] text-slate-500">{resolvedSubtitle}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Mode Switcher: Sign In vs Register */}
          {authView !== 'reset' && (
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold mt-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAuthView('login');
                  setOtpSent(false);
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  authView === 'login'
                    ? 'bg-white text-purple-800 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthView('register');
                  setOtpSent(false);
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  authView === 'register'
                    ? 'bg-white text-purple-800 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
            </div>
          )}

          <div className="overflow-y-auto py-3 pr-1 space-y-3 flex-1">
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {/* Invisible reCAPTCHA mount point */}
            <div id="khataeasy-recaptcha-container" />

            {/* VIEW: FORGOT PASSWORD */}
            {authView === 'reset' && (
              <form onSubmit={handleForgotPassword} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{isLoading ? 'Sending Reset Link...' : 'Send Password Reset Email'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login');
                    setErrorMsg(null);
                  }}
                  className="w-full py-2 text-xs font-bold text-purple-700 hover:underline"
                >
                  &larr; Back to Sign In
                </button>
              </form>
            )}

            {/* VIEW: LOGIN */}
            {authView === 'login' && (
              <div className="space-y-3">
                <div className="flex gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('email');
                      setErrorMsg(null);
                    }}
                    className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                      loginMethod === 'email'
                        ? 'bg-purple-50 border-purple-500 text-purple-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email &amp; Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('phone');
                      setErrorMsg(null);
                    }}
                    className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                      loginMethod === 'phone'
                        ? 'bg-purple-50 border-purple-500 text-purple-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Mobile OTP (+91)</span>
                  </button>
                </div>

                {loginMethod === 'email' ? (
                  <form onSubmit={handleEmailLogin} className="space-y-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700">Password</label>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthView('reset');
                            setErrorMsg(null);
                            setInfoMsg(null);
                          }}
                          className="text-[11px] font-bold text-purple-700 hover:underline"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold flex items-center justify-center gap-2"
                    >
                      <span>{isLoading ? 'Signing In...' : 'Sign In'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : !otpSent ? (
                  <form onSubmit={handleSendPhoneOtp} className="space-y-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Indian Mobile Number</label>
                      <div className="flex rounded-xl border border-slate-200 overflow-hidden focus-within:border-purple-500">
                        <span className="px-3 py-2.5 bg-slate-50 text-slate-700 font-bold border-r border-slate-200">
                          +91
                        </span>
                        <input
                          type="tel"
                          value={mobileNumber}
                          onChange={e => setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit mobile number"
                          className="flex-1 px-3 py-2.5 font-bold text-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold flex items-center justify-center gap-2"
                    >
                      <span>{isLoading ? 'Sending OTP...' : 'Send OTP SMS'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyPhoneOtp} className="space-y-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-purple-50 text-purple-900 flex items-center justify-between">
                      <span>SMS OTP sent to +91 {mobileNumber}</span>
                      <button
                        type="button"
                        onClick={() => setOtpSent(false)}
                        className="text-purple-700 font-bold underline"
                      >
                        Change
                      </button>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">6-Digit OTP</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={otp}
                        onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit code"
                        className="w-full px-3 py-2.5 text-center tracking-widest text-base font-black rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isLoading ? 'Verifying OTP...' : 'Verify & Sign In'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || isLoading}
                      onClick={() => handleSendPhoneOtp()}
                      className="w-full py-1.5 text-xs font-bold text-purple-700 disabled:text-slate-400 flex items-center justify-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>
                        {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                      </span>
                    </button>
                  </form>
                )}

                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-[10px] uppercase font-bold">
                    <span className="bg-white px-2 text-slate-400">Or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Continue with Google</span>
                </button>
              </div>
            )}

            {/* VIEW: REGISTRATION */}
            {authView === 'register' && (
              <form
                onSubmit={registerMethod === 'email' ? handleEmailRegister : handleSendPhoneOtp}
                className="space-y-3 text-xs"
              >
                {/* Method selector */}
                <div className="flex gap-2 font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterMethod('email');
                      setOtpSent(false);
                    }}
                    className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                      registerMethod === 'email'
                        ? 'bg-purple-50 border-purple-500 text-purple-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email + Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterMethod('phone');
                      setOtpSent(false);
                    }}
                    className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                      registerMethod === 'phone'
                        ? 'bg-purple-50 border-purple-500 text-purple-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Mobile OTP (+91)</span>
                  </button>
                </div>

                {/* Basic Identity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Mobile (+91) *</label>
                    <div className="flex rounded-xl border border-slate-200 overflow-hidden">
                      <span className="px-2.5 py-2 bg-slate-50 font-bold text-slate-600 border-r border-slate-200">
                        +91
                      </span>
                      <input
                        type="tel"
                        required
                        value={mobileNumber}
                        onChange={e => setMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit number"
                        className="flex-1 px-2.5 py-2 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Email Address {registerMethod === 'email' ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="email"
                      required={registerMethod === 'email'}
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Preferred Language *</label>
                    <select
                      value={language}
                      onChange={e => setLanguage(e.target.value as LanguageCode)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-purple-500"
                    >
                      {SUPPORTED_LANGUAGES.map(l => (
                        <option key={l.code} value={l.code}>
                          {l.nativeLabel} ({l.label})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {registerMethod === 'email' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Password (min 8 chars) *</label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Confirm Password *</label>
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>
                )}

                {/* Usage Mode Selector */}
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">Usage Mode *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'shop' as UsageScope, label: 'Shop', icon: Store },
                      { id: 'personal' as UsageScope, label: 'Personal', icon: UserIcon },
                      { id: 'both' as UsageScope, label: 'Both', icon: Layers },
                    ].map(opt => {
                      const Icon = opt.icon;
                      const active = usageScope === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setUsageScope(opt.id)}
                          className={`py-2 px-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-all ${
                            active
                              ? 'bg-purple-600 text-white border-purple-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Shop Fields (Shown ONLY for Shop or Both — Personal users never forced to enter shop fields) */}
                {(usageScope === 'shop' || usageScope === 'both') && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wider">
                      Shop / Business Details
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Shop Name *</label>
                        <input
                          type="text"
                          required
                          value={shopName}
                          onChange={e => setShopName(e.target.value)}
                          placeholder="e.g. Sri Sai Kirana"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Primary Category *</label>
                        <select
                          value={primaryCategory}
                          onChange={e => setPrimaryCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                        >
                          {MASTER_CATEGORIES.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Additional Categories (Optional)</label>
                      <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                        {MASTER_CATEGORIES.filter(c => c.id !== primaryCategory).map(c => {
                          const picked = additionalCategories.includes(c.name);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => toggleAdditionalCategory(c.name)}
                              className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
                                picked
                                  ? 'bg-purple-100 border-purple-500 text-purple-900'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">State</label>
                        <select
                          value={stateName}
                          onChange={e => setStateName(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="">Select State</option>
                          {INDIAN_STATES.map(s => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">City / Town</label>
                        <input
                          type="text"
                          value={city}
                          onChange={e => setCity(e.target.value)}
                          placeholder="City"
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">PIN (Optional)</label>
                        <input
                          type="text"
                          value={pinCode}
                          onChange={e => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="6 digits"
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">Shop Address (Optional)</label>
                        <input
                          type="text"
                          value={address}
                          onChange={e => setAddress(e.target.value)}
                          placeholder="Street, Market"
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">GSTIN (Optional)</label>
                        <input
                          type="text"
                          value={gstNumber}
                          onChange={e => setGstNumber(e.target.value.toUpperCase().slice(0, 15))}
                          placeholder="15-char GSTIN"
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Terms & Privacy Checkbox */}
                <label className="flex items-start gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={e => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-purple-600"
                  />
                  <span className="text-[11px] text-slate-600 leading-snug">
                    I agree to the{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDoc('terms')}
                      className="text-purple-700 font-bold underline"
                    >
                      Terms of Service
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => setLegalDoc('privacy')}
                      className="text-purple-700 font-bold underline"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>

                {registerMethod === 'phone' && otpSent ? (
                  <div className="space-y-2.5 p-3 rounded-2xl bg-purple-50 border border-purple-200">
                    <div className="font-bold text-purple-900">Enter 6-digit SMS OTP sent to +91 {mobileNumber}</div>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit OTP"
                      className="w-full px-3 py-2 text-center tracking-widest text-base font-black rounded-xl border border-purple-300 bg-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={handleVerifyPhoneOtp}
                        className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold"
                      >
                        {isLoading ? 'Verifying...' : 'Verify OTP & Register'}
                      </button>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || isLoading}
                        onClick={() => handleSendPhoneOtp()}
                        className="px-3 py-2.5 rounded-xl bg-white border border-purple-300 text-purple-800 font-bold disabled:text-slate-400"
                      >
                        {resendCooldown > 0 ? `${resendCooldown}s` : 'Resend'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold flex items-center justify-center gap-2 shadow-md shadow-purple-500/20"
                  >
                    <span>
                      {isLoading
                        ? 'Processing...'
                        : registerMethod === 'email'
                        ? 'Create Verified Account'
                        : 'Send OTP to Register'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}
          </div>

          {/* Security & Single-Device Policy Footer */}
          <div className="pt-2.5 border-t border-slate-100 flex items-start gap-2 text-[10px] text-slate-400 shrink-0">
            <Smartphone className="w-3.5 h-3.5 shrink-0 text-slate-400 mt-0.5" />
            <span>
              Single Active Device Policy: Local SQLite financial records remain safe on your device. Signing in on another phone supersedes only the cloud session while preserving local unsynced entries.
            </span>
          </div>
        </div>
      </div>

      <LegalModal
        isOpen={legalDoc !== null}
        docType={legalDoc || 'privacy'}
        onClose={() => setLegalDoc(null)}
        onSwitchDoc={docType => setLegalDoc(docType)}
      />
    </>
  );
};
