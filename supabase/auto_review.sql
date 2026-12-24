-- Adds what the automatic review (npm run auto-review) needs. Run this once in the Supabase SQL
-- editor, after fare_reports.sql and ride_suggestions.sql. Running it again changes nothing.
--
-- rider_hash and network_hash say who sent a row, scrambled by our server with a secret key
-- (src/lib/rider-hash.ts), so different riders can be counted without knowing who anyone is.
-- review_note says why the automatic review approved or rejected a row.

alter table public.fare_reports
  add column if not exists rider_hash text check (rider_hash is null or rider_hash ~ '^[0-9a-f]{32}$'),
  add column if not exists network_hash text check (network_hash is null or network_hash ~ '^[0-9a-f]{32}$'),
  add column if not exists review_note text check (review_note is null or char_length(review_note) <= 120);

alter table public.ride_suggestions
  add column if not exists rider_hash text check (rider_hash is null or rider_hash ~ '^[0-9a-f]{32}$'),
  add column if not exists network_hash text check (network_hash is null or network_hash ~ '^[0-9a-f]{32}$'),
  add column if not exists review_note text check (review_note is null or char_length(review_note) <= 120);

create index if not exists fare_reports_segment_created_idx
  on public.fare_reports (segment_id, created_at);
