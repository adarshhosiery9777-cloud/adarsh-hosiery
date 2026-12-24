import React, { useState } from 'react';
import { Plus, CheckCircle2, XCircle, RotateCcw, Receipt as ReceiptIcon } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';
import { ReceiptViewModal } from '../../components/ReceiptViewModal';
import type { PaymentRecord, Receipt } from '../../types';
import { formatDate, formatINR, getPaymentModeLabel, getPaymentStatusStyle, todayISO } from '../../utils/format';

export const AdminPayments: React.FC = () => {
  const { db, can, recordPayment, verifyPayment, markPaymentFailed, reversePayment, notify } = useApp();
  const [recordOpen, setRecordOpen] = useState(false);
  const [viewReceipt, setViewReceipt] = useState<Receipt | null>(null);
  const [actionPay, setActionPay] = useState<{ pay: PaymentRecord; type: 'fail' | 'reverse' } | null>(null);
  const [reason, setReason] = useState('');

  // Form
  const [customerId, setCustomerId] = useState(db.customers.find((c) => c.status === 'active')?.id || '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<PaymentRecord['mode']>('upi');
  const [reference, setReference] = useState('');
  const [purpose, setPurpose] = useState('Weekly collection against outstanding balance');
  const [verifyNow, setVerifyNow] = useState(false);

  const pendingPayments = db.payments.filter((p) => p.status === 'pending');

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rec = recordPayment({
        customerId,
        amount: Number(amount),
        date,
        mode,
        reference,
        purpose,
        verifyImmediately: verifyNow,
      });
      setRecordOpen(false);
      setAmount('');
      setReference('');
      if (rec) setViewReceipt(rec);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record payment', 'error');
    }
  };

  const handleVerify = (paymentId: string) => {
    try {
      const rec = verifyPayment(paymentId);
      setViewReceipt(rec);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Payment Management &amp; Verification</h1>
          <p className="text-sm text-slate-500">
            Unverified payments never reduce customer balance. Verifying atomically creates a receipt (`REC-`) and credits the ledger.
          </p>
        </div>
        {can('manage_payments') && (
          <button
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white hover:bg-brand-900 self-start"
          >
            <Plus className="h-4 w-4" /> Record Payment
          </button>
        )}
      </div>

      {/* Pending Verification Queue */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-amber-200 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-amber-950">
            Pending Verification Queue ({pendingPayments.length})
          </h2>
          <span className="text-xs font-bold text-amber-800 tabular-nums">
            Total: {formatINR(pendingPayments.reduce((a, b) => a + b.amount, 0))}
          </span>
        </div>
        {pendingPayments.length === 0 ? (
          <p className="p-5 text-xs text-amber-800">All payments have been reviewed. Queue is clear.</p>
        ) : (
          <div className="divide-y divide-amber-200/70">
            {pendingPayments.map((p) => {
              const c = db.customers.find((x) => x.id === p.customerId);
              return (
                <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/60">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">{p.paymentNumber}</span>
                      <span className="text-sm font-bold text-slate-900">{c?.shopName} ({c?.customerCode})</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {formatDate(p.date)} • {getPaymentModeLabel(p.mode)} • Ref: <span className="font-mono">{p.reference || '—'}</span>
                    </p>
                    <p className="text-[11px] text-slate-500">{p.purpose} • Recorded by {p.recordedBy}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-extrabold text-slate-900 tabular-nums mr-2">{formatINR(p.amount)}</span>
                    {can('verify_payments') && (
                      <>
                        <button
                          onClick={() => handleVerify(p.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Issue Receipt
                        </button>
                        <button
                          onClick={() => {
                            setActionPay({ pay: p, type: 'fail' });
                            setReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Fail
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All Payments Registry */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm font-extrabold text-slate-900">All Payment Records ({db.payments.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Payment / Date</th>
                <th className="px-4 py-3 text-left">Customer</th>
                <th className="px-4 py-3 text-left">Mode / Reference</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Receipt / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.payments.map((p) => {
                const c = db.customers.find((x) => x.id === p.customerId);
                const rec = db.receipts.find((r) => r.id === p.receiptId);
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-mono font-bold text-slate-800">{p.paymentNumber}</p>
                      <p className="text-[11px] text-slate-500">{formatDate(p.date)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{c?.shopName}</p>
                      <p className="text-[11px] text-slate-500">{c?.customerCode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{getPaymentModeLabel(p.mode)}</p>
                      <p className="font-mono text-[11px] text-slate-500">{p.reference || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">{formatINR(p.amount)}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge className={getPaymentStatusStyle(p.status)}>{p.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rec && (
                          <button
                            onClick={() => setViewReceipt(rec)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-1 font-bold text-brand-800 hover:bg-brand-100"
                          >
                            <ReceiptIcon className="h-3 w-3" /> {rec.receiptNumber}
                          </button>
                        )}
                        {p.status === 'verified' && can('verify_payments') && (
                          <button
                            onClick={() => {
                              setActionPay({ pay: p, type: 'reverse' });
                              setReason('');
                            }}
                            className="rounded-lg border border-rose-200 px-2 py-1 text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 font-bold"
                            title="Reverse Payment (preserves receipt)"
                          >
                            <RotateCcw className="h-3 w-3" /> Reverse
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal open={recordOpen} onClose={() => setRecordOpen(false)} title="Record Customer Payment">
        <form onSubmit={handleRecord} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Customer *</label>
            <select required value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              {db.customers.filter((c) => c.status === 'active').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customerCode} — {c.shopName} (Due: {formatINR(c.currentBalance)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Amount Received (₹) *</label>
              <input required type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Payment Date *</label>
              <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Payment Mode</label>
              <select value={mode} onChange={(e) => setMode(e.target.value as PaymentRecord['mode'])} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer / NEFT / RTGS</option>
                <option value="cash">Cash</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Reference / UTR / Cash Slip</label>
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. UPI/..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Purpose / Allocation</label>
            <input value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          {can('verify_payments') && (
            <label className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs font-bold text-emerald-900">
              <input type="checkbox" checked={verifyNow} onChange={(e) => setVerifyNow(e.target.checked)} className="accent-emerald-700" />
              Confirm payment is already verified &amp; immediately generate receipt + credit ledger
            </label>
          )}
          <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white">
            {verifyNow ? 'Verify, Credit Ledger & Issue Receipt' : 'Save as Pending Verification'}
          </button>
        </form>
      </Modal>

      {/* Fail / Reverse Reason Modal */}
      <Modal
        open={Boolean(actionPay)}
        onClose={() => setActionPay(null)}
        title={actionPay?.type === 'reverse' ? `Reverse ${actionPay.pay.receiptNumber || actionPay.pay.paymentNumber}` : `Mark ${actionPay?.pay.paymentNumber} as Failed`}
      >
        {actionPay && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                if (actionPay.type === 'fail') markPaymentFailed(actionPay.pay.id, reason);
                else reversePayment(actionPay.pay.id, reason);
                setActionPay(null);
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Action failed', 'error');
              }
            }}
            className="space-y-3"
          >
            <p className="text-xs text-slate-600">
              {actionPay.type === 'reverse'
                ? 'This preserves the original receipt for audit and posts a linked reversal DEBIT (REV-) entry to the customer ledger.'
                : 'This marks the unverified submission as failed so it is never counted as received money.'}
            </p>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter mandatory reason..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white">
              Confirm {actionPay.type === 'reverse' ? 'Reversal' : 'Mark Failed'}
            </button>
          </form>
        )}
      </Modal>

      <ReceiptViewModal receipt={viewReceipt} onClose={() => setViewReceipt(null)} />
    </div>
  );
};
