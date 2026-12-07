-- Cash on delivery only (client decision 2026-12-07): remove everything Konnect added. Nothing was deployed, so the
-- only 'konnect' rows are local sample data; they become COD. The rate-limit purge job from the expiry migration stays.
select cron.unschedule('expire-unpaid-konnect-orders');
drop function private.expire_unpaid_konnect_orders();
drop table public.webhook_events;
alter table public.orders drop column payment_expires_at;
delete from public.store_settings where key = 'payments'; -- the COD/Konnect switches

update public.payments set provider = 'cod' where provider = 'konnect';
update public.orders set payment_method = 'cod' where payment_method = 'konnect';

-- Postgres cannot drop an enum value: swap the type.
alter type public.payment_method rename to payment_method_old;
create type public.payment_method as enum ('cod');
alter table public.orders alter column payment_method type public.payment_method using payment_method::text::public.payment_method;
alter table public.payments alter column provider type public.payment_method using provider::text::public.payment_method;
drop type public.payment_method_old;
