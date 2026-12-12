-- Run once in the Supabase SQL editor to create Venus's shared cross-device cart.
create table if not exists public.venus_cart_items (
  item_id text primary key,
  title text not null,
  price_value text,
  price_currency text,
  image_url text,
  item_web_url text,
  condition text,
  category text not null check (category in ('lvmh', 'gucci', 'hermes', 'benin')),
  added_by text check (added_by in ('CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV')),
  cupid_rating numeric(5,2) check (cupid_rating between 0 and 100),
  listing jsonb,
  price_usd_equivalent numeric,
  saved_at timestamptz not null default now()
);

-- Keep existing deployments in sync with the current cart payload.
alter table public.venus_cart_items add column if not exists added_by text;
alter table public.venus_cart_items add column if not exists cupid_rating numeric(5,2);

create index if not exists venus_cart_items_saved_at_idx
  on public.venus_cart_items (saved_at desc);

alter table public.venus_cart_items enable row level security;
-- Server-side requests use the service role; no public read/write policy is granted.

-- Retain the complete recommendation and its USD valuation independently of archive refreshes.
alter table public.venus_cart_items add column if not exists listing jsonb;
alter table public.venus_cart_items add column if not exists price_usd_equivalent numeric;

-- Recover older snapshots from the newest retained observation at or before the save.
-- Do not change saved_at or replace snapshots that have already been captured.
with snapshots as (
  select cart.item_id, observation.listing
  from public.venus_cart_items as cart
  cross join lateral (
    select item.value as listing
    from public.ebay_archive_batches as batch
    cross join lateral jsonb_array_elements(batch.items) as item(value)
    where batch.category = cart.category
      and item.value->>'id' = cart.item_id
      and batch.observed_at <= cart.saved_at
    order by batch.observed_at desc
    limit 1
  ) as observation
  where cart.listing is null
)
update public.venus_cart_items as cart
set listing = snapshots.listing
from snapshots
where cart.item_id = snapshots.item_id;

-- Only use existing conversions or native USD prices; never guess missing FX rates.
update public.venus_cart_items
set price_usd_equivalent = case
  when jsonb_typeof(listing->'priceUsdEquivalent') = 'number'
    then (listing->>'priceUsdEquivalent')::numeric
  when upper(price_currency) = 'USD' and price_value ~ '^[0-9]+([.][0-9]+)?$'
    then price_value::numeric
  else null
end
where price_usd_equivalent is null;
