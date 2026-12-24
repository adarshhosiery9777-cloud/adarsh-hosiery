import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cn, formatDateTime } from '../utils/format';

interface NotificationBellProps {
  mode: 'admin' | 'customer';
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ mode }) => {
  const { db, user, lang, can, markNotificationsRead } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const items = useMemo(() => {
    if (!user) return [];
    const list = db.notifications.filter((n) => {
      if (mode === 'customer') {
        return n.customerId === user.customerId || n.audience === 'all';
      }
      // Admin / staff mode: show admin alerts strictly filtered to user's permitted domain!
      if (n.audience !== 'admin' && n.audience !== 'all') return false;
      const link = n.link || '';
      if (link.includes('/admin/orders')) return can('manage_orders');
      if (link.includes('/admin/payments') || link.includes('/admin/receipts') || link.includes('/admin/ledger') || link.includes('/admin/sales')) {
        return can('verify_payments') || can('manage_payments') || can('view_ledger');
      }
      if (link.includes('/admin/customers')) return can('manage_customers');
      return true;
    });
    // Always newest first!
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.notifications, user, mode, can]);

  if (!user) return null;

  const unreadIds = items.filter((n) => !n.readBy.includes(user.uid)).map((n) => n.id);
  const unreadCount = unreadIds.length;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 transition"
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-14 sm:top-11 z-50 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markNotificationsRead(unreadIds)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[65vh] sm:max-h-96 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No notifications yet.</p>
            ) : (
              items.slice(0, 20).map((n) => {
                const unread = !n.readBy.includes(user.uid);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (unread) markNotificationsRead([n.id]);
                      setOpen(false);
                      if (n.link) navigate(n.link);
                    }}
                    className={cn(
                      'w-full text-left px-4 py-3 hover:bg-slate-50 transition flex items-start justify-between gap-3',
                      unread && 'bg-brand-50/50'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {unread && <span className="h-2 w-2 rounded-full bg-accent-500 shrink-0" />}
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {lang === 'hi' && n.titleHi ? n.titleHi : n.title}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        {lang === 'hi' && n.messageHi ? n.messageHi : n.message}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</p>
                    </div>
                    {n.link && <ExternalLink className="h-3.5 w-3.5 text-slate-300 shrink-0 mt-1" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
