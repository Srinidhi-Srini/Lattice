-- Apply to an archive already using the original visual schema.
begin;

alter table public.lattice_visual_revisions
  drop constraint if exists lattice_visual_revisions_format_version_check;
alter table public.lattice_visual_revisions
  add constraint lattice_visual_revisions_format_version_check check (format_version in (1, 2));

create or replace view public.lattice_archive with (security_invoker = true) as
  select distinct on (p.arxiv_id)
    p.arxiv_id, p.arxiv_version_id, p.field, p.group_name, p.primary_category, p.categories,
    p.title, p.authors, p.abstract, p.published_at, r.summary
  from public.lattice_papers p
  left join public.lattice_visual_revisions r
    on r.arxiv_id = p.arxiv_id and r.version = p.version
    and r.reviewed_at is not null
  order by p.arxiv_id, (r.summary is not null) desc, p.version desc, r.format_version desc nulls last;

commit;
