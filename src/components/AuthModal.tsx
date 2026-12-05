import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { Button } from './ui/Button';

export type AuthModalMode = 'signin' | 'signup' | 'reset' | 'signout';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  pendingSyncCount?: number;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'signin',
  pendingSyncCount = 0,
  onClose,
}) => {
  const {
    user,
    isSigningIn,
    isPlaceholderConfig,
    authError,
    clearAuthError,
    signIn,
    signInEmail,
    signUpEmail,
    sendResetEmail,
    resendVerification,
    signOutUser,
  } = useFirebase();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [signOutStep, setSignOutStep] = useState<1 | 2>(1);

  React.useEffect(() => {
    if (isOpen) {
      setMode(user && initialMode === 'signout' ? 'signout' : initialMode === 'signout' ? 'signin' : initialMode);
      setFeedback(null);
      setSignOutStep(1);
      clearAuthError();
    }
  }, [isOpen, initialMode, user]);

  if (!isOpen) return null;

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await signInEmail(email, password);
    if (res.ok) {
      setFeedback({ tone: 'ok', text: res.detail });
      if (res.user?.emailVerified) {
        window.setTimeout(() => onClose(), 650);
      }
    } else {
      setFeedback({ tone: 'warn', text: res.detail });
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await signUpEmail(email, password, displayName);
    setFeedback({ tone: res.ok ? 'ok' : 'warn', text: res.detail });
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await sendResetEmail(email);
    setFeedback({ tone: res.ok ? 'ok' : 'warn', text: res.detail });
  };

  const handleResendVerification = async () => {
    const res = await resendVerification();
    setFeedback({ tone: res.ok ? 'ok' : 'warn', text: res.detail });
  };

  const handleConfirmSignOut = async () => {
    if (signOutStep === 1) {
      setSignOutStep(2);
      return;
    }
    await signOutUser();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200/20 bg-[#0b1120] shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/10 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pipeline-operator-mark.jpg"
              alt="Pipeline Operator"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover border border-amber-400/40 shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="min-w-0">
              <h2 id="auth-modal-title" className="text-sm font-semibold text-white truncate">
                {mode === 'signout'
                  ? 'Confirm Sign Out'
                  : mode === 'signup'
                  ? 'Create Operator Account'
                  : mode === 'reset'
                  ? 'Reset Account Password'
                  : 'Sign In to LiquidOS'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Zero-Trust Cloud Workspace &amp; Verified Sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {isPlaceholderConfig && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-950/35 p-3 text-xs text-amber-100 space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Firebase Provisioning Pending</span>
              </div>
              <p className="text-[11px] text-amber-200/85 leading-relaxed">
                This workspace still uses placeholder Firebase config. Provision your Firebase project and enable Email/Password + Google providers in the Firebase Console before live cloud sign-in.
              </p>
            </div>
          )}

          {mode !== 'signout' && (
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-200/10 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setFeedback(null);
                  clearAuthError();
                }}
                className={`py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setFeedback(null);
                  clearAuthError();
                }}
                className={`py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setFeedback(null);
                  clearAuthError();
                }}
                className={`py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer ${
                  mode === 'reset'
                    ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Reset
              </button>
            </div>
          )}

          {user && !user.emailVerified && mode !== 'signout' && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-950/35 p-3 text-xs space-y-2">
              <div className="text-amber-200 font-medium">
                Signed in as {user.email} (Email Unverified)
              </div>
              <p className="text-[11px] text-amber-200/80">
                Verify your inbox link to unlock Firestore cloud persistence.
              </p>
              <Button size="xs" variant="accent" onClick={handleResendVerification}>
                Resend Verification Email
              </Button>
            </div>
          )}

          {mode === 'signout' && user ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200/10 bg-slate-950/80 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-white">{user.displayName || 'LiquidOS Operator'}</div>
                <div className="font-mono text-slate-400">{user.email}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {pendingSyncCount > 0
                      ? `${pendingSyncCount} local changes pending device sync`
                      : 'Local workspace snapshot preserved in IndexedDB'}
                  </span>
                </div>
              </div>

              {signOutStep === 2 && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 p-3 text-xs text-rose-200">
                  Step 2 of 2: Click &ldquo;Confirm Final Sign Out&rdquo; below to clear your active Firebase session token.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button variant="secondary" size="sm" onClick={onClose}>
                  Keep Session
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<LogOut className="w-3.5 h-3.5" />}
                  onClick={handleConfirmSignOut}
                >
                  {signOutStep === 1 ? 'Review Sign Out' : 'Confirm Final Sign Out'}
                </Button>
              </div>
            </div>
          ) : mode === 'signin' ? (
            <form onSubmit={handleEmailSignIn} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@domain.com"
                  className="w-full rounded-xl bg-slate-950 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-slate-950 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={isSigningIn}
                leftIcon={<LogIn className="w-3.5 h-3.5" />}
                className="w-full"
              >
                Sign In with Email
              </Button>

              <div className="relative py-1 flex items-center gap-2 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-slate-800" />
                <span>or</span>
                <span className="h-px flex-1 bg-slate-800" />
              </div>

              <Button
                type="button"
                variant="secondary"
                size="md"
                loading={isSigningIn}
                onClick={async () => {
                  const signedIn = await signIn();
                  if (signedIn) onClose();
                }}
                className="w-full"
              >
                Continue with Google OAuth
              </Button>
            </form>
          ) : mode === 'signup' ? (
            <form onSubmit={handleSignUp} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">Operator Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="LiquidOS Operator"
                  className="w-full rounded-xl bg-slate-950 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@domain.com"
                  className="w-full rounded-xl bg-slate-950 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">
                  Password <span className="text-slate-500">(min 8 chars)</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-xl bg-slate-950 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={isSigningIn}
                leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                className="w-full"
              >
                Create Account &amp; Send Verification
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 block">Registered Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@domain.com"
                  className="w-full rounded-xl bg-slate-950 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                leftIcon={<KeyRound className="w-3.5 h-3.5" />}
                className="w-full"
              >
                Send Password Reset Link
              </Button>
            </form>
          )}

          {(feedback || authError) && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
                feedback?.tone === 'ok'
                  ? 'border-emerald-400/40 bg-emerald-950/40 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-950/40 text-rose-200'
              }`}
            >
              {feedback?.tone === 'ok' ? (
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              ) : (
                <Mail className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              )}
              <span className="break-words">{feedback?.text || authError}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
