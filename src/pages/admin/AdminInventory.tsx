import React, { useState } from 'react';
import { AlertTriangle, PackageCheck, Edit3 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';

export const AdminInventory: React.FC = () => {
  const { db, adjustStock } = useApp();
  const [target, setTarget] = useState<{ productId: string; variantId?: string; label: string; current: number } | null>(null);
  const [newQty, setNewQty] = useState(0);
  const [reason, setReason] = useState('Stock inward / physical count update');

  const lowStockCount = db.products.filter((p) => p.stock <= 25).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Inventory / Stock Management</h1>
          <p className="text-sm text-slate-500">Update stock per product or variant with a traceable audit trail.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 self-start">
          <AlertTriangle className="h-4 w-4 text-amber-700" /> {lowStockCount} low-stock SKU(s) (≤ 25 units)
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3 text-left">SKU / Product</th>
                <th className="px-4 py-3 text-left">Variant / Pack</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-center">Health</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.products.flatMap((p) =>
                p.variants.length > 0
                  ? p.variants.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{p.nameEn}</p>
                          <p className="font-mono text-[11px] text-slate-400">{p.sku}-{v.skuSuffix}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{v.label}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">{v.stock} {p.unit}</td>
                        <td className="px-4 py-3 text-center">
                          <Badge className={v.stock === 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : v.stock <= 20 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}>
                            {v.stock === 0 ? 'Out of Stock' : v.stock <= 20 ? 'Low' : 'Healthy'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setTarget({ productId: p.id, variantId: v.id, label: `${p.nameEn} (${v.label})`, current: v.stock });
                              setNewQty(v.stock);
                              setReason('Stock inward / physical count update');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-brand-800 hover:bg-brand-50"
                          >
                            <Edit3 className="h-3 w-3" /> Update
                          </button>
                        </td>
                      </tr>
                    ))
                  : [
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{p.nameEn}</p>
                          <p className="font-mono text-[11px] text-slate-400">{p.sku}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-400">Default</td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-900 tabular-nums">{p.stock} {p.unit}</td>
                        <td className="px-4 py-3 text-center">
                          <Badge className={p.stock <= 20 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}>
                            <PackageCheck className="h-3 w-3" /> {p.stock <= 20 ? 'Low' : 'Healthy'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setTarget({ productId: p.id, label: p.nameEn, current: p.stock });
                              setNewQty(p.stock);
                              setReason('Stock inward / physical count update');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-brand-800 hover:bg-brand-50"
                          >
                            <Edit3 className="h-3 w-3" /> Update
                          </button>
                        </td>
                      </tr>,
                    ]
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title="Update Stock Level">
        {target && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              adjustStock(target.productId, target.variantId, newQty, reason);
              setTarget(null);
            }}
            className="space-y-4"
          >
            <p className="text-xs font-bold text-slate-700">{target.label}</p>
            <p className="text-xs text-slate-500">Previous Stock: <strong>{target.current}</strong></p>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">New Stock Quantity</label>
              <input type="number" min={0} required value={newQty} onChange={(e) => setNewQty(Number(e.target.value))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Reason (Logged in Audit Trail) *</label>
              <input required value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white">
              Save Stock Update
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
