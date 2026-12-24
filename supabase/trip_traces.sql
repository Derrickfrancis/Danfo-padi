-- The table that trips riders chose to share are saved in. Run this once in the Supabase SQL editor.
-- Running it again changes nothing. It matches TripRow in src/lib/trip-report.ts.
--
-- A trip is only a list of our bus stops and the minute each was reached: no position, address,
-- name or time of day. The automatic review (npm run auto-review) deletes each trip once it has
-- been used, and every trip after 90 days at the latest.

create table if not exists public.trip_traces (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  planned_stops   text[] not null check (cardinality(planned_stops) between 2 and 60),
  passed_stops    text[] not null check (cardinality(passed_stops) between 2 and 60),
  passed_minutes  integer[] not null check (cardinality(passed_minutes) = cardinality(passed_stops)),
  vehicle         text not null check (vehicle in ('danfo', 'korope', 'keke', 'brt', 'mixed', 'other')),
  paid_naira      integer check (paid_naira is null or paid_naira between 1 and 100000),
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rider_hash      text check (rider_hash is null or rider_hash ~ '^[0-9a-f]{32}$'),
  network_hash    text check (network_hash is null or network_hash ~ '^[0-9a-f]{32}$')
);

create index if not exists trip_traces_status_created_idx
  on public.trip_traces (status, created_at);

-- Row Level Security is on with no policies, so the public (publishable) key can do nothing.
-- Only the server and the review script, which use the secret key, can read or write.
alter table public.trip_traces enable row level security;
revoke all on public.trip_traces from anon, authenticated;
