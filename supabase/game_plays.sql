-- Counts gameplay starts from deployment onward. Intro decisions are not play records.
begin;

create table if not exists public.game_plays (
  session_id uuid primary key,
  started_at timestamptz not null default now()
);
alter table public.game_plays enable row level security;
revoke all on public.game_plays from public, anon, authenticated;

create or replace view public.game_play_total as
  select count(*) as plays from public.game_plays;
revoke all on public.game_play_total from public, anon, authenticated;
grant select on public.game_play_total to service_role;

create or replace function public.record_game_play(p_session_id uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.game_plays(session_id) values (p_session_id)
  on conflict (session_id) do nothing;
$$;
revoke all on function public.record_game_play(uuid) from public, anon, authenticated;
grant execute on function public.record_game_play(uuid) to service_role;

commit;
