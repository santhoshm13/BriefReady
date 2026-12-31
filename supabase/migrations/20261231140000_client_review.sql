create schema if not exists briefready_private;
revoke all on schema briefready_private from public;
create table public.briefready_reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  project_id uuid not null,
  revision integer not null,
  brief jsonb not null check(jsonb_typeof(brief)='object' and octet_length(brief::text)<=150000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '7 days'),
  revoked boolean not null default false,
  response jsonb,
  answered_at timestamptz,
  foreign key (owner_id,project_id,revision) references public.briefready_versions(owner_id,project_id,revision) on delete cascade
);
create index briefready_owner_reviews on public.briefready_reviews(owner_id,created_at desc);
alter table public.briefready_reviews enable row level security;
revoke all on public.briefready_reviews from public,anon,authenticated;
grant select,insert(project_id,revision,brief),update(revoked) on public.briefready_reviews to authenticated;
create policy review_read on public.briefready_reviews for select to authenticated using(owner_id=(select auth.uid()));
create policy review_create on public.briefready_reviews for insert to authenticated with check(owner_id=(select auth.uid()));
create policy review_revoke on public.briefready_reviews for update to authenticated
  using(owner_id=(select auth.uid()) and not revoked)
  with check(owner_id=(select auth.uid()) and revoked);

create function briefready_private.review_link(link uuid,answer jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare data jsonb;
begin
  if answer is null then
    select brief into data from public.briefready_reviews
    where id=link and not revoked and expires_at>now() and answered_at is null;
    return data;
  end if;
  if jsonb_typeof(answer)<>'object' or octet_length(answer::text)>30000
    or coalesce(answer->>'decision','') not in ('approve','changes')
    or jsonb_typeof(answer->'tasks') is distinct from 'array'
    or jsonb_typeof(answer->'answers') is distinct from 'array'
    or jsonb_typeof(answer->'note') is distinct from 'string'
    or exists(select 1 from jsonb_array_elements(answer->'answers') v where jsonb_typeof(v)<>'string' or length(v#>>'{}')>500)
    or exists(select 1 from jsonb_array_elements(answer->'tasks') v where jsonb_typeof(v)<>'boolean' or (answer->>'decision'='approve' and v<>'true'::jsonb))
    then return null;
  end if;
  update public.briefready_reviews set response=answer,answered_at=now()
  where id=link and not revoked and expires_at>now() and answered_at is null
    and jsonb_array_length(answer->'tasks')=jsonb_array_length(brief->'tasks')
    and jsonb_array_length(answer->'answers')=jsonb_array_length(brief->'questions');
  return to_jsonb(found);
end;
$$;
create function public.briefready_link(link uuid,answer jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
  select briefready_private.review_link(link,answer)
$$;
revoke all on function briefready_private.review_link(uuid,jsonb), public.briefready_link(uuid,jsonb) from public;
grant usage on schema briefready_private to anon,authenticated;
grant execute on function briefready_private.review_link(uuid,jsonb), public.briefready_link(uuid,jsonb) to anon,authenticated;
