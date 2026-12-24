import React, { useState } from 'react';
import { Shield, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatINR } from '../../utils/format';

export const PortalProfile: React.FC = () => {
  const { currentCustomer, updateMyProfile, t } = useApp();
  const [ownerName, setOwnerName] = useState(currentCustomer?.ownerName || '');
  const [phone, setPhone] = useState(currentCustomer?.phone || '');
  const [whatsapp, setWhatsapp] = useState(currentCustomer?.whatsapp || '');
  const [email, setEmail] = useState(currentCustomer?.email || '');
  const [billingAddress, setBillingAddress] = useState(currentCustomer?.billingAddress || '');
  const [shippingAddress, setShippingAddress] = useState(currentCustomer?.shippingAddress || '');
  const [gstin, setGstin] = useState(currentCustomer?.gstin || '');

  if (!currentCustomer) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateMyProfile({ ownerName, phone, whatsapp, email, billingAddress, shippingAddress, gstin });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{t.nav.myProfile}</h1>
        <p className="text-sm text-slate-500">
          Update permitted contact details. Financial fields (Customer ID, Ledger Balance) are locked and managed by Admin.
        </p>
      </div>

      {/* Read-only account summary */}
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5 grid sm:grid-cols-3 gap-4 text-sm">
        <div>
          <p className="text-[11px] font-bold uppercase text-brand-700">Customer ID (Locked)</p>
          <p className="font-extrabold text-brand-900 mt-0.5">{currentCustomer.customerCode}</p>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase text-brand-700">Shop Name (Verified)</p>
          <p className="font-bold text-slate-900 mt-0.5">{currentCustomer.shopName}</p>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase text-brand-700">Current Balance Due</p>
          <p className="font-bold text-slate-900 mt-0.5 tabular-nums">
            {formatINR(currentCustomer.currentBalance)}
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-xs text-slate-500 pb-2 border-b border-slate-100">
          <Shield className="h-4 w-4 text-emerald-600" />
          To change your Shop Name or request account corrections, raise a ticket in Help &amp; Support.
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Contact Person Name</label>
            <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Contact Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">WhatsApp Number</label>
            <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Billing Address</label>
          <textarea rows={2} value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Shipping / Delivery Address</label>
          <textarea rows={2} value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">GSTIN</label>
          <input value={gstin} onChange={(e) => setGstin(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase" />
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900"
        >
          <Save className="h-4 w-4" /> Save Contact Details
        </button>
      </form>
    </div>
  );
};
