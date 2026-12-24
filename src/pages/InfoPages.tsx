import React from 'react';
import { Phone, Mail, MapPin, MessageCircle, ShieldCheck, Building2, Clock, FileCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildWhatsAppLink } from '../utils/format';

export const AboutPage: React.FC = () => {
  const { db, lang } = useApp();
  const s = db.settings;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 space-y-10">
      <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-brand-900 to-brand-700 text-white p-6 sm:p-12">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">About {s.brandName}</p>
        <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
          {lang === 'hi' ? s.taglineHi : s.taglineEn}
        </h1>
        <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
          {s.brandName} serves retail garments and hosiery counters with reliable bulk supply, transparent billing,
          structured MOQ slab pricing, and verified digital account statements. Replace this overview anytime from
          Admin Panel → Business Settings.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {[
          { icon: Building2, title: 'Direct Wholesale Focus', desc: 'Curated fast-moving vests, briefs, trunks, socks, thermals, T-shirts and kids wear.' },
          { icon: FileCheck, title: 'Transparent Accounting', desc: 'Every posted invoice, verified payment, and adjustment reflects automatically in your customer ledger.' },
          { icon: Clock, title: 'Reliable Dispatch', desc: 'Pickup, local market delivery, and courier/transport booking with live order tracking.' },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="h-11 w-11 rounded-xl bg-brand-50 text-brand-800 flex items-center justify-center mb-3">
              <item.icon className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-slate-900">{item.title}</h3>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { db } = useApp();
  const s = db.settings;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Contact Wholesale Desk</h1>
      <p className="text-sm text-slate-500 mt-1">
        Reach {s.brandName} for bulk inquiries, transport dispatch, or customer portal access.
      </p>

      <div className="mt-8 grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5 shadow-xs">
          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-accent-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase text-slate-400">Shop Address</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">{s.address}, {s.cityState}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-accent-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase text-slate-400">Phone</p>
              <a href={`tel:${s.phone}`} className="text-sm font-bold text-brand-800 mt-0.5 block">{s.phone}</a>
              {s.altPhone && (
                <a href={`tel:${s.altPhone}`} className="text-sm font-bold text-brand-800 mt-0.5 block">{s.altPhone}</a>
              )}
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-accent-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase text-slate-400">Email</p>
              <a href={`mailto:${s.email}`} className="text-sm font-bold text-brand-800 mt-0.5 block">{s.email}</a>
            </div>
          </div>
          {s.gstin && (
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">GSTIN</p>
                <p className="text-sm font-mono font-semibold text-slate-800 mt-0.5">{s.gstin}</p>
              </div>
            </div>
          )}
          <a
            href={buildWhatsAppLink(s.whatsapp, `Hello ${s.brandName}, I would like to enquire about wholesale pricing.`)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition"
          >
            <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
          </a>
        </div>

        <div className="rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 space-y-4 shadow-xs">
          <h2 className="text-lg font-extrabold text-slate-900">Bank &amp; UPI Details for Payments</h2>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-2">
            <div className="flex flex-wrap justify-between gap-1"><span className="text-slate-500">UPI ID</span><span className="font-mono font-bold text-slate-900 break-all">{s.upiId}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Bank</span><span className="font-semibold text-slate-900">{s.bankName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Account Name</span><span className="font-semibold text-slate-900">{s.bankAccountName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Account No.</span><span className="font-mono font-semibold text-slate-900">{s.bankAccountNumber}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">IFSC Code</span><span className="font-mono font-semibold text-slate-900">{s.bankIfsc}</span></div>
          </div>
          <p className="text-xs text-slate-500">
            After payment, keep your UTR/reference handy. Receipts are generated inside your Customer Portal only once
            our Accounts team verifies the transaction.
          </p>
        </div>
      </div>
    </div>
  );
};

export const PoliciesPage: React.FC = () => {
  const { db } = useApp();
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Privacy Policy &amp; Wholesale Terms</h1>
      <div className="rounded-3xl border border-slate-200 bg-white p-7 space-y-5 text-sm text-slate-700 leading-relaxed shadow-xs">
        <section>
          <h2 className="text-base font-extrabold text-slate-900">1. Customer Data Privacy</h2>
          <p className="mt-1">
            {db.settings.brandName} collects shop name, owner name, phone/WhatsApp, email, billing/shipping address, and
            optional GSTIN strictly to process wholesale orders, maintain accurate customer ledgers, and issue verified
            payment receipts. Each customer’s records are isolated behind server-side authentication rules.
          </p>
        </section>
        <section>
          <h2 className="text-base font-extrabold text-slate-900">2. Payments, Verification &amp; Receipts</h2>
          <p className="mt-1">
            Submitted UPI or bank transfer references remain marked as <strong>Pending Verification</strong> until
            confirmed by authorized accounts staff. Official sequential receipts (<code>REC-XXXX</code>) are generated
            exclusively from verified payment records. Reversals or refunds preserve the original receipt history with a
            linked adjustment entry.
          </p>
        </section>
        <section>
          <h2 className="text-base font-extrabold text-slate-900">3. Wholesale Ordering &amp; Returns</h2>
          <p className="mt-1">{db.settings.policiesNote}</p>
        </section>
      </div>
    </div>
  );
};
