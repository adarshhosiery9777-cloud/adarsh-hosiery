import React, { useState } from 'react';
import { Plus, Trash2, FilePlus2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../../components/ui';
import type { OrderItem } from '../../types';
import { formatDate, formatINR, getEffectiveUnitPrice, todayISO } from '../../utils/format';

export const AdminSales: React.FC = () => {
  const { db, postInvoice, notify } = useApp();
  const [customerId, setCustomerId] = useState(db.customers.find((c) => c.status === 'active')?.id || '');
  const [txDate, setTxDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [deductStock, setDeductStock] = useState(true);
  const [lines, setLines] = useState<{ productId: string; qty: number }[]>([
    { productId: db.products[0]?.id || '', qty: db.products[0]?.moq || 1 },
  ]);

  const computedItems: OrderItem[] = lines
    .map((l) => {
      const p = db.products.find((x) => x.id === l.productId);
      if (!p) return null;
      const { unitPrice } = getEffectiveUnitPrice(p, l.qty);
      const lineSubtotal = Math.round(unitPrice * l.qty * 100) / 100;
      const lineTax = db.settings.enableGst ? Math.round(((lineSubtotal * p.gstRate) / 100) * 100) / 100 : 0;
      return {
        productId: p.id,
        productName: p.nameEn,
        sku: p.sku,
        unit: p.unit,
        qty: l.qty,
        unitPrice,
        gstRate: p.gstRate,
        lineSubtotal,
        lineTax,
        lineTotal: lineSubtotal + lineTax,
      };
    })
    .filter(Boolean) as OrderItem[];

  const total = computedItems.reduce((a, b) => a + b.lineTotal, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      postInvoice({ customerId, items: computedItems, notes, transactionDate: txDate, deductStock });
      setNotes('');
      setLines([{ productId: db.products[0]?.id || '', qty: db.products[0]?.moq || 1 }]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to post invoice', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Purchases / Sales Entry</h1>
        <p className="text-sm text-slate-500">Post a sales invoice directly to a customer’s ledger. Automatically adds a debit entry &amp; updates balance.</p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-700 block mb-1">Customer *</label>
            <select required value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              {db.customers.filter((c) => c.status === 'active').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customerCode} — {c.shopName} (Current Due: {formatINR(c.currentBalance)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Invoice Date</label>
            <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase text-slate-500">Invoice Line Items</label>
            <button
              type="button"
              onClick={() => setLines([...lines, { productId: db.products[0]?.id || '', qty: 2 }])}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add Row
            </button>
          </div>
          {lines.map((line, i) => {
            const item = computedItems[i];
            return (
              <div key={i} className="flex flex-col sm:grid sm:grid-cols-12 gap-2 sm:items-center rounded-xl border border-slate-200 sm:border-0 bg-slate-50/70 sm:bg-transparent p-2.5 sm:p-0">
                <select
                  value={line.productId}
                  onChange={(e) => setLines(lines.map((x, idx) => (idx === i ? { ...x, productId: e.target.value } : x)))}
                  className="w-full sm:col-span-7 rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  {db.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.nameEn} ({formatINR(p.basePrice)}/{p.unit})
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between gap-2 sm:contents">
                  <div className="flex items-center gap-1.5 sm:col-span-2">
                    <span className="sm:hidden text-[11px] font-bold text-slate-500">Qty:</span>
                    <input
                      type="number"
                      min={1}
                      value={line.qty}
                      onChange={(e) => setLines(lines.map((x, idx) => (idx === i ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)))}
                      className="w-20 sm:w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs text-center font-bold bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2 text-right text-xs font-extrabold text-slate-900 tabular-nums">
                    {item ? formatINR(item.lineTotal) : '—'}
                  </div>
                  <button
                    type="button"
                    disabled={lines.length === 1}
                    onClick={() => setLines(lines.filter((_, idx) => idx !== i))}
                    className="sm:col-span-1 flex justify-center p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid sm:grid-cols-2 gap-4 items-center pt-2 border-t border-slate-100">
          <div className="space-y-2">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional invoice notes / transport bill no."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={deductStock} onChange={(e) => setDeductStock(e.target.checked)} className="accent-brand-700" />
              Deduct quantities from product inventory
            </label>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between sm:justify-end gap-3 sm:gap-4">
            <div className="flex sm:block items-center justify-between text-right">
              <p className="text-[11px] font-bold uppercase text-slate-400">Invoice Total</p>
              <p className="text-2xl font-extrabold text-brand-900 tabular-nums">{formatINR(total)}</p>
            </div>
            <button type="submit" className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-brand-800 px-5 py-3 text-sm font-bold text-white hover:bg-brand-900">
              <FilePlus2 className="h-4 w-4" /> Post Invoice
            </button>
          </div>
        </div>
      </form>

      {/* Posted Invoices */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm font-extrabold text-slate-900">Posted Invoices ({db.invoices.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Invoice #</th>
                <th className="px-4 py-3 text-left">Customer</th>
                <th className="px-4 py-3 text-left">Posted By / Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.invoices.map((inv) => {
                const c = db.customers.find((x) => x.id === inv.customerId);
                return (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-brand-800">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{c?.shopName || inv.customerId}</td>
                    <td className="px-4 py-3 text-slate-500">{inv.postedBy} • {formatDate(inv.postedAt)}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">{formatINR(inv.total)}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge className={inv.status === 'posted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}>
                        {inv.status}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
