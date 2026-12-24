import React, { useMemo, useState } from 'react';
import { Eye, Download, Search, MessageCircle, Edit3, Plus, ArrowRightLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';
import { ReceiptViewModal } from '../../components/ReceiptViewModal';
import type { PaymentRecord, Receipt } from '../../types';
import { buildWhatsAppLink, formatDate, formatINR, getPaymentModeLabel, todayISO } from '../../utils/format';
import { downloadReceiptPDF } from '../../utils/pdf';

export const AdminReceipts: React.FC = () => {
  const { db, user, can, recordPayment, updateReceiptManual, notify } = useApp();
  const [search, setSearch] = useState('');
  const [viewReceipt, setViewReceipt] = useState<Receipt | null>(null);

  // Manual Edit Receipt Modal state
  const [editing, setEditing] = useState<Receipt | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editMode, setEditMode] = useState<PaymentRecord['mode']>('upi');
  const [editRef, setEditRef] = useState('');
  const [editPurpose, setEditPurpose] = useState('');
  const [editReason, setEditReason] = useState('');

  // Create Manual Receipt Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newCustomerId, setNewCustomerId] = useState(db.customers.find((c) => c.status === 'active')?.id || '');
  const [newAmount, setNewAmount] = useState('');
  const [newDate, setNewDate] = useState(todayISO());
  const [newMode, setNewMode] = useState<PaymentRecord['mode']>('cash');
  const [newRef, setNewRef] = useState('');
  const [newPurpose, setNewPurpose] = useState('Manual receipt against outstanding balance');

  const canModify = can('manage_receipts') || can('verify_payments');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.receipts.filter(
      (r) =>
        !q ||
        `${r.receiptNumber} ${r.customerSnapshot.shopName} ${r.customerSnapshot.customerCode} ${r.reference}`
          .toLowerCase()
          .includes(q)
    );
  }, [db.receipts, search]);

  const openEditModal = (r: Receipt) => {
    setEditing(r);
    setEditAmount(String(r.amount));
    setEditDate(r.date);
    setEditMode((r.mode === 'bank_transfer' || r.mode === 'cash' ? r.mode : 'upi') as PaymentRecord['mode']);
    setEditRef(r.reference || '');
    setEditPurpose(r.purpose || '');
    setEditReason('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const res = updateReceiptManual({
        receiptId: editing.id,
        amount: Number(editAmount),
        date: editDate,
        mode: editMode,
        reference: editRef,
        purpose: editPurpose,
        reason: editReason,
      });
      setEditing(null);
      setViewReceipt(res.receipt);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update receipt', 'error');
    }
  };

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rec = recordPayment({
        customerId: newCustomerId,
        amount: Number(newAmount),
        date: newDate,
        mode: newMode,
        reference: newRef.trim() || `MANUAL-${todayISO()}`,
        purpose: newPurpose,
        verifyImmediately: true,
      });
      setCreateOpen(false);
      setNewAmount('');
      setNewRef('');
      if (rec) setViewReceipt(rec);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create manual receipt', 'error');
    }
  };

  const editCustomer = editing ? db.customers.find((c) => c.id === editing.customerId) : undefined;
  const editDelta = editing ? Math.round(((Number(editAmount) || 0) - editing.amount) * 100) / 100 : 0;
  const previewNewBalance = editCustomer ? Math.round((editCustomer.currentBalance - editDelta) * 100) / 100 : 0;

  const newCustomer = db.customers.find((c) => c.id === newCustomerId);
  const previewCreateBal = newCustomer ? Math.round((newCustomer.currentBalance - (Number(newAmount) || 0)) * 100) / 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Receipt Management</h1>
          <p className="text-sm text-slate-500">
            Create or manually update receipts (`REC-`). Any amount change automatically adjusts the customer ledger with a traceable `ADJ-` entry.
          </p>
        </div>
        {canModify && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white hover:bg-brand-900 self-start"
          >
            <Plus className="h-4 w-4" /> Create Manual Receipt
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search REC-#, shop name, Customer ID, ref..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm shadow-xs"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Receipt #</th>
                <th className="px-4 py-3 text-left">Customer</th>
                <th className="px-4 py-3 text-left">Date / Mode</th>
                <th className="px-4 py-3 text-left">Issued By</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <span className="font-mono font-bold text-brand-900">{r.receiptNumber}</span>
                    {r.lastEditedAt && r.status !== 'reversed' && (
                      <span className="ml-1.5 inline-block rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 uppercase">
                        Edited
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{r.customerSnapshot.shopName}</p>
                    <p className="text-[11px] text-slate-500">{r.customerSnapshot.customerCode}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {formatDate(r.date)} • {getPaymentModeLabel(r.mode)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">{r.issuedBy}</p>
                    {r.issuedByRole && (
                      <p className="text-[10px] uppercase font-bold text-slate-400">{r.issuedByRole}</p>
                    )}
                    {r.lastEditedBy && (
                      <p className="text-[10px] text-amber-700 mt-0.5">Edited: {r.lastEditedBy}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <p className="font-extrabold text-emerald-700">{formatINR(r.amount)}</p>
                    {r.originalAmount !== undefined && (
                      <p className="text-[10px] text-slate-400 line-through">was {formatINR(r.originalAmount)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge className={r.status === 'reversed' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}>
                      {r.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {canModify && r.status !== 'reversed' && (
                        <button
                          onClick={() => openEditModal(r)}
                          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-900 hover:bg-amber-100 inline-flex items-center gap-1"
                          title="Manually update receipt & auto-adjust ledger"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                      )}
                      <button
                        onClick={() => setViewReceipt(r)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <Eye className="h-3 w-3" /> View
                      </button>
                      <button
                        onClick={() => downloadReceiptPDF(r)}
                        className="rounded-lg bg-brand-800 px-2.5 py-1 font-bold text-white hover:bg-brand-900 inline-flex items-center gap-1"
                      >
                        <Download className="h-3 w-3" /> PDF
                      </button>
                      <a
                        // Security rule (PDF §8): Never expose sensitive account amounts/balances publicly in WhatsApp text!
                        href={buildWhatsAppLink(
                          r.customerSnapshot.phone,
                          `Hello from ${db.settings.brandName}. Your payment receipt ${r.receiptNumber} has been issued. Please sign in securely to your Customer Portal to view or download the PDF: ${window.location.origin}/portal/receipts`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-emerald-600 px-2 py-1 text-white hover:bg-emerald-700"
                        title="Send secure login notification via WhatsApp (no balance exposed)"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Manual Receipt Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Manual Receipt"
        subtitle={
          user
            ? `Will be stamped as Issued By: ${user.displayName} (${user.role.toUpperCase()}) • Auto-credits ledger`
            : "Generates a sequential REC-# receipt and automatically credits the customer's ledger."
        }
      >
        <form onSubmit={handleCreateManual} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Customer *</label>
            <select
              required
              value={newCustomerId}
              onChange={(e) => setNewCustomerId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {db.customers
                .filter((c) => c.status === 'active')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.customerCode} — {c.shopName} (Current Due: {formatINR(c.currentBalance)})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Receipt Amount (₹) *</label>
              <input
                required
                type="number"
                min={1}
                step="0.01"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Payment Date *</label>
              <input
                required
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Payment Mode</label>
              <select
                value={newMode}
                onChange={(e) => setNewMode(e.target.value as PaymentRecord['mode'])}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer / NEFT / RTGS</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Reference / Slip #</label>
              <input
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder="e.g. CASH-SLIP-12 or UTR"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Purpose / Allocation</label>
            <input
              value={newPurpose}
              onChange={(e) => setNewPurpose(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {newCustomer && Number(newAmount) > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 flex items-start gap-2">
              <ArrowRightLeft className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
              <div>
                <p className="font-bold">Automatic Ledger Credit Preview</p>
                <p className="mt-0.5">
                  Due balance: <strong>{formatINR(newCustomer.currentBalance)}</strong> −{' '}
                  <strong>{formatINR(Number(newAmount))}</strong> ={' '}
                  <strong className="text-emerald-800">{formatINR(previewCreateBal)}</strong>
                </p>
              </div>
            </div>
          )}

          <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
            Issue Manual Receipt &amp; Credit Ledger
          </button>
        </form>
      </Modal>

      {/* Manual Edit Receipt Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Manually Update ${editing.receiptNumber}` : ''}
        subtitle={
          editing
            ? `${editing.customerSnapshot.shopName} • Will record Updated By: ${user?.displayName || 'Staff'} (${user?.role.toUpperCase() || ''})`
            : ''
        }
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Amount (₹) * <span className="text-slate-400 font-normal">(current: {formatINR(editing.amount)})</span>
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  step="0.01"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Payment Date *</label>
                <input
                  required
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Payment Mode</label>
                <select
                  value={editMode}
                  onChange={(e) => setEditMode(e.target.value as PaymentRecord['mode'])}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer / NEFT / RTGS</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Reference / UTR</label>
                <input
                  value={editRef}
                  onChange={(e) => setEditRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Purpose / Allocation</label>
              <input
                value={editPurpose}
                onChange={(e) => setEditPurpose(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Live Ledger Auto-Adjustment Preview */}
            {editCustomer && Number(editAmount) > 0 && (
              <div
                className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
                  editDelta > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : editDelta < 0
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <ArrowRightLeft className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  {editDelta === 0 ? (
                    <p className="font-semibold">Amount unchanged — no ledger adjustment entry will be added.</p>
                  ) : editDelta > 0 ? (
                    <>
                      <p className="font-bold">
                        Auto-Adjustment: Ledger CREDIT +{formatINR(editDelta)} (new ADJ- entry)
                      </p>
                      <p className="mt-0.5">
                        Customer due balance: <strong>{formatINR(editCustomer.currentBalance)}</strong> →{' '}
                        <strong>{formatINR(previewNewBalance)}</strong>
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold">
                        Auto-Adjustment: Ledger DEBIT +{formatINR(Math.abs(editDelta))} (new ADJ- entry)
                      </p>
                      <p className="mt-0.5">
                        Customer due balance: <strong>{formatINR(editCustomer.currentBalance)}</strong> →{' '}
                        <strong>{formatINR(previewNewBalance)}</strong>
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Mandatory Reason for Update * <span className="text-slate-400 font-normal">(logged in Audit Trail &amp; Ledger)</span>
              </label>
              <textarea
                required
                rows={2}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="e.g. Typo in entered cash amount / bank statement corrected..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
              {editDelta !== 0 ? 'Update Receipt & Auto-Adjust Ledger' : 'Save Receipt Details'}
            </button>
          </form>
        )}
      </Modal>

      <ReceiptViewModal receipt={viewReceipt} onClose={() => setViewReceipt(null)} />
    </div>
  );
};
