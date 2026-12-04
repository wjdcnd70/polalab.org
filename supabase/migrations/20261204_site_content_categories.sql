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

alter table public.site_content_categories enable row level security;

drop policy if exists "Public can read site content categories" on public.site_content_categories;
create policy "Public can read site content categories"
    on public.site_content_categories for select to anon, authenticated using (true);

revoke all on public.site_content_categories from anon, authenticated;
grant select on public.site_content_categories to anon, authenticated;
grant select, insert, update, delete on public.site_content_categories to service_role;
