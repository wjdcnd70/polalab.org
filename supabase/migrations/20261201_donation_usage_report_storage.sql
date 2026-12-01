insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('donation-usage-reports', 'donation-usage-reports', true, 20971520, array['application/pdf'])
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view donation usage report PDFs" on storage.objects;
create policy "Public can view donation usage report PDFs"
    on storage.objects for select to public
    using (bucket_id = 'donation-usage-reports');

drop policy if exists "Admins can upload donation usage report PDFs" on storage.objects;
create policy "Admins can upload donation usage report PDFs"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'donation-usage-reports' and public.is_member_admin());

drop policy if exists "Admins can delete donation usage report PDFs" on storage.objects;
create policy "Admins can delete donation usage report PDFs"
    on storage.objects for delete to authenticated
    using (bucket_id = 'donation-usage-reports' and public.is_member_admin());
