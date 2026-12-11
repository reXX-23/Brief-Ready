-- Repair existing projects without changing the private bucket or stored files.
-- In the original policy, unqualified "name" resolves to workspaces.name
-- inside the subquery, so uploads and cleanup fail the membership check.
begin;

alter policy workspace_file_insert on storage.objects
  with check (
    bucket_id = 'workspace-files' and exists (
      select 1 from public.workspaces w
      where w.id::text = (storage.foldername(storage.objects.name))[1]
        and public.workspace_access(w.id, true)
    )
  );

alter policy workspace_file_delete on storage.objects
  using (
    bucket_id = 'workspace-files' and exists (
      select 1 from public.workspaces w
      where w.id::text = (storage.foldername(storage.objects.name))[1]
        and public.workspace_access(w.id, true)
    )
  );

commit;
