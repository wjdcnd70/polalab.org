-- Run once in each Supabase project (staging and production).
create table if not exists public.members (
    id text primary key,
    name text not null,
    role text not null,
    photo_url text not null,
    career_items text[] not null default '{}',
    sort_order integer not null unique,
    updated_at timestamptz not null default now()
);

create table if not exists public.member_access (
    user_id uuid primary key references auth.users(id) on delete cascade,
    member_id text unique references public.members(id) on delete cascade,
    is_admin boolean not null default false,
    constraint member_access_role_target check (is_admin or member_id is not null)
);

create table if not exists public.member_contacts (
    member_id text primary key references public.members(id) on delete cascade,
    email text not null
);

create table if not exists public.donation_usage_reports (
    report_year smallint primary key check (report_year between 1900 and 9999),
    statement_pdf_path text not null check (right(lower(statement_pdf_path), 4) = '.pdf')
);

create table if not exists public.site_content_categories (
    category_key text primary key check (category_key ~ '^[a-z0-9-]+$'),
    category_label text not null unique check (length(btrim(category_label)) > 0),
    category_group text not null check (category_group in ('activity', 'news')),
    display_order integer not null unique check (display_order > 0)
);

insert into public.site_content_categories (category_key, category_label, category_group, display_order)
values
    ('legislation', '입법', 'activity', 1),
    ('education', '교육', 'activity', 2),
    ('research', '연구', 'activity', 3),
    ('other', '기타', 'activity', 4),
    ('notice', '공지사항', 'news', 5),
    ('press', '언론보도', 'news', 6),
    ('oksam-library', '옥샘서재', 'news', 7)
on conflict (category_key) do update set
    category_label = excluded.category_label,
    category_group = excluded.category_group,
    display_order = excluded.display_order;

create index if not exists site_content_categories_group_order_idx
    on public.site_content_categories (category_group, display_order);

alter table public.members enable row level security;
alter table public.member_access enable row level security;
alter table public.member_contacts enable row level security;
alter table public.donation_usage_reports enable row level security;
alter table public.site_content_categories enable row level security;

create or replace function public.is_member_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.member_access
        where user_id = (select auth.uid()) and is_admin
    );
$$;

create or replace function public.can_edit_member(p_member_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.member_access
        where user_id = (select auth.uid())
          and (is_admin or member_id = p_member_id)
    );
$$;

revoke all on function public.is_member_admin() from public, anon;
revoke all on function public.can_edit_member(text) from public, anon;
grant execute on function public.is_member_admin() to authenticated;
grant execute on function public.can_edit_member(text) to authenticated;

