import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const USDA_URL = 'https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json';
const FOODKEEPER_MIRROR_URL =
  'https://raw.githubusercontent.com/Mealventory/ai-services/03d5ce64689d0f6e25ebec8d95bc05c9549fd5be/data/foodkeeper.json';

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

export async function POST() {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        {
          error:
            'NEXT_PUBLIC_SUPABASE_URL and the server-only SUPABASE_SERVICE_ROLE_KEY must be configured.',
        },
        { status: 500 }
      );
    }

    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
        },
      }
    );

    let json: unknown;
    let primaryError = '';
    try {
      const response = await fetch(USDA_URL, {
        cache: 'no-store',
      });
      if (response.ok) {
        json = await response.json();
      } else {
        primaryError = `USDA URL returned ${response.status}.`;
      }
    } catch (error) {
      primaryError =
        error instanceof Error ? error.message : String(error);
    }

    if (json === undefined) {
      const fallback = await fetch(FOODKEEPER_MIRROR_URL, {
        cache: 'no-store',
      });
      if (!fallback.ok) {
        return NextResponse.json(
          {
            error:
              primaryError +
              ` FoodKeeper fallback returned ${fallback.status}.`,
          },
          { status: 502 }
        );
      }
      json = await fallback.json();
    }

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

    const batch: Record<string, any>[] = [];
    const seen = new Set<string>();
    let skipped = 0;

    for (const row of rows) {
      const name = pickName(row);
      const zones =
        row.zones && typeof row.zones === 'object'
          ? row.zones
          : {};
      const shelfLifeZone =
        zones.fridge ?? zones.pantry ?? zones.freezer;

      const shelfLifeMin = pickNum(
        row,
        /shelf.*min|min.*shelf/i
      ) ?? pickNum(shelfLifeZone, /^min(?:_days)?$/i);

      const shelfLifeMax = pickNum(
        row,
        /shelf.*max|max.*shelf/i
      ) ?? pickNum(shelfLifeZone, /^max(?:_days)?$/i);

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
          row.matched_food ??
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
            '. Existing FoodKeeper data was not changed.',
        },
        { status: 422 }
      );
    }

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
