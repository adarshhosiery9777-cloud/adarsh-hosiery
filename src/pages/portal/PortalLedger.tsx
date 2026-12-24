import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Printer, Clock, LifeBuoy, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../../components/ui';
import { formatDate, formatINR, formatShortDate } from '../../utils/format';
import { downloadLedgerPDF } from '../../utils/pdf';

export const PortalLedger: React.FC = () => {
  const { db, currentCustomer, t } = useApp();
  const [period, setPeriod] = useState<'all' | 'weekly' | 'monthly' | 'custom'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [refQuery, setRefQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  if (!currentCustomer) return null;

  const allPosted = useMemo(() => {
    return db.ledgerEntries
      .filter((e) => e.customerId === currentCustomer.id && e.status === 'posted')
      .sort((a, b) => {
        if (a.type === 'opening') return -1;
        if (b.type === 'opening') return 1;
        const d = a.transactionDate.localeCompare(b.transactionDate);
        if (d !== 0) return d;
        return a.postingDate.localeCompare(b.postingDate);
      });
  }, [db.ledgerEntries, currentCustomer.id]);

  const pendingPayments = useMemo(
    () => db.payments.filter((p) => p.customerId === currentCustomer.id && p.status === 'pending'),
    [db.payments, currentCustomer.id]
  );

  const dateRange = useMemo(() => {
    const today = new Date();
    if (period === 'weekly') {
      const start = new Date();
      start.setDate(today.getDate() - 7);
      return { from: start.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10), label: 'Last 7 Days' };
    }
    if (period === 'monthly') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: start.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10), label: 'This Month' };
    }
    if (period === 'custom') {
      return { from: fromDate, to: toDate, label: `${fromDate || 'Start'} to ${toDate || 'Today'}` };
    }
    return { from: '', to: '', label: 'All Time' };
  }, [period, fromDate, toDate]);

  const filteredEntries = useMemo(() => {
    const q = refQuery.trim().toLowerCase();
    return allPosted.filter((e) => {
      if (dateRange.from && e.transactionDate < dateRange.from) return false;
      if (dateRange.to && e.transactionDate > dateRange.to) return false;
      if (typeFilter !== 'all' && e.referenceType !== typeFilter) return false;
      if (q && !`${e.referenceNumber} ${e.description} ${e.reason || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allPosted, dateRange, typeFilter, refQuery]);

  // Summary based on PDF §5.1 formula: Closing = Opening + Debits - Credits
  const openingBalance = allPosted
    .filter((e) => e.type === 'opening' || (dateRange.from && e.transactionDate < dateRange.from))
    .reduce((acc, e) => (e.type === 'opening' ? e.debit - e.credit : acc + e.debit - e.credit), 0);

  const periodMovements = allPosted.filter((e) => {
    if (e.type === 'opening') return false;
    if (dateRange.from && e.transactionDate < dateRange.from) return false;
    if (dateRange.to && e.transactionDate > dateRange.to) return false;
    return true;
  });

  const totalDebits = periodMovements
    .filter((e) => e.referenceType === 'INV')
    .reduce((acc, e) => acc + e.debit, 0);
  const totalCredits = periodMovements
    .filter((e) => e.referenceType === 'REC')
    .reduce((acc, e) => acc + e.credit, 0);
  const netAdjustments = periodMovements
    .filter((e) => e.referenceType === 'ADJ' || e.referenceType === 'REV')
    .reduce((acc, e) => acc + e.debit - e.credit, 0);
  const closingBalance = openingBalance + totalDebits - totalCredits + netAdjustments;

  const handleDownloadPdf = () => {
    downloadLedgerPDF({
      settings: db.settings,
      customer: currentCustomer,
      entries: filteredEntries,
      periodLabel: dateRange.label,
      openingBalance,
      totalDebit: totalDebits + Math.max(0, netAdjustments),
      totalCredit: totalCredits + Math.max(0, -netAdjustments),
      closingBalance,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.myLedger}</h1>
          <p className="text-sm text-slate-500">
            Account Statement for <strong>{currentCustomer.shopName}</strong> ({currentCustomer.customerCode})
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-900"
          >
            <Download className="h-3.5 w-3.5" /> {t.portal.downloadPdf}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> {t.portal.print}
          </button>
        </div>
      </div>

      {/* Summary Strip (PDF §5.1) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: t.portal.openingBalance, value: openingBalance, cls: 'text-slate-900' },
          { label: t.portal.totalDebits, value: totalDebits, cls: 'text-rose-700' },
          { label: t.portal.totalCredits, value: totalCredits, cls: 'text-emerald-700' },
          { label: t.portal.adjustments, value: netAdjustments, cls: 'text-amber-700' },
          { label: t.portal.closingBalance, value: closingBalance, cls: 'text-brand-900', highlight: true },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-3.5 sm:p-4 ${
              card.highlight ? 'bg-brand-50 border-brand-200 col-span-2 lg:col-span-1' : 'bg-white border-slate-200'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{card.label}</p>
            <p className={`mt-1.5 text-lg font-extrabold tabular-nums ${card.cls}`}>{formatINR(card.value)}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-3.5 shadow-xs flex flex-col sm:flex-row sm:flex-wrap gap-2.5 items-stretch sm:items-center no-print">
        <div className="flex overflow-x-auto rounded-xl bg-slate-100 p-1 gap-1">
          {(['all', 'weekly', 'monthly', 'custom'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                period === p ? 'bg-white text-brand-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {p === 'all' ? t.common.allTime : p === 'weekly' ? t.common.weekly : p === 'monthly' ? t.common.monthly : t.common.custom}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="flex-1 sm:flex-none rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <span>to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="flex-1 sm:flex-none rounded-lg border border-slate-200 px-2.5 py-1.5" />
          </div>
        )}

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Types</option>
          <option value="INV">Invoices (INV-)</option>
          <option value="REC">Receipts (REC-)</option>
          <option value="ADJ">Adjustments (ADJ-)</option>
          <option value="REV">Reversals (REV-)</option>
        </select>

        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={refQuery}
            onChange={(e) => setRefQuery(e.target.value)}
            placeholder="Filter by INV-, REC-, desc..."
            className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Pending / Unverified Payments Kept SEPARATE (PDF §5.2) */}
      {pendingPayments.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
            <Clock className="h-4 w-4 text-amber-700" />
            Unverified / Pending Verification Items (NOT deducted from confirmed balance)
          </div>
          <div className="divide-y divide-amber-200/70">
            {pendingPayments.map((p) => (
              <div key={p.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-amber-950">{formatDate(p.date)}</span>
                  <span className="mx-2 text-amber-500">•</span>
                  <span className="font-mono">{p.reference || p.paymentNumber}</span>
                  <span className="ml-2 text-amber-800">{p.purpose}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-amber-900 tabular-nums">{formatINR(p.amount)}</span>
                  <Badge className="bg-amber-100 text-amber-900 border-amber-300">Pending Verification</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Ledger Table */}
      <div className="hidden md:block rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs print-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-brand-900 text-white text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Reference</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-right">Debit (₹)</th>
                <th className="px-4 py-3 text-right">Credit (₹)</th>
                <th className="px-4 py-3 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredEntries.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-800">{formatShortDate(e.transactionDate)}</div>
                    <div className="text-[10px] text-slate-400">Posted: {formatShortDate(e.postingDate)}</div>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-brand-800 whitespace-nowrap">{e.referenceNumber}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{e.description}</p>
                    {e.reason && <p className="text-[11px] text-slate-500 mt-0.5 italic">Reason: {e.reason}</p>}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-rose-700 tabular-nums whitespace-nowrap">
                    {e.debit > 0 ? formatINR(e.debit) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                    {e.credit > 0 ? formatINR(e.credit) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatINR(e.runningBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card Layout (PDF p.12) */}
      <div className="md:hidden space-y-2.5">
        {filteredEntries.map((e) => (
          <div key={e.id} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-bold text-brand-800">{e.referenceNumber}</span>
              <span className="text-slate-500">{formatShortDate(e.transactionDate)}</span>
            </div>
            <p className="text-xs font-medium text-slate-800">{e.description}</p>
            <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
              <span className={e.debit > 0 ? 'font-bold text-rose-700' : 'font-bold text-emerald-700'}>
                {e.debit > 0 ? `Debit: ${formatINR(e.debit)}` : e.credit > 0 ? `Credit: ${formatINR(e.credit)}` : 'Opening'}
              </span>
              <span className="font-extrabold text-slate-900 tabular-nums">Bal: {formatINR(e.runningBalance)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 no-print">
        <p>Formula: <strong>Closing Balance = Opening Balance + Debits − Credits</strong></p>
        <Link
          to="/portal/support"
          className="inline-flex items-center gap-1.5 font-bold text-brand-700 hover:underline"
        >
          <LifeBuoy className="h-3.5 w-3.5" /> {t.portal.disputeCta}
        </Link>
      </div>
    </div>
  );
};
