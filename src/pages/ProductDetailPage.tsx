import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShoppingCart, CheckCircle2, AlertCircle, PackageCheck, Layers, Minus, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, getEffectiveUnitPrice, cn } from '../utils/format';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { db, lang, t, addToCart, trackViewed } = useApp();

  const product = db.products.find((p) => p.id === id);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [qty, setQty] = useState<number>(1);

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id || '');
      setQty(product.moq);
      trackViewed(product.id);
    }
  }, [product?.id]);

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-800">Product not found</h2>
        <Link to="/shop" className="mt-4 inline-block rounded-xl bg-brand-800 px-4 py-2 text-sm font-bold text-white">
          Back to Shop
        </Link>
      </div>
    );
  }

  const category = db.categories.find((c) => c.id === product.categoryId);
  const variant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const { unitPrice, appliedSlab } = getEffectiveUnitPrice(product, qty, variant);
  const availStock = variant ? variant.stock : product.stock;

  const moqValid = qty >= product.moq;
  const incValid = (qty - product.moq) % product.qtyIncrement === 0;
  const stockValid = qty <= availStock;
  const canAdd = moqValid && incValid && stockValid && availStock > 0;

  const lineSubtotal = unitPrice * qty;
  const lineTax = db.settings.enableGst ? (lineSubtotal * product.gstRate) / 100 : 0;

  const related = db.products
    .filter((p) => p.active && p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link to="/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-800 mb-5">
        <ArrowLeft className="h-4 w-4" /> Back to Catalogue
      </Link>

      <div className="grid lg:grid-cols-12 gap-5 sm:gap-8 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-xs">
        {/* Image Gallery */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 aspect-[4/3]">
            <img src={product.images[0]} alt={product.nameEn} className="w-full h-full object-cover" />
          </div>
          <div className="mt-3 sm:mt-4 grid grid-cols-3 gap-2 sm:gap-3 text-center text-[11px] sm:text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 sm:p-2.5">
              <p className="text-slate-400 font-semibold">MOQ</p>
              <p className="font-extrabold text-slate-900 mt-0.5">{product.moq} {product.unit}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 sm:p-2.5">
              <p className="text-slate-400 font-semibold">Increment</p>
              <p className="font-extrabold text-slate-900 mt-0.5">+{product.qtyIncrement} {product.unit}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 sm:p-2.5">
              <p className="text-slate-400 font-semibold">GST / HSN</p>
              <p className="font-extrabold text-slate-900 mt-0.5">{product.gstRate}% / {product.hsnCode || '—'}</p>
            </div>
          </div>
        </div>

        {/* Details & Ordering */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-brand-50 border border-brand-100 px-3 py-0.5 font-bold text-brand-800">
              {lang === 'hi' ? category?.nameHi : category?.nameEn}
            </span>
            <span className="font-mono text-slate-400 font-semibold">SKU: {product.sku}{variant ? `-${variant.skuSuffix}` : ''}</span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold',
                availStock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              )}
            >
              <PackageCheck className="h-3.5 w-3.5" />
              {availStock > 0 ? `${t.shop.stockAvailable}: ${availStock} ${product.unit}` : t.shop.outOfStock}
            </span>
          </div>

          <h1 className="mt-3 text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {lang === 'hi' ? product.nameHi : product.nameEn}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {lang === 'hi' ? product.descriptionHi : product.descriptionEn}
          </p>

          {/* Price display */}
          <div className="mt-4 sm:mt-5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="text-2xl sm:text-3xl font-extrabold text-brand-900 tabular-nums">{formatINR(unitPrice)}</span>
            <span className="text-sm font-semibold text-slate-500">per {lang === 'hi' ? product.unitHi : product.unit}</span>
            {product.mrp && (
              <span className="text-sm text-slate-400 line-through">MRP {formatINR(product.mrp)}</span>
            )}
            <span className="text-xs font-semibold text-slate-500">
              ({db.settings.enableGst ? `${t.shop.gstNote} (${product.gstRate}%)` : t.shop.inclusiveNote})
            </span>
          </div>

          {/* Bulk Quantity Price Slabs */}
          {product.priceSlabs.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-brand-700" /> {t.shop.slabPricing}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {product.priceSlabs.map((slab) => {
                  const isActive = appliedSlab?.minQty === slab.minQty;
                  return (
                    <button
                      key={slab.minQty}
                      type="button"
                      onClick={() => setQty(slab.minQty)}
                      className={cn(
                        'rounded-xl border p-3 text-left transition',
                        isActive
                          ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-700'
                          : 'border-slate-200 hover:border-brand-300 bg-white'
                      )}
                    >
                      <p className="text-[11px] font-bold text-slate-500">
                        {slab.label || `${slab.minQty}${slab.maxQty ? `–${slab.maxQty}` : '+'} ${product.unit}`}
                      </p>
                      <p className="text-base font-extrabold text-brand-900 mt-0.5 tabular-nums">
                        {formatINR(slab.price)}<span className="text-[11px] font-medium text-slate-500">/{product.unit}</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{t.shop.variants}</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={cn(
                      'rounded-xl border px-3.5 py-2 text-xs font-semibold transition text-left',
                      variant?.id === v.id
                        ? 'border-brand-800 bg-brand-800 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300'
                    )}
                  >
                    <div>{v.label}</div>
                    <div className={cn('text-[10px] mt-0.5', variant?.id === v.id ? 'text-brand-200' : 'text-slate-400')}>
                      Stock: {v.stock} {product.unit}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity Picker + Validation */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-slate-700">{t.shop.selectQty} ({product.unit})</p>
                <p className="text-[11px] text-slate-500">
                  Min {product.moq} • {t.shop.incrementNote} {product.qtyIncrement}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(product.moq, q - product.qtyIncrement))}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={product.moq}
                  step={product.qtyIncrement}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, parseInt(e.target.value, 10) || product.moq))}
                  className="h-10 w-20 rounded-xl border border-slate-300 bg-white text-center text-sm font-extrabold text-slate-900 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => q + product.qtyIncrement)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!canAdd && (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {!stockValid
                  ? `Only ${availStock} ${product.unit} available in stock.`
                  : !moqValid
                  ? `Minimum order quantity is ${product.moq} ${product.unit}.`
                  : `Order quantity must increase in multiples of ${product.qtyIncrement}.`}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-slate-500">Line Estimate</p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatINR(lineSubtotal + lineTax)}
                  {db.settings.enableGst && (
                    <span className="text-[11px] font-medium text-slate-500 ml-1">
                      (incl. {formatINR(lineTax)} GST)
                    </span>
                  )}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
                <button
                  disabled={!canAdd}
                  onClick={() => {
                    addToCart(product.id, variant?.id, qty);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent-500 px-4 sm:px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-accent-600 disabled:opacity-45 disabled:cursor-not-allowed transition"
                >
                  <ShoppingCart className="h-4 w-4 shrink-0" /> {t.shop.addToCart}
                </button>
                <button
                  disabled={!canAdd}
                  onClick={() => {
                    addToCart(product.id, variant?.id, qty);
                    navigate('/cart');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-800 px-4 py-3 text-sm font-bold text-white hover:bg-brand-900 disabled:opacity-45 transition"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> Buy Now
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-extrabold text-slate-900 mb-4">{t.shop.related}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((rp) => (
              <Link
                key={rp.id}
                to={`/product/${rp.id}`}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden hover:shadow-md hover:border-brand-200 transition"
              >
                <img src={rp.images[0]} alt={rp.nameEn} className="w-full aspect-[4/3] object-cover bg-slate-50" />
                <div className="p-3.5">
                  <p className="text-sm font-bold text-slate-900 line-clamp-1">{lang === 'hi' ? rp.nameHi : rp.nameEn}</p>
                  <p className="text-sm font-extrabold text-brand-800 mt-1 tabular-nums">
                    {formatINR(rp.basePrice)} <span className="text-xs font-normal text-slate-500">/{rp.unit}</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
