import type { Item } from './types';

export type Freshness = 'fresh' | 'use_soon' | 'use_now' | 'past';

const DAY = 86_400_000;

const toTs = (iso?: string | null) =>
  iso ? new Date(iso + 'T00:00:00').getTime() : null;

const todayTs = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export interface Life {
  daysLeftMin: number;
  daysLeftMax: number;
  status: Freshness;
  label: string;
}

export function computeLife(item: Item): Life | null {
  const min = item.shelf_life_min;
  const max =
    item.shelf_life_max != null && item.shelf_life_min != null
      ? Math.max(item.shelf_life_max, item.shelf_life_min)
      : item.shelf_life_max;

  if (min == null || max == null) return null;

  // A printed package date takes priority for unopened items.
  const start =
    !item.opened_date && item.package_date
      ? item.package_date
      : item.purchase_date;

  const startTs = toTs(start) ?? todayTs();

  let expMin = startTs + min * DAY;
  let expMax = startTs + max * DAY;

  // Once opened, use after-opening values and take the earlier date.
  if (
    item.opened_date &&
    item.after_open_min != null &&
    item.after_open_max != null
  ) {
    const openedTs = toTs(item.opened_date)!;
    expMin = Math.min(expMin, openedTs + item.after_open_min * DAY);
    expMax = Math.min(expMax, openedTs + item.after_open_max * DAY);
  }

  const daysLeftMin = Math.round((expMin - todayTs()) / DAY);
  const daysLeftMax = Math.round((expMax - todayTs()) / DAY);

  let status: Freshness;

  if (daysLeftMax <= 0) {
    status = 'past';
  } else if (daysLeftMin <= 0) {
    status = 'use_now';
  } else if (daysLeftMin <= 3) {
    status = 'use_soon';
  } else {
    status = 'fresh';
  }

  let label: string;

  if (status === 'past') {
    label = 'Past estimate';
  } else {
    const high = Math.max(daysLeftMax, daysLeftMin);
    const word = high === 1 ? 'day' : 'days';
    label = `${daysLeftMin}-${high} ${word} left`;
  }

  return { daysLeftMin, daysLeftMax, status, label };
}

const RISKY =
  /(chicken|beef|pork|fish|shrimp|salmon|turkey|lamb|sausage|steak|ground |leftover|deli|bacon|seafood|clam|mussel|oyster|crab|lobster|sushi)/i;

export function rawProteinWarning(name: string): string | null {
  if (RISKY.test(name)) {
    return 'Raw meat, poultry, seafood or leftovers: these estimates are especially important. If anything seems unusual, use extra caution—the estimate is not a safety guarantee.';
  }

  return null;
}
