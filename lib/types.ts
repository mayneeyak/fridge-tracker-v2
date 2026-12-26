export type Location = 'shelf' | 'drawer' | 'door' | 'freezer';
export type Status = 'active' | 'used' | 'tossed';

export interface Item {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  quantity: number | null;
  unit: string | null;
  purchase_date: string;
  opened_date: string | null;
  package_date: string | null;
  location: string;
  photo_url: string | null;
  shelf_life_min: number | null;
  shelf_life_max: number | null;
  after_open_min: number | null;
  after_open_max: number | null;
  shelf_life_source: string | null;
  status: Status;
  removed_date: string | null;
}

export interface CatalogEntry {
  name: string;
  category: string | null;
  shelf_life_min: number | null;
  shelf_life_max: number | null;
  after_open_min: number | null;
  after_open_max: number | null;
  source: string;
  unit?: string | null;
  location?: string | null;
}
