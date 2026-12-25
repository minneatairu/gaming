-- Sequential per-chapter certificate numbers issued once per visitor per chapter.
begin;

create table if not exists public.certificate_counters (
  chapter integer primary key check (chapter >= 1 and chapter <= 99),
  last_seq bigint not null default 0 check (last_seq >= 0)
);

create table if not exists public.certificates (
  visitor uuid not null,
  chapter integer not null check (chapter >= 1 and chapter <= 99),
  seq bigint not null check (seq >= 1),
  certificate_number text not null unique,
  username text,
  issued_at timestamptz not null default clock_timestamp(),
  primary key (visitor, chapter),
  unique (chapter, seq)
);

alter table public.certificate_counters enable row level security;
alter table public.certificates enable row level security;
revoke all on public.certificate_counters, public.certificates from public, anon, authenticated;

create or replace function public.issue_certificate(
  p_visitor uuid,
  p_chapter integer,
  p_username text default null
)
returns table (
  certificate_number text,
  chapter integer,
  seq bigint,
  issued_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_row public.certificates%rowtype;
  next_seq bigint;
  formatted_number text;
  clean_username text;
begin
  if p_chapter is null or p_chapter < 1 or p_chapter > 99 then
    raise exception 'Invalid chapter number';
  end if;

  select * into existing_row
    from public.certificates c
    where c.visitor = p_visitor and c.chapter = p_chapter;

  if found then
    return query
      select existing_row.certificate_number, existing_row.chapter, existing_row.seq, existing_row.issued_at;
    return;
  end if;

  insert into public.certificate_counters (chapter, last_seq)
    values (p_chapter, 0)
    on conflict (chapter) do nothing;

  -- Serialize issuance per chapter so concurrent requests receive unique sequential numbers.
  select cc.last_seq into next_seq
    from public.certificate_counters cc
    where cc.chapter = p_chapter
    for update;

  -- Re-check after acquiring the chapter lock in case the same visitor raced with itself.
  select * into existing_row
    from public.certificates c
    where c.visitor = p_visitor and c.chapter = p_chapter;

  if found then
    return query
      select existing_row.certificate_number, existing_row.chapter, existing_row.seq, existing_row.issued_at;
    return;
  end if;

  next_seq := next_seq + 1;
  update public.certificate_counters cc
    set last_seq = next_seq
    where cc.chapter = p_chapter;

  formatted_number := 'BBL-' || lpad(p_chapter::text, 2, '0') || '-' || lpad(next_seq::text, 4, '0');
  clean_username := nullif(left(btrim(coalesce(p_username, '')), 64), '');

  insert into public.certificates (visitor, chapter, seq, certificate_number, username)
    values (p_visitor, p_chapter, next_seq, formatted_number, clean_username)
    returning * into existing_row;

  return query
    select existing_row.certificate_number, existing_row.chapter, existing_row.seq, existing_row.issued_at;
end;
$$;

revoke all on function public.issue_certificate(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.issue_certificate(uuid, integer, text) to service_role;
grant select on public.certificates to service_role;

commit;
