// The ONLY data access entry point for pages (PLAN.md "The rule that makes the split work").
// B3: catalogue, content, media, settings and checkout read and write Supabase. Named exports below take precedence over `export *`.
// B5: admin orders, payments, reports and promo codes read and write Supabase too; the mock is only a fallback for names not listed here.
import "server-only";

export * from "./mock";
export type * from "./types";
export { effectivePrice } from "./filter";
export { STORE_TAG } from "./supabase/tags";
export {
  listProducts, getProductBySlug, getProductsByIds, listBestSellers, listCollections, getCollectionBySlug, listLookbooks, getLookbookBySlug,
  getHomepageSections, listGovernorates, listShippingZones, getShippingZoneForGovernorate, getTrackingConfig,
} from "./supabase/storefront";
export { quoteCart, placeOrder, getOrderForConfirmation, claimPurchaseTracking, trackOrder, getPromoCodeByCode, rateLimit, type PlaceOrderResult } from "./supabase/checkout";
export {
  listAdminProducts, getAdminProduct, listCategories, collectionIdsFor, saveProduct, duplicateProduct, setProductStatus,
  listInventory, listMovements, adjustStock, listAdminCollections, getAdminCollection, saveCollection, listAdminLookbooks, getAdminLookbook, saveLookbook,
  listAdminSections, moveSection, setSectionVisible, updateSectionContent, getSettings, saveSettings, updateShippingZone,
  listSizeGuides, getSizeGuide, saveFitChart, type AdminSizeGuide,
} from "./supabase/admin";
export {
  listOrders, getOrderByReference, getOrderById, listPayments, listOrderEvents, applyOrderAction, type OrderAction, getDashboardReport, getStoreAnalytics,
  listPromoCodes, getPromoCodeById, getPromoStats, listOrdersWithCode, createPromoCode, updatePromoCode, duplicatePromoCode, setPromoActive,
} from "./supabase/orders";
export { listMedia, uploadMedia, replaceMedia, deleteMedia, type MediaItem } from "./supabase/media";
