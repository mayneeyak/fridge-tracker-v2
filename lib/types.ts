export interface Fridge {
  id: string;
  name: string;
}

export interface FridgeItem {
  id: string;
  name: string;
  expiresAt?: string;
  fridgeId: string;
}
