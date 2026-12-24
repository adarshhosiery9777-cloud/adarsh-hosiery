import type { PriceSlab, Product, ProductVariant } from '../types';

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// Convert number to Indian English words (Lakh / Crore system)
export function amountToIndianWords(num: number): string {
  const n = Math.round(Math.abs(num));
  if (n === 0) return 'Rupees Zero Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number) => {
    if (x < 20) return ones[x];
    return `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`;
  };

  const threeDigits = (x: number) => {
    const h = Math.floor(x / 100);
    const rest = x % 100;
    if (h > 0 && rest > 0) return `${ones[h]} Hundred ${twoDigits(rest)}`;
    if (h > 0) return `${ones[h]} Hundred`;
    return twoDigits(rest);
  };

  let rem = n;
  const parts: string[] = [];

  const crore = Math.floor(rem / 10000000);
  if (crore > 0) {
    parts.push(`${threeDigits(crore)} Crore`);
    rem %= 10000000;
  }
  const lakh = Math.floor(rem / 100000);
  if (lakh > 0) {
    parts.push(`${twoDigits(lakh)} Lakh`);
    rem %= 100000;
  }
  const thousand = Math.floor(rem / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigits(thousand)} Thousand`);
    rem %= 1000;
  }
  if (rem > 0) {
    parts.push(threeDigits(rem));
  }

  return `Rupees ${parts.join(' ').trim()} Only`;
}

export function getEffectiveUnitPrice(
  product: Product,
  qty: number,
  variant?: ProductVariant
): { unitPrice: number; appliedSlab?: PriceSlab } {
  const base = variant?.priceOverride ?? product.basePrice;
  if (!product.priceSlabs || product.priceSlabs.length === 0) {
    return { unitPrice: base };
  }
  const sorted = [...product.priceSlabs].sort((a, b) => b.minQty - a.minQty);
  const match = sorted.find(
    (s) => qty >= s.minQty && (s.maxQty == null || qty <= s.maxQty)
  );
  if (!match) return { unitPrice: base };
  const diff = variant?.priceOverride ? variant.priceOverride - product.basePrice : 0;
  return { unitPrice: Math.max(0, match.price + diff), appliedSlab: match };
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const cleaned = phone.replace(/\D/g, '');
  const withCountry = cleaned.length === 10 ? `91${cleaned}` : cleaned;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function getPaymentModeLabel(mode: string): string {
  const map: Record<string, string> = {
    upi: 'UPI',
    bank_transfer: 'Bank Transfer / NEFT / RTGS',
    cash: 'Cash',
    cod: 'Cash on Delivery',
    credit: 'Account Ledger',
    online: 'Online Payment',
  };
  return map[mode] ?? mode;
}

export function getOrderStatusStyle(status: string): string {
  switch (status) {
    case 'pending':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'confirmed':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'dispatched':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'delivered':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'cancelled':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

export function getPaymentStatusStyle(status: string): string {
  switch (status) {
    case 'verified':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'pending':
    case 'submitted_unverified':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'failed':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'reversed':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}
