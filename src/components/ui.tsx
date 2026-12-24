import React from 'react';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { cn } from '../utils/format';
import { useApp } from '../context/AppContext';

export const LogoMark: React.FC<{ logoUrl?: string; brandName: string; dark?: boolean; compact?: boolean }> = ({
  logoUrl,
  brandName,
  dark = false,
  compact = false,
}) => {
  if (logoUrl) {
    return (
      <div className="flex items-center gap-2.5">
        <img src={logoUrl} alt={brandName} className="h-9 w-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5" />
        {!compact && (
          <div className="leading-tight">
            <div className={cn('text-base font-extrabold tracking-tight', dark ? 'text-white' : 'text-brand-900')}>
              {brandName.toUpperCase()}
            </div>
            <div className={cn('text-[10px] font-semibold uppercase tracking-[0.16em]', dark ? 'text-brand-200' : 'text-slate-500')}>
              Wholesale Hub
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl font-extrabold text-sm shadow-sm border',
          dark
            ? 'bg-accent-500 text-white border-accent-400/50'
            : 'bg-brand-800 text-white border-brand-900'
        )}
      >
        AH
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={cn('text-[15px] font-extrabold tracking-tight', dark ? 'text-white' : 'text-brand-900')}>
            {brandName.toUpperCase()}
          </div>
          <div className={cn('text-[10px] font-semibold uppercase tracking-[0.15em]', dark ? 'text-slate-300' : 'text-slate-500')}>
            Wholesale &amp; Portal
          </div>
        </div>
      )}
    </div>
  );
};

export const Badge: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize whitespace-nowrap',
      className
    )}
  >
    {children}
  </span>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
}> = ({ label, value, hint, icon, accent = 'blue' }) => {
  const accentMap = {
    blue: 'bg-brand-50 text-brand-700 border-brand-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1.5 sm:mt-2 text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums break-words">{value}</p>
          {hint && <p className="mt-1 text-[11px] sm:text-xs text-slate-500">{hint}</p>}
        </div>
        <div className={cn('flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border', accentMap[accent])}>
          {icon}
        </div>
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-0 sm:p-5 backdrop-blur-[2px] no-print">
      <div
        className={cn(
          'w-full max-h-[92dvh] overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 break-words">{title}</h3>
            {subtitle && <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 break-words">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition shrink-0"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 sm:px-5 py-4 flex-1 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-xs border border-slate-200">
      {icon}
    </div>
    <h4 className="text-base font-bold text-slate-800">{title}</h4>
    {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-lg text-sm font-medium bg-white',
            toast.type === 'success' && 'border-emerald-200 text-emerald-900',
            toast.type === 'error' && 'border-rose-200 text-rose-900',
            toast.type === 'info' && 'border-brand-200 text-brand-900'
          )}
        >
          {toast.type === 'success' && <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600 mt-0.5" />}
          {toast.type === 'error' && <AlertCircle className="h-4.5 w-4.5 shrink-0 text-rose-600 mt-0.5" />}
          {toast.type === 'info' && <Info className="h-4.5 w-4.5 shrink-0 text-brand-600 mt-0.5" />}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button onClick={() => dismissToast(toast.id)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
