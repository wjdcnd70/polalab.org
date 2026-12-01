insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'research-activity-assets',
    'research-activity-assets',
    true,
    20971520,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view research activity assets" on storage.objects;
create policy "Public can view research activity assets"
    on storage.objects for select to public
    using (bucket_id = 'research-activity-assets');

drop policy if exists "Admins can upload research activity assets" on storage.objects;
create policy "Admins can upload research activity assets"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'research-activity-assets' and public.is_member_admin());

drop policy if exists "Admins can update research activity assets" on storage.objects;
create policy "Admins can update research activity assets"
    on storage.objects for update to authenticated
    using (bucket_id = 'research-activity-assets' and public.is_member_admin())
    with check (bucket_id = 'research-activity-assets' and public.is_member_admin());

drop policy if exists "Admins can delete research activity assets" on storage.objects;
create policy "Admins can delete research activity assets"
    on storage.objects for delete to authenticated
    using (bucket_id = 'research-activity-assets' and public.is_member_admin());
