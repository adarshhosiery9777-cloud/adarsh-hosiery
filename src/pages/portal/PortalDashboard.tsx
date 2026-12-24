import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Package,
  CreditCard,
  FileText,
  Receipt,
  User,
  LifeBuoy,
  Clock,
  ArrowRight,
  Bell,
  CheckCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, StatCard } from '../../components/ui';
import { ReceiptViewModal } from '../../components/ReceiptViewModal';
import type { Receipt as ReceiptType } from '../../types';
import {
  formatDate,
  formatINR,
  getOrderStatusStyle,
  getPaymentModeLabel,
} from '../../utils/format';

export const PortalDashboard: React.FC = () => {
  const { db, user, currentCustomer, t, lang, markNotificationsRead } = useApp();
  const [viewReceipt, setViewReceipt] = useState<ReceiptType | null>(null);

  if (!currentCustomer || !user) return null;
  const cid = currentCustomer.id;

  const myOrders = db.orders.filter((o) => o.customerId === cid).slice(0, 5);
  const myVerifiedPayments = db.payments.filter((p) => p.customerId === cid && p.status === 'verified').slice(0, 5);
  const myPendingPayments = db.payments.filter((p) => p.customerId === cid && p.status === 'pending');
  const pendingTotal = myPendingPayments.reduce((a, b) => a + b.amount, 0);
  const myNotifications = [...db.notifications]
    .filter((n) => n.customerId === cid || n.audience === 'all')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unreadIds = myNotifications.filter((n) => !n.readBy.includes(user.uid)).map((n) => n.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
            {currentCustomer.customerCode}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {currentCustomer.shopName}
          </h1>
          <p className="text-sm text-slate-500">
            Welcome back, {currentCustomer.ownerName}. Here is your private wholesale account overview.
          </p>
        </div>
        <Link
          to="/portal/ledger"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-900 self-start sm:self-auto"
        >
          <FileText className="h-4 w-4" /> Open Full Ledger
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t.portal.outstandingBalance}
          value={formatINR(currentCustomer.currentBalance)}
          hint="Based on posted ledger entries"
          icon={<Wallet className="h-5 w-5" />}
          accent={currentCustomer.currentBalance > 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          label={t.portal.pendingPayments}
          value={formatINR(pendingTotal)}
          hint={`${myPendingPayments.length} awaiting Admin verification`}
          icon={<Clock className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label={t.nav.myOrders}
          value={db.orders.filter((o) => o.customerId === cid).length}
          hint={`${db.orders.filter((o) => o.customerId === cid && o.status === 'pending').length} pending review`}
          icon={<Package className="h-5 w-5" />}
          accent="blue"
        />
        <StatCard
          label={t.nav.myReceipts}
          value={db.receipts.filter((r) => r.customerId === cid).length}
          hint="Verified PDF receipts"
          icon={<Receipt className="h-5 w-5" />}
          accent="emerald"
        />
      </div>

      {myPendingPayments.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <Clock className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <p className="font-bold">You have {myPendingPayments.length} payment(s) pending verification ({formatINR(pendingTotal)}).</p>
            <p className="mt-0.5">{t.portal.pendingNotice}</p>
          </div>
        </div>
      )}

      {/* Shortcut Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/portal/ledger', label: t.nav.myLedger, icon: FileText, cls: 'text-brand-800 bg-brand-50 border-brand-100' },
          { to: '/portal/receipts', label: t.nav.myReceipts, icon: Receipt, cls: 'text-emerald-800 bg-emerald-50 border-emerald-100' },
          { to: '/portal/profile', label: t.nav.myProfile, icon: User, cls: 'text-slate-800 bg-slate-100 border-slate-200' },
          { to: '/portal/support', label: t.nav.support, icon: LifeBuoy, cls: 'text-accent-700 bg-accent-50 border-accent-100' },
        ].map((s) => (
          <Link
            key={s.to}
            to={s.to}
            className="rounded-2xl border border-slate-200 bg-white p-4 hover:shadow-sm hover:border-brand-300 transition flex items-center gap-3"
          >
            <div className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${s.cls}`}>
              <s.icon className="h-5 w-5" />
            </div>
            <span className="text-sm font-bold text-slate-800">{s.label}</span>
          </Link>
        ))}
      </div>

      {/* Recent Orders & Verified Payments */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-extrabold text-slate-900">{t.portal.recentOrders}</h2>
            <Link to="/portal/orders" className="text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1">
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {myOrders.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No orders yet.</p>
            ) : (
              myOrders.map((o) => (
                <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 tabular-nums">{o.orderNumber}</p>
                    <p className="text-[11px] text-slate-500">{formatDate(o.createdAt)} • {o.items.length} items</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-slate-900 tabular-nums">{formatINR(o.total)}</p>
                    <Badge className={getOrderStatusStyle(o.status)}>{o.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-extrabold text-slate-900">{t.portal.recentPayments}</h2>
            <Link to="/portal/payments" className="text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1">
              History <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {myVerifiedPayments.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No verified payments yet.</p>
            ) : (
              myVerifiedPayments.map((p) => {
                const rec = db.receipts.find((r) => r.id === p.receiptId);
                return (
                  <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-emerald-700 tabular-nums">{formatINR(p.amount)}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatDate(p.date)} • {getPaymentModeLabel(p.mode)}
                      </p>
                    </div>
                    {rec && (
                      <button
                        onClick={() => setViewReceipt(rec)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-50 border border-brand-200 px-2.5 py-1.5 text-xs font-bold text-brand-800 hover:bg-brand-100"
                      >
                        <Receipt className="h-3.5 w-3.5" /> {rec.receiptNumber}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Notifications */}
      {myNotifications.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Bell className="h-4 w-4 text-brand-700" /> Account Notifications
            </h2>
            {unreadIds.length > 0 && (
              <button
                onClick={() => markNotificationsRead(unreadIds)}
                className="text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {myNotifications.slice(0, 5).map((n) => {
              const unread = !n.readBy.includes(user.uid);
              return (
                <div key={n.id} className={`px-5 py-3 flex items-start justify-between gap-3 ${unread ? 'bg-brand-50/40' : ''}`}>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{lang === 'hi' && n.titleHi ? n.titleHi : n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{lang === 'hi' && n.messageHi ? n.messageHi : n.message}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">{formatDate(n.createdAt)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ReceiptViewModal receipt={viewReceipt} onClose={() => setViewReceipt(null)} />
    </div>
  );
};
