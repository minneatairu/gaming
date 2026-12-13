begin;
create table if not exists public.intro_totals (
  singleton boolean primary key default true check (singleton),
  fund bigint not null default 0 check (fund >= 0),
  hold_count bigint not null default 0 check (hold_count >= 0)
);
insert into public.intro_totals (singleton) values (true) on conflict do nothing;

create table if not exists public.intro_history (
  id bigint generated always as identity primary key,
  visitor uuid not null,
  choice text not null check (choice in ('FUND','HOLD')),
  decided_at timestamptz not null default clock_timestamp()
);
create index if not exists intro_latest on public.intro_history(visitor, id desc);
alter table public.intro_history enable row level security;
alter table public.intro_totals enable row level security;
revoke all on public.intro_history, public.intro_totals from public, anon, authenticated;

-- Upgrade existing installations without resetting totals or double-counting on reruns.
lock table public.intro_totals, public.intro_history in share row exclusive mode;
update public.intro_totals
set fund = greatest(fund, recorded.funds),
    hold_count = greatest(hold_count, recorded.holds)
from (
  select count(*) filter (where choice = 'FUND') as funds,
         count(*) filter (where choice = 'HOLD') as holds
  from public.intro_history
) recorded
where singleton;

create or replace function public.record_intro_decision(p_visitor uuid, p_choice text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  holds bigint;
begin
  -- Each submitted choice adds one. Serialize writes before assigning history IDs
  -- so the latest choice remains meaningful for game_heartbeat.
  update public.intro_totals set
    fund = fund + case when p_choice = 'FUND' then 1 else 0 end,
    hold_count = hold_count + case when p_choice = 'HOLD' then 1 else 0 end
    where singleton returning hold_count into strict holds;
  insert into public.intro_history(visitor, choice) values (p_visitor, p_choice);
  return holds;
end;
$$;
revoke all on function public.record_intro_decision(uuid,text) from public, anon, authenticated;
grant execute on function public.record_intro_decision(uuid,text) to service_role;
grant select on public.intro_totals to service_role;
commit;
