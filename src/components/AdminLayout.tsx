import React, { useState } from 'react';
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  BookOpen,
  FilePlus2,
  CreditCard,
  Receipt,
  ClipboardList,
  Package,
  Boxes,
  BarChart3,
  ShieldCheck,
  Settings,
  Menu,
  X,
  LogOut,
  ExternalLink,
  History,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LogoMark } from './ui';
import { NotificationBell } from './NotificationBell';
import { getRoleDisplayLabel } from './RoleGuard';
import { cn } from '../utils/format';

export const AdminLayout: React.FC = () => {
  const { user, db, isStaff, can, logout } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (!user) return <Navigate to="/admin-login" replace state={{ from: window.location.pathname }} />;
  if (!isStaff) return <Navigate to="/portal" replace />;

  const pendingPayments = db.payments.filter((p) => p.status === 'pending').length;
  const pendingOrders = db.orders.filter((o) => o.status === 'pending').length;
  const pendingCustomers = db.customers.filter((c) => c.status === 'pending_approval').length;

  const navItems = [
    { to: '/admin', label: 'My Workspace', icon: LayoutDashboard, end: true, show: true },
    { to: '/admin/customers', label: 'Customers & Tickets', icon: Users, badge: pendingCustomers, show: can('manage_customers') },
    { to: '/admin/ledger', label: 'Customer Ledger', icon: BookOpen, show: can('view_ledger') },
    { to: '/admin/sales', label: 'Sales / Invoices', icon: FilePlus2, show: can('post_sales') },
    { to: '/admin/payments', label: 'Payment Verification', icon: CreditCard, badge: pendingPayments, show: can('manage_payments') || can('verify_payments') },
    { to: '/admin/receipts', label: 'Receipt Management', icon: Receipt, show: can('manage_receipts') },
    { to: '/admin/orders', label: 'Order Management', icon: ClipboardList, badge: pendingOrders, show: can('manage_orders') },
    { to: '/admin/products', label: 'Product Catalogue', icon: Package, show: can('manage_products') },
    { to: '/admin/inventory', label: 'Inventory / Stock', icon: Boxes, show: can('manage_inventory') },
    { to: '/admin/reports', label: 'Reports & Exports', icon: BarChart3, show: can('view_reports') },
    { to: '/admin/staff', label: 'Staff & Permissions', icon: ShieldCheck, show: can('manage_staff') },
    { to: '/admin/audit', label: 'Audit Trail', icon: History, show: can('view_audit') },
    { to: '/admin/settings', label: 'Business Settings', icon: Settings, show: can('manage_settings') },
  ].filter((item) => item.show);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0b1b33] text-slate-300">
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
        <Link to="/admin" onClick={() => setDrawerOpen(false)}>
          <LogoMark brandName={db.settings.brandName} logoUrl={db.settings.logoUrl} dark />
        </Link>
        <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setDrawerOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-white/10">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate">{user.displayName}</p>
          <p className="text-[11px] uppercase tracking-wider text-brand-300 font-semibold">{getRoleDisplayLabel(user.role)}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold transition',
                isActive ? 'bg-white text-brand-900 shadow-xs' : 'text-slate-300 hover:bg-white/10 hover:text-white'
              )
            }
          >
            <span className="flex items-center gap-2.5 truncate">
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {Boolean(item.badge && item.badge > 0) && (
              <span className="rounded-full bg-accent-500 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                {item.badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <ExternalLink className="h-4 w-4" /> View Public Storefront
        </Link>
        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6fa]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="w-64 h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/50" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 lg:px-7 py-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide truncate">
                {db.settings.brandName} — Admin
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">{getRoleDisplayLabel(user.role)} • Role-restricted workspace</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pendingPayments > 0 && can('verify_payments') && (
              <Link
                to="/admin/payments"
                className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                {pendingPayments} pending payment{pendingPayments > 1 ? 's' : ''}
              </Link>
            )}
            <NotificationBell mode="admin" />
            <Link
              to="/shop"
              className="hidden sm:inline-flex rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Store
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
