import React, { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ConfirmationResult } from 'firebase/auth';
import type { Department } from '../types';
import { useAuth } from '../context/AuthContext';
import { fetchAdminSetupStatus } from '../lib/fileApi';
import { validateEmailAddress } from '../utils/academicUtils';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register';
  departments: Department[];
  onClose: () => void;
  onSuccess: (isAdminLogin?: boolean) => void;
}

type AuthMethod = 'email' | 'google' | 'phone';
type AuthView = 'login' | 'register' | 'reset' | 'verify-email' | 'admin-setup';

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: string }).code)
      : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Phone SMS OTP requires enabling the Phone provider in your Firebase Console (Authentication → Sign-in method). You can sign up and log in right now using Google or Gmail & Pass!';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email address already exists. Please log in instead.';
  }
  if (code === 'ACCOUNT_NOT_REGISTERED' || code === 'auth/user-not-found') {
    return 'You are not registered yet. New students must register on MCR Notes Hub first before logging in.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Incorrect email or password. Please double-check your credentials or reset your password.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Please enter a valid phone number including country code (e.g., +919876543210).';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'The OTP code entered is incorrect. Please check and try again.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  departments,
  onClose,
  onSuccess,
}) => {
  const {
    signInWithGoogle,
    registerWithEmail,
    loginWithEmail,
    claimAdminPassword,
    resendVerificationEmail,
    checkEmailVerifiedAndSync,
    sendPasswordReset,
    requestPhoneOtp,
    verifyPhoneOtp,
  } = useAuth();

  const [view, setView] = useState<AuthView>(initialMode);
  const [method, setMethod] = useState<AuthMethod>('email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState(departments[0]?.id || 'bsc-aiml');
  const [semester, setSemester] = useState(1);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [needsAdminClaim, setNeedsAdminClaim] = useState(false);

  // Phone OTP state
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpCode, setOtpCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestRegister, setSuggestRegister] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setView(initialMode);
      setError(null);
      setSuggestRegister(false);
      setNotice(null);
      setConfirmPassword('');
      setOtpConfirmation(null);
      setOtpCode('');
      void fetchAdminSetupStatus().then((st) => setNeedsAdminClaim(st.needsFirstRunClaim));
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleGoogleAuth = async () => {
    setError(null);
    setSuggestRegister(false);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle({
        departmentId,
        semester,
        phone,
        mode: view === 'login' ? 'login' : 'register',
      });
      onSuccess();
      onClose();
    } catch (err) {
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (errCode === 'ACCOUNT_NOT_REGISTERED') {
        setSuggestRegister(true);
      }
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuggestRegister(false);
    setNotice(null);

    if (!validateEmailAddress(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (view === 'reset') {
      setBusy(true);
      try {
        await sendPasswordReset(email);
        setNotice('Password reset link sent! Check your Gmail inbox and spam folder.');
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (view === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      setBusy(true);
      try {
        const res = await registerWithEmail({
          fullName,
          email,
          phone,
          departmentId,
          semester,
          password,
        });
        if (res.needsVerification) {
          setView('verify-email');
          setNotice('Verification link sent to your email address. Please verify before accessing protected notes.');
        } else {
          onSuccess();
          onClose();
        }
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    // Email Login (Admin Gmail+Pass or Student Gmail+Pass)
    setBusy(true);
    try {
      const res = await loginWithEmail(email, password);
      if (res.needsVerification) {
        setView('verify-email');
        setNotice('Please verify your email address to complete login.');
      } else {
        onSuccess(res.isAdmin);
        onClose();
      }
    } catch (err) {
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (errCode === 'ADMIN_SETUP_REQUIRED') {
        setView('admin-setup');
        setPassword('');
        setConfirmPassword('');
        setNotice('Welcome Admin! Set your permanent Admin password below to unlock the Admin Dashboard.');
      } else {
        if (errCode === 'ACCOUNT_NOT_REGISTERED' || errCode === 'auth/user-not-found') {
          setSuggestRegister(true);
        }
        setError(formatAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdminClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!validateEmailAddress(email)) {
      setError('Please enter your authorized Admin Gmail address.');
      return;
    }
    if (password.length < 8) {
      setError('Admin password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter carefully.');
      return;
    }
    setBusy(true);
    try {
      await claimAdminPassword(email, password);
      setNeedsAdminClaim(false);
      onSuccess(true);
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmEmailVerified = async () => {
    setBusy(true);
    setError(null);
    try {
      const ok = await checkEmailVerifiedAndSync({
        fullName,
        departmentId,
        semester,
        phone,
      });
      if (ok) {
        onSuccess();
        onClose();
      } else {
        setError('Email is not verified yet. Please click the verification link sent to your inbox, then try again.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!phone.trim().startsWith('+') || phone.trim().length < 10) {
      setError('Enter your phone number with country code, for example +919876543210.');
      return;
    }
    if (view === 'register' && fullName.trim().length < 2) {
      setError('Please enter your full name before requesting OTP.');
      return;
    }

    setBusy(true);
    try {
      const conf = await requestPhoneOtp(phone, 'mcr-recaptcha-container');
      setOtpConfirmation(conf);
      setNotice('OTP verification code sent via SMS.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpConfirmation) return;
    if (otpCode.trim().length < 4) {
      setError('Please enter the 6-digit OTP code sent to your phone.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await verifyPhoneOtp(otpConfirmation, otpCode, {
        fullName: fullName || 'MCR Student',
        departmentId,
        semester,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl glass-surface-elevated p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1.5 pr-8">
          <p className="text-xs font-semibold text-indigo-600 dark:text-cyan-400">
            MCR Notes Hub Account
          </p>
          <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {view === 'login' && 'Welcome Back'}
            {view === 'register' && 'Create Student Account'}
            {view === 'reset' && 'Reset Your Password'}
            {view === 'verify-email' && 'Verify Your Email Address'}
            {view === 'admin-setup' && 'First-Time Admin Setup'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {view === 'login' && 'Sign in with Gmail & Password (students & admin) or Google Sign-In.'}
            {view === 'register' && 'Register to unlock protected notes and personalize your dashboard.'}
            {view === 'reset' && 'Enter your registered email to receive a password reset link.'}
            {view === 'verify-email' && 'Check your inbox and confirm your email address to activate your account.'}
            {view === 'admin-setup' && 'Set your Admin password once to unlock the Admin button and Admin Dashboard.'}
          </p>
        </div>

        {/* Mode Switcher (Login / Register) */}
        {(view === 'login' || view === 'register') && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 p-1">
              <button
                type="button"
                onClick={() => {
                  setView('login');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  view === 'login'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('register');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  view === 'register'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Register
              </button>
            </div>

            {/* Method Selector: Google / Gmail+Password / Phone OTP */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { id: 'google' as const, label: 'Google', icon: ShieldCheck },
                { id: 'email' as const, label: 'Gmail & Pass', icon: Mail },
                { id: 'phone' as const, label: 'Phone OTP', icon: Phone },
              ].map((item) => {
                const Icon = item.icon;
                const active = method === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMethod(item.id);
                      setError(null);
                      setNotice(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:border-cyan-400 dark:bg-cyan-500/15 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Feedback Banner */}
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-xs leading-relaxed text-rose-800 dark:text-rose-200 space-y-2.5"
          >
            <p>{error}</p>
            {suggestRegister && view === 'login' && (
              <button
                type="button"
                onClick={() => {
                  setView('register');
                  setError(null);
                  setSuggestRegister(false);
                  setNotice('Complete your student registration below to create your account.');
                }}
                className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Register Now
              </button>
            )}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* VERIFY EMAIL VIEW */}
        {view === 'verify-email' && (
          <div className="mt-6 space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              We sent a verification link to <strong className="text-slate-900 dark:text-white">{email}</strong>. Click the link in your inbox, then press the button below to finish setting up your student profile.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmEmailVerified}
                className="w-full rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {busy ? 'Checking...' : "I've Verified My Email — Continue"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  void resendVerificationEmail()
                    .then(() => setNotice('Verification email resent!'))
                    .catch((err) => setError(formatAuthError(err)));
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Resend Verification Email
              </button>
            </div>
          </div>
        )}

        {/* FIRST-RUN ADMIN PASSWORD SETUP VIEW */}
        {view === 'admin-setup' && (
          <form onSubmit={handleAdminClaimSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="admin-claim-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Authorized Admin Gmail
              </label>
              <input
                id="admin-claim-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@gmail.com"
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-claim-pass" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Choose Admin Password (min 8 characters)
              </label>
              <input
                id="admin-claim-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter a strong admin password"
                required
                minLength={8}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-claim-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Confirm Admin Password
              </label>
              <input
                id="admin-claim-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter admin password"
                required
                minLength={8}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? 'Setting Up Admin...' : 'Set Admin Password & Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('login');
                setError(null);
                setNotice(null);
              }}
              className="w-full text-center text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
            >
              Back to Login
            </button>
          </form>
        )}

        {/* PASSWORD RESET VIEW */}
        {view === 'reset' && (
          <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Registered Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {busy ? 'Sending Reset Link...' : 'Send Password Reset Email'}
            </button>
            <button
              type="button"
              onClick={() => setView('login')}
              className="w-full text-center text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
            >
              Back to Login
            </button>
          </form>
        )}

        {/* GOOGLE SIGN-IN METHOD */}
        {(view === 'login' || view === 'register') && method === 'google' && (
          <div className="mt-5 space-y-4">
            {view === 'register' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="google-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Department
                  </label>
                  <select
                    id="google-dept"
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="google-sem" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Semester
                  </label>
                  <select
                    id="google-sem"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleAuth}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-60 transition-all"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? 'Connecting to Google...' : 'Continue with Google Sign-In'}
            </button>
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Instant verified login with your Google / Gmail account.
            </p>
          </div>
        )}

        {/* EMAIL + PASSWORD METHOD */}
        {(view === 'login' || view === 'register') && method === 'email' && (
          <form onSubmit={handleEmailSubmit} className="mt-5 space-y-3.5">
            {view === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Full Name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="auth-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Department
                    </label>
                    <select
                      id="auth-dept"
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-sem" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Semester
                    </label>
                    <select
                      id="auth-sem"
                      value={semester}
                      onChange={(e) => setSemester(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                    >
                      {[1, 2, 3, 4, 5, 6].map((s) => (
                        <option key={s} value={s}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="auth-phone-opt" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Phone Number (Optional)
                  </label>
                  <input
                    id="auth-phone-opt"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Email Address (Gmail)
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@gmail.com"
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Password
                </label>
                {view === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setView('reset');
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (min 6 characters)"
                required
                minLength={6}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {busy
                ? 'Please wait...'
                : view === 'register'
                ? 'Create Student Account'
                : 'Login with Email'}
            </button>

            {view === 'login' && (
              <div className="pt-1 space-y-1.5 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  New student? You must register first before logging in.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setView('register');
                      setError(null);
                      setSuggestRegister(false);
                      setNotice(null);
                    }}
                    className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                  >
                    Register here
                  </button>
                </p>
                {needsAdminClaim && (
                  <button
                    type="button"
                    onClick={() => {
                      setView('admin-setup');
                      setError(null);
                      setSuggestRegister(false);
                      setNotice(null);
                    }}
                    className="text-xs font-semibold text-violet-600 dark:text-violet-300 hover:underline"
                  >
                    First-time Admin? Set Admin Password
                  </button>
                )}
              </div>
            )}
          </form>
        )}

        {/* PHONE OTP METHOD */}
        {(view === 'login' || view === 'register') && method === 'phone' && (
          <div className="mt-5 space-y-4">
            <div id="mcr-recaptcha-container" />
            {!otpConfirmation ? (
              <form onSubmit={handleSendOtp} className="space-y-3.5">
                {view === 'register' && (
                  <>
                    <div>
                      <label htmlFor="otp-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Full Name
                      </label>
                      <input
                        id="otp-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        required
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="otp-dept" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Department
                        </label>
                        <select
                          id="otp-dept"
                          value={departmentId}
                          onChange={(e) => setDepartmentId(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="otp-sem" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Semester
                        </label>
                        <select
                          id="otp-sem"
                          value={semester}
                          onChange={(e) => setSemester(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                        >
                          {[1, 2, 3, 4, 5, 6].map((s) => (
                            <option key={s} value={s}>
                              Semester {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}
                <div>
                  <label htmlFor="otp-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Mobile Number (with Country Code)
                  </label>
                  <input
                    id="otp-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919876543210"
                    required
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                >
                  {busy ? 'Sending OTP...' : 'Send Verification OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div>
                  <label htmlFor="otp-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Enter 6-Digit SMS OTP
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    required
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 text-sm font-mono-num tracking-widest text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  {busy ? 'Verifying OTP...' : 'Verify OTP & Sign In'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
