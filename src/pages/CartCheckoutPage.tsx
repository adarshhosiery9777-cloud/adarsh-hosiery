import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Trash2,
  ShoppingCart,
  Minus,
  Plus,
  CheckCircle2,
  AlertCircle,
  Lock,
  Truck,
  Landmark,
  Smartphone,
  Banknote,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeCartSummary } from '../services/dataEngine';
import { formatINR, cn } from '../utils/format';
import type { DeliveryMethod, Order, PaymentMethod } from '../types';
import { EmptyState } from '../components/ui';

export const CartCheckoutPage: React.FC = () => {
  const { db, user, currentCustomer, cart, t, updateCartQty, removeFromCart, clearCart, placeOrder, notify } = useApp();
  const s = db.settings;

  const summary = useMemo(() => computeCartSummary(db, cart), [db, cart]);

  const availablePayMethods: { id: PaymentMethod; label: string; desc: string; icon: React.ReactNode; disabled?: boolean }[] = [
    s.enabledPaymentMethods.upi && {
      id: 'upi' as const,
      label: 'UPI Payment',
      desc: `UPI ID: ${s.upiId} (Verification required before receipt)`,
      icon: <Smartphone className="h-4 w-4" />,
    },
    s.enabledPaymentMethods.bank_transfer && {
      id: 'bank_transfer' as const,
      label: 'Bank Transfer / NEFT / RTGS',
      desc: `${s.bankName} • A/C ${s.bankAccountNumber}`,
      icon: <Landmark className="h-4 w-4" />,
    },
    s.enabledPaymentMethods.cod && {
      id: 'cod' as const,
      label: 'Cash on Delivery / Pickup',
      desc: 'Pay upon receiving verified wholesale goods',
      icon: <Banknote className="h-4 w-4" />,
    },
  ].filter(Boolean) as { id: PaymentMethod; label: string; desc: string; icon: React.ReactNode; disabled?: boolean }[];

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(availablePayMethods[0]?.id || 'upi');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('local_delivery');
  const [shippingAddress, setShippingAddress] = useState(currentCustomer?.shippingAddress || currentCustomer?.billingAddress || '');
  const [paymentRef, setPaymentRef] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl sm:rounded-3xl border border-emerald-200 bg-white p-5 sm:p-8 shadow-sm text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Wholesale Order Submitted!</h1>
          <p className="mt-1 text-sm text-slate-600">
            Your order has been received with status <strong className="uppercase">{confirmedOrder.status}</strong>.
          </p>
          <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Order ID</span>
              <span className="font-extrabold text-brand-900 tabular-nums">{confirmedOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Amount</span>
              <span className="font-extrabold text-slate-900 tabular-nums">{formatINR(confirmedOrder.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Payment Status</span>
              <span className="font-semibold text-amber-700 capitalize">
                {confirmedOrder.paymentStatus.replace(/_/g, ' ')}
              </span>
            </div>
          </div>
          {confirmedOrder.paymentStatus === 'submitted_unverified' && (
            <p className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              Note: Your payment reference has been recorded as <strong>Pending Verification</strong>. An official receipt
              and ledger credit will be generated only after Admin verifies the payment.
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/portal/orders"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900"
            >
              View My Orders <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/shop"
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const order = placeOrder({
        deliveryMethod,
        shippingAddress: shippingAddress || currentCustomer?.billingAddress,
        paymentMethod,
        paymentRef,
        orderNotes,
      });
      setConfirmedOrder(order);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit order.';
      setError(msg);
      notify(msg, 'error');
    }
  };

  if (summary.items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14">
        <EmptyState
          icon={<ShoppingCart className="h-6 w-6" />}
          title={t.cart.empty}
          description="Add hosiery boxes, dozen packs or bundles meeting MOQ to submit a wholesale order."
          action={
            <Link to="/shop" className="rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white">
              {t.cart.browse}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{t.cart.title}</h1>
        <button onClick={clearCart} className="text-xs font-bold text-rose-600 hover:underline">
          {t.cart.clearCart}
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Line Items */}
        <div className="lg:col-span-7 space-y-3">
          {summary.items.map((item) => (
            <div
              key={`${item.productId}_${item.variantId || ''}`}
              className={cn(
                'rounded-2xl border bg-white p-4 shadow-xs flex flex-col sm:flex-row gap-4',
                item.valid ? 'border-slate-200' : 'border-rose-300 bg-rose-50/30'
              )}
            >
              <img
                src={item.imageUrl}
                alt={item.productName}
                className="h-24 w-28 rounded-xl object-cover bg-slate-50 border border-slate-100 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-slate-400">{item.sku}</p>
                    <Link to={`/product/${item.productId}`} className="text-sm font-bold text-slate-900 hover:text-brand-800">
                      {item.productName}
                    </Link>
                    {item.variantLabel && <p className="text-xs text-slate-500 mt-0.5">{item.variantLabel}</p>}
                  </div>
                  <button
                    onClick={() => removeFromCart(item.productId, item.variantId)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => updateCartQty(item.productId, item.variantId, item.qty - item.qtyIncrement)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      value={item.qty}
                      onChange={(e) => updateCartQty(item.productId, item.variantId, Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="h-8 w-16 rounded-lg border border-slate-300 text-center text-xs font-bold tabular-nums"
                    />
                    <button
                      onClick={() => updateCartQty(item.productId, item.variantId, item.qty + item.qtyIncrement)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-[11px] text-slate-500 ml-1">
                      × {formatINR(item.unitPrice)}/{item.unit}
                    </span>
                  </div>
                  <p className="text-base font-extrabold text-brand-900 tabular-nums">{formatINR(item.lineSubtotal)}</p>
                </div>

                {!item.valid && (
                  <p className="mt-2 text-xs font-semibold text-rose-700 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" />
                    MOQ: {item.moq}, Step: {item.qtyIncrement}, Available Stock: {item.availableStock}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Checkout Card */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-extrabold text-slate-900">Order Summary &amp; Checkout</h2>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t.cart.subtotal} ({summary.items.length} lines)</span>
              <span className="font-bold text-slate-900 tabular-nums">{formatINR(summary.subtotal, true)}</span>
            </div>
            {s.enableGst && (
              <div className="flex justify-between text-slate-600">
                <span>{t.cart.gst}</span>
                <span className="font-bold text-slate-900 tabular-nums">{formatINR(summary.taxTotal, true)}</span>
              </div>
            )}
            <div className="border-t border-slate-200 pt-2 flex justify-between text-base font-extrabold text-brand-900">
              <span>{t.cart.grandTotal}</span>
              <span className="tabular-nums">{formatINR(summary.total, true)}</span>
            </div>
          </div>

          {!user || !currentCustomer ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center space-y-3">
              <Lock className="h-6 w-6 text-amber-700 mx-auto" />
              <p className="text-xs font-semibold text-amber-900">{t.cart.loginToCheckout}</p>
              <Link
                to="/login"
                state={{ from: '/cart' }}
                className="inline-block w-full rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-900"
              >
                Login / Register Wholesale Account
              </Link>
            </div>
          ) : (
            <>
              {/* Delivery Method */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
                  <Truck className="h-3.5 w-3.5" /> {t.cart.deliveryMethod}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'pickup' as const, label: 'Pickup', enabled: s.enabledDeliveryMethods.pickup },
                    { id: 'local_delivery' as const, label: 'Local Delivery', enabled: s.enabledDeliveryMethods.local_delivery },
                    { id: 'courier' as const, label: 'Courier / Transport', enabled: s.enabledDeliveryMethods.courier },
                  ]
                    .filter((d) => d.enabled)
                    .map((d) => (
                      <button
                        type="button"
                        key={d.id}
                        onClick={() => setDeliveryMethod(d.id)}
                        className={cn(
                          'rounded-xl border px-2.5 py-2 text-xs font-bold transition',
                          deliveryMethod === d.id
                            ? 'border-brand-800 bg-brand-50 text-brand-900'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                </div>
                {deliveryMethod !== 'pickup' && (
                  <textarea
                    rows={2}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Delivery address / transport hub..."
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                )}
              </div>

              {/* Payment Options */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  {t.cart.paymentMethod}
                </label>
                <div className="space-y-2">
                  {availablePayMethods.map((pm) => (
                    <button
                      type="button"
                      key={pm.id}
                      disabled={pm.disabled}
                      onClick={() => setPaymentMethod(pm.id)}
                      className={cn(
                        'w-full rounded-xl border p-3 text-left flex items-start gap-2.5 transition',
                        pm.disabled && 'opacity-45 cursor-not-allowed',
                        paymentMethod === pm.id
                          ? 'border-brand-700 bg-brand-50 ring-1 ring-brand-700'
                          : 'border-slate-200 hover:bg-slate-50'
                      )}
                    >
                      <div className="mt-0.5 text-brand-700">{pm.icon}</div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900">{pm.label}</p>
                        <p className="text-[11px] text-slate-500">{pm.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {(paymentMethod === 'upi' || paymentMethod === 'bank_transfer') && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{t.cart.paymentRef}</label>
                  <input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. UPI/432891002344 or NEFT UTR"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Submitting a reference marks payment as <strong>Pending Verification</strong> — not yet received until Admin confirms.
                  </p>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t.cart.orderNotes}</label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Optional packing or dispatch instructions..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </p>
              )}

              {!summary.allValid && (
                <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                  {t.cart.qtyWarning}
                </p>
              )}

              <button
                type="submit"
                disabled={!summary.allValid}
                className="w-full rounded-xl bg-accent-500 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-accent-600 disabled:opacity-45 transition"
              >
                {t.cart.placeOrder} • {formatINR(summary.total)}
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
