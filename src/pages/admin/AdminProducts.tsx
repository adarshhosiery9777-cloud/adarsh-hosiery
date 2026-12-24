import React, { useState } from 'react';
import { Plus, Edit3, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Modal } from '../../components/ui';
import type { Product } from '../../types';
import { formatINR, genId } from '../../utils/format';
import { createProductArt } from '../../data/productArt';
import { uploadBusinessAsset } from '../../services/firebaseService';

export const AdminProducts: React.FC = () => {
  const { db, upsertProduct } = useApp();
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [uploading, setUploading] = useState(false);

  const openNew = () => {
    setEditing({
      id: genId('prod'),
      sku: `AH-${Math.floor(100 + Math.random() * 899)}`,
      nameEn: '',
      nameHi: '',
      categoryId: db.categories[0]?.id || '',
      descriptionEn: '',
      descriptionHi: '',
      images: [createProductArt('vest', '#eef3f9', '#1b457c', 'Adarsh Hosiery')],
      unit: 'Box',
      unitHi: 'बॉक्स',
      moq: 2,
      qtyIncrement: 1,
      stock: 50,
      basePrice: 800,
      gstRate: 5,
      hsnCode: '6109',
      variants: [],
      priceSlabs: [],
      featured: false,
      bestSeller: false,
      active: true,
    });
  };

  const handleImageUpload = async (file: File) => {
    if (!editing) return;
    setUploading(true);
    try {
      const url = await uploadBusinessAsset(file, 'products');
      setEditing({ ...editing, images: [url] });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.id || !editing.nameEn || !editing.sku) return;
    upsertProduct({
      id: editing.id,
      sku: editing.sku,
      nameEn: editing.nameEn,
      nameHi: editing.nameHi || editing.nameEn,
      categoryId: editing.categoryId || db.categories[0]?.id || '',
      descriptionEn: editing.descriptionEn || '',
      descriptionHi: editing.descriptionHi || editing.descriptionEn || '',
      images: editing.images?.length ? editing.images : [createProductArt('vest', '#eef3f9', '#1b457c', editing.nameEn)],
      unit: editing.unit || 'Box',
      unitHi: editing.unitHi || editing.unit || 'Box',
      moq: Number(editing.moq || 1),
      qtyIncrement: Number(editing.qtyIncrement || 1),
      stock: Number(editing.stock || 0),
      basePrice: Number(editing.basePrice || 0),
      mrp: editing.mrp ? Number(editing.mrp) : undefined,
      gstRate: Number(editing.gstRate || 0),
      hsnCode: editing.hsnCode || '',
      variants: editing.variants || [],
      priceSlabs: editing.priceSlabs || [],
      featured: Boolean(editing.featured),
      bestSeller: Boolean(editing.bestSeller),
      active: editing.active !== false,
      createdAt: editing.createdAt,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Product Catalogue</h1>
          <p className="text-sm text-slate-500">Add or edit wholesale products, photos, bilingual names, MOQ, increments &amp; availability.</p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-xs font-bold text-white hover:bg-brand-900 self-start"
        >
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {db.products.map((p) => {
          const cat = db.categories.find((c) => c.id === p.categoryId);
          return (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col">
              <div className="flex gap-3 p-4">
                <img src={p.images[0]} alt={p.nameEn} className="h-20 w-24 rounded-xl object-cover bg-slate-50 border border-slate-100 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-mono text-slate-400">{p.sku} • {cat?.nameEn}</p>
                  <p className="text-sm font-bold text-slate-900 line-clamp-2">{p.nameEn}</p>
                  <p className="text-sm font-extrabold text-brand-900 mt-1 tabular-nums">
                    {formatINR(p.basePrice)} <span className="text-xs font-normal text-slate-500">/{p.unit}</span>
                  </p>
                </div>
              </div>
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs mt-auto">
                <div className="flex items-center gap-2">
                  <Badge className={p.active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-200 text-slate-600 border-slate-300'}>
                    {p.active ? 'Active' : 'Hidden'}
                  </Badge>
                  <span className={p.stock <= 20 ? 'font-bold text-rose-700' : 'text-slate-600'}>
                    Stock: {p.stock}
                  </span>
                </div>
                <button
                  onClick={() => setEditing(p)}
                  className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.createdAt ? 'Edit Product' : 'Add Product'} maxWidth="max-w-3xl">
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center gap-4">
              <img src={editing.images?.[0]} alt="Preview" className="h-20 w-24 rounded-xl object-cover border border-slate-200 bg-slate-50" />
              <div>
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" /> {uploading ? 'Uploading...' : 'Upload Product Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f);
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-400 mt-1">Upload a clear product photo for your wholesale catalogue.</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">SKU *</label>
                <input required value={editing.sku || ''} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700 block mb-1">Category *</label>
                <select value={editing.categoryId || ''} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                  {db.categories.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Product Name (English) *</label>
                <input required value={editing.nameEn || ''} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Product Name (Hindi)</label>
                <input value={editing.nameHi || ''} onChange={(e) => setEditing({ ...editing, nameHi: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Wholesale ₹</label>
                <input required type="number" min={1} value={editing.basePrice ?? 0} onChange={(e) => setEditing({ ...editing, basePrice: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Unit</label>
                <select value={editing.unit || 'Box'} onChange={(e) => setEditing({ ...editing, unit: e.target.value as Product['unit'] })} className="w-full rounded-xl border border-slate-300 px-2 py-2 text-sm bg-white">
                  {['Box', 'Dozen', 'Pack', 'Bundle', 'Piece'].map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">MOQ</label>
                <input type="number" min={1} value={editing.moq ?? 1} onChange={(e) => setEditing({ ...editing, moq: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Step Inc.</label>
                <input type="number" min={1} value={editing.qtyIncrement ?? 1} onChange={(e) => setEditing({ ...editing, qtyIncrement: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Stock</label>
                <input type="number" min={0} value={editing.stock ?? 0} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">GST Rate %</label>
                <input type="number" min={0} max={28} value={editing.gstRate ?? 5} onChange={(e) => setEditing({ ...editing, gstRate: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">HSN Code</label>
                <input value={editing.hsnCode || ''} onChange={(e) => setEditing({ ...editing, hsnCode: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Description (English)</label>
              <textarea rows={2} value={editing.descriptionEn || ''} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>

            <div className="flex flex-wrap gap-5 text-xs font-bold text-slate-700">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(editing.featured)} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} /> Featured</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(editing.bestSeller)} onChange={(e) => setEditing({ ...editing, bestSeller: e.target.checked })} /> Best Seller</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editing.active !== false} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Active / Visible</label>
            </div>

            <button type="submit" className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-bold text-white hover:bg-brand-900">
              Save Product
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};
