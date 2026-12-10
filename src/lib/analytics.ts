// Consent + analytics dispatcher (PLAN.md §13). Browser-only at call time; the pure parts (toGa4, toMeta, parseConsent) are unit-tested.
// Nothing reaches a provider before consent: GA4 needs `analytics`, the Meta Pixel needs `marketing`. Never throws into the caller.
import { MILLIMES_PER_TND } from "./money";

// ---- Consent: first-party cookie `evo_consent=1.<analytics 0|1>.<marketing 0|1>`, 6 months.
export type Consent = { analytics: boolean; marketing: boolean };
const COOKIE = "evo_consent";
const VERSION = "1"; // bump to ask everyone again
const CONSENT_EVENT = "evo-consent-change";

export function parseConsent(raw: string | undefined): Consent | null {
  const m = raw?.match(/^(\d+)\.([01])\.([01])$/);
  return m && m[1] === VERSION ? { analytics: m[2] === "1", marketing: m[3] === "1" } : null;
}
const cookieValue = () => document.cookie.match(/(?:^|; )evo_consent=([^;]*)/)?.[1];
/** Stable string for useSyncExternalStore; null = not answered yet. */
export const consentSnapshot = () => (parseConsent(cookieValue()) ? cookieValue()! : null);
export const readConsent = () => parseConsent(cookieValue());
export function writeConsent(c: Consent | null) {
  const had = readConsent();
  document.cookie = c
    ? `${COOKIE}=${VERSION}.${+c.analytics}.${+c.marketing}; Max-Age=15552000; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`
    : `${COOKIE}=; Max-Age=0; Path=/`;
  // Loaded provider scripts cannot be unloaded: a withdrawal reloads the page without them.
  if (had && ((had.analytics && !c?.analytics) || (had.marketing && !c?.marketing))) return location.reload();
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
export function subscribeConsent(cb: () => void) {
  window.addEventListener(CONSENT_EVENT, cb);
  return () => window.removeEventListener(CONSENT_EVENT, cb);
}

// ---- Events
export type EventItem = { id: string; name: string; variant?: string; category?: string; priceMillimes: number; quantity: number };
export type CommerceEvent =
  | { name: "page_view" }
  | { name: "view_item" | "add_to_cart" | "begin_checkout"; items: EventItem[] }
  | { name: "search"; searchTerm: string }
  | { name: "purchase"; eventId: string; items: EventItem[]; valueMillimes: number; shippingMillimes: number; coupon: string | null };

const tnd = (m: number) => m / MILLIMES_PER_TND;
const sum = (items: EventItem[]) => items.reduce((s, i) => s + i.priceMillimes * i.quantity, 0);

// Params are built field by field from the typed event, so nothing else (names, phones, addresses) can be sent.
export function toGa4(e: CommerceEvent): [string, Record<string, unknown>] {
  const items = (list: EventItem[]) => list.map((i) => ({ item_id: i.id, item_name: i.name, item_variant: i.variant, item_category: i.category, price: tnd(i.priceMillimes), quantity: i.quantity }));
  switch (e.name) {
    case "page_view": return ["page_view", { page_location: location.href, page_title: document.title }];
    case "search": return ["search", { search_term: e.searchTerm }];
    case "purchase": return ["purchase", { transaction_id: e.eventId, currency: "TND", value: tnd(e.valueMillimes), shipping: tnd(e.shippingMillimes), coupon: e.coupon ?? undefined, payment_type: "cod", items: items(e.items) }];
    default: return [e.name, { currency: "TND", value: tnd(sum(e.items)), items: items(e.items) }];
  }
}

const META: Record<CommerceEvent["name"], string> = { page_view: "PageView", view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", search: "Search", purchase: "Purchase" };
export function toMeta(e: CommerceEvent): [string, Record<string, unknown>] {
  if (e.name === "page_view") return [META[e.name], {}];
  if (e.name === "search") return [META[e.name], { search_string: e.searchTerm }];
  const contents = e.items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: tnd(i.priceMillimes) }));
  const base = { currency: "TND", content_type: "product", content_ids: e.items.map((i) => i.id), contents, num_items: e.items.reduce((s, i) => s + i.quantity, 0) };
  return e.name === "purchase"
    ? [META[e.name], { ...base, value: tnd(e.valueMillimes), payment_type: "cod", coupon: e.coupon ?? undefined }]
    : [META[e.name], { ...base, value: tnd(sum(e.items)) }];
}

