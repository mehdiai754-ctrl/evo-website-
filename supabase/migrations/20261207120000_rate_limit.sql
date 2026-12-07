-- B4: fixed-window rate limiter (PLAN.md key decisions). Server-only: lives in `private`, called over DATABASE_URL.
-- Returns true while the caller is within `max_hits` for the current window.
create function private.rate_limit_hit(p_key text, max_hits int, window_seconds int) returns boolean
language plpgsql set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / window_seconds) * window_seconds);
  n int;
begin
  -- shortcut: old windows are purged per key on its next hit; add a pg_cron sweep (B6) if idle keys pile up.
  delete from public.rate_limits where key = p_key and window_start < w;
  insert into public.rate_limits as r (key, window_start, count) values (p_key, w, 1)
    on conflict (key, window_start) do update set count = r.count + 1
    returning r.count into n;
  return n <= max_hits;
end $$;

revoke all on function private.rate_limit_hit(text, int, int) from public, anon, authenticated;
