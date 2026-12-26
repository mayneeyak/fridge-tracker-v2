'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { OWNER_ID } from '@/lib/useUser';
import type { Item } from '@/lib/types';
import { computeLife, rawProteinWarning } from '@/lib/shelfLife';

const STATUS_META: Record<string, { cls: string; dot: string; text: string }> = {
  fresh: { cls: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300', dot: 'bg-green-500', text: 'Fresh' },
  use_soon: { cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300', dot: 'bg-amber-500', text: 'Use soon' },
  use_now: { cls: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300', dot: 'bg-orange-500', text: 'Use now' },
  past: { cls: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300', dot: 'bg-red-500', text: 'Past estimate' },
};

export const todayISO = () => new Date().toISOString().slice(0, 10);

export default function ItemCard({ item, onSaved }: { item: Item; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const life = computeLife(item);
  const meta = life ? STATUS_META[life.status] : null;
  const warning = rawProteinWarning(item.name);

  async function setStatus(status: 'used' | 'tossed') {
    setBusy(true);
    await supabase.from('items').update({ status, removed_date: todayISO() })
      .eq('id', item.id).eq('user_id', OWNER_ID);
    setBusy(false);
    onSaved();
  }

  async function halfLeft() {
    const q = Math.round(((item.quantity ?? 1) * 0.5) * 100) / 100;
    setBusy(true);
    await supabase.from('items').update({ quantity: q })
      .eq('id', item.id).eq('user_id', OWNER_ID);
    setBusy(false);
    onSaved();
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <button className="w-full text-left" onClick={() => setOpen(!open)}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">
              {item.name}
              <span className="ml-2 text-sm font-normal text-slate-500">
                {item.quantity ?? '?'} {item.unit ?? ''}
              </span>
            </p>
            {item.shelf_life_source && (
              <p className="mt-0.5 text-xs text-slate-400">{item.shelf_life_source}</p>
            )}
          </div>
          {meta && (
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.cls}`}>
              <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
              {meta.text}
            </span>
          )}
        </div>
        {life && <p className="mt-1 text-sm font-medium">{life.label}</p>}
        {warning && (
          <p className="mt-1 rounded-lg bg-red-50 px-2 py-1 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
            ⚠️ {warning}
          </p>
        )}
        {!life && <p className="mt-1 text-xs text-slate-400">No shelf-life set — tap to add one</p>}
      </button>

      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => setStatus('used')}
          className="min-h-11 flex-1 rounded-xl bg-green-600 px-3 text-sm font-semibold text-white disabled:opacity-50">
          ✅ Used
        </button>
        <button disabled={busy} onClick={() => setStatus('tossed')}
          className="min-h-11 flex-1 rounded-xl bg-red-600 px-3 text-sm font-semibold text-white disabled:opacity-50">
          🗑️ Tossed
        </button>
        <button disabled={busy} onClick={halfLeft}
          className="min-h-11 flex-1 rounded-xl bg-slate-200 px-3 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200 disabled:opacity-50">
          ~½ left
        </button>
      </div>

      {open && <EditForm item={item} onDone={() => { setOpen(false); onSaved(); }} />}
    </div>
  );
}

function EditForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const [f, setF] = useState({
    name: item.name,
    category: item.category ?? '',
    quantity: String(item.quantity ?? 1),
    unit: item.unit ?? 'each',
    purchase_date: item.purchase_date,
    opened_date: item.opened_date ?? '',
    package_date: item.package_date ?? '',
    location: item.location,
    shelf_life_min: item.shelf_life_min ?? '',
    shelf_life_max: item.shelf_life_max ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function save() {
    setBusy(true);
    const patch = {
      name: f.name.trim() || item.name,
      category: f.category || null,
      quantity: Number(f.quantity) || null,
      unit: f.unit || null,
      purchase_date: f.purchase_date,
      opened_date: f.opened_date || null,
      package_date: f.package_date || null,
      location: f.location,
      shelf_life_min: f.shelf_life_min === '' ? null : Number(f.shelf_life_min),
      shelf_life_max: f.shelf_life_max === '' ? null : Number(f.shelf_life_max),
    };
    await supabase.from('items').update(patch)
      .eq('id', item.id).eq('user_id', OWNER_ID);
    await supabase.from('templates').upsert({
      user_id: OWNER_ID,
      name: patch.name,
      category: patch.category,
      unit: patch.unit,
      location: patch.location,
      shelf_life_min: patch.shelf_life_min,
      shelf_life_max: patch.shelf_life_max,
      after_open_min: item.after_open_min,
      after_open_max: item.after_open_max,
      source: 'Your estimate',
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    onDone();
  }

  const input = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 dark:border-slate-600 dark:bg-slate-700';
  const label = 'block text-xs font-semibold text-slate-500 dark:text-slate-400';

  return (
    <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
      <div><label className={label}>Name</label><input className={input} value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={label}>Quantity</label><input className={input} inputMode="decimal" value={f.quantity} onChange={(e) => set('quantity', e.target.value)} /></div>
        <div><label className={label}>Unit</label><input className={input} placeholder="each, bag, lb…" value={f.unit} onChange={(e) => set('unit', e.target.value)} /></div>
      </div>
      <div><label className={label}>Category</label><input className={input} value={f.category} onChange={(e) => set('category', e.target.value)} /></div>
      <div><label className={label}>Purchased</label><input type="date" className={input} value={f.purchase_date} onChange={(e) => set('purchase_date', e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={label}>Opened (optional)</label><input type="date" className={input} value={f.opened_date} onChange={(e) => set('opened_date', e.target.value)} /></div>
        <div><label className={label}>Package date (optional)</label><input type="date" className={input} value={f.package_date} onChange={(e) => set('package_date', e.target.value)} /></div>
      </div>
      <div><label className={label}>Location</label>
        <select className={input} value={f.location} onChange={(e) => set('location', e.target.value)}>
          <option value="shelf">Shelf</option><option value="drawer">Drawer</option>
          <option value="door">Door</option><option value="freezer">Freezer</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={label}>Shelf life min (days)</label><input inputMode="numeric" className={input} value={f.shelf_life_min} onChange={(e) => set('shelf_life_min', e.target.value)} /></div>
        <div><label className={label}>Shelf life max (days)</label><input inputMode="numeric" className={input} value={f.shelf_life_max} onChange={(e) => set('shelf_life_max', e.target.value)} /></div>
      </div>
      <button disabled={busy} onClick={save} className="min-h-12 w-full rounded-xl bg-slate-900 text-sm font-semibold text-white disabled:opacity-50 dark:bg-green-600">
        {busy ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  );
}
