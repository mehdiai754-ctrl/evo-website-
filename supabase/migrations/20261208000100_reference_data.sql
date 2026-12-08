-- Production reference data: delivery zones, rates, governorates and VAT. Not sample data.
-- Same UUIDs as the old seed, so local sample orders keep their links. Prices are editable later in admin.

insert into public.shipping_zones (id, name, position) values
  ('19357a6a-d84f-0bf1-0045-ff4c02d4e459', 'Grand Tunis', 0),
  ('b71c34db-ebf4-93e6-9720-28b17ce17bcd', 'North & Coast', 1),
  ('5af111cc-ac49-26cf-614c-7ed59d0bba88', 'Centre & South', 2)
on conflict do nothing;

insert into public.shipping_methods (id, code, name, position) values
  ('a3ba7903-967e-563f-1d78-09d7f7ee33d2', 'standard', 'Standard delivery', 0)
on conflict do nothing;

insert into public.shipping_rates (zone_id, method_id, rate_millimes, free_threshold_millimes, eta_text) values
  ('19357a6a-d84f-0bf1-0045-ff4c02d4e459', 'a3ba7903-967e-563f-1d78-09d7f7ee33d2', 7000, 250000, '1–2 business days'),
  ('b71c34db-ebf4-93e6-9720-28b17ce17bcd', 'a3ba7903-967e-563f-1d78-09d7f7ee33d2', 8000, 250000, '2–3 business days'),
  ('5af111cc-ac49-26cf-614c-7ed59d0bba88', 'a3ba7903-967e-563f-1d78-09d7f7ee33d2', 9000, 250000, '3–4 business days')
on conflict do nothing;

insert into public.governorates (id, name, zone_id) values
  ('a7e84497-73f8-ce86-c1ff-3ea2428ab858', 'Tunis', '19357a6a-d84f-0bf1-0045-ff4c02d4e459'),
  ('cf3c1e2f-be91-ce4d-5524-ed145ec3a930', 'Ariana', '19357a6a-d84f-0bf1-0045-ff4c02d4e459'),
  ('3b84d2ce-cc04-4a37-fdf8-0341d68b373d', 'Ben Arous', '19357a6a-d84f-0bf1-0045-ff4c02d4e459'),
  ('ad121cec-d502-8dfc-a095-f33160c780af', 'Manouba', '19357a6a-d84f-0bf1-0045-ff4c02d4e459'),
  ('c2ee33aa-3928-bc04-db12-47f7ee62e1dd', 'Nabeul', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('f36c5cd1-a41a-5e5e-7a5a-73da6848a92f', 'Zaghouan', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('e4e55b60-7f31-1694-cc26-104071ccba4d', 'Bizerte', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('d3106658-df86-cd5c-abd9-1d803fdbfe66', 'Béja', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('7a43d337-3199-95f3-5077-0e0e59b1a03d', 'Jendouba', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('13460a44-8df6-1981-49b5-2a9a8d084628', 'Le Kef', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('3a69a814-e348-fafa-8477-9bf135c7ea0d', 'Siliana', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('cc376f02-458d-3e1c-3c31-e00786a01733', 'Sousse', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('ab7ff599-e725-f559-a984-930eb9403e74', 'Monastir', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('16c491a1-e151-7f27-4830-6caba3df9416', 'Mahdia', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('584a0d20-66dd-ded9-2c6c-609242e85df8', 'Sfax', 'b71c34db-ebf4-93e6-9720-28b17ce17bcd'),
  ('99ce78b0-3615-87f0-b0ba-21a9a1333305', 'Kairouan', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('d042c4be-d34d-9cc5-a608-b5b07e5aeb5e', 'Kasserine', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('5dfec2c5-2298-d0c3-2212-1e0b56e04adf', 'Sidi Bouzid', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('3d0d38b8-0993-ac3b-1c62-fb9b6558cf66', 'Gabès', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('443d9602-82c2-54fb-47c2-abf76cf0bb8f', 'Medenine', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('5a57ed40-4912-ef99-12a2-eaeb48f84ea6', 'Tataouine', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('1578eab2-32e5-c032-0557-3c0ec186b51a', 'Gafsa', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('173a48cc-59c5-b5f8-8685-448ef2c4dbe3', 'Tozeur', '5af111cc-ac49-26cf-614c-7ed59d0bba88'),
  ('b797b7be-f53d-cfa8-be65-811b63d82917', 'Kebili', '5af111cc-ac49-26cf-614c-7ed59d0bba88')
on conflict do nothing;

insert into public.store_settings (key, value) values ('tax', '{"vat_rate_bps":1900}'::jsonb)
on conflict do nothing;
