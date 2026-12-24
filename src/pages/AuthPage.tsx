import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, UserPlus, KeyRound, ShieldCheck, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogoMark } from '../components/ui';
import { cn } from '../utils/format';

export const AuthPage: React.FC = () => {
  const { db, login, registerCustomer, resetPassword } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from;

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Registration fields (PDF §4.1)
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [gstin, setGstin] = useState('');

  const navigateAfterLogin = (role: string) => {
    if (redirectTo && redirectTo !== '/login') {
      navigate(redirectTo, { replace: true });
      return;
    }
    navigate(role === 'customer' ? '/portal' : '/admin', { replace: true });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const u = await login(identifier, password);
      navigateAfterLogin(u.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await registerCustomer({
        shopName,
        ownerName,
        phone,
        whatsapp,
        email,
        password: regPassword,
        billingAddress,
        gstin,
      });
      if (res.user.status === 'active') {
        navigate('/portal', { replace: true });
      } else {
        setMessage(
          `Registration submitted! Your assigned ID is ${res.customer.customerCode}. Once Adarsh Hosiery Admin approves your account, you can log in.`
        );
        setTab('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const msg = await resetPassword(identifier);
    setMessage(msg);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left Auth Card */}
        <div className="lg:col-span-7 rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm">
          <LogoMark brandName={db.settings.brandName} logoUrl={db.settings.logoUrl} />
          <p className="mt-3 text-sm text-slate-500">
            Access your private wholesale ledger, verified payment receipts, and online bulk orders.
          </p>

          <div className="mt-6 grid grid-cols-3 rounded-xl bg-slate-100 p-1 gap-1">
            {[
              { id: 'login' as const, label: 'Sign In', icon: Lock },
              { id: 'register' as const, label: 'Register', icon: UserPlus },
              { id: 'forgot' as const, label: 'Reset', icon: KeyRound },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setError('');
                  setMessage('');
                }}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition',
                  tab === item.id ? 'bg-white text-brand-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <item.icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}
          {message && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
              {message}
            </div>
          )}

          {tab === 'login' && (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Registered Mobile Number or Email</label>
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your mobile number or email"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-brand-800 py-3 text-sm font-extrabold text-white hover:bg-brand-900 transition flex items-center justify-center gap-2"
              >
                {loading ? 'Signing in...' : 'Sign In Securely'} <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Shop / Business Name *</label>
                  <input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Contact Person Name *</label>
                  <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Mobile Number *</label>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit number" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">WhatsApp Number (Optional)</label>
                  <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Email Address *</label>
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Create Password *</label>
                  <input required type="password" minLength={6} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Billing / Shop Address *</label>
                <input required value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">GSTIN (Optional)</label>
                <input value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="e.g. 07AAAAA0000A1Z5" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase" />
              </div>
              <p className="text-[11px] text-slate-500">
                Registration mode: <strong className="capitalize">{db.settings.registrationMode.replace('_', ' ')}</strong>. A unique Customer ID will be generated automatically.
              </p>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-accent-500 py-3 text-sm font-extrabold text-white hover:bg-accent-600 transition"
              >
                {loading ? 'Submitting...' : 'Create Wholesale Account'}
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgot} className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Registered Email or Mobile</label>
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button type="submit" className="w-full rounded-xl bg-brand-800 py-3 text-sm font-bold text-white hover:bg-brand-900">
                Send Password Reset Instructions
              </button>
            </form>
          )}
        </div>

        {/* Right Security Info Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl sm:rounded-3xl bg-brand-900 text-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4" /> Protected Account Access
            </div>
            <h3 className="text-xl font-extrabold leading-snug">
              Every customer sees strictly their own business records.
            </h3>
            <ul className="space-y-2 text-xs text-slate-300">
              <li>• Real-time opening balance, debits, verified credits &amp; running balance</li>
              <li>• Official auto-generated weekly PDF receipts (`REC-XXXX`)</li>
              <li>• One-click reorder from previous wholesale bills</li>
              <li>• Role-based Admin &amp; Staff Panel backed by Firebase security rules</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-600 shadow-xs">
            <p className="font-bold text-slate-900">Need help signing in?</p>
            <p>
              Use the <strong>Reset</strong> tab above to recover your password, or contact {db.settings.brandName} at{' '}
              <a href={`tel:${db.settings.phone}`} className="font-bold text-brand-800 hover:underline">
                {db.settings.phone}
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
