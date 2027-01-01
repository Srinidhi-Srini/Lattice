begin;

create table public.lattice_reader_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 40),
  interests text[] not null default '{}' check (
    cardinality(interests) <= 10 and interests <@ array[
      'Physics', 'Math', 'Astronomy', 'MatSci', 'Computer Science', 'Economics',
      'Electrical Engineering', 'Quantitative Biology', 'Quantitative Finance', 'Statistics'
    ]::text[]
  )
);

create table public.lattice_reader_likes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  paper_id text not null check (length(paper_id) between 1 and 48),
  created_at timestamptz not null default now(),
  primary key (user_id, paper_id)
);

create table public.lattice_reader_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paper_id text not null check (length(paper_id) between 1 and 48),
  body text not null check (length(btrim(body)) between 1 and 1200),
  created_at timestamptz not null default now()
);

create index lattice_likes_recent on public.lattice_reader_likes (created_at);
create index lattice_comments_recent on public.lattice_reader_comments (created_at);
create index lattice_comments_thread on public.lattice_reader_comments (paper_id, created_at desc, id desc);
create index lattice_comments_author on public.lattice_reader_comments (user_id, created_at desc);

alter table public.lattice_reader_profiles enable row level security;
alter table public.lattice_reader_likes enable row level security;
alter table public.lattice_reader_comments enable row level security;

revoke all on public.lattice_reader_profiles, public.lattice_reader_likes, public.lattice_reader_comments from public, anon, authenticated;
grant select, insert, update on public.lattice_reader_profiles to authenticated;
grant select, delete on public.lattice_reader_likes to authenticated;
grant insert (paper_id) on public.lattice_reader_likes to authenticated;

create policy lattice_own_profile on public.lattice_reader_profiles
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy lattice_read_own_likes on public.lattice_reader_likes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy lattice_delete_own_likes on public.lattice_reader_likes
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy lattice_add_own_likes on public.lattice_reader_likes
  for insert to authenticated with check ((select auth.uid()) = user_id and exists (
    select 1 from public.lattice_visual_revisions v where v.arxiv_id = paper_id and v.reviewed_at is not null
  ));

create function public.read_lattice_comments(
  p_paper_id text, p_before_date timestamptz default null, p_before_id uuid default null
) returns table(id uuid, body text, display_name text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.body, coalesce(p.display_name, 'Reader'), c.created_at, c.user_id = (select auth.uid())
  from public.lattice_reader_comments c
  left join public.lattice_reader_profiles p on p.user_id = c.user_id
  where (select auth.uid()) is not null and c.paper_id = p_paper_id
    and exists (select 1 from public.lattice_visual_revisions v where v.arxiv_id = c.paper_id and v.reviewed_at is not null)
    and (p_before_date is null or (c.created_at, c.id) < (p_before_date, p_before_id))
  order by c.created_at desc, c.id desc
  limit 31;
$$;

create function public.post_lattice_comment(p_paper_id text, p_body text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  reader uuid := auth.uid();
begin
  if reader is null then
    raise exception 'Sign in to comment.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.lattice_visual_revisions v where v.arxiv_id = p_paper_id and v.reviewed_at is not null) then
    raise exception 'This discussion is unavailable.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(reader::text, 1));
  if (select count(*) from public.lattice_reader_comments c
      where c.user_id = reader and c.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Comment limit reached. Try again later.' using errcode = '54000';
  end if;
  insert into public.lattice_reader_comments (user_id, paper_id, body)
  values (reader, p_paper_id, btrim(p_body));
end;
$$;

create function public.delete_lattice_comment(p_comment_id uuid)
returns void language sql volatile security definer set search_path = ''
as $$
  delete from public.lattice_reader_comments
  where id = p_comment_id and user_id = (select auth.uid());
$$;

create function public.lattice_discovery()
returns table(recommended text[], trending text[])
language sql stable security definer set search_path = ''
as $$
  with reader as (select auth.uid() as id),
  preference as (
    select p.interests from public.lattice_reader_profiles p cross join reader r where p.user_id = r.id
  ),
  liked_fields as (
    select p.field, count(*) as likes
    from public.lattice_reader_likes l
    join public.lattice_archive p on p.arxiv_id = l.paper_id
    cross join reader r where l.user_id = r.id
    group by p.field
  ),
  recent as (
    select l.paper_id, l.user_id from public.lattice_reader_likes l where l.created_at > now() - interval '7 days'
    union
    select c.paper_id, c.user_id from public.lattice_reader_comments c where c.created_at > now() - interval '7 days'
  ),
  popular as (
    select r.paper_id, count(*) as readers from recent r group by r.paper_id having count(*) >= 3
  )
  select array(
    select p.arxiv_id
    from public.lattice_archive p
    left join liked_fields l on l.field = p.field
    left join preference f on true
    where p.summary is not null and (l.likes is not null or p.field = any(f.interests))
      and not exists (
        select 1 from public.lattice_reader_likes seen cross join reader r
        where seen.user_id = r.id and seen.paper_id = p.arxiv_id
      )
    order by (p.field = any(f.interests)) desc nulls last, l.likes desc nulls last, p.published_at desc, p.arxiv_id desc
    limit 10
  ), array(
    select p.arxiv_id
    from popular r join public.lattice_archive p on p.arxiv_id = r.paper_id
    where p.summary is not null
    order by r.readers desc, p.published_at desc, p.arxiv_id desc
    limit 8
  );
$$;

revoke all on function public.read_lattice_comments(text, timestamptz, uuid),
  public.post_lattice_comment(text, text), public.delete_lattice_comment(uuid), public.lattice_discovery()
  from public, anon, authenticated;
grant execute on function public.read_lattice_comments(text, timestamptz, uuid),
  public.post_lattice_comment(text, text), public.delete_lattice_comment(uuid) to authenticated;
grant execute on function public.lattice_discovery() to anon, authenticated;

commit;
