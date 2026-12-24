import React from 'react';
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FileText,
  Receipt,
  CreditCard,
  User,
  LifeBuoy,
  Store,
  LogOut,
  Globe,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogoMark } from './ui';
import { NotificationBell } from './NotificationBell';
import { cn } from '../utils/format';

export const PortalLayout: React.FC = () => {
  const { user, currentCustomer, portalLoading, syncError, db, t, lang, setLang, logout, isStaff } = useApp();

  // Strict auth gate on every private customer page (PDF §4.3)
  if (!user) return <Navigate to="/login" replace state={{ from: window.location.pathname }} />;
  if (isStaff && !currentCustomer) return <Navigate to="/admin" replace />;

  const links = [
    { to: '/portal', label: t.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/portal/orders', label: t.nav.myOrders, icon: Package },
    { to: '/portal/ledger', label: t.nav.myLedger, icon: FileText },
    { to: '/portal/receipts', label: t.nav.myReceipts, icon: Receipt },
    { to: '/portal/payments', label: t.nav.paymentHistory, icon: CreditCard },
    { to: '/portal/profile', label: t.nav.myProfile, icon: User },
    { to: '/portal/support', label: t.nav.support, icon: LifeBuoy },
  ];

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-brand-900 text-slate-200 p-4 sticky top-0 h-screen no-print">
        <Link to="/" className="px-2 py-2">
          <LogoMark brandName={db.settings.brandName} logoUrl={db.settings.logoUrl} dark />
        </Link>

        {currentCustomer && (
          <div className="mt-5 rounded-xl bg-white/10 p-3 border border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-200">
              {currentCustomer.customerCode}
            </p>
            <p className="text-sm font-bold text-white truncate mt-0.5">{currentCustomer.shopName}</p>
            <p className="text-xs text-slate-300 truncate">{currentCustomer.ownerName}</p>
          </div>
        )}

        <nav className="mt-5 flex-1 space-y-1 overflow-y-auto">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition',
                  isActive ? 'bg-white text-brand-900 shadow-xs' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                )
              }
            >
              <l.icon className="h-4.5 w-4.5" />
              <span>{l.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="pt-4 border-t border-white/10 space-y-1.5">
          <Link
            to="/shop"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-amber-200 hover:bg-white/10 transition"
          >
            <Store className="h-4.5 w-4.5" />
            <span>{t.nav.shop}</span>
          </Link>
          <button
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10 transition"
          >
            <Globe className="h-4.5 w-4.5" />
            <span>{lang === 'en' ? 'हिंदी में देखें' : 'Switch to English'}</span>
          </button>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold text-rose-300 hover:bg-rose-500/15 transition"
          >
            <LogOut className="h-4.5 w-4.5" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 lg:px-7 py-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="lg:hidden">
              <LogoMark brandName={db.settings.brandName} logoUrl={db.settings.logoUrl} compact />
            </Link>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                {currentCustomer?.shopName || user.displayName}
              </p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                Portal • ID: <span className="font-semibold text-brand-700">{currentCustomer?.customerCode || '—'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/shop"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-accent-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-accent-600 transition"
            >
              <Store className="h-3.5 w-3.5" /> Order Stock
            </Link>
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="lg:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <Globe className="h-3.5 w-3.5" /> {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <NotificationBell mode="customer" />
            <button
              onClick={logout}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600"
              title={t.nav.logout}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Mobile scrollable tabs */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 no-print">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition',
                  isActive ? 'bg-brand-800 text-white' : 'bg-slate-100 text-slate-600'
                )
              }
            >
              <l.icon className="h-3.5 w-3.5" />
              {l.label}
            </NavLink>
          ))}
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {!currentCustomer ? (
            portalLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
                <p className="text-sm font-bold text-slate-800">Loading your customer account…</p>
                <p className="text-xs text-slate-500 mt-1">Fetching your ledger, orders, and verified receipts securely.</p>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8 max-w-xl mx-auto text-center space-y-3">
                <h2 className="text-lg font-extrabold text-amber-950">
                  {syncError ? 'Unable to load account records' : 'Customer record not linked yet'}
                </h2>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {syncError
                    ? `Database returned: ${syncError}. If you recently set up Firebase, please publish firestore.rules inside Firebase Console → Firestore Database → Rules.`
                    : `No customer ledger record is currently linked to ${user.email}. Ask the Adarsh Hosiery Admin to verify that your email matches your Customer ID record in Admin Panel → Customers.`}
                </p>
                <p className="text-[11px] font-mono text-amber-800">
                  Signed in UID: {user.uid} {user.customerId ? `• Linked ID: ${user.customerId}` : '• Linked ID: none'}
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center justify-center rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white hover:bg-brand-900"
                >
                  Retry Loading
                </button>
              </div>
            )
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
};
