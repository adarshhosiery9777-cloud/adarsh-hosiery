import React, { useMemo, useState } from 'react';
import { Download, Receipt as ReceiptIcon } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../../components/ui';
import { ReceiptViewModal } from '../../components/ReceiptViewModal';
import type { Receipt } from '../../types';
import { formatDate, formatINR, getPaymentModeLabel, getPaymentStatusStyle } from '../../utils/format';
import { downloadPaymentHistoryPDF } from '../../utils/pdf';

export const PortalPayments: React.FC = () => {
  const { db, currentCustomer, t } = useApp();
  const [period, setPeriod] = useState<'all' | 'weekly' | 'monthly' | 'custom'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [viewReceipt, setViewReceipt] = useState<Receipt | null>(null);

  if (!currentCustomer) return null;

  const dateRange = useMemo(() => {
    const today = new Date();
    if (period === 'weekly') {
      const s = new Date();
      s.setDate(today.getDate() - 7);
      return { from: s.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10), label: 'Last 7 Days' };
    }
    if (period === 'monthly') {
      const s = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: s.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10), label: 'This Month' };
    }
    if (period === 'custom') return { from: fromDate, to: toDate, label: `${fromDate || 'Start'} to ${toDate || 'Today'}` };
    return { from: '', to: '', label: 'All Time' };
  }, [period, fromDate, toDate]);

  const myPayments = useMemo(() => {
    return db.payments
      .filter((p) => p.customerId === currentCustomer.id)
      .filter((p) => (!dateRange.from || p.date >= dateRange.from) && (!dateRange.to || p.date <= dateRange.to));
  }, [db.payments, currentCustomer.id, dateRange]);

  const verifiedTotal = myPayments.filter((p) => p.status === 'verified').reduce((a, b) => a + b.amount, 0);
  const pendingTotal = myPayments.filter((p) => p.status === 'pending').reduce((a, b) => a + b.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.paymentHistory}</h1>
          <p className="text-sm text-slate-500">Money received from your account — verified receipts &amp; pending submissions.</p>
        </div>
        <button
          onClick={() =>
            downloadPaymentHistoryPDF({
              settings: db.settings,
              customer: currentCustomer,
              payments: myPayments,
              periodLabel: dateRange.label,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900 self-start"
        >
          <Download className="h-3.5 w-3.5" /> Download Statement PDF
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-700">Total Verified Payments ({dateRange.label})</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900 tabular-nums">{formatINR(verifiedTotal)}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold uppercase text-amber-700">Pending Verification (Not yet credited)</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-900 tabular-nums">{formatINR(pendingTotal)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex overflow-x-auto max-w-full rounded-xl bg-white border border-slate-200 p-1 gap-1">
          {(['all', 'weekly', 'monthly', 'custom'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${
                period === p ? 'bg-brand-800 text-white' : 'text-slate-600'
              }`}
            >
              {p === 'all' ? 'All Time' : p}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="flex items-center gap-2 text-xs">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5" />
            <span>to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5" />
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Mode / Reference</th>
                <th className="px-4 py-3 text-left">Verified On</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No payments in this period.</td>
                </tr>
              ) : (
                myPayments.map((p) => {
                  const rec = db.receipts.find((r) => r.id === p.receiptId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">{formatDate(p.date)}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-800">{getPaymentModeLabel(p.mode)}</p>
                        <p className="font-mono text-[11px] text-slate-500">{p.reference || p.paymentNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {p.verifiedAt ? formatDate(p.verifiedAt) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(p.amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge className={getPaymentStatusStyle(p.status)}>{p.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {rec ? (
                          <button
                            onClick={() => setViewReceipt(rec)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-1 font-bold text-brand-800 hover:bg-brand-100"
                          >
                            <ReceiptIcon className="h-3 w-3" /> {rec.receiptNumber}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptViewModal receipt={viewReceipt} onClose={() => setViewReceipt(null)} />
    </div>
  );
};
