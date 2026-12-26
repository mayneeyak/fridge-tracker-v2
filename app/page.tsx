'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/lib/useUser';
import { computeLife } from '@/lib/shelfLife';
import type { Item } from '@/lib/types';
import ItemCard from '@/components/ItemCard';
import FridgeSwitcher from '@/components/FridgeSwitcher';

export default function Home() {
  const { userId, loading } = useUser();
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null);
  const [activeFridge, setActiveFridge] = useState<string | null>(null);
  const [fkCount, setFkCount] = useState<number | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState('');

  useEffect(() => {
    if (!loading && !userId) router.replace('/login');
  }, [loading, userId, router]);

  useEffect(() => {
    const read = () => setActiveFridge(localStorage.getItem('activeFridge'));
    read();
    const t = setInterval(read, 500);
    window.addEventListener('fridgeChanged', read);
    return () => { clearInterval(t); window.removeEventListener('fridgeChanged', read); };
  }, []);

  const load = useCallback(async () => {
    if (!userId) return;
    const fridgeId = localStorage.getItem('activeFridge');
    let q = supabase.from('items').select('*').eq('status', 'active')
      .order('created_at', { ascending: false });
    if (fridgeId) q = q.eq('fridge_id', fridgeId);
    const { data } = await q;
    setItems((data as Item[]) ?? []);
  }, [userId]);

  useEffect(() => { load(); }, [load, activeFridge]);

  useEffect(() => {
    if (!userId) return;
    supabase.from('foodkeeper').select('id', { count: 'exact', head: true })
      .then(({ count }) => setFkCount(count ?? 0));
  }, [userId]);

  async function seed() {
    setSeeding(true); setSeedError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/seed', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token ?? ''}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Import failed');
      setFkCount(json.inserted);
      alert(`Imported ${json.inserted} products (skipped ${json.skipped}).`);
    } catch (e: any) {
      setSeedError(e.message);
    }
    setSeeding(false);
  }

  const sorted = items
    ? [...items].sort((a, b) => {
        const la = computeLife(a), lb = computeLife(b);
        const am = la == null ? Infinity : la.daysLeftMin;
        const bm = lb == null ? Infinity : lb.daysLeftMin;
        return am - bm;
      })
    : null;

  return (
    <div className="pt-5">
      <h1 className="text-2xl font-bold">Eat First 🍽️</h1>
      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
        Sorted by what needs eating soonest.
      </p>
      <FridgeSwitcher userId={userId} />

      {fkCount === 0 && !seeding && (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/50">
          <p className="text-sm font-semibold">One-time setup: import the USDA FoodKeeper database</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Powers autocomplete and shelf-life estimates. Downloads once from fsis.usda.gov into your database.
          </p>
          <button onClick={seed} disabled={seeding}
            className="mt-3 min-h-11 w-full rounded-xl bg-amber-600 text-sm font-semibold text-white">
            {seeding ? 'Importing…' : 'Import USDA FoodKeeper'}
          </button>
          {seedError && <p className="mt-2 text-xs text-red-600">{seedError}</p>}
        </div>
      )}

      {loading || items === null ? (
        <div className="mt-10 text-center text-slate-400">Loading your fridge…</div>
      ) : sorted!.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-600">
          <p className="text-4xl">🧊</p>
          <p className="mt-2 font-semibold">Your fridge is empty (in the app, at least)</p>
          <p className="mt-1 text-sm text-slate-500">Add your first item to start tracking.</p>
          <Link href="/add" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-green-600 px-5 text-sm font-semibold text-white">
            + Add item
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {sorted!.map((item) => (
            <ItemCard key={item.id} item={item} onSaved={load} />
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] leading-relaxed text-slate-400">
        Dates are estimates, not guarantees. This app never tells you food is safe — when in doubt, throw it out.
      </p>
    </div>
  );
}
