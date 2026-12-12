-- Run once in the Supabase SQL editor to share CUPID dialogue history across devices.
create table if not exists public.venus_dialogue_history (
  item_id text primary key,
  category text check (category in ('lvmh', 'gucci', 'hermes', 'prada', 'benin')),
  cupid_id text check (cupid_id in ('CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV')),
  first_seen_at timestamptz not null default now()
);

create index if not exists venus_dialogue_history_seen_at_idx
  on public.venus_dialogue_history (first_seen_at desc);

alter table public.venus_dialogue_history enable row level security;
revoke all on public.venus_dialogue_history from public, anon, authenticated;
grant all on public.venus_dialogue_history to service_role;
