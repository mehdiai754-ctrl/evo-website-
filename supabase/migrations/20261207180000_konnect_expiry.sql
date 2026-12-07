-- B6: unpaid Konnect orders expire. Every 5 minutes, Konnect orders still unpaid past payment_expires_at are cancelled:
-- stock goes back through the ledger (reason payment_expired, variant-id order like placeOrder), the coupon is restored
-- when restore_on_cancel, pending payment rows become expired. Mirrors restoreOnCancel in src/server/data/supabase/orders.ts.
create extension if not exists pg_cron with schema pg_catalog;

create function private.expire_unpaid_konnect_orders() returns int
language plpgsql set search_path = '' as $$
declare
  o record;
  it record;
  after_stock int;
  n int := 0;
begin
  for o in
    select id, reference from public.orders
    where payment_method = 'konnect' and payment_status in ('pending', 'failed') and fulfilment_status = 'pending_confirmation'
      and payment_expires_at < now()
    order by id
    for update skip locked -- an order a webhook is settling right now is picked up on the next run
  loop
    for it in select variant_id, quantity from public.order_items where order_id = o.id and variant_id is not null order by variant_id loop
      update public.product_variants set stock_on_hand = stock_on_hand + it.quantity where id = it.variant_id returning stock_on_hand into after_stock;
      if found then
        insert into public.inventory_movements (variant_id, delta, stock_after, reason, order_id, note)
        values (it.variant_id, it.quantity, after_stock, 'payment_expired', o.id, o.reference);
      end if;
    end loop;

    with r as (
      update public.coupon_redemptions cr set status = 'restored'
      from public.coupons c
      where cr.order_id = o.id and cr.status = 'active' and c.id = cr.coupon_id and c.restore_on_cancel
      returning cr.coupon_id
    )
    update public.coupons c set uses_count = greatest(c.uses_count - 1, 0) from r where c.id = r.coupon_id;

    update public.payments set status = 'expired' where order_id = o.id and provider = 'konnect' and kind = 'charge' and status = 'pending';
    update public.orders set fulfilment_status = 'cancelled', payment_status = 'failed', updated_at = now() where id = o.id;
    insert into public.order_events (order_id, type, from_status, to_status, note)
    values (o.id, 'system', 'pending_confirmation', 'cancelled', 'Card payment not completed in time — order cancelled, stock restored');
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function private.expire_unpaid_konnect_orders() from public, anon, authenticated;

select cron.schedule('expire-unpaid-konnect-orders', '*/5 * * * *', 'select private.expire_unpaid_konnect_orders()');
-- Replaces the per-key purge shortcut in rate_limit_hit for keys that are never hit again.
select cron.schedule('purge-rate-limits', '17 * * * *', $$delete from public.rate_limits where window_start < now() - interval '1 day'$$);
