-- Newer hosted projects no longer auto-grant public tables to service_role (local still does).
-- service_role is the server-only secret key (admin:create script); it bypasses RLS by design.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
