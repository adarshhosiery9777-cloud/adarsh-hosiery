import React from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  TrendingUp,
  Wallet,
  CreditCard,
  ClipboardList,
  AlertTriangle,
  Users,
  ArrowRight,
  FilePlus2,
  Package,
  Boxes,
  BookOpen,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, StatCard } from '../../components/ui';
import { getRoleDisplayLabel } from '../../components/RoleGuard';
import { formatINR, getOrderStatusStyle } from '../../utils/format';

export const AdminDashboard: React.FC = () => {
  const { db, user, can } = useApp();

  const canFinance = can('view_ledger') || can('post_sales');
  const canPayments = can('verify_payments') || can('manage_payments');
  const canOrders = can('manage_orders');
  const canInventory = can('manage_inventory');
  const canCustomers = can('manage_customers');

  const totalSales = db.invoices.filter((i) => i.status === 'posted').reduce((a, b) => a + b.total, 0);
  const totalCollections = db.payments.filter((p) => p.status === 'verified').reduce((a, b) => a + b.amount, 0);
  const totalOutstanding = db.customers.reduce((a, b) => a + Math.max(0, b.currentBalance), 0);
  const pendingPayments = db.payments.filter((p) => p.status === 'pending');
  const pendingOrders = db.orders.filter((o) => o.status === 'pending');
  const pendingCustomers = db.customers.filter((c) => c.status === 'pending_approval');
  const lowStockProducts = db.products.filter((p) => p.active && p.stock <= 25);

  const chartData = db.customers
    .filter((c) => c.status === 'active')
    .slice(0, 6)
    .map((c) => ({
      name: c.shopName.split(' ').slice(0, 2).join(' '),
      Sales: db.invoices.filter((i) => i.customerId === c.id && i.status === 'posted').reduce((a, b) => a + b.total, 0),
      Collected: db.payments.filter((p) => p.customerId === c.id && p.status === 'verified').reduce((a, b) => a + b.amount, 0),
      Due: Math.max(0, c.currentBalance),
    }));

  const allowedShortcuts = [
    { to: '/admin/ledger', label: 'Customer Ledger', desc: 'View balances & post adjustments', icon: BookOpen, show: can('view_ledger') },
    { to: '/admin/sales', label: 'Sales / Invoices', desc: 'Post invoices to ledger', icon: FilePlus2, show: can('post_sales') },
    { to: '/admin/payments', label: 'Payment Verification', desc: 'Verify & reverse payments', icon: CreditCard, show: canPayments },
    { to: '/admin/receipts', label: 'Receipt Management', desc: 'Issue & update REC- receipts', icon: Receipt, show: can('manage_receipts') },
    { to: '/admin/orders', label: 'Order Management', desc: 'Confirm, dispatch & deliver', icon: ClipboardList, show: canOrders },
    { to: '/admin/products', label: 'Product Catalogue', desc: 'Add/edit products & slabs', icon: Package, show: can('manage_products') },
    { to: '/admin/inventory', label: 'Inventory / Stock', desc: 'Update stock levels', icon: Boxes, show: canInventory },
    { to: '/admin/customers', label: 'Customers & Tickets', desc: 'Approve shops & resolve queries', icon: Users, show: canCustomers },
    { to: '/admin/staff', label: 'Staff & Permissions', desc: 'Control role access', icon: ShieldCheck, show: can('manage_staff') },
  ].filter((x) => x.show);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
            {getRoleDisplayLabel(user?.role)}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {user?.role === 'owner'
              ? 'Owner Business Overview'
              : user?.role === 'accounts'
              ? 'Accounts Workspace'
              : user?.role === 'orders'
              ? 'Orders & Stock Workspace'
              : 'Admin Overview'}
          </h1>
          <p className="text-sm text-slate-500">
            Showing only the modules, numbers, and queues permitted for your role.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('post_sales') && (
            <Link
              to="/admin/sales"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900"
            >
              <FilePlus2 className="h-3.5 w-3.5" /> New Sale Invoice
            </Link>
          )}
          {canPayments && (
            <Link
              to="/admin/payments"
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-accent-600"
            >
              <CreditCard className="h-3.5 w-3.5" /> Record / Verify Payment
            </Link>
          )}
          {canOrders && !canFinance && (
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900"
            >
              <ClipboardList className="h-3.5 w-3.5" /> Manage Orders
            </Link>
          )}
        </div>
      </div>

      {/* Role-Scoped KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {canFinance && (
          <StatCard
            label="Total Posted Sales"
            value={formatINR(totalSales)}
            hint={`${db.invoices.filter((i) => i.status === 'posted').length} active invoices`}
            icon={<TrendingUp className="h-5 w-5" />}
            accent="blue"
          />
        )}
        {canPayments && (
          <StatCard
            label="Verified Collections"
            value={formatINR(totalCollections)}
            hint={`${db.receipts.filter((r) => r.status === 'issued').length} issued receipts`}
            icon={<CreditCard className="h-5 w-5" />}
            accent="emerald"
          />
        )}
        {can('view_ledger') && (
          <StatCard
            label="Total Outstanding Due"
            value={formatINR(totalOutstanding)}
            hint={`Across ${db.customers.filter((c) => c.currentBalance > 0).length} customers`}
            icon={<Wallet className="h-5 w-5" />}
            accent="rose"
          />
        )}
        {canPayments && (
          <StatCard
            label="Pending Payments"
            value={pendingPayments.length}
            hint={formatINR(pendingPayments.reduce((a, b) => a + b.amount, 0))}
            icon={<CreditCard className="h-5 w-5" />}
            accent="amber"
          />
        )}
        {canOrders && (
          <StatCard
            label="Pending Orders"
            value={pendingOrders.length}
            hint={`${db.orders.filter((o) => o.status === 'confirmed').length} confirmed • ${db.orders.filter((o) => o.status === 'dispatched').length} dispatched`}
            icon={<ClipboardList className="h-5 w-5" />}
            accent="blue"
          />
        )}
        {canInventory && (
          <StatCard
            label="Active Products"
            value={db.products.filter((p) => p.active).length}
            hint={`${lowStockProducts.length} low-stock SKU(s)`}
            icon={<Package className="h-5 w-5" />}
            accent="emerald"
          />
        )}
        {canInventory && (
          <StatCard
            label="Low Stock Alerts"
            value={lowStockProducts.length}
            hint="Products with ≤ 25 units"
            icon={<AlertTriangle className="h-5 w-5" />}
            accent={lowStockProducts.length > 0 ? 'rose' : 'emerald'}
          />
        )}
        {canCustomers && !canInventory && (
          <StatCard
            label="Pending Approvals"
            value={pendingCustomers.length}
            hint={`${db.customers.length} total customers`}
            icon={<Users className="h-5 w-5" />}
            accent="amber"
          />
        )}
      </div>

      {/* Role-Scoped Alert Banners */}
      {((pendingPayments.length > 0 && can('verify_payments')) ||
        (lowStockProducts.length > 0 && canInventory) ||
        (pendingCustomers.length > 0 && canCustomers)) && (
        <div className="grid md:grid-cols-3 gap-4">
          {pendingPayments.length > 0 && can('verify_payments') && (
            <Link to="/admin/payments" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 hover:shadow-sm transition flex items-start gap-3">
              <CreditCard className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-950">{pendingPayments.length} Payment(s) Pending Verification</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Total: {formatINR(pendingPayments.reduce((a, b) => a + b.amount, 0))}. Verify to issue receipts.
                </p>
              </div>
            </Link>
          )}
          {pendingCustomers.length > 0 && canCustomers && (
            <Link to="/admin/customers" className="rounded-2xl border border-brand-200 bg-brand-50 p-4 hover:shadow-sm transition flex items-start gap-3">
              <Users className="h-5 w-5 text-brand-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-brand-950">{pendingCustomers.length} Customer(s) Awaiting Approval</p>
                <p className="text-xs text-brand-800 mt-0.5">Review newly registered retailers.</p>
              </div>
            </Link>
          )}
          {lowStockProducts.length > 0 && canInventory && (
            <Link to="/admin/inventory" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 hover:shadow-sm transition flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-rose-950">{lowStockProducts.length} Low Stock SKU(s)</p>
                <p className="text-xs text-rose-800 mt-0.5">{lowStockProducts.map((p) => p.sku).join(', ')}</p>
              </div>
            </Link>
          )}
        </div>
      )}

      {/* Quick Workspace Modules */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {allowedShortcuts.map((sc) => (
          <Link
            key={sc.to}
            to={sc.to}
            className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-brand-300 hover:shadow-sm transition"
          >
            <sc.icon className="h-5 w-5 text-brand-700 mb-2" />
            <p className="text-sm font-bold text-slate-900">{sc.label}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{sc.desc}</p>
          </Link>
        ))}
      </div>

      {/* Chart + Recent Orders (strictly gated) */}
      {(canFinance || canOrders) && (
        <div className="grid lg:grid-cols-12 gap-6">
          {canFinance && (
            <div className={canOrders ? 'lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs' : 'lg:col-span-12 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs'}>
              <h2 className="text-sm font-extrabold text-slate-900 mb-4">Customer Sales vs. Verified Collections (₹)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                    <Bar dataKey="Sales" fill="#1b457c" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Collected" fill="#059669" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Due" fill="#c84b31" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {canOrders && (
            <div className={canFinance ? 'lg:col-span-5 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs' : 'lg:col-span-12 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs'}>
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h2 className="text-sm font-extrabold text-slate-900">Recent Orders</h2>
                <Link to="/admin/orders" className="text-xs font-bold text-brand-700 hover:underline inline-flex items-center gap-1">
                  Manage <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {db.orders.slice(0, 5).map((o) => (
                  <div key={o.id} className="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{o.orderNumber} — {o.shopName}</p>
                      <p className="text-slate-500">{o.items.length} item(s) • {o.paymentMethod.replace('_', ' ').toUpperCase()}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-slate-900 tabular-nums">{formatINR(o.total)}</p>
                      <Badge className={getOrderStatusStyle(o.status)}>{o.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
