import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  Lock,
  Package,
  FileText,
  Receipt,
  UserCheck,
  ShieldCheck,
  Layers,
  BadgeIndianRupee,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR } from '../utils/format';

export const HomePage: React.FC = () => {
  const { db, lang, t, user } = useApp();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(query.trim() ? `/shop?q=${encodeURIComponent(query.trim())}` : '/shop');
  };

  const featuredProducts = db.products.filter((p) => p.active && (p.featured || p.bestSeller)).slice(0, 8);
  const categories = db.categories.filter((c) => c.active);

  const shortcuts = [
    {
      label: user ? t.nav.dashboard : t.nav.login,
      to: user ? (user.role === 'customer' ? '/portal' : '/admin') : '/login',
      icon: UserCheck,
      desc: user ? 'Open your business dashboard' : 'Sign in with mobile or email',
      color: 'from-brand-800 to-brand-700',
    },
    {
      label: t.nav.myOrders,
      to: '/portal/orders',
      icon: Package,
      desc: 'Track status & reorder previous bills',
      color: 'from-slate-800 to-slate-700',
    },
    {
      label: t.nav.myLedger,
      to: '/portal/ledger',
      icon: FileText,
      desc: 'Live debits, credits & running balance',
      color: 'from-emerald-800 to-emerald-700',
    },
    {
      label: t.nav.myReceipts,
      to: '/portal/receipts',
      icon: Receipt,
      desc: 'Download verified weekly PDF receipts',
      color: 'from-accent-600 to-accent-500',
    },
  ];

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0a1c36] via-[#102b54] to-[#1b457c] text-white">
        <div
          className="absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #f5eccf 0%, transparent 45%), radial-gradient(circle at 80% 70%, #c84b31 0%, transparent 45%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:py-16 lg:py-22">
          <div className="max-w-3xl space-y-5 sm:space-y-6">
            <h1 className="text-[26px] sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15]">
              {t.home.heroTitle}
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
              {t.home.heroSub}
            </p>

            {/* Search Bar (PDF §2 item 3) */}
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 max-w-xl pt-1">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.home.searchPlaceholder}
                  className="w-full rounded-xl bg-white pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent-500 px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-accent-600 transition shrink-0"
              >
                {t.home.searchBtn}
              </button>
            </form>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-900 hover:bg-slate-100 transition shadow-md"
              >
                {t.home.shopNow} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={user ? (user.role === 'customer' ? '/portal' : '/admin') : '/login'}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/20 transition backdrop-blur-xs"
              >
                <Lock className="h-4 w-4" /> {t.home.portalBtn}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="mx-auto max-w-7xl px-4 -mt-7 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Receipt, title: t.home.trust1Title, desc: t.home.trust1Desc },
            { icon: BadgeIndianRupee, title: t.home.trust2Title, desc: t.home.trust2Desc },
            { icon: Layers, title: t.home.trust3Title, desc: t.home.trust3Desc },
            { icon: ShieldCheck, title: t.home.trust4Title, desc: t.home.trust4Desc },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm flex items-start gap-3"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 border border-brand-100">
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Shop by Category (PDF §2 item 4) */}
      <section className="mx-auto max-w-7xl px-4 mt-14">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{t.home.shopByCategory}</h2>
            <p className="text-sm text-slate-500 mt-0.5">Quick wholesale discovery across core hosiery lines</p>
          </div>
          <Link to="/shop" className="text-sm font-bold text-brand-700 hover:text-brand-900 inline-flex items-center gap-1">
            {t.home.viewAllCategories} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs hover:shadow-md hover:border-brand-200 transition text-center"
            >
              <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-50">
                <img
                  src={cat.imageUrl}
                  alt={cat.nameEn}
                  className="h-full w-full object-cover group-hover:scale-105 transition"
                />
              </div>
              <p className="mt-2.5 text-sm font-bold text-slate-800 group-hover:text-brand-800 transition">
                {lang === 'hi' ? cat.nameHi : cat.nameEn}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured / Best-selling Products (PDF §2 item 5) */}
      <section className="mx-auto max-w-7xl px-4 mt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{t.home.featuredTitle}</h2>
            <p className="text-sm text-slate-500 mt-0.5">{t.home.featuredSub}</p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white px-4 py-2 text-sm font-bold text-brand-800 hover:bg-brand-50 transition self-start sm:self-auto"
          >
            {t.home.viewAllProducts} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredProducts.map((product) => {
            const minSlab = product.priceSlabs.length
              ? Math.min(...product.priceSlabs.map((s) => s.price))
              : product.basePrice;
            return (
              <div
                key={product.id}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md hover:border-brand-200 transition flex flex-col"
              >
                <Link to={`/product/${product.id}`} className="block relative aspect-[4/3] bg-slate-50 overflow-hidden">
                  <img
                    src={product.images[0]}
                    alt={product.nameEn}
                    className="h-full w-full object-cover group-hover:scale-105 transition"
                  />
                  <span className="absolute bottom-2 left-2 rounded-lg bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                    {t.home.moqLabel}: {product.moq} {product.unit}
                  </span>
                </Link>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-[11px] font-mono font-semibold text-slate-400">{product.sku}</p>
                  <Link
                    to={`/product/${product.id}`}
                    className="mt-1 text-sm font-bold text-slate-900 group-hover:text-brand-800 line-clamp-2"
                  >
                    {lang === 'hi' ? product.nameHi : product.nameEn}
                  </Link>
                  <div className="mt-auto pt-3 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">{t.home.startingAt}</p>
                      <p className="text-lg font-extrabold text-brand-900 tabular-nums">
                        {formatINR(minSlab)}
                        <span className="text-xs font-medium text-slate-500">/{product.unit}</span>
                      </p>
                    </div>
                    <Link
                      to={`/product/${product.id}`}
                      className="rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900 transition shrink-0"
                    >
                      {t.home.viewProduct}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Customer Account Shortcuts (PDF §2 item 6) */}
      <section className="mx-auto max-w-7xl px-4 mt-16">
        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200 p-4 sm:p-8 lg:p-10 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">{t.home.accountShortcuts}</h2>
              <p className="text-sm text-slate-500 mt-1">{t.home.accountShortcutsSub}</p>
            </div>
            {!user && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800 self-start">
                <Lock className="h-3.5 w-3.5" /> {t.home.loginRequiredBadge}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {shortcuts.map((sc) => (
              <Link
                key={sc.label}
                to={sc.to}
                className={`rounded-2xl bg-gradient-to-br ${sc.color} p-5 text-white shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition flex flex-col justify-between min-h-[132px]`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                    <sc.icon className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-white/70" />
                </div>
                <div className="mt-4">
                  <p className="text-base font-extrabold">{sc.label}</p>
                  <p className="text-xs text-white/80 mt-0.5">{sc.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
