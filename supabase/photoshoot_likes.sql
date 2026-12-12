-- Run once in the Supabase SQL Editor. Likes belong to the Episode One photoshoot.
create table if not exists public.episode_one_photoshoot_likes (
  browser_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.episode_one_photoshoot_likes enable row level security;

create or replace function public.episode_one_photoshoot_likes(p_browser_id uuid, p_like boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_browser_id is null then raise exception 'Browser key is required'; end if;
  if p_like then
    insert into public.episode_one_photoshoot_likes(browser_id)
    values(p_browser_id) on conflict do nothing;
  end if;
  return jsonb_build_object(
    'count', (select count(*) from public.episode_one_photoshoot_likes),
    'liked', exists(select 1 from public.episode_one_photoshoot_likes where browser_id = p_browser_id)
  );
end;
$$;
revoke all on table public.episode_one_photoshoot_likes from anon, authenticated;
revoke all on function public.episode_one_photoshoot_likes(uuid, boolean) from public, anon, authenticated;
grant select, insert on table public.episode_one_photoshoot_likes to service_role;
grant execute on function public.episode_one_photoshoot_likes(uuid, boolean) to service_role;
