import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppUser, StaffPermission } from '../types';

export function getDefaultStaffRoute(user: AppUser | null): string {
  if (!user) return '/admin-login';
  if (user.role === 'owner' || user.role === 'admin') return '/admin';
  if (user.role === 'accounts') return '/admin';
  if (user.role === 'orders') return '/admin';
  return '/portal';
}

export function getRoleDisplayLabel(role?: string): string {
  switch (role) {
    case 'owner':
      return 'Owner (Full Access)';
    case 'admin':
      return 'Admin';
    case 'accounts':
      return 'Accounts Staff (Accountant)';
    case 'orders':
      return 'Order Staff';
    default:
      return role || 'Staff';
  }
}

interface RoleGuardProps {
  perms: StaffPermission[];
  sectionName: string;
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ perms, sectionName, children }) => {
  const { user, can } = useApp();
  const allowed = user?.role === 'owner' || perms.some((p) => can(p));

  if (!allowed) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4">
        <div className="rounded-3xl border border-rose-200 bg-white p-8 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">Access Restricted</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account role (<strong>{getRoleDisplayLabel(user?.role)}</strong>) does not have permission to open{' '}
            <strong>{sectionName}</strong>.
          </p>
          <p className="text-xs text-slate-500">
            Only authorized roles assigned by the Owner can view or manage this section.
          </p>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to My Workspace
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
