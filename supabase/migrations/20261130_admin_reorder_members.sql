alter table public.member_access
    drop constraint if exists member_access_role_target;
alter table public.member_access
    add constraint member_access_role_target check (is_admin or member_id is not null);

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
