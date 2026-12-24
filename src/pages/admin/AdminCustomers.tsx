import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, CheckCircle2, Ban, BookOpen, LifeBuoy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';
import { formatDateTime, formatINR } from '../../utils/format';
import type { SupportTicket } from '../../types';

export const AdminCustomers: React.FC = () => {
  const { db, can, createCustomerByAdmin, updateCustomerStatus, resolveTicket } = useApp();
  const [tab, setTab] = useState<'customers' | 'tickets'>('customers');
  const [addOpen, setAddOpen] = useState(false);
  const [resolveTkt, setResolveTkt] = useState<SupportTicket | null>(null);
  const [resolutionText, setResolutionText] = useState('');

  // New customer form
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [openingBalance, setOpeningBalance] = useState(0);
  const [password, setPassword] = useState('');

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    createCustomerByAdmin({
      shopName, ownerName, phone, email, billingAddress, gstin,
      openingBalance, createLogin: true, password,
    });
    setAddOpen(false);
    setShopName(''); setOwnerName(''); setPhone(''); setEmail(''); setBillingAddress(''); setGstin(''); setOpeningBalance(0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Customer Management &amp; Support</h1>
          <p className="text-sm text-slate-500">Create accounts, approve registrations, view ledgers, and resolve queries.</p>
        </div>
        {can('manage_customers') && (
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white hover:bg-brand-900 self-start"
          >
            <UserPlus className="h-4 w-4" /> Add Customer
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setTab('customers')}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === 'customers' ? 'bg-brand-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Customers ({db.customers.length})
        </button>
        <button
          onClick={() => setTab('tickets')}
          className={`rounded-xl px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${tab === 'tickets' ? 'bg-brand-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          <LifeBuoy className="h-3.5 w-3.5" /> Support Tickets ({db.supportTickets.filter((t) => t.status === 'open').length} open)
        </button>
      </div>

      {tab === 'customers' ? (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-left">Customer ID</th>
                  <th className="px-4 py-3 text-left">Shop / Contact</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-brand-800">{c.customerCode}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{c.shopName}</p>
                      <p className="text-slate-500">{c.ownerName} • {c.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">
                      {formatINR(c.currentBalance)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        className={
                          c.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : c.status === 'pending_approval'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }
                      >
                        {c.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/admin/ledger?customerId=${c.id}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-brand-800 hover:bg-brand-50 inline-flex items-center gap-1"
                        >
                          <BookOpen className="h-3 w-3" /> Ledger
                        </Link>
                        {can('manage_customers') && (
                          <>
                            {c.status !== 'active' && (
                              <button
                                onClick={() => updateCustomerStatus(c.id, 'active')}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-700 inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="h-3 w-3" /> Approve
                              </button>
                            )}
                            {c.status === 'active' && (
                              <button
                                onClick={() => updateCustomerStatus(c.id, 'suspended')}
                                className="rounded-lg border border-rose-200 px-2 py-1 text-rose-600 hover:bg-rose-50"
                                title="Suspend"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {db.supportTickets.map((tk) => (
            <div key={tk.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-brand-800 mr-2">{tk.ticketNumber}</span>
                  <span className="text-sm font-bold text-slate-900">{tk.subject}</span>
                  <p className="text-xs text-slate-500">
                    {tk.shopName} ({tk.customerName}) • {tk.category.replace('_', ' ')} • {formatDateTime(tk.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={tk.status === 'resolved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}>
                    {tk.status}
                  </Badge>
                  {tk.status !== 'resolved' && (
                    <button
                      onClick={() => {
                        setResolveTkt(tk);
                        setResolutionText('');
                      }}
                      className="rounded-lg bg-brand-800 px-3 py-1 text-xs font-bold text-white"
                    >
                      Respond / Resolve
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-700">{tk.message}</p>
              {tk.resolution && (
                <p className="text-xs text-emerald-800 bg-emerald-50 rounded-lg px-3 py-1.5">
                  <strong>Resolution:</strong> {tk.resolution}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Customer Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Wholesale Customer">
        <form onSubmit={handleAddCustomer} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Shop Name *</label>
              <input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Owner Name *</label>
              <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Mobile *</label>
              <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Billing Address *</label>
            <input required value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">GSTIN</label>
              <input value={gstin} onChange={(e) => setGstin(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Opening Balance (₹)</label>
              <input type="number" min={0} value={openingBalance} onChange={(e) => setOpeningBalance(Number(e.target.value))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Initial Portal Password</label>
              <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Set initial password" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
            Create Customer &amp; Issue ID
          </button>
        </form>
      </Modal>

      {/* Resolve Ticket Modal */}
      <Modal open={Boolean(resolveTkt)} onClose={() => setResolveTkt(null)} title={`Resolve ${resolveTkt?.ticketNumber || ''}`}>
        {resolveTkt && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resolveTicket(resolveTkt.id, 'resolved', resolutionText);
              setResolveTkt(null);
            }}
            className="space-y-3"
          >
            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3">{resolveTkt.message}</p>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Resolution Note *</label>
              <textarea required rows={3} value={resolutionText} onChange={(e) => setResolutionText(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white">
              Mark Resolved
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
