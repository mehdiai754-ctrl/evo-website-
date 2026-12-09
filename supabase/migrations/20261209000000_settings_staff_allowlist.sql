-- Security audit 2026-12-09: the staff rule was a denylist (anything but payments and analytics.%), so staff could rewrite
-- 'tax' (read by checkout) or add new keys through the Data API. Staff now get an allowlist; every other key is owner-only, as in the app.
drop policy "admins write settings by role" on public.store_settings;
drop policy "admins update settings by role" on public.store_settings;
create policy "admins write settings by role" on public.store_settings for insert to authenticated
  with check ((select private.has_admin_role('owner')) or ((select private.is_admin()) and key in ('store', 'announcement')));
create policy "admins update settings by role" on public.store_settings for update to authenticated
  using ((select private.has_admin_role('owner')) or ((select private.is_admin()) and key in ('store', 'announcement')))
  with check ((select private.has_admin_role('owner')) or ((select private.is_admin()) and key in ('store', 'announcement')));
