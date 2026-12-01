-- Required by the Cloudflare Pages server function that manages member profiles.
-- This does not grant table access to anon or authenticated clients.
grant select, insert, update, delete on public.members to service_role;
grant select, insert, update, delete on public.member_access to service_role;
