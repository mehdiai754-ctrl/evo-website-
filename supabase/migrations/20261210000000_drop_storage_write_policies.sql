-- Security audit 2026-12-10: media goes through the server (secret key), which checks size and magic bytes.
-- These policies let any admin JWT (staff included) write to the buckets straight through the Storage API and skip those checks.
drop policy "admins read evo media" on storage.objects;
drop policy "admins upload evo media" on storage.objects;
drop policy "admins update evo media" on storage.objects;
drop policy "admins delete evo media" on storage.objects;
