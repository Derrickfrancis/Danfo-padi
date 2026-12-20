-- The table that rider fare reports are saved in. Run this once in the Supabase SQL editor.
-- It matches FareReportRow in src/lib/fare-report.ts and the reader in src/lib/report-review.ts.

create table if not exists public.fare_reports (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  segment_id  text not null check (segment_id ~ '^[a-z0-9_]{1,64}$'),
  paid_naira  integer not null check (paid_naira between 1 and 100000),
  note        text check (note is null or char_length(note) <= 200),
  time_band   text not null check (time_band in ('morning_rush', 'midday', 'evening_rush', 'night')),
  unusual     boolean not null default false,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected'))
);

create index if not exists fare_reports_status_created_idx
  on public.fare_reports (status, created_at);

-- Row Level Security is on with no policies, so the public (publishable) key can do nothing.
-- Only the server and the review script, which use the secret key, can read or write.
alter table public.fare_reports enable row level security;
revoke all on public.fare_reports from anon, authenticated;
