# EVO — demo guide

Demo link: https://evo-website-beta.vercel.app

This is a **design and flow preview**. Every product, order and figure is sample data, and nothing you do here is saved for good. The small "Demo — sample data" label in the corner is a reminder.

## 1. The shop (what a customer sees)

| Try this | Where |
|---|---|
| Homepage: hero, collections, new arrivals, best sellers, campaign, lookbook preview | `/` |
| Browse, filter by size / colour / price / availability, sort, load more, quick view | `/shop`, `/collections/sale` |
| Search with suggestions | `/search` (or the search icon) |
| Product page: gallery zoom, size guide, sold-out sizes disabled, quantity capped at stock | any product, e.g. `/products/oval-logo-tee` |
| Bag drawer and bag page: change quantity, remove, shipping estimate by governorate | bag icon, `/cart` |
| Checkout and confirmation | `/checkout` |
| Track an order | `/track-order` |
| Lookbook, About, Contact, FAQ, policies | footer links |

**A full test purchase:** add a product → open the bag → Checkout → fill in the form with any Tunisian mobile number (e.g. `20 123 456`) → Cash on delivery → place the order. The confirmation page shows an order reference.

**Track an order:** on `/track-order`, use one of the sample orders below. (An order you just placed can't be tracked on the demo link, because the demo doesn't save new orders. See section 3.)

| Reference | Phone | Shows |
|---|---|---|
| `EVO-GC8CQG6D` | `97 385 950` | Delivered |
| `EVO-5KJFSRMP` | `28 167 053` | Preparing |

**Promo codes to try:**

| Code | What it does |
|---|---|
| `WELCOME10` | 10% off a customer's first order |
| `NIGHTSHIFT20` | 20 TND off orders over 200 TND |
| `FREESHIP` | free delivery |
| `SUMMER26` | expired: shows how a refused code looks |

Card payment (Konnect) is shown as "coming soon". Only cash on delivery works in the demo.

## 2. The admin (what the EVO team sees)

_Not part of the client demo for now._ It is built, but its changes aren't saved on the hosted demo link, so `/admin` is switched off there (it shows "Not found"). It works on a local copy.

Go to `/admin/login` and sign in with **any** email and password. The demo has no real login.

| Try this | Where |
|---|---|
| Dashboard: gross, discounts, refunds, net, COD collected / uncollected, trend, best sellers, low stock | `/admin/dashboard` |
| Manage an order: search, confirm, ship, mark COD collected, add a note, refund, cancel | `/admin/orders` → open one |
| Create, duplicate, deactivate and export promo codes | `/admin/promo-codes` |
| Add or edit a product (variants, stock, SEO), then see it in the shop | `/admin/products` |
| Stock adjustments and the stock history | `/admin/inventory` |
| Edit, hide or reorder homepage sections, then reload `/` | `/admin/homepage` |
| Collections, lookbooks, media, analytics, store / shipping / payment settings, Meta Pixel and GA4 forms | sidebar |

## 3. What is sample data (and its limits)

- Products, orders, customers and figures are invented. Photos are free Unsplash stand-ins (credits in `public/stock/CREDITS.json`), not EVO products, and will be replaced by EVO's own photography.
- Changes live in the server's memory only. On the hosted demo, different pages run on separate servers that do not share that memory, so a change made on one page (a new order, an admin status change, a new product) usually does **not** show up on another page or after a reload. Browsing, the bag, checkout and the order confirmation work fully; tracking a just-placed order and admin edits only work on a local copy. This goes away in Phase 2, when everything is saved in the database.
- Photo uploads in the admin are previews in your browser only.
- No emails, SMS, payments or tracking scripts are sent.
- Policy pages hold placeholder text until EVO supplies its own.

## 4. What Phase 2 adds

- A real database (Supabase): products, stock, orders and settings are saved for good.
- Real admin accounts with owner and staff roles, and an audit log of who changed what.
- Real orders with cash on delivery, then Konnect card payments.
- Meta Pixel and Google Analytics 4, switched on only after the visitor gives consent.
- Security hardening, rate limits, automated tests, and the production launch on the EVO domain.

## 5. What we need from you

1. Approval of the typography and colours (see `/design`).
2. Your feedback on the shop and admin flows.
3. For Phase 2: the logo as SVG, product photography, your policy texts, shipping rates, VAT confirmation, and Konnect / Pixel / GA4 accounts.