// ---- Dispatcher
export type TrackingConfig = { ga4: string | null; metaPixel: string | null };
type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: unknown; loaded?: boolean; version?: string; push?: unknown } };
let config: TrackingConfig | null = null;
let pending: CommerceEvent[] = []; // events tracked before <Analytics> set the config (child effects run before the layout's)
const loaded = { ga4: false, meta: false };
const sent = new Set<string>();
export const LOG_KEY = "evo-analytics-log";
const debug = () => { try { return sessionStorage.getItem("evo_debug") === "1"; } catch { return false; } };

function script(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function loadProviders(c: Consent) {
  const w = window as W;
  if (config?.ga4 && c.analytics && !loaded.ga4) {
    loaded.ga4 = true;
    w.dataLayer ??= [];
    // gtag.js reads the `arguments` object, not arrays.
    w.gtag = function () { w.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
    const ads = c.marketing ? "granted" : "denied";
    w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: ads, ad_user_data: ads, ad_personalization: ads });
    w.gtag("js", new Date());
    w.gtag("config", config.ga4, { send_page_view: false, ...(debug() && { debug_mode: true }) });
    script(`https://www.googletagmanager.com/gtag/js?id=${config.ga4}`);
  }
  if (config?.metaPixel && c.marketing && !loaded.meta) {
    loaded.meta = true;
    // Meta's standard base code (queues `arguments` until fbevents.js loads), without its auto PageView.
    const f = function () {
      if (f.callMethod) (f.callMethod as (...x: unknown[]) => void).apply(f, arguments as unknown as unknown[]); // eslint-disable-line prefer-rest-params
      else f.queue!.push(arguments); // eslint-disable-line prefer-rest-params
    } as NonNullable<W["fbq"]>;
    Object.assign(f, { queue: [], loaded: true, version: "2.0", push: f });
    w.fbq = f;
    (w as W & { _fbq?: unknown })._fbq = f;
    f("init", config.metaPixel);
    script("https://connect.facebook.net/en_US/fbevents.js");
  }
}

export const ORDER_TOKEN_COOKIE = "evo_order_token";
/** The confirmation link's ?t= opens the order (name, phone, address). Before any provider can read the URL, move it into a cookie scoped to that page, so reload still works. */
/** Checkout hands the token over this way before navigating, so it never enters the URL or history where provider scripts watch pushState. */
export function storeOrderToken(path: string, token: string) {
  document.cookie = `${ORDER_TOKEN_COOKIE}=${encodeURIComponent(token)}; path=${path}; max-age=86400; samesite=strict${location.protocol === "https:" ? "; secure" : ""}`;
}
function hideOrderToken() {
  const u = new URL(location.href);
  const t = u.searchParams.get("t");
  if (!t || !u.pathname.startsWith("/order-confirmation/")) return;
  storeOrderToken(u.pathname, t);
  u.searchParams.delete("t");
  history.replaceState(null, "", u);
}

/** Called by <Analytics> on mount and on every consent change. */
export function configure(c: TrackingConfig) {
  config = c;
  const queued = pending;
  pending = [];
  queued.forEach(track);
}

export function track(e: CommerceEvent) {
  try {
    if (!config) return void pending.push(e);
    const c = readConsent();
    if (!c || !((c.analytics && config.ga4) || (c.marketing && config.metaPixel))) return; // dropped, never queued for later
    if (e.name === "purchase") {
      if (sent.has(e.eventId) || sessionStorage.getItem(`evo_sent_${e.eventId}`)) return;
      sent.add(e.eventId);
      sessionStorage.setItem(`evo_sent_${e.eventId}`, "1");
    }
    hideOrderToken();
    loadProviders(c);
    const w = window as W;
    const to: string[] = [];
    if (loaded.ga4 && c.analytics) { w.gtag!("event", ...toGa4(e)); to.push("GA4"); }
    if (loaded.meta && c.marketing) { w.fbq!("track", ...toMeta(e), e.name === "purchase" ? { eventID: e.eventId } : {}); to.push("Meta"); }
    const entry = { at: new Date().toISOString(), event: e.name, to, path: location.pathname };
    if (debug()) console.info("[evo analytics]", entry, e);
    const log = JSON.parse(localStorage.getItem(LOG_KEY) ?? "[]") as unknown[];
    localStorage.setItem(LOG_KEY, JSON.stringify([entry, ...log].slice(0, 20)));
  } catch {} // analytics must never break the shop
}
