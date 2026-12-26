'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { OWNER_ID } from './useUser';

export interface Fridge {
  id: string;
  name: string;
}

export function useFridge(userId: string | null) {
  const [fridges, setFridges] = useState<Fridge[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('activeFridge');
    if (saved) setActiveId(saved);
  }, []);

  const load = useCallback(async () => {
    if (!userId) return;

    const { data } = await supabase
      .from('fridges')
      .select('id,name')
      .eq('user_id', OWNER_ID)
      .order('created_at');

    let list = (data ?? []) as Fridge[];

    if (list.length === 0) {
      const { data: created } = await supabase
        .from('fridges')
        .insert({ user_id: OWNER_ID, name: 'Home' })
        .select('id,name');

      list = (created ?? []) as Fridge[];
    }

    setFridges(list);

    setActiveId((previous) =>
      previous && list.some((fridge) => fridge.id === previous)
        ? previous
        : list[0]?.id ?? null
    );
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const switchTo = (id: string) => {
    setActiveId(id);
    localStorage.setItem('activeFridge', id);
  };

  const addFridge = async (name: string) => {
    if (!userId || !name.trim()) return;

    const { data } = await supabase
      .from('fridges')
      .insert({ user_id: OWNER_ID, name: name.trim() })
      .select('id,name')
      .single();

    if (data) {
      setFridges((previous) => [...(previous ?? []), data]);
      switchTo(data.id);
    }
  };

  return {
    fridges,
    activeId,
    switchTo,
    addFridge,
    reload: load,
  };
}
