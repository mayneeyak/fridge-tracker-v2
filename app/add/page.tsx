'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/lib/useUser';
import type { CatalogEntry } from '@/lib/types';
import { todayISO } from '@/components/ItemCard';

const defaultLocation = (category: string | null): string => {
  const c = (category ?? '').toLowerCase();
  if (/produce|vegetable|fruit|green|herb|lettuce|spinach|carrot|broccoli/.test(c)) return 'drawer';
  if (/condiment|sauce|dressing|drink|beverage|juice|soda/.test(c)) return 'door';
  if (/frozen/.test(c)) return 'freezer';
  return 'shelf';
};

export default function AddPage() {
  const { userId, loading } = useUser();
  const router = useRouter();
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [quick, setQuick] = useState<CatalogEntry[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [f, setF] = useState({
    name: '', category: '', quantity: '1', unit: 'each',
    purchase_date: todayISO(), opened_date: '', package_date: '',
    location: 'shelf', shelf_life_min: '', shelf_life_max: '',
    source: '' as string,
  });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const setFromEntry = (c: CatalogEntry) =>
    setF((p) => ({
      ...p, name: c.name, category: c.category ?? '', location: defaultLocation(c.category),
      shelf_life_min: c.shelf_life_min != null ? String(c.shelf_life_min) : '',
      shelf_life_max: c.shelf_life_max != null ? String(c.shelf_life_max) : '',
      source: c.source,
    }));

  useEffect(() => {
    if (!loading && !userId) router.replace('/login');
  }, [loading, userId, router]);

  const loadCatalog = useCallback(async () => {
    if (!userId) return;
    const [fk, tpl] = await Promise.all([
      supabase.from('foodkeeper').select('*').order('name').limit(3000),
      supabase.from('templates').select('*').order('updated_at', { ascending: false }).limit(200),
    ]);
    const fkList = (fk.data ?? []).map((r: any) => ({ ...r, source: 'USDA FoodKeeper' })) as CatalogEntry[];
    const tplList = (tpl.data ?? []).map((r: any) => ({ ...r, source: r.source || 'Your estimate' })) as CatalogEntry[];
    const merged = new Map<string, CatalogEntry>();
    fkList.forEach((c) => merged.set(c.name.toLowerCase(), c));
    tplList.forEach((c) => merged.set(c.name.toLowerCase(), c));
    setCatalog(Array.from(merged.values()));
    setQuick(tplList.slice(0, 12));
  }, [userId]);

  useEffect(() => { loadCatalog(); }, [loadCatalog]);

  const onNameChange = (name: string) => {
    set('name', name);
    const hit = catalog.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
    if (hit) setFromEntry(hit);
  };

  async function save() {
    if (!f.name.trim()) { setMsg('Type a name first.'); return; }
    setBusy(true); setMsg('');
    const { error } = await supabase.from('items').insert({
      user_id: userId,
      fridge_id: localStorage.getItem('activeFridge'),
      name: f.name.trim(), category: f.category || null,
      quantity: Number(f.quantity) || null, unit: f.unit || null,
      purchase_date: f.purchase_date, opened_date: f.opened_date || null,
      package_date: f.package_date || null, location: f.location,
      shelf_life_min: f.shelf_life_min === '' ? null : Number(f.shelf_life_min),
      shelf_life_max: f.shelf_life_max === '' ? null : Number(f.shelf_life_max),
      shelf_life_source: f.source || 'Your estimate',
      status: 'active',
    });
    if (error) { setMsg('Save failed: ' + error.message); setBusy(false); return; }
    await supabase.from('templates').upsert({
      user_id: userId, name: f.name.trim(), category: f.category || null,
      unit: f.unit || null, location: f.location,
      shelf_life_min: f.shelf_life_min === '' ? null : Number(f.shelf_life_min),
      shelf_life_max: f.shelf_life_max === '' ? null : Number(f.shelf_life_max),
      source: f.source || 'Your estimate', updated_at: new Date().toISOString(),
    });
    setBusy(false);
    loadCatalog();
    router.push('/');
  }

  async function quickAdd(c: CatalogEntry) {
    if (!userId) return;
    await supabase.from('items').insert({
      user_id: userId,
      fridge_id: localStorage.getItem('activeFridge'),
      name: c.name, category: c.category ?? null,
      quantity: 1, unit: c.unit ?? 'each', purchase_date: todayISO(),
      location: c.location ?? defaultLocation(c.category),
      shelf_life_min: c.shelf_life_min ?? null,
      shelf_life_max: c.shelf_life_max ?? null,
      after_open_min: c.after_open_min ?? null,
      after_open_max: c.after_open_max ?? null,
      shelf_life_source: c.source, status: 'active',
    });
    router.push('/');
  }

  const input = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-600 dark:bg-slate-700';
  const label = 'block text-xs font-semibold text-slate-500 dark:text-slate-400';

  return (
    <div className="pt-5">
      <h1 className="text-2xl font-bold">Add item ➕</h1>

      {quick.length > 0 && (
        <div className="mt-4">
          <p className={label}>Quick add — things you buy often</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {quick.map((c) => (
              <button key={c.name} onClick={() => quickAdd(c)}
                className="min-h-11 rounded-full border border-green-300 bg-green-50 px-4 text-sm font-semibold text-green-800 dark:border-green-700 dark:bg-green-950/50 dark:text-green-300">
                {c.name} · one tap
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 space-y-3">
        <div>
          <label className={label}>Name</label>
          <input className={input} list="catalog-list" placeholder="Start typing…"
            value={f.name} onChange={(e) => onNameChange(e.target.value)} />
          <datalist id="catalog-list">
            {catalog.slice(0, 1000).map((c) => <option key={c.name} value={c.name} />)}
          </datalist>
          {f.source && <p className="mt-1 text-xs text-green-700 dark:text-green-400">Autofilled from: {f.source} — edit anything below</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>Quantity</label><input className={input} inputMode="decimal" value={f.quantity} onChange={(e) => set('quantity', e.target.value)} /></div>
          <div><label className={label}>Unit</label><input className={input} value={f.unit} onChange={(e) => set('unit', e.target.value)} /></div>
        </div>
        <div><label className={label}>Category (optional)</label><input className={input} value={f.category} onChange={(e) => set('category', e.target.value)} /></div>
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
        <button onClick={save} disabled={busy} className="min-h-12 w-full rounded-xl bg-green-600 text-base font-semibold text-white disabled:opacity-50">
          {busy ? 'Saving…' : 'Save item'}
        </button>
        {msg && <p className="text-center text-sm text-red-600">{msg}</p>}
      </div>
    </div>
  );
}
