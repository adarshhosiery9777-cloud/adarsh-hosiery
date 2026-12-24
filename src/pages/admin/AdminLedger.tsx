import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Scale, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../../components/ui';
import { formatINR, formatShortDate, todayISO } from '../../utils/format';
import { downloadLedgerPDF } from '../../utils/pdf';

export const AdminLedger: React.FC = () => {
  const { db, can, postAdjustment, notify } = useApp();
  const [params] = useSearchParams();
  const [customerId, setCustomerId] = useState(params.get('customerId') || db.customers[0]?.id || '');
  const [adjOpen, setAdjOpen] = useState(false);

  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [amount, setAmount] = useState('');
  const [relatedRef, setRelatedRef] = useState('');
  const [reason, setReason] = useState('');
  const [adjDate, setAdjDate] = useState(todayISO());

  const customer = db.customers.find((c) => c.id === customerId);

  const entries = useMemo(() => {
    if (!customer) return [];
    return db.ledgerEntries
      .filter((e) => e.customerId === customer.id && e.status === 'posted')
      .sort((a, b) => {
        if (a.type === 'opening') return -1;
        if (b.type === 'opening') return 1;
        const d = a.transactionDate.localeCompare(b.transactionDate);
        return d !== 0 ? d : a.postingDate.localeCompare(b.postingDate);
      });
  }, [db.ledgerEntries, customer?.id]);

  const totalDebit = entries.reduce((a, b) => a + b.debit, 0);
  const totalCredit = entries.reduce((a, b) => a + b.credit, 0);
  const pendingPays = customer ? db.payments.filter((p) => p.customerId === customer.id && p.status === 'pending') : [];

  const handleAdj = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    try {
      postAdjustment({
        customerId: customer.id,
        direction,
        amount: Number(amount),
        reason,
        relatedRef,
        date: adjDate,
      });
      setAdjOpen(false);
      setAmount(''); setReason(''); setRelatedRef('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to post adjustment', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Customer-Wise Ledger</h1>
          <p className="text-sm text-slate-500">Immutable account records. Corrections use traceable ADJ- entries—never silent deletes.</p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          {can('approve_adjustments') && customer && (
            <button
              onClick={() => setAdjOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-600"
            >
              <Scale className="h-3.5 w-3.5" /> Post Adjustment
            </button>
          )}
          {customer && (
            <>
              <button
                onClick={() =>
                  downloadLedgerPDF({
                    settings: db.settings,
                    customer,
                    entries,
                    periodLabel: 'All Time',
                    openingBalance: customer.openingBalance,
                    totalDebit: totalDebit - customer.openingBalance,
                    totalCredit,
                    closingBalance: customer.currentBalance,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            </>
          )}
        </div>
      </div>

      {/* Customer Selector */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-3 shadow-xs no-print">
        <label className="text-xs font-bold uppercase text-slate-500 shrink-0">Select Customer</label>
        <select
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-900 flex-1 max-w-md"
        >
          {db.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.customerCode} — {c.shopName} (Due: {formatINR(c.currentBalance)})
            </option>
          ))}
        </select>
      </div>

      {customer && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Opening Balance</p>
              <p className="text-lg font-extrabold text-slate-900 mt-1 tabular-nums">{formatINR(customer.openingBalance)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Debits</p>
              <p className="text-lg font-extrabold text-rose-700 mt-1 tabular-nums">{formatINR(totalDebit)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-bold uppercase text-slate-500">Total Credits</p>
              <p className="text-lg font-extrabold text-emerald-700 mt-1 tabular-nums">{formatINR(totalCredit)}</p>
            </div>
            <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
              <p className="text-[11px] font-bold uppercase text-brand-700">Closing / Due</p>
              <p className="text-lg font-extrabold text-brand-900 mt-1 tabular-nums">{formatINR(customer.currentBalance)}</p>
            </div>
          </div>

          {pendingPays.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
              {pendingPays.length} pending unverified payment(s) totaling {formatINR(pendingPays.reduce((a, b) => a + b.amount, 0))} are excluded until verified.
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs print-card">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-brand-900 text-white uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Ref #</th>
                    <th className="px-4 py-3 text-left">Description / Reason</th>
                    <th className="px-4 py-3 text-left">Approved By</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">{formatShortDate(e.transactionDate)}</td>
                      <td className="px-4 py-3 font-mono font-bold text-brand-800 whitespace-nowrap">{e.referenceNumber}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{e.description}</p>
                        {e.reason && <p className="text-[11px] text-slate-500 italic">Reason: {e.reason}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{e.approvedBy || '—'}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-700 tabular-nums">{e.debit > 0 ? formatINR(e.debit) : '—'}</td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700 tabular-nums">{e.credit > 0 ? formatINR(e.credit) : '—'}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">{formatINR(e.runningBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal open={adjOpen} onClose={() => setAdjOpen(false)} title={`Post Approved Adjustment — ${customer?.shopName || ''}`}>
        <form onSubmit={handleAdj} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection('credit')}
              className={`rounded-xl border py-2 text-xs font-bold ${direction === 'credit' ? 'bg-emerald-50 border-emerald-500 text-emerald-800' : 'border-slate-200 text-slate-600'}`}
            >
              Credit (Reduce Balance)
            </button>
            <button
              type="button"
              onClick={() => setDirection('debit')}
              className={`rounded-xl border py-2 text-xs font-bold ${direction === 'debit' ? 'bg-rose-50 border-rose-500 text-rose-800' : 'border-slate-200 text-slate-600'}`}
            >
              Debit (Add Charge)
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Amount (₹) *</label>
              <input required type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Date</label>
              <input type="date" value={adjDate} onChange={(e) => setAdjDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Related Invoice / Receipt Ref</label>
            <input value={relatedRef} onChange={(e) => setRelatedRef(e.target.value)} placeholder="e.g. INV-1002" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Mandatory Reason *</label>
            <textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain why this adjustment is approved..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white">
            Approve &amp; Post Adjustment
          </button>
        </form>
      </Modal>
    </div>
  );
};
