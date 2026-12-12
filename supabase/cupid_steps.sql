-- Run once in the Supabase SQL Editor to persist lifetime CUPID step counts across devices.
create table if not exists public.cupid_device_steps (
  cupid_id text not null check (cupid_id in ('CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV')),
  device_id uuid not null,
  step_count bigint not null default 0 check (step_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (cupid_id, device_id)
);

alter table public.cupid_device_steps enable row level security;

create or replace function public.set_cupid_device_steps(p_device_id uuid, p_counts jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cupid_id text;
  v_count bigint;
begin
  if p_counts is null or jsonb_typeof(p_counts) <> 'object' then
    raise exception 'Step counts must be a JSON object.';
  end if;

  foreach v_cupid_id in array array['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV']
  loop
    if jsonb_typeof(p_counts -> v_cupid_id) <> 'number' then
      raise exception 'A numeric count is required for %.', v_cupid_id;
    end if;
    v_count := (p_counts ->> v_cupid_id)::bigint;
    if v_count < 0 or v_count > 1000000000 then
      raise exception 'Step count is outside the allowed range.';
    end if;

    insert into public.cupid_device_steps (cupid_id, device_id, step_count)
    values (v_cupid_id, p_device_id, v_count)
    on conflict (cupid_id, device_id) do update
      set step_count = greatest(public.cupid_device_steps.step_count, excluded.step_count),
          updated_at = case
            when excluded.step_count > public.cupid_device_steps.step_count then now()
            else public.cupid_device_steps.updated_at
          end;
  end loop;
end;
$$;

create or replace function public.get_cupid_step_counts(p_device_id uuid)
returns table (cupid_id text, total_steps bigint, device_steps bigint)
language sql
stable
security definer
set search_path = public
as $$
  select ids.cupid_id,
         coalesce(sum(device_counts.step_count), 0)::bigint as total_steps,
         coalesce(max(device_counts.step_count) filter (where device_counts.device_id = p_device_id), 0)::bigint as device_steps
  from unnest(array['CUPID-I', 'CUPID-II', 'CUPID-III', 'CUPID-IV']::text[]) as ids(cupid_id)
  left join public.cupid_device_steps as device_counts
    on device_counts.cupid_id = ids.cupid_id
  group by ids.cupid_id
  order by ids.cupid_id;
$$;

revoke all on function public.set_cupid_device_steps(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.get_cupid_step_counts(uuid) from public, anon, authenticated;
grant execute on function public.set_cupid_device_steps(uuid, jsonb) to service_role;
grant execute on function public.get_cupid_step_counts(uuid) to service_role;
