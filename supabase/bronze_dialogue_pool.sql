-- Run once in Supabase SQL Editor. Existing archive and dialogue-history tables must exist.
create table if not exists public.bronze_dialogue_pool (
  item_id text primary key,
  observed_at timestamptz not null, -- first discovery; rediscovery must not jump the queue
  item jsonb not null
);
create index if not exists bronze_dialogue_pool_observed_idx on public.bronze_dialogue_pool (observed_at desc);
alter table public.bronze_dialogue_pool enable row level security;
revoke all on public.bronze_dialogue_pool from public, anon, authenticated;
grant all on public.bronze_dialogue_pool to service_role;

-- Seed all qualifying discoveries still present in the retained snapshots.
insert into public.bronze_dialogue_pool (item_id, observed_at, item)
select distinct on (entry->>'id') entry->>'id', min(batch.observed_at) over (partition by entry->>'id'), entry
from public.ebay_archive_batches batch
cross join lateral jsonb_array_elements(batch.items) entry
where batch.category = 'benin'
  and ((entry->>'title' ilike '%benin%' and entry->>'title' ilike '%bronze%')
    or entry->>'title' ilike '%queen idia%')
  and entry->>'title' not ilike '%herm%s%'
order by entry->>'id', batch.observed_at desc
on conflict (item_id) do nothing;

create or replace view public.unused_bronze_dialogue_pool as
select pool.* from public.bronze_dialogue_pool pool
where not exists (select 1 from public.venus_dialogue_history history where history.item_id = pool.item_id)
  and not exists (select 1 from public.venus_cart_items cart where cart.item_id = pool.item_id);
revoke all on public.unused_bronze_dialogue_pool from public, anon, authenticated;
grant select on public.unused_bronze_dialogue_pool to service_role;
