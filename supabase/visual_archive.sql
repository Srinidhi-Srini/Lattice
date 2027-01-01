begin;

create table public.lattice_papers (
  arxiv_id text not null check (arxiv_id ~ '^([0-9]{4}\.[0-9]{4,5}|[a-z][a-z.-]*/[0-9]{7})$'),
  version integer not null check (version > 0),
  arxiv_version_id text not null check (arxiv_version_id = arxiv_id || 'v' || version),
  group_name text not null check (group_name in ('Physics', 'Math', 'Computer Science', 'Economics', 'Electrical Engineering', 'Quantitative Biology', 'Quantitative Finance', 'Statistics')),
  field text not null check (field = group_name or (group_name = 'Physics' and field in ('Astronomy', 'MatSci'))),
  primary_category text not null,
  categories text[] not null check (primary_category = any (categories)),
  title text not null check (length(btrim(title)) between 1 and 700),
  authors text[] not null check (cardinality(authors) > 0),
  abstract text not null check (length(btrim(abstract)) between 1 and 15000),
  published_at timestamptz not null,
  updated_at timestamptz not null,
  primary key (arxiv_id, version)
);

create index lattice_papers_feed on public.lattice_papers (published_at desc, arxiv_id desc);
create index lattice_papers_field on public.lattice_papers (field, published_at desc, arxiv_id desc);

create table public.lattice_visual_revisions (
  arxiv_id text not null,
  version integer not null,
  format_version integer not null check (format_version in (1, 2, 3)),
  summary jsonb not null check (
    jsonb_typeof(summary) = 'object'
    and (summary->'formatVersion' = to_jsonb(format_version)) is true
    and (summary->>'paperVersion' = arxiv_id || 'v' || version) is true
    and (summary->>'sourceScope' in ('html', 'pdf', 'abstract')) is true
    and (jsonb_typeof(summary->'slides') = 'array') is true
    and jsonb_array_length(summary->'slides') between 4 and 7
  ),
  model text not null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  primary key (arxiv_id, version, format_version),
  foreign key (arxiv_id, version) references public.lattice_papers(arxiv_id, version) on delete cascade
);

alter table public.lattice_papers enable row level security;
alter table public.lattice_visual_revisions enable row level security;

revoke all on public.lattice_papers, public.lattice_visual_revisions from public, anon, authenticated;
grant select on public.lattice_papers, public.lattice_visual_revisions to anon, authenticated;
grant select, insert, update on public.lattice_papers, public.lattice_visual_revisions to service_role;

create policy lattice_public_papers on public.lattice_papers for select to anon, authenticated using (true);
create policy lattice_reviewed_only on public.lattice_visual_revisions for select to anon, authenticated using (reviewed_at is not null);

create view public.lattice_archive with (security_invoker = true) as
  select distinct on (p.arxiv_id)
    p.arxiv_id, p.arxiv_version_id, p.field, p.group_name, p.primary_category, p.categories,
    p.title, p.authors, p.abstract, p.published_at, r.summary
  from public.lattice_papers p
  left join public.lattice_visual_revisions r
    on r.arxiv_id = p.arxiv_id and r.version = p.version
    and r.reviewed_at is not null
  order by p.arxiv_id, (r.summary is not null) desc, p.version desc, r.format_version desc nulls last;

revoke all on public.lattice_archive from public, anon, authenticated;
grant select on public.lattice_archive to anon, authenticated, service_role;

create function public.browse_lattice_archive(
  p_query text default '',
  p_field text default 'All',
  p_ids text[] default null,
  p_before_date timestamptz default null,
  p_before_id text default null
)
returns setof public.lattice_archive
language sql stable security invoker set search_path = ''
as $$
  with term as (select lower(btrim(left(coalesce(p_query, ''), 120))) as value)
  select paper.*
  from public.lattice_archive paper cross join term
  where (p_field = 'All' or paper.field = p_field or paper.group_name = p_field)
    and (p_ids is null or paper.arxiv_id = any (p_ids[1:100]))
    and (p_before_date is null or (paper.published_at, paper.arxiv_id) < (p_before_date, p_before_id))
    and (term.value = '' or strpos(lower(paper.title), term.value) > 0
      or exists (select 1 from unnest(paper.categories || paper.authors) text_value where strpos(lower(text_value), term.value) > 0))
  order by paper.published_at desc, paper.arxiv_id desc
  limit 21;
