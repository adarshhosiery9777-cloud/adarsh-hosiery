import React, { useMemo, useState } from 'react';
import { Receipt as ReceiptIcon, Download, Eye, Search, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, EmptyState } from '../../components/ui';
import { ReceiptViewModal } from '../../components/ReceiptViewModal';
import type { Receipt } from '../../types';
import { formatDate, formatINR, getPaymentModeLabel } from '../../utils/format';
import { downloadReceiptPDF } from '../../utils/pdf';

export const PortalReceipts: React.FC = () => {
  const { db, currentCustomer, t } = useApp();
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [viewReceipt, setViewReceipt] = useState<Receipt | null>(null);

  if (!currentCustomer) return null;

  const myReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.receipts
      .filter((r) => r.customerId === currentCustomer.id)
      .filter((r) => modeFilter === 'all' || r.mode === modeFilter)
      .filter((r) => !q || `${r.receiptNumber} ${r.reference} ${r.purpose}`.toLowerCase().includes(q));
  }, [db.receipts, currentCustomer.id, search, modeFilter]);

  const pendingPayments = db.payments.filter(
    (p) => p.customerId === currentCustomer.id && p.status === 'pending'
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.myReceipts}</h1>
        <p className="text-sm text-slate-500">
          Verified weekly payment receipts generated automatically from your ledger payment records.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search receipt #, UPI/bank reference..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Payment Modes</option>
          <option value="upi">UPI</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="cash">Cash</option>
        </select>
      </div>

      {/* Unverified Acknowledgements Note */}
      {pendingPayments.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2">
          <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <Clock className="h-4 w-4" /> Pending Payment Acknowledgements (Final receipt issued after Admin verifies)
          </p>
          {pendingPayments.map((p) => (
            <div key={p.id} className="text-xs text-amber-900 flex flex-wrap justify-between gap-2 border-t border-amber-200/60 pt-2">
              <span>{p.paymentNumber} • {formatDate(p.date)} • Ref: {p.reference || '—'}</span>
              <span className="font-bold tabular-nums">{formatINR(p.amount)} (Pending Verification)</span>
            </div>
          ))}
        </div>
      )}

      {myReceipts.length === 0 ? (
        <EmptyState
          icon={<ReceiptIcon className="h-6 w-6" />}
          title="No verified receipts yet"
          description="Receipts appear here automatically once Admin verifies your payments."
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {myReceipts.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-extrabold text-brand-900">{r.receiptNumber}</p>
                    <p className="text-xs text-slate-500">{formatDate(r.date)} • {getPaymentModeLabel(r.mode)}</p>
                  </div>
                  <Badge
                    className={
                      r.status === 'reversed'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }
                  >
                    {r.status === 'reversed' ? 'Reversed' : 'Verified / Issued'}
                  </Badge>
                </div>

                <p className="mt-3 text-2xl font-extrabold text-emerald-700 tabular-nums">{formatINR(r.amount, true)}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{r.amountInWords}</p>
                {r.reference && (
                  <p className="text-xs font-mono text-slate-600 mt-2">Ref: {r.reference}</p>
                )}
                <p className="text-xs text-slate-600 mt-1">{r.purpose}</p>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Issued by: <strong className="text-slate-700">{r.issuedBy}</strong>
                  {r.issuedByRole ? ` (${r.issuedByRole.toUpperCase()})` : ''}
                </p>
                {r.reversedReason && (
                  <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                    Reversal Note: {r.reversedReason}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">
                  Bal after: <strong className="text-slate-900 tabular-nums">{formatINR(r.remainingBalance)}</strong>
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setViewReceipt(r)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </button>
                  <button
                    onClick={() => downloadReceiptPDF(r)}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-800 px-3 py-1.5 font-bold text-white hover:bg-brand-900"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ReceiptViewModal receipt={viewReceipt} onClose={() => setViewReceipt(null)} />
    </div>
  );
};
