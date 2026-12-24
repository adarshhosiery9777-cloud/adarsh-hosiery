import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, ArrowRight, ArrowLeft, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogoMark } from '../components/ui';

export const AdminLoginPage: React.FC = () => {
  const { db, user, isStaff, login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Already signed in as staff/admin -> jump straight into Admin Panel
  if (user && isStaff) {
    return <Navigate to={redirectTo && redirectTo.startsWith('/admin') ? redirectTo : '/admin'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(identifier, password, { staffOnly: true });
      navigate(redirectTo && redirectTo.startsWith('/admin') ? redirectTo : '/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071529] via-[#0c213f] to-[#143563] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <LogoMark brandName={db.settings.brandName} logoUrl={db.settings.logoUrl} dark />
        </div>

        <div className="rounded-2xl sm:rounded-3xl border border-white/10 bg-white p-5 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand-700">
            <ShieldCheck className="h-4 w-4 text-accent-500" /> Restricted Portal
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900 tracking-tight">
            Admin &amp; Staff Sign In
          </h1>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Authorized personnel only. New staff logins can only be created or assigned by the Business Owner.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Staff Username / Email / Mobile
              </label>
              <input
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter assigned staff email or mobile"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand-900 py-3 text-sm font-extrabold text-white hover:bg-brand-800 transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Sign In to Admin Panel'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2 text-xs text-slate-500">
            <p>
              No self-registration is allowed here. Forgot your password? Contact the Owner to reset your account.
            </p>
            <p>
              Retail shop owner?{' '}
              <Link to="/login" className="font-bold text-brand-700 hover:underline">
                Go to Customer Login →
              </Link>
            </p>
          </div>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {db.settings.brandName} Storefront
          </Link>
        </div>
      </div>
    </div>
  );
};
