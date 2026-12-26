export const OWNER_ID = '00000000-0000-0000-0000-000000000001';

export function useUser() {
  return { userId: OWNER_ID, loading: false };
}
