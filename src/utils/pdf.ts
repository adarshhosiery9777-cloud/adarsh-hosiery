import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BusinessSettings, Customer, LedgerEntry, PaymentRecord, Receipt } from '../types';
import { formatDate, formatShortDate, getPaymentModeLabel } from './format';

function pdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

export function downloadReceiptPDF(receipt: Receipt) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const biz = receipt.businessSnapshot;
  const cust = receipt.customerSnapshot;

  // Header band
  doc.setFillColor(15, 40, 76);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(biz.brandName.toUpperCase(), 14, 16);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(biz.tagline || 'Wholesale Hosiery & Innerwear', 14, 22);
  doc.text(`${biz.address}  |  Ph: ${biz.phone}`, 14, 28);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('PAYMENT RECEIPT', 196, 16, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`No: ${receipt.receiptNumber}`, 196, 22, { align: 'right' });
  doc.text(`Date: ${formatDate(receipt.date)}`, 196, 28, { align: 'right' });

  // Reversed watermark banner if reversed
  if (receipt.status === 'reversed') {
    doc.setFillColor(254, 226, 226);
    doc.rect(14, 40, 182, 10, 'F');
    doc.setTextColor(153, 27, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`REVERSED RECEIPT — ${receipt.reversedReason || 'See linked reversal entry in ledger'}`, 105, 46.5, {
      align: 'center',
    });
  }

  const startY = receipt.status === 'reversed' ? 56 : 44;

  // Meta cards
  doc.setTextColor(15, 23, 42);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, startY, 92, 34, 2, 2);
  doc.roundedRect(110, startY, 86, 34, 2, 2);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.text('RECEIVED FROM (CUSTOMER)', 18, startY + 7);
  doc.text('BUSINESS / TAX DETAILS', 114, startY + 7);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(cust.shopName, 18, startY + 14);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Customer ID: ${cust.customerCode}`, 18, startY + 20);
  doc.text(`Contact: ${cust.ownerName} (${cust.phone})`, 18, startY + 25);
  if (cust.gstin) doc.text(`GSTIN: ${cust.gstin}`, 18, startY + 30);

  doc.text(`GSTIN: ${biz.gstin || 'Not Provided'}`, 114, startY + 14);
  doc.text(`WhatsApp: ${biz.whatsapp}`, 114, startY + 20);
  doc.text(`Email: ${biz.email}`, 114, startY + 25);
  doc.text(`Status: ${receipt.status === 'reversed' ? 'REVERSED' : 'VERIFIED & POSTED'}`, 114, startY + 30);

  // Payment details table
  autoTable(doc, {
    startY: startY + 42,
    theme: 'grid',
    headStyles: { fillColor: [27, 69, 124], textColor: 255, fontSize: 9.5 },
    styles: { fontSize: 9.5, cellPadding: 4, textColor: [15, 23, 42] },
    head: [['Field', 'Details']],
    body: [
      ['Payment Date', formatDate(receipt.date)],
      ['Amount Received', pdfINR(receipt.amount)],
      ['Amount in Words', receipt.amountInWords],
      ['Payment Mode', getPaymentModeLabel(receipt.mode)],
      ['Transaction Reference', receipt.reference || '—'],
      ['Purpose / Allocation', receipt.purpose || 'Against Account Balance'],
    ],
  });

  const afterPayY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 100;

  // Account summary box
  autoTable(doc, {
    startY: afterPayY + 8,
    theme: 'grid',
    headStyles: { fillColor: [15, 40, 76], textColor: 255, fontSize: 9.5 },
    styles: { fontSize: 10, cellPadding: 4, halign: 'right' },
    columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
    head: [['Account Balance Summary', 'Amount']],
    body: [
      ['Previous Outstanding Balance', pdfINR(receipt.previousBalance)],
      ['Less: Payment Received (Verified)', `- ${pdfINR(receipt.amount)}`],
      ['Remaining Balance After Posting', pdfINR(receipt.remainingBalance)],
    ],
  });

  const afterSumY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? afterPayY + 40;

  // Signatory & Staff/Admin Attribution
  const formatRoleLabel = (r?: string) => {
    if (!r) return '';
    if (r === 'accounts') return 'Accounts Staff';
    if (r === 'orders') return 'Order Staff';
    return r.charAt(0).toUpperCase() + r.slice(1);
  };

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Issued & Verified By:', 14, afterSumY + 18);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  const issuerLine = receipt.issuedByRole
    ? `${receipt.issuedBy} (${formatRoleLabel(receipt.issuedByRole)})`
    : receipt.issuedBy;
  doc.text(issuerLine, 14, afterSumY + 24);

  if (receipt.lastEditedBy) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    const editLine = `Last Updated By: ${receipt.lastEditedBy}${
      receipt.lastEditedByRole ? ` (${formatRoleLabel(receipt.lastEditedByRole)})` : ''
    }${receipt.originalAmount !== undefined ? ` | Orig: ${pdfINR(receipt.originalAmount)}` : ''}`;
    doc.text(editLine, 14, afterSumY + 30);
    if (receipt.editReason) {
      doc.text(`Reason: ${receipt.editReason}`, 14, afterSumY + 35, { maxWidth: 115 });
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`For ${biz.brandName}`, 196, afterSumY + 14, { align: 'right' });
  doc.line(136, afterSumY + 26, 196, afterSumY + 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(receipt.issuedBy, 196, afterSumY + 31, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(biz.authorizedSignatory || 'Authorized Signatory', 196, afterSumY + 35.5, { align: 'right' });

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 272, 196, 272);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(biz.receiptFooter || 'This is a computer-generated receipt issued from verified ledger records.', 105, 278, {
    align: 'center',
  });
  doc.text(`Generated on ${new Date().toLocaleString('en-IN')}`, 105, 283, { align: 'center' });

  doc.save(`${receipt.receiptNumber}_${cust.customerCode}.pdf`);
}

export function downloadLedgerPDF(params: {
  settings: BusinessSettings;
  customer: Customer;
  entries: LedgerEntry[];
  periodLabel: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}) {
  const { settings, customer, entries, periodLabel, openingBalance, totalDebit, totalCredit, closingBalance } = params;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  doc.setFillColor(15, 40, 76);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(`${settings.brandName.toUpperCase()} — ACCOUNT STATEMENT`, 14, 14);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  const fullPhones = settings.altPhone ? `${settings.phone} / ${settings.altPhone}` : settings.phone;
  doc.text(`${settings.address}, ${settings.cityState}`, 14, 20);
  doc.text(`Ph: ${fullPhones}  |  GSTIN: ${settings.gstin}`, 14, 25.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Customer: ${customer.shopName} (${customer.customerCode})`, 14, 39);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Contact: ${customer.ownerName} | ${customer.phone}`, 14, 45);
  doc.text(`Period: ${periodLabel}`, 196, 39, { align: 'right' });
  doc.text(`Generated: ${formatDate(new Date().toISOString())}`, 196, 45, { align: 'right' });

  // Summary strip
  autoTable(doc, {
    startY: 50,
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontSize: 8.5, halign: 'right' },
    styles: { fontSize: 9.5, halign: 'right', fontStyle: 'bold', cellPadding: 3 },
    head: [['Opening Balance', 'Total Debits (Sales/Adj)', 'Total Credits (Verified)', 'Closing Balance']],
    body: [[pdfINR(openingBalance), pdfINR(totalDebit), pdfINR(totalCredit), pdfINR(closingBalance)]],
  });

  const tableStart = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 68) + 6;

  autoTable(doc, {
    startY: tableStart,
    theme: 'striped',
    headStyles: { fillColor: [27, 69, 124], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.2, cellPadding: 2.8, textColor: [15, 23, 42] },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    head: [['Date', 'Ref #', 'Description', 'Debit', 'Credit', 'Balance']],
    body: entries.map((e) => [
      formatShortDate(e.transactionDate),
      e.referenceNumber,
      e.description + (e.reason ? ` (${e.reason})` : ''),
      e.debit > 0 ? pdfINR(e.debit) : '—',
      e.credit > 0 ? pdfINR(e.credit) : '—',
      pdfINR(e.runningBalance),
    ]),
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Formula: Closing Balance = Opening Balance + Debits - Credits. Pending payments are excluded until verified.', 14, 287);

  doc.save(`Ledger_${customer.customerCode}_${periodLabel.replace(/\s+/g, '_')}.pdf`);
}

export function downloadPaymentHistoryPDF(params: {
  settings: BusinessSettings;
  customer: Customer;
  payments: PaymentRecord[];
  periodLabel: string;
}) {
  const { settings, customer, payments, periodLabel } = params;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  doc.setFillColor(15, 40, 76);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`${settings.brandName.toUpperCase()} — PAYMENT HISTORY`, 14, 13);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Customer: ${customer.shopName} (${customer.customerCode})  |  Period: ${periodLabel}`, 14, 21);

  const verifiedTotal = payments
    .filter((p) => p.status === 'verified')
    .reduce((acc, p) => acc + p.amount, 0);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Verified Payments: ${pdfINR(verifiedTotal)}`, 14, 38);

  autoTable(doc, {
    startY: 44,
    theme: 'striped',
    headStyles: { fillColor: [27, 69, 124], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    head: [['Date', 'Mode', 'Reference', 'Receipt #', 'Amount', 'Status']],
    body: payments.map((p) => [
      formatShortDate(p.date),
      getPaymentModeLabel(p.mode),
      p.reference || '—',
      p.receiptNumber || '—',
      pdfINR(p.amount),
      p.status.toUpperCase(),
    ]),
  });

  doc.save(`Payments_${customer.customerCode}.pdf`);
}

export function downloadReportPDF(params: {
  settings: BusinessSettings;
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: params.headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFillColor(15, 40, 76);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${params.settings.brandName.toUpperCase()} — ${params.title}`, 14, 12);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${params.subtitle}  |  Generated: ${new Date().toLocaleString('en-IN')}`, 14, 19);

  autoTable(doc, {
    startY: 32,
    theme: 'striped',
    headStyles: { fillColor: [27, 69, 124], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.8 },
    head: [params.headers],
    body: params.rows.map((r) => r.map(String)),
  });

  doc.save(`${params.title.replace(/\s+/g, '_')}.pdf`);
}
