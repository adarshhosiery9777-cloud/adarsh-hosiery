import React, { useState } from 'react';
import { Save, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { uploadBusinessAsset } from '../../services/firebaseService';

export const AdminSettings: React.FC = () => {
  const { db, updateSettings } = useApp();
  const [form, setForm] = useState(db.settings);

  const handleUpload = async (field: 'logoUrl' | 'stampUrl', file: File) => {
    const url = await uploadBusinessAsset(file, 'branding');
    setForm((prev) => ({ ...prev, [field]: url }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Business Settings &amp; Branding</h1>
          <p className="text-sm text-slate-500">Update your logo, shop address, GSTIN, bank/UPI details, receipt footer &amp; workflow rules anytime.</p>
        </div>
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-900 self-start">
          <Save className="h-4 w-4" /> Save Settings
        </button>
      </div>

      {/* Branding & Uploads */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-brand-800">Shop Identity &amp; Logo</h2>
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-3">
            {form.logoUrl ? (
              <img src={form.logoUrl} alt="Logo" className="h-14 w-14 rounded-xl object-contain border border-slate-200 p-1" />
            ) : (
              <div className="h-14 w-14 rounded-xl bg-brand-800 text-white font-extrabold flex items-center justify-center">AH</div>
            )}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" /> Upload Logo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload('logoUrl', e.target.files[0])} />
            </label>
          </div>

          <div className="flex items-center gap-3">
            {form.stampUrl ? (
              <img src={form.stampUrl} alt="Stamp" className="h-14 w-24 rounded-xl object-contain border border-slate-200 p-1" />
            ) : (
              <div className="h-14 w-24 rounded-xl border border-dashed border-slate-300 text-[10px] text-slate-400 flex items-center justify-center">Stamp Slot</div>
            )}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" /> Upload Stamp / Sign
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload('stampUrl', e.target.files[0])} />
            </label>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Business Name</label>
            <input value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">GSTIN</label>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Tagline (English)</label>
            <input value={form.taglineEn} onChange={(e) => setForm({ ...form, taglineEn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Tagline (Hindi)</label>
            <input value={form.taglineHi} onChange={(e) => setForm({ ...form, taglineHi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Shop Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">City, State &amp; PIN</label>
            <input value={form.cityState} onChange={(e) => setForm({ ...form, cityState: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Primary Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Secondary Phone</label>
            <input value={form.altPhone || ''} onChange={(e) => setForm({ ...form, altPhone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">WhatsApp Number</label>
            <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Authorized Signatory Label</label>
            <input value={form.authorizedSignatory} onChange={(e) => setForm({ ...form, authorizedSignatory: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Receipt Footer Note</label>
          <textarea rows={2} value={form.receiptFooter} onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>

      {/* Bank & UPI */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-brand-800">Bank &amp; UPI Collection Details</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <input placeholder="UPI ID" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="Bank Name" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="Account Holder Name" value={form.bankAccountName} onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="Account Number" value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input placeholder="IFSC Code" value={form.bankIfsc} onChange={(e) => setForm({ ...form, bankIfsc: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase" />
        </div>
      </div>

      {/* Business Rules */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-brand-800">Ordering &amp; Portal Rules</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Customer Registration Mode</label>
            <select
              value={form.registrationMode}
              onChange={(e) => setForm({ ...form, registrationMode: e.target.value as typeof form.registrationMode })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="admin_approval">Admin Approval Required (Recommended)</option>
              <option value="open">Open Self-Registration</option>
              <option value="invite_only">Invitation Only</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Order Confirmation Mode</label>
            <select
              value={form.orderApprovalMode}
              onChange={(e) => setForm({ ...form, orderApprovalMode: e.target.value as typeof form.orderApprovalMode })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="admin_approval">Admin Review Before Confirmation</option>
              <option value="auto_confirm">Auto-Confirm Immediately</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-bold text-slate-700 pt-2">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.enableGst} onChange={(e) => setForm({ ...form, enableGst: e.target.checked })} /> Enable GST on Checkout &amp; Invoices</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.enabledPaymentMethods.upi} onChange={(e) => setForm({ ...form, enabledPaymentMethods: { ...form.enabledPaymentMethods, upi: e.target.checked } })} /> UPI</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.enabledPaymentMethods.bank_transfer} onChange={(e) => setForm({ ...form, enabledPaymentMethods: { ...form.enabledPaymentMethods, bank_transfer: e.target.checked } })} /> Bank Transfer</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.enabledPaymentMethods.cod} onChange={(e) => setForm({ ...form, enabledPaymentMethods: { ...form.enabledPaymentMethods, cod: e.target.checked } })} /> COD</label>
        </div>
      </div>

    </form>
  );
};
