create table public.briefready_versions (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null,
  revision integer not null check (revision > 0),
  title text not null check (char_length(btrim(title)) between 1 and 90),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object' and snapshot ?& array['text','source','result']
    and jsonb_typeof(snapshot->'text') = 'string'
    and jsonb_typeof(snapshot->'source') = 'string'
    and octet_length(snapshot::text) <= 2000000
  ),
  saved_at timestamptz not null default now(),
  primary key (owner_id, project_id, revision)
);
alter table public.briefready_versions enable row level security;
revoke all on public.briefready_versions from public, anon, authenticated;
grant select, insert (project_id, revision, title, snapshot) on public.briefready_versions to authenticated;
create policy read_own_versions on public.briefready_versions for select to authenticated
  using (owner_id = (select auth.uid()));
create policy save_own_versions on public.briefready_versions for insert to authenticated
  with check (owner_id = (select auth.uid()));
create view public.briefready_projects with (security_invoker = true) as
  select distinct on (project_id) project_id, revision, title, saved_at
  from public.briefready_versions
  order by project_id, revision desc;
revoke all on public.briefready_projects from public, anon, authenticated;
grant select on public.briefready_projects to authenticated;
