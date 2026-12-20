-- The table that riders' suggestions of missing stops and rides are saved in. Run this once in the
-- Supabase SQL editor, like fare_reports.sql. It matches SuggestionRow in src/lib/suggestion.ts.

create table if not exists public.ride_suggestions (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('stop', 'ride')),
  place       text check (place is null or char_length(place) <= 80),
  from_place  text check (from_place is null or char_length(from_place) <= 80),
  to_place    text check (to_place is null or char_length(to_place) <= 80),
  vehicle     text check (vehicle is null or vehicle in ('keke', 'danfo', 'korope', 'brt', 'other')),
  fare_naira  integer check (fare_naira is null or fare_naira between 1 and 100000),
  note        text check (note is null or char_length(note) <= 300),
  time_band   text not null check (time_band in ('morning_rush', 'midday', 'evening_rush', 'night')),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  -- A stop needs a place; a ride needs where it starts and where it goes.
  check ((kind = 'stop' and place is not null) or (kind = 'ride' and from_place is not null and to_place is not null))
);

create index if not exists ride_suggestions_status_created_idx
  on public.ride_suggestions (status, created_at);

-- Row Level Security is on with no policies, so the public (publishable) key can do nothing.
-- Only the server and the review script, which use the secret key, can read or write.
alter table public.ride_suggestions enable row level security;
revoke all on public.ride_suggestions from anon, authenticated;
