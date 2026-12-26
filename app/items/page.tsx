'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useUser } from '@/lib/useUser';
import type { Item } from '@/lib/types';
import ItemCard from '@/components/ItemCard';
import FridgeSwitcher from '@/components/FridgeSwitcher';

type Filter = 'active' | 'used' | 'tossed';

export default function ItemsPage() {
  const { userId, loading } = useUser();
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null);
  const [filter, setFilter] = useState<Filter>('active');

  useEffect(() => {
    if (!loading && !userId) router.replace('/login');
  }, [loading, userId, router]);

  const load = useCallback(async () => {
    if (!userId) return;
    const fridgeId = localStorage.getItem('activeFridge');
    let q = supabase.from('items').select('*').order('created_at', { ascending: false });
    if (fridgeId) q = q.eq('fridge_id', fridgeId);
    const { data } = await q;
    setItems((data as Item[]) ?? []);
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onChange = () => load();
    window.addEventListener('fridgeChanged', onChange);
    return () => window.removeEventListener('fridgeChanged', onChange);
  }, [load]);

  const shown = items?.filter((i) => i.status === filter) ?? null;

  return (
    <div className="pt-5">
      <h1 className="text-2xl font-bold">All items 📋</h1>
      <FridgeSwitcher userId={userId} />

      <div className="mt-4 grid grid-cols-3 gap-2">
        {(['active', 'used', 'tossed'] as Filter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`min-h-11 rounded-xl text-sm font-semibold capitalize ${
              filter === f
                ? 'bg-slate-900 text-white dark:bg-green-600'
                : 'border border-slate-300 bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}>
            {f}
          </button>
        ))}
      </div>

      {shown === null ? (
        <div className="mt-10 text-center text-slate-400">Loading…</div>
      ) : shown.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-600">
          <p className="text-4xl">{filter === 'active' ? '🧊' : filter === 'used' ? '😊' : '🗑️'}</p>
          <p className="mt-2 font-semibold">
            {filter === 'active' ? 'Nothing active' : filter === 'used' ? 'Nothing used yet — nice work!' : 'Nothing tossed — even better!'}
          </p>
          {filter === 'active' && (
            <Link href="/add" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-green-600 px-5 text-sm font-semibold text-white">
              + Add item
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {shown.map((item) => <ItemCard key={item.id} item={item} onSaved={load} />)}
        </div>
      )}
    </div>
  );
}
