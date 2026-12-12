-- Run once in the Supabase SQL editor before enabling the scheduled collector.
create table if not exists public.ebay_archive_batches (
  category text not null,
  observed_at timestamptz not null,
  items jsonb not null default '[]'::jsonb,
  primary key (category, observed_at)
);

create index if not exists ebay_archive_batches_observed_at_idx
  on public.ebay_archive_batches (observed_at desc);

alter table public.ebay_archive_batches enable row level security;
-- Server-side requests use the service role. No public read/write policy is granted.
