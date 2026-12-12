-- Apply once in Supabase SQL Editor. Keep discoveries independently of archive cleanup.
create table if not exists public.cupid_search_finds (
  category text not null check (category in ('lvmh','gucci','hermes','prada','benin')),
  marketplace text not null check (marketplace in ('UK','US','DE','WORLDWIDE','UNKNOWN')),
  item_id text not null,
  first_found_at timestamptz not null,
  primary key (category, marketplace, item_id)
);
alter table public.cupid_search_finds enable row level security;
revoke all on public.cupid_search_finds from public, anon, authenticated;
grant all on public.cupid_search_finds to service_role;

-- Seed what is still retained. Previously deleted search results cannot be recovered.
insert into public.cupid_search_finds (category, marketplace, item_id, first_found_at)
select category,
       coalesce(nullif(item->>'marketplace',''), case when split_part(item->>'id',':',1) in ('UK','US','DE','WORLDWIDE') then split_part(item->>'id',':',1) else 'UNKNOWN' end),
       regexp_replace(item->>'id','^(UK|US|DE|WORLDWIDE):',''), min(observed_at)
from (
  select category, observed_at, entry as item
  from public.ebay_archive_batches
  cross join lateral jsonb_array_elements(items) entry
  union all
  select 'benin', observed_at, item from public.bronze_dialogue_pool
  union all
  select category, created_at, coalesce(listing, '{}'::jsonb) || jsonb_build_object('id', item_id) from public.venus_daily_decisions
  union all
  select category, saved_at, coalesce(listing, '{}'::jsonb) || jsonb_build_object('id', item_id) from public.venus_cart_items
) discoveries
where item->>'id' is not null
  and category in ('lvmh','gucci','hermes','prada','benin')
group by 1,2,3
on conflict (category, marketplace, item_id) do update
set first_found_at = least(cupid_search_finds.first_found_at, excluded.first_found_at);

create or replace function public.get_cupid_search_find_totals()
returns table (cupid_id text, total_finds bigint)
language sql stable security definer set search_path = public
as $$
  select cupid.id, count(distinct finds.item_id)::bigint
  from (values
    ('CUPID-I','lvmh','UK'), ('CUPID-II','gucci','US'),
    ('CUPID-III','hermes','DE'), ('CUPID-IV','prada','WORLDWIDE')
  ) as cupid(id, designer, region)
  left join public.cupid_search_finds finds
    on finds.category = cupid.designer
    or (finds.category = 'benin' and finds.marketplace = cupid.region)
  group by cupid.id order by cupid.id;
$$;
revoke all on function public.get_cupid_search_find_totals() from public, anon, authenticated;
grant execute on function public.get_cupid_search_find_totals() to service_role;
