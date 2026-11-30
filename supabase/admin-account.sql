-- 1. Replace the email with the intended administrator email.
-- 2. First invite that email from Supabase Dashboard > Authentication > Users.
-- 3. Run this against the STAGING project, then repeat only after production rollout is approved.
insert into public.member_access (user_id, member_id, is_admin)
select id, null, true
from auth.users
where lower(email) = lower('REPLACE_WITH_ADMIN_EMAIL')
on conflict (user_id) do update
set member_id = null, is_admin = true;

-- To invite a regular member, invite their email in the Dashboard and run:
-- insert into public.member_access (user_id, member_id, is_admin)
-- select id, 'member_01', false
-- from auth.users
-- where lower(email) = lower('REPLACE_WITH_MEMBER_EMAIL')
-- on conflict (user_id) do update
-- set member_id = excluded.member_id, is_admin = false;
