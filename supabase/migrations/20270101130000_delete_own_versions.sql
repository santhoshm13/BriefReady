create policy delete_own_versions on public.briefready_versions
  for delete to authenticated
  using (owner_id = (select auth.uid()));

grant delete on public.briefready_versions to authenticated;
