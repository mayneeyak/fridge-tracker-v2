import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const USDA_URL = 'https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json';

function pickNum(row: Record<string, any>, keys: RegExp[]): number | null {
  for (const k of Object.keys(row)) {
    if (keys.test(k)) {
      const v = parseFloat(row[k]);
      if (!Number.isNaN(v) && v >= 0 && v < 3650) return Math.round(v);
    }
  }
  return null;
}

function pickName(row: Record<string, any>): string | null {
  for (const k of ['Name', 'name', 'Product', 'Item', 'product_name']) {
    if (row[k] && typeof row[k] === 'string' && row[k].trim()) return row[k].trim();
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? anon, {
      auth: { persistSession: false },
    });

    const res = await fetch(USDA_URL, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json(
        { error: `USDA URL returned ${res.status}. The dataset link may have moved.` },
        { status: 502 }
      );
    }
    const json = await res.json();

    const rows: Record<string, any>[] = [];
    const visit = (node: any) => {
      if (Array.isArray(node) && node.length && typeof node[0] === 'object') rows.push(...node);
      else if (node && typeof node === 'object')
        for (const v of Object.values(node)) visit(v);
    };
    visit(json);

    await admin.from('foodkeeper').delete().neq('id', -1);

    const batch: any[] = [];
    let skipped = 0;
    const seen = new Set<string>();
    for (const row of rows) {
      const name = pickName(row);
      const min = pickNum(row, /shelf.*min|min.*shelf/i);
      const max = pickNum(row, /shelf.*max|max.*shelf/i);
      if (!name || min == null) { skipped++; continue; }
      const key = name.toLowerCase();
      if (seen.has(key)) { skipped++; continue; }
      seen.add(key);
      batch.push({
        name,
        category: row.Category ?? row.category ?? null,
        shelf_life_min: min,
        shelf_life_max: max ?? min,
        after_open_min: pickNum(row, /open.*min|min.*open/i),
        after_open_max: pickNum(row, /open.*max|max.*open/i),
        source: 'USDA FoodKeeper',
      });
    }

    for (let i = 0; i < batch.length; i += 500) {
      const { error } = await admin.from('foodkeeper').insert(batch.slice(i, i + 500));
      if (error) return NextResponse.json({ error: 'DB insert failed: ' + error.message }, { status: 500 });
    }

    if (batch.length < 50) {
      const sampleKeys = rows[0] ? Object.keys(rows[0]).join(', ') : 'none found';
      return NextResponse.json(
        { error: `Parsed only ${batch.length} items. First row fields: ${sampleKeys}. Send these field names to your developer.` },
        { status: 422 }
      );
    }

    return NextResponse.json({ inserted: batch.length, skipped });
  } catch (e: any) {
    return NextResponse.json({ error: 'Import failed: ' + (e.message ?? String(e)) }, { status: 500 });
  }
}
