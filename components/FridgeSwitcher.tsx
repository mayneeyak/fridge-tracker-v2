'use client';
import { useState } from 'react';
import { useFridge } from '@/lib/useFridge';

export default function FridgeSwitcher({ userId }: { userId: string | null }) {
  const { fridges, activeId, switchTo, addFridge } = useFridge(userId);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  if (!fridges || !activeId) return null;

  function choose(id: string) {
    switchTo(id);
    window.dispatchEvent(new Event('fridgeChanged'));
  }

  return (
    <div className="mt-3">
      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {fridges.map((f) => (
            <button key={f.id} onClick={() => choose(f.id)}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold ${
                f.id === activeId
                  ? 'bg-green-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}>
              {f.id === activeId ? '🧊 ' : ''}{f.name}
            </button>
          ))}
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)}
            className="min-h-10 rounded-full border border-dashed border-slate-400 px-3 text-sm text-slate-500">
            + Place
          </button>
        )}
      </div>
      {adding && (
        <div className="mt-2 flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Cabin, Mom's place…"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-700" />
          <button onClick={async () => { await addFridge(name); setName(''); setAdding(false); window.dispatchEvent(new Event('fridgeChanged')); }}
            className="min-h-10 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white">Add</button>
          <button onClick={() => setAdding(false)}
            className="min-h-10 rounded-xl bg-slate-200 px-3 text-sm font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">✕</button>
        </div>
      )}
    </div>
  );
}