$$;

revoke all on function public.browse_lattice_archive(text, text, text[], timestamptz, text) from public, anon, authenticated;
grant execute on function public.browse_lattice_archive(text, text, text[], timestamptz, text) to anon, authenticated;

create table public.lattice_visual_requests (
  requested_id text primary key,
  resolved_id text,
  status text not null default 'queued' check (status in ('queued', 'processing', 'review', 'ready', 'unavailable', 'retry')),
  attempts integer not null default 0,
  requested_at timestamptz not null default now(),
  claimed_at timestamptz
);
alter table public.lattice_visual_requests enable row level security;
revoke all on public.lattice_visual_requests from public, anon, authenticated;
grant select, insert, update on public.lattice_visual_requests to service_role;

create function public.request_lattice_visual(p_requested_id text)
returns table(state text, paper_id text)
language plpgsql security definer set search_path = ''
as $$
declare
  requested text := btrim(coalesce(p_requested_id, ''));
  canonical text;
  previous public.lattice_visual_requests%rowtype;
begin
  if not (requested ~ '^([0-9]{4}\.[0-9]{4,5}|[a-z][a-z.-]*/[0-9]{7})(v[1-9][0-9]{0,8})?$')
      or length(requested) > 55 then
    return query select 'invalid'::text, null::text;
    return;
  end if;
  canonical := regexp_replace(requested, 'v[1-9][0-9]*$', '');
  if exists (
    select 1 from public.lattice_visual_revisions r
    where r.arxiv_id = canonical and r.reviewed_at is not null
      and (canonical = requested or r.summary->>'paperVersion' = requested)
  ) then
    return query select 'ready'::text, canonical;
    return;
  end if;

  -- Serialize the admission check across API instances so the quota holds under concurrency.
  perform pg_advisory_xact_lock(270015510);
  select q.* into previous from public.lattice_visual_requests q where q.requested_id = requested;
  if found and (previous.status in ('queued', 'processing', 'review', 'ready')
               or previous.requested_at > now() - interval '24 hours') then
    return query select previous.status, previous.resolved_id;
    return;
  end if;

  if (select count(*) from public.lattice_visual_requests q where q.requested_at > now() - interval '1 hour') >= 12
     or (select count(*) from public.lattice_visual_requests q where q.status in ('queued', 'processing')) >= 48 then
    return query select 'rate_limited'::text, null::text;
    return;
  end if;

  insert into public.lattice_visual_requests (requested_id) values (requested)
  on conflict (requested_id) do update set status = 'queued', requested_at = now(), claimed_at = null;
  return query select 'queued'::text, null::text;
end;
$$;

create function public.claim_lattice_visual_request()
returns table(request_id text, ticket integer)
language sql volatile security invoker set search_path = ''
as $$
  with eligible as (
    select q.requested_id from public.lattice_visual_requests q
    where q.status = 'queued' or (q.status = 'processing' and q.claimed_at < now() - interval '30 minutes')
    order by q.requested_at, q.requested_id
    for update skip locked limit 1
  )
  update public.lattice_visual_requests q
  set status = 'processing', attempts = q.attempts + 1, claimed_at = now()
  from eligible e where e.requested_id = q.requested_id
  returning q.requested_id, q.attempts;
$$;

revoke all on function public.request_lattice_visual(text), public.claim_lattice_visual_request() from public, anon, authenticated;
grant execute on function public.request_lattice_visual(text), public.claim_lattice_visual_request() to service_role;
-- To open public requests after verification, grant request_lattice_visual(text) to anon, authenticated.
commit;
