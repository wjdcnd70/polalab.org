-- Store contact email addresses privately without creating or inviting Auth users.
create table if not exists public.member_contacts (
    member_id text primary key references public.members(id) on delete cascade,
    email text not null
);

alter table public.member_contacts enable row level security;
revoke all on public.member_contacts from anon, authenticated;
grant select, insert, update, delete on public.member_contacts to service_role;
