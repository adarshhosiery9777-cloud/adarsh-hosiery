import React, { useState } from 'react';
import { CheckCircle2, Truck, PackageCheck, XCircle, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';
import type { Order } from '../../types';
import { formatDateTime, formatINR, getOrderStatusStyle, getPaymentModeLabel } from '../../utils/format';

export const AdminOrders: React.FC = () => {
  const { db, updateOrderStatus, notify } = useApp();
  const [filter, setFilter] = useState('all');
  const [viewOrder, setViewOrder] = useState<Order | null>(null);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const orders = db.orders.filter((o) => filter === 'all' || o.status === filter);

  const runTransition = (order: Order, nextStatus: Order['status'], autoPostInvoice = false) => {
    try {
      updateOrderStatus({ orderId: order.id, nextStatus, autoPostInvoice });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Order Management</h1>
          <p className="text-sm text-slate-500">Confirm, post invoice to ledger, dispatch, deliver or cancel with traceable reason.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 self-start"
        >
          <option value="all">All Orders ({db.orders.length})</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-extrabold text-brand-900">{o.orderNumber}</span>
                  <Badge className={getOrderStatusStyle(o.status)}>{o.status}</Badge>
                  {o.invoiceNumber && (
                    <span className="rounded-md bg-brand-50 border border-brand-200 px-2 py-0.5 text-[11px] font-mono font-bold text-brand-800">
                      {o.invoiceNumber}
                    </span>
                  )}
                  <span className="text-xs font-bold text-slate-700">• {o.shopName}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {formatDateTime(o.createdAt)} • {getPaymentModeLabel(o.paymentMethod)} ({o.paymentStatus.replace(/_/g, ' ')}) • {o.deliveryMethod.replace('_', ' ')}
                </p>
                {o.orderNotes && <p className="text-xs italic text-slate-600 mt-1">Note: {o.orderNotes}</p>}
                {o.cancelReason && <p className="text-xs font-semibold text-rose-700 mt-1">Cancelled: {o.cancelReason}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold text-slate-900 tabular-nums mr-2">{formatINR(o.total)}</span>
                <button
                  onClick={() => setViewOrder(o)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5" /> Items
                </button>
                {o.status === 'pending' && (
                  <button
                    onClick={() => runTransition(o, 'confirmed', true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-brand-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-900"
                    title="Confirms order, deducts stock, and posts INV- debit to customer ledger"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm &amp; Post Invoice
                  </button>
                )}
                {o.status === 'confirmed' && (
                  <button
                    onClick={() => runTransition(o, 'dispatched')}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Truck className="h-3.5 w-3.5" /> Dispatch
                  </button>
                )}
                {o.status === 'dispatched' && (
                  <button
                    onClick={() => runTransition(o, 'delivered')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <PackageCheck className="h-3.5 w-3.5" /> Mark Delivered
                  </button>
                )}
                {o.status !== 'cancelled' && o.status !== 'delivered' && (
                  <button
                    onClick={() => {
                      setCancelOrder(o);
                      setCancelReason('');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(viewOrder)} onClose={() => setViewOrder(null)} title={`Order ${viewOrder?.orderNumber || ''} Items`}>
        {viewOrder && (
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left">Product / Variant</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Rate</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {viewOrder.items.map((it, i) => (
                <tr key={i}>
                  <td className="px-3 py-2.5">
                    <p className="font-bold text-slate-900">{it.productName}</p>
                    <p className="text-slate-500">{it.variantLabel || it.sku}</p>
                  </td>
                  <td className="px-3 py-2.5 text-right">{it.qty} {it.unit}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(it.unitPrice)}</td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums">{formatINR(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal>

      <Modal open={Boolean(cancelOrder)} onClose={() => setCancelOrder(null)} title={`Cancel ${cancelOrder?.orderNumber || ''}`}>
        {cancelOrder && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateOrderStatus({ orderId: cancelOrder.id, nextStatus: 'cancelled', cancelReason });
              setCancelOrder(null);
            }}
            className="space-y-3"
          >
            <p className="text-xs text-slate-600">
              {cancelOrder.invoiceId
                ? `This order has posted invoice ${cancelOrder.invoiceNumber}. Cancelling will restore stock and create a linked credit adjustment (ADJ-) in the customer's ledger.`
                : 'Enter a cancellation reason for the order history and customer notification.'}
            </p>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white">
              Confirm Cancellation
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
