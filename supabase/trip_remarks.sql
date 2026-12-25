-- The table that riders' end-of-trip remarks are saved in. Run this once in the Supabase SQL editor.
-- Running it again changes nothing. It matches RemarkRow in src/lib/trip-remark.ts.
--
-- A remark is a rating (good, okay or bad), a short comment if the rider wrote one, and the first and
-- last bus stop of the directions: no position, name, phone number or time of day. The automatic
-- review (npm run auto-review) deletes every remark after 90 days.

create table if not exists public.trip_remarks (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  rating        text not null check (rating in ('good', 'okay', 'bad')),
  comment       text check (comment is null or char_length(comment) between 1 and 280),
  from_stop     text check (from_stop is null or from_stop ~ '^stop_[a-z0-9_]{1,59}$'),
  to_stop       text check (to_stop is null or to_stop ~ '^stop_[a-z0-9_]{1,59}$'),
  rider_hash    text check (rider_hash is null or rider_hash ~ '^[0-9a-f]{32}$'),
  network_hash  text check (network_hash is null or network_hash ~ '^[0-9a-f]{32}$')
);

create index if not exists trip_remarks_created_idx on public.trip_remarks (created_at);

-- Row Level Security is on with no policies, so the public (publishable) key can do nothing.
-- Only the server and the review script, which use the secret key, can read or write.
alter table public.trip_remarks enable row level security;
revoke all on public.trip_remarks from anon, authenticated;
