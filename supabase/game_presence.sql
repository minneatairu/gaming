-- Apply after intro_decisions.sql. One lease per anonymous visitor across all tabs.
begin;
create table if not exists public.game_presence (
  visitor uuid primary key,
  last_seen timestamptz not null
);
create index if not exists game_presence_expiry on public.game_presence(last_seen);
alter table public.game_presence enable row level security;
revoke all on public.game_presence from public, anon, authenticated;

create or replace function public.game_heartbeat(p_visitor uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz := now() - interval '30 seconds';
begin
  delete from public.game_presence where last_seen <= cutoff;
  if (select choice from public.intro_history where visitor = p_visitor
      order by id desc limit 1) = 'FUND' then
    insert into public.game_presence(visitor, last_seen) values (p_visitor, now())
      on conflict (visitor) do update set last_seen = greatest(game_presence.last_seen, excluded.last_seen);
  else
    delete from public.game_presence where visitor = p_visitor;
  end if;
  return (select count(*) from public.game_presence p where p.last_seen > cutoff
    and (select choice from public.intro_history where visitor = p.visitor
         order by id desc limit 1) = 'FUND');
end;
$$;
revoke all on function public.game_heartbeat(uuid) from public, anon, authenticated;
grant execute on function public.game_heartbeat(uuid) to service_role;
commit;
