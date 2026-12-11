begin;

update public.research_activities
set activity_field = '정책·법령 연구'
where activity_field in ('입법', '교육', '연구');

delete from public.research_activities
where activity_field = '공지사항';

update public.site_content_categories
set display_order = display_order + 100;

update public.site_content_categories
set category_key = 'policy-law-research',
    category_label = '정책·법령 연구',
    category_group = 'activity',
    display_order = 1
where category_key = 'legislation';

insert into public.site_content_categories (category_key, category_label, category_group, display_order)
values ('public-interest', '공익활동', 'activity', 2)
on conflict (category_key) do update set
    category_label = excluded.category_label,
    category_group = excluded.category_group,
    display_order = excluded.display_order;

update public.site_content_categories
set display_order = 3
where category_key = 'other';

update public.site_content_categories
set display_order = 4
where category_key = 'press';

update public.site_content_categories
set display_order = 5
where category_key = 'oksam-library';

delete from public.site_content_categories
where category_key in ('education', 'research', 'notice');

commit;
