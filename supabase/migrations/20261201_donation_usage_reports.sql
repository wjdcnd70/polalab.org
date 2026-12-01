create table if not exists public.donation_usage_reports (
    report_year smallint primary key check (report_year between 1900 and 9999),
    statement_pdf_path text not null check (right(lower(statement_pdf_path), 4) = '.pdf')
);

alter table public.donation_usage_reports enable row level security;

drop policy if exists "Public can read donation usage reports" on public.donation_usage_reports;
create policy "Public can read donation usage reports"
    on public.donation_usage_reports for select to anon, authenticated using (true);

drop policy if exists "Admins can manage donation usage reports" on public.donation_usage_reports;
create policy "Admins can manage donation usage reports"
    on public.donation_usage_reports for all to authenticated
    using (public.is_member_admin())
    with check (public.is_member_admin());

revoke all on public.donation_usage_reports from anon, authenticated;
grant select on public.donation_usage_reports to anon, authenticated;
grant insert, update, delete on public.donation_usage_reports to authenticated;
grant select, insert, update, delete on public.donation_usage_reports to service_role;
