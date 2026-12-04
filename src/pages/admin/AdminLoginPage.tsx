import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { BrandApertureMark } from '../../components/BrandLoader';

function resolveSafeRedirectTarget(): string {
  if (typeof window === 'undefined') return '/overview';
  const params = new URLSearchParams(window.location.search);
  const fromParam = params.get('from') || '';
  if (fromParam.startsWith('/') && !fromParam.startsWith('//') && fromParam !== '/login') {
    return fromParam;
  }
  return '/overview';
}

export const AdminLoginPage: React.FC = () => {
  const { user, authStatus, isChecking, login, setupRootAdmin } = useAdminAuth();
  const redirectTarget = resolveSafeRedirectTarget();
  const publicSiteUrl =
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_PUBLIC_SITE_URL ||
    'https://360management.lk';

  const [fullName, setFullName] = useState('Primary Super Administrator');
  const [email, setEmail] = useState(authStatus?.rootEmailHint || 'admin@360management.lk');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authStatus?.rootEmailHint) {
      setEmail(authStatus.rootEmailHint);
    }
  }, [authStatus?.rootEmailHint]);

  useEffect(() => {
    if (!isChecking && user && typeof window !== 'undefined') {
      window.location.replace(redirectTarget);
    }
  }, [isChecking, user, redirectTarget]);

  if (isChecking || user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#f6f7f9]">
        <BrandApertureMark size={48} />
        <p className="text-[13px] font-medium text-neutral-500">
          {user ? 'Opening CMS Portal...' : 'Checking CMS access...'}
        </p>
      </div>
    );
  }

  const isFirstRunSetup = Boolean(authStatus?.setupRequired);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isFirstRunSetup) {
      if (password.length < 8) {
        setError('Please choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        await setupRootAdmin(fullName, email, password);
        window.location.assign(redirectTarget);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete initial admin setup.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await login(email, password);
      window.location.assign(redirectTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[440px] bg-white rounded-3xl border border-neutral-200 shadow-xl p-8 sm:p-10">
        {/* Centered Brand Lockup */}
        <div className="text-center mb-8">
          <img
            src="/assets/logo/360_Logo_-_Horizontal_Cropped.png"
            alt="360 Management"
            className="h-12 sm:h-14 w-auto max-w-[260px] mx-auto object-contain"
          />
          <p className="mt-4 text-[11px] font-extrabold tracking-[0.16em] uppercase text-[#E51B2A]">
            {isFirstRunSetup ? 'FIRST-TIME PORTAL SETUP' : 'CMS BACKEND PORTAL'}
          </p>
          <h1 className="mt-1.5 text-[24px] font-bold text-neutral-900 tracking-tight">
            {isFirstRunSetup ? 'Create Root Admin Account' : 'Sign In to Manage Site'}
          </h1>
          <p className="mt-1.5 text-[13px] text-neutral-500">
            {isFirstRunSetup
              ? 'Set your secure administrator password once to unlock the CMS Portal.'
              : 'Enter your 360 Management administrator credentials.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isFirstRunSetup && (
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1.5">
                Administrator Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#E51B2A] focus:ring-2 focus:ring-[#E51B2A]/15"
              />
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-neutral-700 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@360management.lk"
              className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-[14px] focus:outline-none focus:border-[#E51B2A] focus:ring-2 focus:ring-[#E51B2A]/15"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-neutral-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                required
                autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-neutral-300 pl-3.5 pr-10 py-2.5 text-[14px] focus:outline-none focus:border-[#E51B2A] focus:ring-2 focus:ring-[#E51B2A]/15"
              />
              <Lock className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {isFirstRunSetup && (
            <div>
              <label className="block text-[12px] font-semibold text-neutral-700 mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-neutral-300 pl-3.5 pr-10 py-2.5 text-[14px] focus:outline-none focus:border-[#E51B2A] focus:ring-2 focus:ring-[#E51B2A]/15"
                />
                <KeyRound className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-[12.5px] text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#E51B2A] hover:bg-[#c81523] text-white text-[14px] font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              'Authenticating...'
            ) : isFirstRunSetup ? (
              <>
                <ShieldCheck className="w-4 h-4" />
                Activate Root Admin & Sign In
              </>
            ) : (
              <>
                Sign In to CMS Portal
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-neutral-100 flex items-center justify-between text-[12px] text-neutral-500">
          <a
            href={publicSiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#E51B2A] transition-colors font-medium"
          >
            ← Open Public Website
          </a>
          <span>Role-Based Access Control</span>
        </div>
      </div>
    </div>
  );
};
export default AdminLoginPage;
