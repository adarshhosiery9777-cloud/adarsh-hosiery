import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, Package } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, cn } from '../utils/format';
import { EmptyState } from '../components/ui';

export const ShopPage: React.FC = () => {
  const { db, lang, t, recentlyViewed } = useApp();
  const [params, setParams] = useSearchParams();
  const initialCat = params.get('category') || 'all';
  const initialQ = params.get('q') || '';

  const [categoryId, setCategoryId] = useState(initialCat);
  const [search, setSearch] = useState(initialQ);
  const [sortBy, setSortBy] = useState<'featured' | 'price_low' | 'price_high' | 'name' | 'moq'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = db.products.filter((p) => p.active);
    if (categoryId !== 'all') list = list.filter((p) => p.categoryId === categoryId);
    if (inStockOnly) list = list.filter((p) => p.stock > 0);
    if (q) {
      list = list.filter((p) => {
        const cat = db.categories.find((c) => c.id === p.categoryId);
        return (
          p.nameEn.toLowerCase().includes(q) ||
          p.nameHi.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          cat?.nameEn.toLowerCase().includes(q) ||
          p.descriptionEn.toLowerCase().includes(q)
        );
      });
    }
    switch (sortBy) {
      case 'price_low':
        list = [...list].sort((a, b) => a.basePrice - b.basePrice);
        break;
      case 'price_high':
        list = [...list].sort((a, b) => b.basePrice - a.basePrice);
        break;
      case 'name':
        list = [...list].sort((a, b) => a.nameEn.localeCompare(b.nameEn));
        break;
      case 'moq':
        list = [...list].sort((a, b) => a.moq - b.moq);
        break;
      default:
        list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return list;
  }, [db.products, db.categories, categoryId, search, sortBy, inStockOnly]);

  const recentProducts = useMemo(
    () => recentlyViewed.map((id) => db.products.find((p) => p.id === id && p.active)).filter(Boolean).slice(0, 4),
    [recentlyViewed, db.products]
  );

  const clearFilters = () => {
    setCategoryId('all');
    setSearch('');
    setSortBy('featured');
    setInStockOnly(false);
    setParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">{t.shop.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{t.shop.subtitle}</p>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5">
        <button
          onClick={() => setCategoryId('all')}
          className={cn(
            'shrink-0 rounded-full px-4 py-1.5 text-xs font-bold border transition',
            categoryId === 'all'
              ? 'bg-brand-800 text-white border-brand-800'
              : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
          )}
        >
          {t.shop.allCategories} ({db.products.filter((p) => p.active).length})
        </button>
        {db.categories
          .filter((c) => c.active)
          .map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryId(cat.id)}
              className={cn(
                'shrink-0 rounded-full px-4 py-1.5 text-xs font-bold border transition',
                categoryId === cat.id
                  ? 'bg-brand-800 text-white border-brand-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
              )}
            >
              {lang === 'hi' ? cat.nameHi : cat.nameEn}
            </button>
          ))}
      </div>

      {/* Search / Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.shop.search}
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="featured">{t.shop.sortFeatured}</option>
              <option value="price_low">{t.shop.sortPriceLow}</option>
              <option value="price_high">{t.shop.sortPriceHigh}</option>
              <option value="name">{t.shop.sortName}</option>
              <option value="moq">{t.shop.sortMoq}</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded accent-brand-700"
            />
            {t.shop.inStockOnly}
          </label>

          {(categoryId !== 'all' || search || inStockOnly) && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-accent-600 hover:bg-accent-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {t.shop.clearFilters}
            </button>
          )}
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={t.shop.noResults}
          action={
            <button
              onClick={clearFilters}
              className="rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white"
            >
              {t.shop.clearFilters}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((p) => {
            const cat = db.categories.find((c) => c.id === p.categoryId);
            const lowestPrice = p.priceSlabs.length
              ? Math.min(...p.priceSlabs.map((s) => s.price))
              : p.basePrice;
            return (
              <div
                key={p.id}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md hover:border-brand-200 transition flex flex-col"
              >
                <Link to={`/product/${p.id}`} className="relative block aspect-[4/3] bg-slate-50 overflow-hidden">
                  <img
                    src={p.images[0]}
                    alt={p.nameEn}
                    className="h-full w-full object-cover group-hover:scale-105 transition"
                  />
                  <div className="absolute top-2 left-2 flex gap-1.5">
                    {p.stock === 0 ? (
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {t.shop.outOfStock}
                      </span>
                    ) : p.stock <= 20 ? (
                      <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Low Stock ({p.stock})
                      </span>
                    ) : null}
                  </div>
                  <span className="absolute bottom-2 left-2 rounded-lg bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                    MOQ {p.moq} {p.unit} • Step {p.qtyIncrement}
                  </span>
                </Link>

                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-brand-700">{lang === 'hi' ? cat?.nameHi : cat?.nameEn}</span>
                    <span className="font-mono text-slate-400">{p.sku}</span>
                  </div>
                  <Link
                    to={`/product/${p.id}`}
                    className="mt-1 text-sm font-bold text-slate-900 group-hover:text-brand-800 line-clamp-2"
                  >
                    {lang === 'hi' ? p.nameHi : p.nameEn}
                  </Link>
                  <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">
                    {lang === 'hi' ? p.descriptionHi : p.descriptionEn}
                  </p>

                  {p.priceSlabs.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {p.priceSlabs.slice(0, 3).map((s) => (
                        <span
                          key={s.minQty}
                          className="rounded-md bg-brand-50 border border-brand-100 px-1.5 py-0.5 text-[10px] font-semibold text-brand-800 tabular-nums"
                        >
                          {s.minQty}+{s.maxQty ? '' : ''}: {formatINR(s.price)}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-3 flex items-end justify-between gap-2 border-t border-slate-100">
                    <div>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase">Wholesale Rate</p>
                      <p className="text-lg font-extrabold text-brand-900 tabular-nums">
                        {formatINR(lowestPrice)}
                        <span className="text-[11px] font-normal text-slate-500">/{p.unit}</span>
                      </p>
                    </div>
                    <Link
                      to={`/product/${p.id}`}
                      className="rounded-xl bg-brand-800 px-3 py-2 text-xs font-bold text-white hover:bg-brand-900 transition"
                    >
                      {t.home.viewProduct}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recently Viewed */}
      {recentProducts.length > 0 && (
        <section className="mt-14 pt-8 border-t border-slate-200">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4">{t.shop.recentlyViewed}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentProducts.map((rp) =>
              rp ? (
                <Link
                  key={rp.id}
                  to={`/product/${rp.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 flex items-center gap-3 hover:border-brand-300 transition"
                >
                  <img src={rp.images[0]} alt={rp.nameEn} className="h-14 w-14 rounded-lg object-cover bg-slate-50 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{lang === 'hi' ? rp.nameHi : rp.nameEn}</p>
                    <p className="text-xs font-extrabold text-brand-800 mt-0.5 tabular-nums">{formatINR(rp.basePrice)}</p>
                  </div>
                </Link>
              ) : null
            )}
          </div>
        </section>
      )}
    </div>
  );
};
