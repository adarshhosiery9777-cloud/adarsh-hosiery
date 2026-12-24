import React, { useState } from 'react';
import { Phone, MessageCircle, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../../components/ui';
import type { SupportTicket } from '../../types';
import { buildWhatsAppLink, formatDateTime } from '../../utils/format';

export const PortalSupport: React.FC = () => {
  const { db, currentCustomer, submitTicket, t } = useApp();
  const [category, setCategory] = useState<SupportTicket['category']>('ledger_mismatch');
  const [subject, setSubject] = useState('');
  const [relatedRef, setRelatedRef] = useState('');
  const [message, setMessage] = useState('');

  if (!currentCustomer) return null;
  const myTickets = db.supportTickets.filter((tk) => tk.customerId === currentCustomer.id);
  const s = db.settings;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitTicket({ category, subject, relatedRef, message });
    setSubject('');
    setRelatedRef('');
    setMessage('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.support}</h1>
        <p className="text-sm text-slate-500">
          Raise a correction request for ledger mismatches, missing receipts, order issues, or profile changes.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Submit a Request</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Issue Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="ledger_mismatch">Ledger Mismatch / Dispute</option>
                <option value="missing_receipt">Missing / Unverified Receipt</option>
                <option value="order_issue">Order / Dispatch Issue</option>
                <option value="profile_correction">Profile / Shop Name Correction</option>
                <option value="other">Other Query</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Reference # (Optional)</label>
              <input
                value={relatedRef}
                onChange={(e) => setRelatedRef(e.target.value)}
                placeholder="e.g. INV-1002, REC-1011, ORD-1001"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Subject *</label>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Details *</label>
            <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
            <Send className="h-4 w-4" /> Submit Support Query
          </button>
        </form>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">Direct Admin Contact</h2>
          <p className="text-xs text-slate-600">{s.brandName} — {s.address}</p>
          <div className="space-y-2">
            <a href={`tel:${s.phone}`} className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50">
              <Phone className="h-4 w-4 text-brand-700" /> {s.phone}
            </a>
            {s.altPhone && (
              <a href={`tel:${s.altPhone}`} className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50">
                <Phone className="h-4 w-4 text-brand-700" /> {s.altPhone}
              </a>
            )}
            <a
              href={buildWhatsAppLink(s.whatsapp, `Hello ${s.brandName}, Customer ID ${currentCustomer.customerCode} (${currentCustomer.shopName}) needs account assistance.`)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp Admin Desk
            </a>
          </div>
          <p className="text-[11px] text-slate-400">
            For your security, do not share passwords. Account adjustments are posted only after authorized review.
          </p>
        </div>
      </div>

      {/* Ticket History */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-slate-100">
          <h2 className="text-sm font-extrabold text-slate-900">Your Previous Requests</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {myTickets.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No support requests submitted yet.</p>
          ) : (
            myTickets.map((tk) => (
              <div key={tk.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand-800">{tk.ticketNumber}</span>
                    <span className="text-sm font-bold text-slate-900">{tk.subject}</span>
                  </div>
                  <Badge
                    className={
                      tk.status === 'resolved' || tk.status === 'closed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }
                  >
                    {tk.status.replace('_', ' ')}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600">{tk.message}</p>
                {tk.resolution && (
                  <p className="rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-1.5 text-xs text-emerald-900">
                    <strong>Resolution ({tk.resolvedBy}):</strong> {tk.resolution}
                  </p>
                )}
                <p className="text-[10px] text-slate-400">{formatDateTime(tk.createdAt)}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
