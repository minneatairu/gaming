-- Run once in the Supabase SQL Editor to enable the shared ??? response count.
create table if not exists public.episode_one_venus_search_responses (
  response_id uuid primary key
);
alter table public.episode_one_venus_search_responses enable row level security;

create or replace function public.episode_one_venus_search_response_count(p_response_id uuid)
returns bigint
language plpgsql
set search_path = ''
as $$
begin
  if p_response_id is not null then
    insert into public.episode_one_venus_search_responses (response_id)
    values (p_response_id)
    on conflict (response_id) do nothing;
  end if;

  return (select count(*) from public.episode_one_venus_search_responses);
end;
$$;

revoke all on table public.episode_one_venus_search_responses from public, anon, authenticated;
revoke all on function public.episode_one_venus_search_response_count(uuid) from public, anon, authenticated;
grant select, insert on table public.episode_one_venus_search_responses to service_role;
grant execute on function public.episode_one_venus_search_response_count(uuid) to service_role;
