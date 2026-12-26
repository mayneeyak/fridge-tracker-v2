# Fridge Tracker v2

A Next.js and Supabase fridge inventory tracker.

## Supabase setup

Run `supabase/migrations/20261226000100_single_owner_schema.sql` in the
Supabase SQL Editor to create the tables and access policies required by the
app. The policies allow anyone with the public app URL to read and modify the
shared fridge data, as this app intentionally has no login.

Set `SUPABASE_SERVICE_ROLE_KEY` in the server environment for USDA imports.
Keep it server-only; do not use a `NEXT_PUBLIC_` variable for this key.
If the FSIS endpoint is unavailable, imports use a pinned CC0 mirror of USDA
FoodKeeper data (version 128, dated September 7, 2018).
