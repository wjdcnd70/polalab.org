create table if not exists public.research_activities (
    activity_date date not null,
    activity_id uuid primary key default gen_random_uuid(),
    activity_field text not null check (length(btrim(activity_field)) > 0),
    cover_image_path text not null check (length(btrim(cover_image_path)) > 0),
    title text not null check (length(btrim(title)) > 0),
    content text not null default '',
    attachment_path text not null check (length(btrim(attachment_path)) > 0),
    display_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists research_activities_order_idx
    on public.research_activities (display_order, activity_date desc, created_at desc);

alter table public.research_activities enable row level security;

drop policy if exists "Public can read research activities" on public.research_activities;
create policy "Public can read research activities"
    on public.research_activities for select to anon, authenticated using (true);

drop policy if exists "Admins can manage research activities" on public.research_activities;
create policy "Admins can manage research activities"
    on public.research_activities for all to authenticated
    using (public.is_member_admin())
    with check (public.is_member_admin());

revoke all on public.research_activities from anon, authenticated;
grant select on public.research_activities to anon, authenticated;
grant insert, update, delete on public.research_activities to authenticated;
grant select, insert, update, delete on public.research_activities to service_role;

create or replace function public.set_research_activity_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists set_research_activity_updated_at on public.research_activities;
create trigger set_research_activity_updated_at
    before update on public.research_activities
    for each row execute function public.set_research_activity_updated_at();
