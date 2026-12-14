import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiRequest, type AdminBook, type BannerItem, type CategoryItem } from '../api/client';

interface Props {
  categories: CategoryItem[];
  banners: BannerItem[];
  books: AdminBook[];
  onRefresh: () => void;
}

export function CollectionsTab({ categories, banners, books, onRefresh }: Props) {
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#10b981');
  const [banTitle, setBanTitle] = useState('');
  const [banSub, setBanSub] = useState('');
  const [banBookId, setBanBookId] = useState(String(books[0]?.id ?? '1'));

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/v1/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: catName, color_hex: catColor }),
    });
    setCatName('');
    onRefresh();
  };

  const addBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/v1/admin/banners', {
      method: 'POST',
      body: JSON.stringify({
        title: banTitle,
        subtitle: banSub,
        book_id: banBookId ? Number(banBookId) : null,
        accent_hex: '#10b981',
        is_active: true,
      }),
    });
    setBanTitle('');
    setBanSub('');
    onRefresh();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6 space-y-4">
        <h3 className="font-bold text-emerald-50">Genres &amp; Categories</h3>
        <form onSubmit={addCategory} className="flex gap-2">
          <input required placeholder="New Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} className="flex-1 rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-xs" />
          <input type="color" value={catColor} onChange={(e) => setCatColor(e.target.value)} className="h-9 w-11 rounded-lg bg-transparent border border-emerald-900/70 cursor-pointer" />
          <button type="submit" className="rounded-xl bg-emerald-500 text-emerald-950 font-bold px-4 text-xs cursor-pointer">Add</button>
        </form>
        <div className="space-y-2">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-emerald-900/40 bg-[#07100d] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-xs font-semibold">
                <span className="h-3 w-3 rounded-full" style={{ background: c.color_hex }} />
                {c.name}
              </span>
              <button
                onClick={async () => {
                  await apiRequest(`/api/v1/admin/categories/${c.id}`, { method: 'DELETE' });
                  onRefresh();
                }}
                className="text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-900/50 bg-[#0b1714] p-6 space-y-4">
        <h3 className="font-bold text-emerald-50">Featured Home Banners</h3>
        <form onSubmit={addBanner} className="space-y-2">
          <input required placeholder="Banner Headline" value={banTitle} onChange={(e) => setBanTitle(e.target.value)} className="w-full rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-xs" />
          <input required placeholder="Subtitle" value={banSub} onChange={(e) => setBanSub(e.target.value)} className="w-full rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-xs" />
          <div className="flex gap-2">
            <select value={banBookId} onChange={(e) => setBanBookId(e.target.value)} className="flex-1 rounded-xl bg-[#07100d] border border-emerald-900/70 px-3 py-2 text-xs">
              {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
            <button type="submit" className="rounded-xl bg-amber-500 text-amber-950 font-bold px-4 text-xs cursor-pointer">Publish Banner</button>
          </div>
        </form>
        <div className="space-y-2">
          {banners.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-xl border border-emerald-900/40 bg-[#07100d] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-bold text-emerald-100">{b.title}</div>
                <div className="text-[11px] text-slate-400">{b.subtitle}</div>
              </div>
              <button
                onClick={async () => {
                  await apiRequest(`/api/v1/admin/banners/${b.id}`, { method: 'DELETE' });
                  onRefresh();
                }}
                className="text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
