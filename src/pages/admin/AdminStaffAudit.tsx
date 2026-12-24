import React, { useState } from 'react';
import { UserPlus, ShieldCheck, History } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';
import { ROLE_DEFAULT_PERMISSIONS } from '../../services/dataEngine';
import type { StaffPermission, UserRole } from '../../types';
import { formatDateTime } from '../../utils/format';

const ALL_PERMS: { id: StaffPermission; label: string }[] = [
  { id: 'manage_customers', label: 'Manage Customers' },
  { id: 'view_ledger', label: 'View Ledgers' },
  { id: 'post_sales', label: 'Post Sales/Invoices' },
  { id: 'manage_payments', label: 'Record Payments' },
  { id: 'verify_payments', label: 'Verify/Reverse Payments' },
  { id: 'approve_adjustments', label: 'Approve Adjustments' },
  { id: 'manage_receipts', label: 'Manage Receipts' },
  { id: 'manage_orders', label: 'Manage Orders' },
  { id: 'manage_products', label: 'Manage Products' },
  { id: 'manage_inventory', label: 'Update Stock' },
  { id: 'view_reports', label: 'View Reports' },
  { id: 'export_reports', label: 'Export PDF/CSV' },
  { id: 'view_audit', label: 'View Audit Logs' },
  { id: 'manage_settings', label: 'Edit Business Settings' },
  { id: 'manage_staff', label: 'Manage Staff Roles' },
];

export const AdminStaff: React.FC = () => {
  const { db, upsertStaff } = useApp();
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [firebaseUid, setFirebaseUid] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'customer'>>('accounts');
  const [perms, setPerms] = useState<StaffPermission[]>(ROLE_DEFAULT_PERMISSIONS.accounts);

  const staffUsers = db.users.filter((u) => u.role !== 'customer');

  const togglePerm = (p: StaffPermission) => {
    setPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Staff &amp; Role Permissions</h1>
          <p className="text-sm text-slate-500">Restrict access by job role: Owner, Admin, Accounts Staff, Order Staff.</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white hover:bg-brand-900 self-start"
        >
          <UserPlus className="h-4 w-4" /> Add Staff Login
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {staffUsers.map((u) => (
          <div key={u.uid} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-slate-900">{u.displayName}</p>
                <p className="text-xs text-slate-500">{u.email} • {u.phone}</p>
              </div>
              <Badge className="bg-brand-50 text-brand-800 border-brand-200">
                <ShieldCheck className="h-3 w-3" /> {u.role}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {u.permissions.map((p) => (
                <span key={p} className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {p.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Staff Account">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertStaff({ uid: firebaseUid.trim() || undefined, displayName, email, phone, role, permissions: perms, status: 'active' });
            setOpen(false);
            setDisplayName(''); setEmail(''); setPhone(''); setFirebaseUid('');
          }}
          className="space-y-4"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <input required placeholder="Full Name *" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="email" placeholder="Email *" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Mobile *" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input placeholder="Firebase User UID (from Console)" value={firebaseUid} onChange={(e) => setFirebaseUid(e.target.value)} className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono" />
            <select
              value={role}
              onChange={(e) => {
                const r = e.target.value as Exclude<UserRole, 'customer'>;
                setRole(r);
                setPerms(ROLE_DEFAULT_PERMISSIONS[r]);
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="admin">Admin</option>
              <option value="accounts">Accounts Staff</option>
              <option value="orders">Order Staff</option>
            </select>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Permissions</p>
            <div className="grid grid-cols-2 gap-2">
              {ALL_PERMS.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={perms.includes(p.id)} onChange={() => togglePerm(p.id)} />
                  {p.label}
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white">
            Create Staff Login
          </button>
        </form>
      </Modal>
    </div>
  );
};

export const AdminAudit: React.FC = () => {
  const { db } = useApp();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <History className="h-6 w-6 text-brand-700" /> Audit Trail
        </h1>
        <p className="text-sm text-slate-500">Immutable record of who created, edited, verified, or reversed every action.</p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Timestamp</th>
                <th className="px-4 py-3 text-left">Actor / Role</th>
                <th className="px-4 py-3 text-left">Action</th>
                <th className="px-4 py-3 text-left">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.auditLogs.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDateTime(a.timestamp)}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{a.actorName}</p>
                    <p className="text-[10px] uppercase text-brand-700 font-bold">{a.actorRole}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">{a.action}</span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-slate-800">{a.summary}</p>
                    {a.reason && <p className="text-[11px] italic text-slate-500">Reason: {a.reason}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
