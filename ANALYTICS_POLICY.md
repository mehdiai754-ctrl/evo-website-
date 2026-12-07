# Analytics policy

How the EVO shop uses Google Analytics 4 and the Meta Pixel. Code: `src/lib/analytics.ts`, `src/components/store/consent-banner.tsx`.

## Consent first

- A first-party cookie `evo_consent` (`1.<analytics>.<marketing>`, 6 months) stores the visitor's choice. Necessary cookies (bag, checkout) need no consent.
- **GA4** loads only with **analytics** consent; the **Meta Pixel** only with **marketing** consent. Before that, no script is loaded and events are dropped (not queued for later).
- GA4 Consent Mode: `analytics_storage` granted; `ad_storage`, `ad_user_data`, `ad_personalization` follow the marketing choice.
- "Cookie settings" in the footer reopens the banner. Withdrawing consent reloads the page so loaded scripts are gone.
- Changing the banner wording or categories: bump `VERSION` in `src/lib/analytics.ts` to ask everyone again.

## Events

| Shop action | GA4 | Meta |
|---|---|---|
| Any page (and right after consent) | `page_view` | `PageView` |
| Product page | `view_item` | `ViewContent` |
| Add to bag | `add_to_cart` | `AddToCart` |
| Checkout opened (server-priced cart) | `begin_checkout` | `InitiateCheckout` |
| Search results | `search` | `Search` |
| Order placed | `purchase` | `Purchase` |

Currency `TND`, values as decimals (89 000 millimes → `89`). Item id = product id.

**Never sent:** names, phone numbers, emails, addresses, notes. Event parameters are built field by field from a typed event, so other data cannot slip in.

## Purchase: once, server-verified

- Right before dispatching, the confirmation page asks the server (with the order token) to claim the order: `orders.purchase_tracked_at` is set atomically only if still empty. Only the first claim fires Purchase; reloads, shared links and other tabs never re-fire it. `transaction_id` / Meta `eventID` = order reference.
- The page only offers the claim when the visitor has consent for a provider that is switched on. Without consent the order stays unclaimed.
- The browser also remembers sent references for the session (second guard).

## Cash on delivery

- COD is the only payment method. `purchase` / `Purchase` fires **when the order is placed**, with `payment_type: cod` and the coupon. Label it in reports as **"order placed (COD, not collected)"**: ad platforms need the conversion signal at the moment the customer converts.
- **Store revenue is never taken from analytics.** Admin Dashboard and Analytics use the orders and payments tables only (COD counts as revenue once collected).
- Cancelled or refused COD orders are **not reported to GA4 or Meta** (no GA4 Measurement Protocol `refund`, no Meta Conversions API). Expect ad-platform revenue to be higher than collected revenue.

## Not built

- GA4 Measurement Protocol `refund` on cancellation (would need `GA4_API_SECRET` and the visitor's GA client id stored on the order).
- Meta Conversions API (server events). The Purchase `eventID` is already the order reference, so a later CAPI can deduplicate against the Pixel.
- Events for `view_item_list`, `select_item`, `remove_from_cart`, `view_cart`, `add_shipping_info`, `add_payment_info` and Lead (the contact form does not send messages yet).

## Checking it works

- Admin → Marketing → Meta Pixel / Google Analytics shows the last events **this browser dispatched** (not proof they arrived).
- Open the shop with `?evo_debug=1` (kept for the tab session): events are logged to the console and GA4 gets `debug_mode`, so they show in GA4 → Admin → DebugView. For Meta use Events Manager → Test events or the Meta Pixel Helper extension.
- B8 adds a Content-Security-Policy: allow `www.googletagmanager.com`, `*.google-analytics.com`, `connect.facebook.net`, `www.facebook.com`.
