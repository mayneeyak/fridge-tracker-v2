import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const USDA_URL =
  'https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json';

function pickNum(
  row: Record<string, any>,
  pattern: RegExp
): number | null {
  for (const key of Object.keys(row)) {
    if (pattern.test(key)) {
      const value = parseFloat(row[key]);

      if (
        !Number.isNaN(value) &&
        value >= 0 &&
        value < 3650
      ) {
        return Math.round(value);
      }
    }
  }

  return null;
}

function pickName(
  row: Record<string, any>
): string | null {
  for (const key of [
    'Name',
    'name',
    'Product',
    'Item',
    'product_name',
  ]) {
    const value = row[key];

    if (
      typeof value === 'string' &&
      value.trim().length > 0
    ) {
      return value.trim();
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: 'Supabase environment variables are missing.' },
        { status: 500 }
      );
    }

    const supabase = createClient(
      supabaseUrl,
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
        supabaseAnonKey,
      {
        auth: {
          persistSession: false,
        },
      }
    );

    const response = await fetch(USDA_URL, {
      cache: 'no-store',
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            'USDA URL returned ' +
            response.status +
            '. The dataset link may have moved.',
        },
        { status: 502 }
      );
    }

    const json = await response.json();
    const rows: Record<string, any>[] = [];

    function visit(node: any): void {
      if (
        Array.isArray(node) &&
        node.length > 0 &&
        typeof node[0] === 'object'
      ) {
        rows.push(...node);
      } else if (
        node &&
        typeof node === 'object'
      ) {
        for (const value of Object.values(node)) {
          visit(value);
        }
      }
    }

    visit(json);

    const { error: deleteError } = await supabase
      .from('foodkeeper')
      .delete()
      .neq('id', -1);

    if (deleteError) {
      return NextResponse.json(
        {
          error:
            'Could not clear the old FoodKeeper data: ' +
            deleteError.message,
        },
        { status: 500 }
      );
    }

    const batch: Record<string, any>[] = [];
    const seen = new Set<string>();
    let skipped = 0;

    for (const row of rows) {
      const name = pickName(row);

      const shelfLifeMin = pickNum(
        row,
        /shelf.*min|min.*shelf/i
      );

      const shelfLifeMax = pickNum(
        row,
        /shelf.*max|max.*shelf/i
      );

      if (name === null || shelfLifeMin === null) {
        skipped += 1;
        continue;
      }

      const normalizedName = name.toLowerCase();

      if (seen.has(normalizedName)) {
        skipped += 1;
        continue;
      }

      seen.add(normalizedName);

      batch.push({
        name,
        category:
          row.Category ??
          row.category ??
          null,
        shelf_life_min: shelfLifeMin,
        shelf_life_max:
          shelfLifeMax ?? shelfLifeMin,
        after_open_min: pickNum(
          row,
          /open.*min|min.*open/i
        ),
        after_open_max: pickNum(
          row,
          /open.*max|max.*open/i
        ),
        source: 'USDA FoodKeeper',
      });
    }

    for (let index = 0; index < batch.length; index += 500) {
      const { error: insertError } = await supabase
        .from('foodkeeper')
        .insert(batch.slice(index, index + 500));

      if (insertError) {
        return NextResponse.json(
          {
            error:
              'Database insert failed: ' +
              insertError.message,
          },
          { status: 500 }
        );
      }
    }

    if (batch.length < 50) {
      const sampleFields = rows[0]
        ? Object.keys(rows[0]).join(', ')
        : 'No rows found';

      return NextResponse.json(
        {
          error:
            'Parsed only ' +
            batch.length +
            ' items. First row fields: ' +
            sampleFields +
            '. Send these field names to your developer.',
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      inserted: batch.length,
      skipped,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        error:
          'Import failed: ' +
          (error?.message ?? String(error)),
      },
      { status: 500 }
    );
  }
}
