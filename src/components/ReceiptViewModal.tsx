import React from 'react';
import { Download, Printer, ShieldCheck, AlertTriangle, X } from 'lucide-react';
import type { Receipt } from '../types';
import { formatDate, formatINR, getPaymentModeLabel } from '../utils/format';
import { downloadReceiptPDF } from '../utils/pdf';

interface Props {
  receipt: Receipt | null;
  onClose: () => void;
}

export const ReceiptViewModal: React.FC<Props> = ({ receipt, onClose }) => {
  if (!receipt) return null;
  const biz = receipt.businessSnapshot;
  const cust = receipt.customerSnapshot;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-6 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl max-h-[94dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 print-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 sm:px-5 py-2.5 sm:py-3 no-print">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 min-w-0">
            {receipt.status === 'reversed' ? (
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            )}
            <span className="truncate">Receipt {receipt.receiptNumber}</span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => downloadReceiptPDF(receipt)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 transition"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-8 bg-white pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {/* Brand header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-brand-800 pb-4 sm:pb-5">
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold text-brand-900 tracking-tight break-words">{biz.brandName.toUpperCase()}</h2>
              <p className="text-xs font-medium text-slate-600 mt-0.5">{biz.tagline}</p>
              <p className="text-xs text-slate-500 mt-1">{biz.address}</p>
              <p className="text-xs text-slate-500">
                Ph: {biz.phone} • WhatsApp: {biz.whatsapp}
              </p>
              {biz.gstin && <p className="text-xs font-semibold text-slate-700 mt-0.5">GSTIN: {biz.gstin}</p>}
            </div>
            <div className="sm:text-right shrink-0">
              <span className="inline-block rounded-lg bg-brand-800 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                Payment Receipt
              </span>
              <p className="mt-2 text-lg font-extrabold text-slate-900 tabular-nums">{receipt.receiptNumber}</p>
              <p className="text-xs text-slate-500">Date: {formatDate(receipt.date)}</p>
            </div>
          </div>

          {receipt.status === 'reversed' && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
              REVERSED RECEIPT — Original record preserved for audit. Reason: {receipt.reversedReason}
            </div>
          )}

          {receipt.lastEditedAt && receipt.status !== 'reversed' && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <strong>Manually Updated</strong> by <span className="font-bold">{receipt.lastEditedBy}</span>
              {receipt.lastEditedByRole && (
                <span className="uppercase text-[10px] font-bold ml-1 text-amber-700">({receipt.lastEditedByRole})</span>
              )}
              {receipt.originalAmount !== undefined && (
                <> • Original: {formatINR(receipt.originalAmount, true)}</>
              )}
              {receipt.editReason && <> — Reason: {receipt.editReason}</>}
            </div>
          )}

          {/* Customer Details */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Received From</p>
              <p className="font-bold text-slate-900 mt-0.5">{cust.shopName}</p>
              <p className="text-xs text-slate-600">
                {cust.ownerName} • {cust.phone}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{cust.address}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Customer ID</p>
              <p className="font-bold text-brand-800 mt-0.5 tabular-nums">{cust.customerCode}</p>
              {cust.gstin && <p className="text-xs text-slate-600 mt-0.5">GSTIN: {cust.gstin}</p>}
              <p className="text-xs text-emerald-700 font-semibold mt-1">
                {receipt.status === 'reversed' ? 'Status: Reversed' : 'Status: Verified & Posted'}
              </p>
            </div>
          </div>

          {/* Payment Details */}
          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                <tr>
                  <td className="bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 font-semibold text-slate-600 w-28 sm:w-44">Amount Received</td>
                  <td className="px-3 sm:px-4 py-2 sm:py-2.5 text-base sm:text-lg font-extrabold text-emerald-700 tabular-nums">{formatINR(receipt.amount, true)}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 font-semibold text-slate-600">Amount in Words</td>
                  <td className="px-3 sm:px-4 py-2 sm:py-2.5 font-medium text-slate-800 break-words">{receipt.amountInWords}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 font-semibold text-slate-600">Payment Mode</td>
                  <td className="px-3 sm:px-4 py-2 sm:py-2.5 text-slate-800">{getPaymentModeLabel(receipt.mode)}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 font-semibold text-slate-600">Transaction Ref</td>
                  <td className="px-3 sm:px-4 py-2 sm:py-2.5 font-mono text-xs text-slate-800 break-all">{receipt.reference || '—'}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 px-3 sm:px-4 py-2 sm:py-2.5 font-semibold text-slate-600">Purpose</td>
                  <td className="px-3 sm:px-4 py-2 sm:py-2.5 text-slate-800 break-words">{receipt.purpose || 'Against account balance'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Account Summary */}
          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50/50 p-3.5 sm:p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-800 mb-2">Account Summary</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-left">
              <div className="flex sm:block items-center justify-between">
                <p className="text-[11px] text-slate-500">Previous Balance</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">{formatINR(receipt.previousBalance)}</p>
              </div>
              <div className="flex sm:block items-center justify-between">
                <p className="text-[11px] text-slate-500">Payment Received</p>
                <p className="text-sm font-bold text-emerald-700 tabular-nums">− {formatINR(receipt.amount)}</p>
              </div>
              <div className="flex sm:block items-center justify-between pt-2 sm:pt-0 border-t sm:border-t-0 border-brand-200/70">
                <p className="text-[11px] font-semibold sm:font-normal text-brand-800 sm:text-slate-500">Remaining Balance</p>
                <p className="text-sm font-extrabold text-brand-900 tabular-nums">{formatINR(receipt.remainingBalance)}</p>
              </div>
            </div>
          </div>

          {/* Signatory */}
          <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5 sm:gap-4 text-xs text-slate-600">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Issued &amp; Verified By</p>
              <p className="text-sm font-bold text-slate-900">{receipt.issuedBy}</p>
              {receipt.issuedByRole && (
                <span className="inline-block rounded bg-brand-50 border border-brand-200 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-800">
                  {receipt.issuedByRole === 'accounts'
                    ? 'Accounts Staff'
                    : receipt.issuedByRole === 'orders'
                    ? 'Order Staff'
                    : receipt.issuedByRole}
                </span>
              )}
              {receipt.lastEditedBy && (
                <p className="text-[11px] text-amber-800 pt-1">
                  Updated by: <strong>{receipt.lastEditedBy}</strong>
                  {receipt.lastEditedByRole ? ` (${receipt.lastEditedByRole.toUpperCase()})` : ''}
                </p>
              )}
            </div>
            <div className="text-left sm:text-right sm:shrink-0">
              <p className="text-slate-500">For {biz.brandName}</p>
              {biz.stampUrl ? (
                <img src={biz.stampUrl} alt="Authorized Stamp" className="h-12 sm:ml-auto mt-1 object-contain" />
              ) : (
                <div className="h-8 border-b border-slate-400 w-44 sm:w-48 sm:ml-auto mt-2" />
              )}
              <p className="font-bold text-slate-900 mt-1">{receipt.issuedBy}</p>
              <p className="text-[10px] text-slate-500">{biz.authorizedSignatory}</p>
            </div>
          </div>

          <p className="mt-6 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">{biz.receiptFooter}</p>
        </div>
      </div>
    </div>
  );
};
