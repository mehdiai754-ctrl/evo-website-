-- Storage buckets (PLAN.md §10). The server also re-checks size and magic bytes before upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images',  'product-images',  true, 10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  -- 50 MB for hero video; the 10 MB image cap is enforced by the upload action.
  ('campaign-images', 'campaign-images', true, 52428800, array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm']),
  ('lookbook-images', 'lookbook-images', true, 10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  -- SVG left out: it can carry scripts. Add it only behind sanitisation.
  ('brand-assets',    'brand-assets',    true, 5242880,  array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- Public buckets serve files by URL without a SELECT policy, so the public gets no listing.
-- Admins get SELECT too: upsert/replace needs INSERT + SELECT + UPDATE.
create policy "admins read evo media" on storage.objects for select to authenticated
  using (bucket_id in ('product-images','campaign-images','lookbook-images','brand-assets') and (select private.is_admin()));
create policy "admins upload evo media" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-images','campaign-images','lookbook-images','brand-assets') and (select private.is_admin()));
create policy "admins update evo media" on storage.objects for update to authenticated
  using (bucket_id in ('product-images','campaign-images','lookbook-images','brand-assets') and (select private.is_admin()))
  with check (bucket_id in ('product-images','campaign-images','lookbook-images','brand-assets') and (select private.is_admin()));
create policy "admins delete evo media" on storage.objects for delete to authenticated
  using (bucket_id in ('product-images','campaign-images','lookbook-images','brand-assets') and (select private.is_admin()));
