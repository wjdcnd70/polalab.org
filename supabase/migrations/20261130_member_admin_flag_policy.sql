alter table public.member_access
    drop constraint if exists member_access_role_target;
alter table public.member_access
    add constraint member_access_role_target check (is_admin or member_id is not null);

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

drop policy if exists "Admins can update member admin flags" on public.member_access;
create policy "Admins can update member admin flags"
    on public.member_access for update to authenticated
    using (public.is_member_admin())
    with check (public.is_member_admin());

revoke all on public.member_access from anon, authenticated;
grant select (user_id, member_id, is_admin) on public.member_access to authenticated;
grant update (is_admin) on public.member_access to authenticated;
