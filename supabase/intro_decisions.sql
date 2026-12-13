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

create or replace function public.record_intro_decision(p_visitor uuid, p_choice text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  prior text;
  holds bigint;
begin
  -- Serialize the latest-decision lookup with both counter changes.
  select hold_count into strict holds from public.intro_totals where singleton for update;
  select choice into prior from public.intro_history
    where visitor = p_visitor order by id desc limit 1;
  if prior is distinct from p_choice then
    insert into public.intro_history(visitor, choice) values (p_visitor, p_choice);
    update public.intro_totals set
      fund = fund + case when p_choice='FUND' then 1 when prior='FUND' then -1 else 0 end,
      hold_count = hold_count + case when p_choice='HOLD' then 1 when prior='HOLD' then -1 else 0 end
      where singleton returning hold_count into holds;
  end if;
  return holds;
end;
$$;
revoke all on function public.record_intro_decision(uuid,text) from public, anon, authenticated;
grant execute on function public.record_intro_decision(uuid,text) to service_role;
grant select on public.intro_totals to service_role;
commit;
