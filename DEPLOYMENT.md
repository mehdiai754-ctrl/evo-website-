# Deployment

Production: Next.js on **Netlify** (OpenNext adapter, `netlify.toml`), database/auth/storage on **Supabase** (`DATABASE_SETUP.md`). Payment is cash on delivery only.

## Before the first deploy

- Hosted Supabase project ready and migrated (`DATABASE_SETUP.md`), first owner created (`ADMIN_SETUP.md`).
- CI green on `main` (`.github/workflows/ci.yml`: lint, types, unit, pgTAP, integration, build, e2e).

## Netlify environment variables

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://<domain>` (canonicals, sitemap, OG; `https` also turns on `upgrade-insecure-requests`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key (server only; mark as secret in Netlify) |
| `DATABASE_URL` | Transaction pooler URL, port 6543 (secret) |
| `ORDER_TOKEN_SECRET` | Long random string. Changing it breaks confirmation links already sent (secret) |
| `REVALIDATE_SECRET` | Long random string (secret) |

Pixel and GA4 IDs are not env vars: the owner enters them in Admin → Marketing.

## Deploy

1. Connect the repo to a Netlify site; build command and Node 24 come from `netlify.toml`.
2. Set the variables above, deploy, then add the domain (Netlify DNS or a CNAME) and wait for HTTPS.
3. The Supabase image host is read from `NEXT_PUBLIC_SUPABASE_URL` at build time (`next.config.ts`): redeploy if it changes.

## Security headers

Set in `next.config.ts` → `headers()` for every route: CSP, HSTS (2 years), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. The CSP allows `'unsafe-inline'` scripts because Cache Components prerenders page shells, which cannot carry per-request nonces. Third-party origins allowed: Google Tag Manager / Analytics and Meta Pixel (loaded only after consent) and the Supabase project (admin image previews). Adding another third-party script means adding its origin to `csp` in `next.config.ts`.

Check after deploy: `curl -sI https://<domain>/ | grep -i -e content-security -e strict-transport`, and the browser console on home, product, checkout and admin shows no CSP violations.

## Rate limits (Postgres, `private.rate_limit_hit`)

| What | Limit |
|---|---|
| Place order | 5 per 10 min per IP, and per phone |
| Promo code check | 10 per min per IP |
| Order tracking | 10 per min per IP |
| Admin sign-in | 10 per 10 min per IP, and per email |

The client IP is Netlify's `x-nf-client-connection-ip`. On another host, make sure the IP header used in `src/server/client-ip.ts` is set by the platform, not the client. In production, a request without a valid IP in that header is refused by every rate-limited action (sign-in, checkout, promo codes, tracking), so a missing header shows up as the usual "slow down" or "too many attempts" message plus a `clientIp:` line in the function log.

## After the deploy (launch check)

1. Place a real COD order on the live site; check it appears in Admin → Orders with the right items, total and shipping, and that stock dropped.
2. Confirm, ship, mark collected; cancel a second test order and check stock comes back.
3. Lighthouse mobile on home and a product page (target ≥ 90 Performance, Accessibility, SEO).
4. With consent given, Meta Pixel Helper / GA4 DebugView receive page_view and purchase once.
5. `https://<domain>/robots.txt` allows crawlers (it blocks them only on Vercel previews) and lists the sitemap.