create or replace function public.admin_reorder_members(p_member_ids text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_count integer;
    max_order integer;
    offset_value integer;
begin
    if not public.is_member_admin() then
        raise exception 'Only administrators can reorder member profiles';
    end if;

    select count(*), coalesce(max(sort_order), 0)
      into current_count, max_order
      from public.members;

    if coalesce(array_length(p_member_ids, 1), 0) <> current_count
       or (select count(distinct id) from unnest(p_member_ids) as items(id)) <> current_count
       or exists (
            select id from public.members
            except
            select unnest(p_member_ids)
       ) then
        raise exception 'The member order must contain each profile exactly once';
    end if;

    offset_value := max_order + current_count + 10;
    update public.members
       set sort_order = sort_order + offset_value
     where id = any(p_member_ids);

    update public.members as member
       set sort_order = ordered.ordinal::integer
      from unnest(p_member_ids) with ordinality as ordered(id, ordinal)
     where member.id = ordered.id;
end;
$$;

revoke all on function public.admin_reorder_members(text[]) from public, anon;
grant execute on function public.admin_reorder_members(text[]) to authenticated;

create or replace function public.guard_last_member_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if old.is_admin and not new.is_admin
       and not exists (
            select 1 from public.member_access
            where is_admin and user_id <> old.user_id
       ) then
        raise exception 'At least one administrator must remain';
    end if;
    return new;
end;
$$;

revoke all on function public.guard_last_member_admin() from public, anon, authenticated;

drop trigger if exists guard_last_member_admin on public.member_access;
create trigger guard_last_member_admin
    before update of is_admin on public.member_access
    for each row execute function public.guard_last_member_admin();

drop policy if exists "Public can read member profiles" on public.members;
create policy "Public can read member profiles"
    on public.members for select to anon, authenticated using (true);

drop policy if exists "Public can read donation usage reports" on public.donation_usage_reports;
create policy "Public can read donation usage reports"
    on public.donation_usage_reports for select to anon, authenticated using (true);

drop policy if exists "Admins can manage donation usage reports" on public.donation_usage_reports;
create policy "Admins can manage donation usage reports"
    on public.donation_usage_reports for all to authenticated
    using (public.is_member_admin())
    with check (public.is_member_admin());

drop policy if exists "Public can read site content categories" on public.site_content_categories;
create policy "Public can read site content categories"
    on public.site_content_categories for select to anon, authenticated using (true);

drop policy if exists "Members and admins can update allowed profiles" on public.members;
create policy "Members and admins can update allowed profiles"
    on public.members for update to authenticated
    using (public.can_edit_member(id))
    with check (public.can_edit_member(id));

drop policy if exists "Users can read their own access" on public.member_access;
create policy "Users can read their own access"
    on public.member_access for select to authenticated
    using (user_id = (select auth.uid()) or public.is_member_admin());

drop policy if exists "Admins can update member admin flags" on public.member_access;
create policy "Admins can update member admin flags"
    on public.member_access for update to authenticated
    using (public.is_member_admin())
    with check (public.is_member_admin());

revoke all on public.members from anon, authenticated;
grant select on public.members to anon, authenticated;
grant update (name, role, photo_url, career_items, sort_order) on public.members to authenticated;
revoke all on public.member_access from anon, authenticated;
grant select (user_id, member_id, is_admin) on public.member_access to authenticated;
grant update (is_admin) on public.member_access to authenticated;
revoke all on public.member_contacts from anon, authenticated;
revoke all on public.donation_usage_reports from anon, authenticated;
grant select on public.donation_usage_reports to anon, authenticated;
grant insert, update, delete on public.donation_usage_reports to authenticated;
revoke all on public.site_content_categories from anon, authenticated;
grant select on public.site_content_categories to anon, authenticated;

-- The server-side Pages Function uses the service_role key for admin profile management.
grant select, insert, update, delete on public.members to service_role;
grant select, insert, update, delete on public.member_access to service_role;
grant select, insert, update, delete on public.member_contacts to service_role;
grant select, insert, update, delete on public.donation_usage_reports to service_role;
grant select, insert, update, delete on public.site_content_categories to service_role;

create or replace function public.guard_member_order_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.sort_order is distinct from old.sort_order
       and not public.is_member_admin() then
        raise exception 'Only administrators can change member order';
    end if;
    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists guard_member_order_change on public.members;
create trigger guard_member_order_change
    before update on public.members
    for each row execute function public.guard_member_order_change();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('donation-usage-reports', 'donation-usage-reports', true, 20971520, array['application/pdf'])
on conflict (id) do update set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view member photos" on storage.objects;
create policy "Public can view member photos"
    on storage.objects for select to public
    using (bucket_id = 'member-photos');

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

drop policy if exists "Members and admins can upload profile photos" on storage.objects;
create policy "Members and admins can upload profile photos"
    on storage.objects for insert to authenticated
    with check (
        bucket_id = 'member-photos'
        and public.can_edit_member((storage.foldername(name))[1])
    );

drop policy if exists "Members and admins can update profile photos" on storage.objects;
create policy "Members and admins can update profile photos"
    on storage.objects for update to authenticated
    using (
        bucket_id = 'member-photos'
        and public.can_edit_member((storage.foldername(name))[1])
    )
    with check (
        bucket_id = 'member-photos'
        and public.can_edit_member((storage.foldername(name))[1])
    );

drop policy if exists "Members and admins can delete profile photos" on storage.objects;
create policy "Members and admins can delete profile photos"
    on storage.objects for delete to authenticated
    using (
        bucket_id = 'member-photos'
        and public.can_edit_member((storage.foldername(name))[1])
    );
