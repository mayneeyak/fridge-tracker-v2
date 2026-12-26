export interface ShelfLifeResult {
  days: number;
}

export function estimateShelfLife(_name: string): ShelfLifeResult {
  return { days: 7 };
}
