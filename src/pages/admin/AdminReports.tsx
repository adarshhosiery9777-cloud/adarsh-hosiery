import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportToCSV, formatDate, formatINR, getPaymentModeLabel } from '../../utils/format';
import { downloadReportPDF } from '../../utils/pdf';

type ReportKey =
  | 'sales'
  | 'balances'
  | 'collections'
  | 'pending_payments'
  | 'orders'
  | 'stock'
  | 'repeat_orders';

export const AdminReports: React.FC = () => {
  const { db, can } = useApp();

  const reports: { key: ReportKey; label: string; allowed: boolean }[] = [
    { key: 'sales', label: 'Sales Report', allowed: can('post_sales') || can('view_ledger') },
    { key: 'balances', label: 'Outstanding Balances', allowed: can('view_ledger') },
    { key: 'collections', label: 'Payment Collections', allowed: can('verify_payments') || can('manage_payments') },
    { key: 'pending_payments', label: 'Pending Verifications', allowed: can('verify_payments') || can('manage_payments') },
    { key: 'orders', label: 'Order Fulfilment', allowed: can('manage_orders') },
    { key: 'stock', label: 'Product Sales & Stock', allowed: can('manage_inventory') || can('manage_products') },
    { key: 'repeat_orders', label: 'Customer Repeat Orders', allowed: can('view_ledger') || can('manage_customers') },
  ];

  const allowedReports = reports.filter((r) => r.allowed);
  const [selected, setSelected] = useState<ReportKey>(allowedReports[0]?.key || 'sales');
  const active: ReportKey = allowedReports.some((r) => r.key === selected)
    ? selected
    : allowedReports[0]?.key || 'sales';

  const reportData = useMemo(() => {
    switch (active) {
      case 'sales':
        return {
          title: 'Sales / Posted Invoices Report',
          subtitle: 'All posted wholesale invoices',
          headers: ['Invoice #', 'Date', 'Customer', 'Subtotal', 'GST', 'Total', 'Status'],
          rows: db.invoices.map((i) => {
            const c = db.customers.find((x) => x.id === i.customerId);
            return [i.invoiceNumber, formatDate(i.postedAt), c?.shopName || i.customerId, i.subtotal, i.taxTotal, i.total, i.status];
          }),
        };
      case 'balances':
        return {
          title: 'Customer-Wise Outstanding Balance Report',
          subtitle: 'Derived from posted ledger records',
          headers: ['Customer ID', 'Shop Name', 'Owner', 'Phone', 'Opening Bal', 'Current Due'],
          rows: db.customers.map((c) => [c.customerCode, c.shopName, c.ownerName, c.phone, c.openingBalance, c.currentBalance]),
        };
      case 'collections':
        return {
          title: 'Verified Payment Collection Report',
          subtitle: 'Grouped by date & payment mode (verified only)',
          headers: ['Date', 'Receipt #', 'Customer', 'Mode', 'Reference', 'Amount', 'Verified By'],
          rows: db.payments
            .filter((p) => p.status === 'verified')
            .map((p) => {
              const c = db.customers.find((x) => x.id === p.customerId);
              return [formatDate(p.date), p.receiptNumber || '—', c?.shopName || p.customerId, getPaymentModeLabel(p.mode), p.reference, p.amount, p.verifiedBy || '—'];
            }),
        };
      case 'pending_payments':
        return {
          title: 'Pending Payment Verification Report',
          subtitle: 'Excluded from confirmed balances until verified',
          headers: ['Payment #', 'Date', 'Customer', 'Mode', 'Reference', 'Amount', 'Recorded By'],
          rows: db.payments
            .filter((p) => p.status === 'pending')
            .map((p) => {
              const c = db.customers.find((x) => x.id === p.customerId);
              return [p.paymentNumber, formatDate(p.date), c?.shopName || p.customerId, getPaymentModeLabel(p.mode), p.reference, p.amount, p.recordedBy];
            }),
        };
      case 'orders':
        return {
          title: 'Order Status & Fulfilment Report',
          subtitle: 'All wholesale orders across lifecycle',
          headers: ['Order #', 'Date', 'Customer', 'Items', 'Payment', 'Total', 'Status'],
          rows: db.orders.map((o) => [o.orderNumber, formatDate(o.createdAt), o.shopName, o.items.length, o.paymentMethod.toUpperCase(), o.total, o.status.toUpperCase()]),
        };
      case 'stock':
        return {
          title: 'Product-Wise Sales & Stock Report',
          subtitle: 'Units invoiced and current inventory',
          headers: ['SKU', 'Product', 'Unit', 'Base Price', 'Qty Invoiced', 'Current Stock', 'Status'],
          rows: db.products.map((p) => {
            const soldQty = db.invoices
              .filter((inv) => inv.status === 'posted')
              .flatMap((inv) => inv.items)
              .filter((it) => it.productId === p.id)
              .reduce((a, b) => a + b.qty, 0);
            return [p.sku, p.nameEn, p.unit, p.basePrice, soldQty, p.stock, p.stock <= 20 ? 'LOW STOCK' : 'OK'];
          }),
        };
      case 'repeat_orders':
        return {
          title: 'Customer Purchase History & Repeat Orders',
          subtitle: 'Order frequency and cumulative value per retailer',
          headers: ['Customer ID', 'Shop Name', 'Total Orders', 'Completed', 'Total Ordered Value', 'Current Due'],
          rows: db.customers.map((c) => {
            const cOrd = db.orders.filter((o) => o.customerId === c.id && o.status !== 'cancelled');
            const totalVal = cOrd.reduce((a, b) => a + b.total, 0);
            const completed = cOrd.filter((o) => o.status === 'delivered').length;
            return [c.customerCode, c.shopName, cOrd.length, completed, totalVal, c.currentBalance];
          }),
        };
    }
  }, [active, db]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Reports &amp; Exports</h1>
          <p className="text-sm text-slate-500">All 7 business &amp; reconciliation reports with permission-controlled PDF / CSV exports.</p>
        </div>
        {can('export_reports') && (
          <div className="flex gap-2">
            <button
              onClick={() => exportToCSV(reportData.title, reportData.headers, reportData.rows)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export CSV / Excel
            </button>
            <button
              onClick={() => downloadReportPDF({ settings: db.settings, ...reportData })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900"
            >
              <Download className="h-3.5 w-3.5" /> Export PDF
            </button>
          </div>
        )}
      </div>

      {/* Report Tabs (filtered by role permissions) */}
      <div className="flex flex-wrap gap-2">
        {allowedReports.map((r) => (
          <button
            key={r.key}
            onClick={() => setSelected(r.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              active === r.key
                ? 'bg-brand-800 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-brand-300'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-extrabold text-slate-900">{reportData.title}</h2>
          <p className="text-xs text-slate-500">{reportData.subtitle} • {reportData.rows.length} row(s)</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                {reportData.headers.map((h) => (
                  <th key={h} className="px-4 py-3 text-left whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="px-4 py-8 text-center text-slate-500">
                    No matching records for this report.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {row.map((cell, ci) => {
                      const h = reportData.headers[ci].toLowerCase();
                      const isMoney =
                        typeof cell === 'number' &&
                        (h.includes('total') || h.includes('amount') || h.includes('due') || h.includes('bal') || h.includes('price') || h.includes('limit') || h.includes('gst') || h.includes('value'));
                      return (
                        <td key={ci} className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-800">
                          {isMoney ? formatINR(cell) : String(cell)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
