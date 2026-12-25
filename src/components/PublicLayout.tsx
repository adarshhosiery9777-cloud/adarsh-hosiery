import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Menu,
  X,
  Globe,
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  Shield,
  User,
  LayoutDashboard,
  Store,
  FileText,
  Receipt,
  Package,
  LogOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogoMark } from './ui';
import { buildWhatsAppLink, cn } from '../utils/format';

export const PublicLayout: React.FC = () => {
  const { db, user, lang, setLang, t, cartCount, isStaff, logout } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const s = db.settings;

  const navLinks = [
    { to: '/', label: t.nav.home, end: true },
    { to: '/shop', label: t.nav.shop },
    { to: '/shop#categories', label: t.nav.categories, isHash: true },
    { to: '/about', label: t.nav.about },
    { to: '/contact', label: t.nav.contact },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fb]">
      {/* Main Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md no-print">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 py-2.5 sm:py-3">
          <Link to="/" className="min-w-0 shrink">
            <LogoMark brandName={s.brandName} logoUrl={s.logoUrl} />
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) =>
              link.isHash ? (
                <button
                  key={link.label}
                  onClick={() => navigate('/shop')}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-brand-800 transition"
                >
                  {link.label}
                </button>
              ) : (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-semibold transition',
                      isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-brand-800'
                    )
                  }
                >
                  {link.label}
                </NavLink>
              )
            )}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                {isStaff ? (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900 transition shadow-xs"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5" /> {t.nav.admin}
                  </Link>
                ) : (
                  <Link
                    to="/portal"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900 transition shadow-xs"
                  >
                    <User className="h-3.5 w-3.5" /> {t.nav.portal}
                  </Link>
                )}
                <button
                  onClick={logout}
                  className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                  title={t.nav.logout}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100 transition"
              >
                <User className="h-3.5 w-3.5" /> {t.nav.login}
              </Link>
            )}

            <Link
              to="/cart"
              className="relative inline-flex items-center gap-1.5 rounded-xl bg-accent-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-600 transition shadow-xs"
              aria-label="Open Cart"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">{t.nav.cart}</span>
              {cartCount > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-extrabold text-accent-600 tabular-nums">
                  {cartCount}
                </span>
              )}
            </Link>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                to={link.isHash ? '/shop' : link.to}
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to={isStaff ? '/admin' : '/portal'}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl bg-brand-800 px-4 py-2.5 text-center text-sm font-bold text-white"
                  >
                    {isStaff ? t.nav.admin : t.nav.portal}
                  </Link>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
                  >
                    {t.nav.logout}
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl bg-brand-800 px-4 py-2.5 text-center text-sm font-bold text-white"
                >
                  {t.nav.login}
                </Link>
              )}
              <Link
                to={isStaff ? '/admin' : '/admin-login'}
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-sm font-bold text-slate-800 hover:bg-slate-100"
              >
                <Shield className="h-4 w-4 text-brand-800" />
                {isStaff ? t.nav.admin : 'Staff / Admin Login'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Subtle Utility Strip (below Main Header) */}
      <div className="bg-brand-900 text-slate-200 text-[11px] sm:text-xs no-print">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-1.5">
          <div className="flex items-center gap-4 truncate">
            <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 hover:text-white transition">
              <Phone className="h-3 w-3" /> {s.phone}
            </a>
            {s.altPhone && (
              <a href={`tel:${s.altPhone}`} className="hidden sm:inline-flex items-center gap-1 hover:text-white transition text-slate-300">
                {s.altPhone}
              </a>
            )}
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-300">
              <Shield className="h-3 w-3 text-emerald-400" /> Verified B2B Wholesale Portal
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-0.5 font-semibold text-white transition"
              aria-label="Toggle language"
            >
              <Globe className="h-3 w-3" />
              {lang === 'en' ? 'हिंदी' : 'English'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-brand-900 text-slate-300 mt-16 pb-20 lg:pb-0 no-print">
        <div className="mx-auto max-w-7xl px-4 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <LogoMark brandName={s.brandName} logoUrl={s.logoUrl} dark />
            <p className="text-xs leading-relaxed text-slate-400">
              {lang === 'hi' ? s.taglineHi : s.taglineEn}
            </p>
            {s.gstin && (
              <p className="text-xs font-semibold text-slate-300">
                GSTIN: <span className="font-mono text-white/90">{s.gstin}</span>
              </p>
            )}
          </div>

          <div>
            <h4 className="text-sm font-bold text-white mb-3">Quick Navigation</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/" className="hover:text-white">{t.nav.home}</Link></li>
              <li><Link to="/shop" className="hover:text-white">{t.nav.shop}</Link></li>
              <li><Link to="/about" className="hover:text-white">{t.nav.about}</Link></li>
              <li><Link to="/contact" className="hover:text-white">{t.nav.contact}</Link></li>
              <li><Link to="/policies" className="hover:text-white">Privacy Policy &amp; Terms</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white mb-3">Customer Account</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/login" className="hover:text-white">{t.nav.login}</Link></li>
              <li><Link to="/portal/orders" className="hover:text-white">{t.nav.myOrders}</Link></li>
              <li><Link to="/portal/ledger" className="hover:text-white">{t.nav.myLedger}</Link></li>
              <li><Link to="/portal/receipts" className="hover:text-white">{t.nav.myReceipts}</Link></li>
              <li><Link to="/portal/support" className="hover:text-white">{t.nav.support}</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-white mb-3">Contact &amp; Wholesale Desk</h4>
            <p className="flex items-start gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-accent-400 mt-0.5" />
              <span>{s.address}, {s.cityState}</span>
            </p>
            <p className="flex items-start gap-2">
              <Phone className="h-4 w-4 shrink-0 text-accent-400 mt-0.5" />
              <span className="flex flex-col">
                <a href={`tel:${s.phone}`} className="hover:text-white">{s.phone}</a>
                {s.altPhone && <a href={`tel:${s.altPhone}`} className="hover:text-white">{s.altPhone}</a>}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-accent-400" />
              <a href={`mailto:${s.email}`} className="hover:text-white">{s.email}</a>
            </p>
            <a
              href={buildWhatsAppLink(s.whatsapp, `Hello ${s.brandName}, I have a wholesale inquiry.`)}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition"
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Wholesale Desk
            </a>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 px-4">
          <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400">
            <p className="text-center sm:text-left">© {new Date().getFullYear()} {s.brandName}. All rights reserved. • Built for wholesale e-commerce &amp; secure customer accounting.</p>
            <Link
              to={isStaff ? '/admin' : '/admin-login'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-white hover:bg-white/20 font-semibold transition shrink-0"
            >
              <Shield className="h-3.5 w-3.5" /> {isStaff ? 'Admin Panel' : 'Staff / Admin Login'}
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Quick Nav (PDF p.12: Large, easy-to-use buttons for Shop, My Ledger, My Receipts, My Orders) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md grid grid-cols-4 pb-[env(safe-area-inset-bottom)] no-print">
        <Link to="/shop" className="flex flex-col items-center justify-center py-2 text-[11px] font-semibold text-slate-600 hover:text-brand-800">
          <Store className="h-5 w-5 mb-0.5" />
          <span>{lang === 'hi' ? 'दुकान' : 'Shop'}</span>
        </Link>
        <Link to="/portal/orders" className="flex flex-col items-center justify-center py-2 text-[11px] font-semibold text-slate-600 hover:text-brand-800">
          <Package className="h-5 w-5 mb-0.5" />
          <span>{lang === 'hi' ? 'ऑर्डर' : 'Orders'}</span>
        </Link>
        <Link to="/portal/ledger" className="flex flex-col items-center justify-center py-2 text-[11px] font-semibold text-slate-600 hover:text-brand-800">
          <FileText className="h-5 w-5 mb-0.5" />
          <span>{lang === 'hi' ? 'लेज़र' : 'Ledger'}</span>
        </Link>
        <Link to="/portal/receipts" className="flex flex-col items-center justify-center py-2 text-[11px] font-semibold text-slate-600 hover:text-brand-800">
          <Receipt className="h-5 w-5 mb-0.5" />
          <span>{lang === 'hi' ? 'रसीदें' : 'Receipts'}</span>
        </Link>
      </nav>
    </div>
  );
};
