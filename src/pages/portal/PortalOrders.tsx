import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, RefreshCw, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, EmptyState, Modal } from '../../components/ui';
import type { Order } from '../../types';
import { formatDateTime, formatINR, getOrderStatusStyle, getPaymentModeLabel } from '../../utils/format';

export const PortalOrders: React.FC = () => {
  const { db, currentCustomer, t, reorderFromOrder } = useApp();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  if (!currentCustomer) return null;
  const myOrders = db.orders
    .filter((o) => o.customerId === currentCustomer.id)
    .filter((o) => statusFilter === 'all' || o.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.myOrders}</h1>
          <p className="text-sm text-slate-500">View current and past wholesale orders, status updates, and reorder eligible items.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 self-start"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {myOrders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No orders found"
          description="Place your first wholesale order from the catalogue."
        />
      ) : (
        <div className="space-y-3">
          {myOrders.map((o) => (
            <div key={o.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-brand-900 tabular-nums">{o.orderNumber}</span>
                    <Badge className={getOrderStatusStyle(o.status)}>{o.status}</Badge>
                    {o.invoiceNumber && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700">
                        {o.invoiceNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatDateTime(o.createdAt)} • {o.items.length} line item(s) • {getPaymentModeLabel(o.paymentMethod)}
                  </p>
                  {o.cancelReason && (
                    <p className="text-xs text-rose-700 font-semibold mt-1">Cancelled Reason: {o.cancelReason}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <div className="text-left sm:text-right mr-1">
                    <p className="text-[10px] uppercase text-slate-400 font-bold">Total</p>
                    <p className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(o.total)}</p>
                  </div>
                  <button
                    onClick={() => setSelected(o)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" /> Details
                  </button>
                  {o.status !== 'cancelled' && (
                    <button
                      onClick={() => {
                        reorderFromOrder(o);
                        navigate('/cart');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-brand-800 px-3 py-2 text-xs font-bold text-white hover:bg-brand-900"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> {t.portal.reorder}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Order ${selected.orderNumber}` : ''}
        subtitle={selected ? `${formatDateTime(selected.createdAt)} • Status: ${selected.status.toUpperCase()}` : ''}
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="font-bold text-slate-500 uppercase text-[10px]">Payment Info</p>
                <p className="font-bold text-slate-900 mt-0.5">{getPaymentModeLabel(selected.paymentMethod)}</p>
                <p className="text-slate-600 capitalize">Status: {selected.paymentStatus.replace(/_/g, ' ')}</p>
                {selected.paymentRef && <p className="font-mono text-slate-700 mt-0.5">Ref: {selected.paymentRef}</p>}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="font-bold text-slate-500 uppercase text-[10px]">Delivery / Reference</p>
                <p className="font-bold text-slate-900 capitalize mt-0.5">{selected.deliveryMethod.replace('_', ' ')}</p>
                {selected.shippingAddress && <p className="text-slate-600 mt-0.5">{selected.shippingAddress}</p>}
                {selected.invoiceNumber && <p className="font-semibold text-brand-700 mt-0.5">Invoice: {selected.invoiceNumber}</p>}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.items.map((it, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{it.productName}</p>
                        {it.variantLabel && <p className="text-slate-500">{it.variantLabel}</p>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{it.qty} {it.unit}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(it.unitPrice)}</td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">{formatINR(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 font-bold">
                  <tr>
                    <td colSpan={3} className="px-3 py-2 text-right">Subtotal</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(selected.subtotal)}</td>
                  </tr>
                  {selected.taxTotal > 0 && (
                    <tr>
                      <td colSpan={3} className="px-3 py-1.5 text-right text-slate-600">GST</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-slate-600">{formatINR(selected.taxTotal)}</td>
                    </tr>
                  )}
                  <tr className="text-sm text-brand-900">
                    <td colSpan={3} className="px-3 py-2.5 text-right">Grand Total</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(selected.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-2">Order Timeline</p>
              <div className="space-y-2 border-l-2 border-brand-200 pl-3 ml-1">
                {selected.timeline.map((ev, i) => (
                  <div key={i} className="text-xs">
                    <span className="font-bold uppercase text-slate-800">{ev.status}</span>
                    <span className="text-slate-500"> • {formatDateTime(ev.at)} by {ev.by}</span>
                    {ev.note && <p className="text-slate-600 italic">{ev.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
