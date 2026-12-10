import { pgTable, index, foreignKey, unique, pgPolicy, uuid, text, integer, timestamp, jsonb, check, boolean, primaryKey, pgEnum, customType, pgSchema } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const usersInAuth = pgSchema("auth").table("users", { id: uuid().primaryKey() });

export const adminRole = pgEnum("admin_role", ['owner', 'staff'])
export const couponEligibility = pgEnum("coupon_eligibility", ['all', 'first_order'])
export const couponProductMode = pgEnum("coupon_product_mode", ['include', 'exclude'])
export const couponType = pgEnum("coupon_type", ['percent', 'fixed', 'free_shipping'])
export const fulfilmentStatus = pgEnum("fulfilment_status", ['pending_confirmation', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'])
export const homepageSectionType = pgEnum("homepage_section_type", ['hero', 'featured_collections', 'product_rail', 'editorial', 'brand_story', 'lookbook_preview', 'banner'])
export const lookbookKind = pgEnum("lookbook_kind", ['lookbook', 'campaign', 'editorial'])
export const movementReason = pgEnum("movement_reason", ['opening', 'order', 'order_cancel', 'restock', 'adjustment', 'return', 'correction', 'payment_expired'])
export const orderEventType = pgEnum("order_event_type", ['status_change', 'payment', 'note', 'refund', 'system'])
export const paymentKind = pgEnum("payment_kind", ['charge', 'refund'])
export const paymentMethod = pgEnum("payment_method", ['cod'])
export const paymentRecordStatus = pgEnum("payment_record_status", ['pending', 'succeeded', 'failed', 'cancelled', 'expired'])
export const paymentStatus = pgEnum("payment_status", ['unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded'])
export const publishStatus = pgEnum("publish_status", ['draft', 'published', 'archived'])
export const redemptionStatus = pgEnum("redemption_status", ['active', 'restored'])


export const categories = pgTable("categories", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text("slug").notNull(),
	name: text().notNull(),
	parentId: uuid("parent_id"),
	position: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("categories_parent_idx").using("btree", table.parentId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "categories_parent_id_fkey"
		}).onDelete("set null"),
	unique("categories_slug_key").on(table.slug),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads categories", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const sizeGuides = pgTable("size_guides", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	table: jsonb().default({"rows":[],"columns":[]}).notNull(),
	notes: text().default('').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	fitChart: jsonb("fit_chart"),
}, (table) => [
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads size guides", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const products = pgTable("products", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text("slug").notNull(),
	name: text().notNull(),
	description: text().default('').notNull(),
	fabric: text().default('').notNull(),
	care: text().default('').notNull(),
	specs: jsonb().default([]).notNull(),
	shippingNote: text("shipping_note").default('').notNull(),
	priceMillimes: integer("price_millimes").notNull(),
	salePriceMillimes: integer("sale_price_millimes"),
	status: publishStatus().default('draft').notNull(),
	sizeGuideId: uuid("size_guide_id"),
	seoTitle: text("seo_title"),
	seoDescription: text("seo_description"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	search: tsvector("search").generatedAlwaysAs(sql`to_tsvector('english'::regconfig, ((name || ' '::text) || COALESCE(description, ''::text)))`),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("products_name_trgm_idx").using("gin", table.name.asc().nullsLast().op("gin_trgm_ops")),
	index("products_search_idx").using("gin", table.search.asc().nullsLast().op("tsvector_ops")),
	index("products_size_guide_idx").using("btree", table.sizeGuideId.asc().nullsLast().op("uuid_ops")),
	index("products_status_published_idx").using("btree", table.status.asc().nullsLast().op("timestamptz_ops"), table.publishedAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.sizeGuideId],
			foreignColumns: [sizeGuides.id],
			name: "products_size_guide_id_fkey"
		}).onDelete("set null"),
	unique("products_slug_key").on(table.slug),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads published products", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
	check("products_check", sql`(sale_price_millimes >= 0) AND (sale_price_millimes < price_millimes)`),
	check("products_price_millimes_check", sql`price_millimes >= 0`),
]);

export const productVariants = pgTable("product_variants", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	sku: text("sku").notNull(),
	colorName: text("color_name").notNull(),
	colorHex: text("color_hex").notNull(),
	size: text().notNull(),
	position: integer().default(0).notNull(),
	stockOnHand: integer("stock_on_hand").default(0).notNull(),
	lowStockThreshold: integer("low_stock_threshold").default(3).notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_variants_product_id_fkey"
		}).onDelete("cascade"),
	unique("product_variants_product_id_color_name_size_key").on(table.productId, table.colorName, table.size),
	unique("product_variants_sku_key").on(table.sku),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads variants of published products", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
	check("product_variants_color_hex_check", sql`color_hex ~ '^#[0-9A-Fa-f]{6}$'::text`),
	check("product_variants_low_stock_threshold_check", sql`low_stock_threshold >= 0`),
	check("product_variants_stock_on_hand_check", sql`stock_on_hand >= 0`),
]);

export const coupons = pgTable("coupons", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	code: text("code").notNull(),
	description: text().default('').notNull(),
	type: couponType().notNull(),
	value: integer().notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }),
	minSubtotalMillimes: integer("min_subtotal_millimes").default(0).notNull(),
	maxDiscountMillimes: integer("max_discount_millimes"),
	usageLimit: integer("usage_limit"),
	perCustomerLimit: integer("per_customer_limit"),
	eligibility: couponEligibility().default('all').notNull(),
	active: boolean().default(true).notNull(),
	restoreOnCancel: boolean("restore_on_cancel").default(true).notNull(),
	restoreOnRefund: boolean("restore_on_refund").default(false).notNull(),
	usesCount: integer("uses_count").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("coupons_code_key").on(table.code),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("coupons_check", sql`(type <> 'percent'::coupon_type) OR (value <= 10000)`),
	check("coupons_check1", sql`(ends_at IS NULL) OR (ends_at > starts_at)`),
	check("coupons_max_discount_millimes_check", sql`max_discount_millimes >= 0`),
	check("coupons_min_subtotal_millimes_check", sql`min_subtotal_millimes >= 0`),
	check("coupons_per_customer_limit_check", sql`per_customer_limit > 0`),
	check("coupons_usage_limit_check", sql`usage_limit > 0`),
	check("coupons_uses_count_check", sql`uses_count >= 0`),
	check("coupons_value_check", sql`value >= 0`),
]);

export const couponRedemptions = pgTable("coupon_redemptions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	couponId: uuid("coupon_id").notNull(),
	orderId: uuid("order_id").notNull(),
	phoneNormalized: text("phone_normalized").notNull(),
	discountMillimes: integer("discount_millimes").notNull(),
	status: redemptionStatus().default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("coupon_redemptions_active_idx").using("btree", table.couponId.asc().nullsLast().op("text_ops"), table.phoneNormalized.asc().nullsLast().op("text_ops")).where(sql`(status = 'active'::redemption_status)`),
	foreignKey({
			columns: [table.couponId],
			foreignColumns: [coupons.id],
			name: "coupon_redemptions_coupon_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "coupon_redemptions_order_id_fkey"
		}).onDelete("cascade"),
	unique("coupon_redemptions_order_id_key").on(table.orderId),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("coupon_redemptions_discount_millimes_check", sql`discount_millimes >= 0`),
]);

export const adminUsers = pgTable("admin_users", {
	userId: uuid("user_id").primaryKey().notNull(),
	role: adminRole().default('staff').notNull(),
	displayName: text("display_name").default('').notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [usersInAuth.id],
			name: "admin_users_user_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("owners delete admin users", { as: "permissive", for: "delete", to: ["authenticated"], using: sql`( SELECT private.has_admin_role('owner'::admin_role) AS has_admin_role)` }),
	pgPolicy("owners update admin users", { as: "permissive", for: "update", to: ["authenticated"] }),
	pgPolicy("owners insert admin users", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"] }),
]);

export const auditLogs = pgTable("audit_logs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	actorId: uuid("actor_id"),
	action: text().notNull(),
	entityType: text("entity_type").notNull(),
	entityId: uuid("entity_id"),
	before: jsonb(),
	after: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("audit_logs_actor_idx").using("btree", table.actorId.asc().nullsLast().op("uuid_ops")),
	index("audit_logs_entity_idx").using("btree", table.entityType.asc().nullsLast().op("text_ops"), table.entityId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [adminUsers.userId],
			name: "audit_logs_actor_id_fkey"
		}).onDelete("set null"),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
]);

export const productImages = pgTable("product_images", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	storagePath: text("storage_path").notNull(),
	alt: text().default('').notNull(),
	colorName: text("color_name"),
	position: integer().default(0).notNull(),
	width: integer(),
	height: integer(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("product_images_product_idx").using("btree", table.productId.asc().nullsLast().op("int4_ops"), table.position.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_images_product_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads images of published products", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
	check("product_images_height_check", sql`height > 0`),
	check("product_images_width_check", sql`width > 0`),
]);

export const collections = pgTable("collections", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	slug: text("slug").notNull(),
	name: text().notNull(),
	description: text().default('').notNull(),
	imagePath: text("image_path"),
	status: publishStatus().default('draft').notNull(),
	position: integer().default(0).notNull(),
	seoTitle: text("seo_title"),
	seoDescription: text("seo_description"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("collections_slug_key").on(table.slug),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads published collections", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const shippingZones = pgTable("shipping_zones", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	position: integer().default(0).notNull(),
}, (table) => [
	unique("shipping_zones_name_key").on(table.name),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads shipping zones", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const governorates = pgTable("governorates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	zoneId: uuid("zone_id").notNull(),
}, (table) => [
	index("governorates_zone_idx").using("btree", table.zoneId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.zoneId],
			foreignColumns: [shippingZones.id],
			name: "governorates_zone_id_fkey"
		}).onDelete("restrict"),
	unique("governorates_name_key").on(table.name),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads governorates", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const shippingMethods = pgTable("shipping_methods", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	code: text("code").notNull(),
	name: text().notNull(),
	active: boolean().default(true).notNull(),
	position: integer().default(0).notNull(),
}, (table) => [
	unique("shipping_methods_code_key").on(table.code),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads active shipping methods", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const shippingRates = pgTable("shipping_rates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	zoneId: uuid("zone_id").notNull(),
	methodId: uuid("method_id").notNull(),
	rateMillimes: integer("rate_millimes").notNull(),
	freeThresholdMillimes: integer("free_threshold_millimes"),
	etaText: text("eta_text").default('').notNull(),
}, (table) => [
	index("shipping_rates_method_idx").using("btree", table.methodId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.methodId],
			foreignColumns: [shippingMethods.id],
			name: "shipping_rates_method_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.zoneId],
			foreignColumns: [shippingZones.id],
			name: "shipping_rates_zone_id_fkey"
		}).onDelete("cascade"),
	unique("shipping_rates_zone_id_method_id_key").on(table.zoneId, table.methodId),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads shipping rates", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
	check("shipping_rates_free_threshold_millimes_check", sql`free_threshold_millimes >= 0`),
	check("shipping_rates_rate_millimes_check", sql`rate_millimes >= 0`),
]);

export const orderItems = pgTable("order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	variantId: uuid("variant_id"),
	productId: uuid("product_id"),
	productName: text("product_name").notNull(),
	sku: text().notNull(),
	colorName: text("color_name").notNull(),
	size: text().notNull(),
	imagePath: text("image_path"),
	unitPriceMillimes: integer("unit_price_millimes").notNull(),
	quantity: integer().notNull(),
	discountMillimes: integer("discount_millimes").default(0).notNull(),
	lineTotalMillimes: integer("line_total_millimes").notNull(),
}, (table) => [
	index("order_items_order_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("order_items_variant_idx").using("btree", table.variantId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_items_order_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "order_items_variant_id_fkey"
		}).onDelete("set null"),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("order_items_discount_millimes_check", sql`discount_millimes >= 0`),
	check("order_items_line_total_millimes_check", sql`line_total_millimes >= 0`),
	check("order_items_quantity_check", sql`quantity > 0`),
	check("order_items_unit_price_millimes_check", sql`unit_price_millimes >= 0`),
]);

export const orderEvents = pgTable("order_events", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	type: orderEventType().notNull(),
	fromStatus: text("from_status"),
	toStatus: text("to_status"),
	note: text(),
	actorId: uuid("actor_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("order_events_actor_idx").using("btree", table.actorId.asc().nullsLast().op("uuid_ops")),
	index("order_events_order_idx").using("btree", table.orderId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [adminUsers.userId],
			name: "order_events_actor_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_events_order_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
]);

export const inventoryMovements = pgTable("inventory_movements", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	variantId: uuid("variant_id").notNull(),
	delta: integer().notNull(),
	stockAfter: integer("stock_after").notNull(),
	reason: movementReason().notNull(),
	orderId: uuid("order_id"),
	actorId: uuid("actor_id"),
	note: text().default('').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("inventory_movements_actor_idx").using("btree", table.actorId.asc().nullsLast().op("uuid_ops")),
	index("inventory_movements_order_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("inventory_movements_variant_idx").using("btree", table.variantId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [adminUsers.userId],
			name: "inventory_movements_actor_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "inventory_movements_order_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "inventory_movements_variant_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("inventory_movements_stock_after_check", sql`stock_after >= 0`),
]);

export const lookbooks = pgTable("lookbooks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	kind: lookbookKind().default('lookbook').notNull(),
	slug: text("slug").notNull(),
	title: text().notNull(),
	intro: text().default('').notNull(),
	body: text().default('').notNull(),
	coverPath: text("cover_path"),
	status: publishStatus().default('draft').notNull(),
	position: integer().default(0).notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	seoTitle: text("seo_title"),
	seoDescription: text("seo_description"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("lookbooks_slug_key").on(table.slug),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads published lookbooks", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const lookbookImages = pgTable("lookbook_images", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	lookbookId: uuid("lookbook_id").notNull(),
	storagePath: text("storage_path").notNull(),
	alt: text().default('').notNull(),
	caption: text().default('').notNull(),
	position: integer().default(0).notNull(),
}, (table) => [
	index("lookbook_images_lookbook_idx").using("btree", table.lookbookId.asc().nullsLast().op("int4_ops"), table.position.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.lookbookId],
			foreignColumns: [lookbooks.id],
			name: "lookbook_images_lookbook_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads published lookbook images", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const homepageSections = pgTable("homepage_sections", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	type: homepageSectionType().notNull(),
	position: integer().default(0).notNull(),
	visible: boolean().default(true).notNull(),
	content: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("homepage_sections_position_idx").using("btree", table.position.asc().nullsLast().op("int4_ops")),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads visible homepage sections", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const mediaAssets = pgTable("media_assets", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	bucket: text().notNull(),
	path: text().notNull(),
	mime: text().notNull(),
	sizeBytes: integer("size_bytes").notNull(),
	width: integer(),
	height: integer(),
	alt: text().default('').notNull(),
	folder: text().default('').notNull(),
	uploadedBy: uuid("uploaded_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("media_assets_uploaded_by_idx").using("btree", table.uploadedBy.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.uploadedBy],
			foreignColumns: [adminUsers.userId],
			name: "media_assets_uploaded_by_fkey"
		}).onDelete("set null"),
	unique("media_assets_path_key").on(table.path),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("media_assets_size_bytes_check", sql`size_bytes > 0`),
]);

export const storeSettings = pgTable("store_settings", {
	key: text().primaryKey().notNull(),
	value: jsonb().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	pgPolicy("owners delete settings", { as: "permissive", for: "delete", to: ["authenticated"], using: sql`( SELECT private.has_admin_role('owner'::admin_role) AS has_admin_role)` }),
	pgPolicy("admins update settings by role", { as: "permissive", for: "update", to: ["authenticated"] }),
	pgPolicy("admins write settings by role", { as: "permissive", for: "insert", to: ["authenticated"] }),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"] }),
	pgPolicy("public reads public settings", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const orders = pgTable("orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	reference: text().notNull(),
	checkoutToken: uuid("checkout_token").notNull(),
	accessTokenHash: text("access_token_hash").notNull(),
	fulfilmentStatus: fulfilmentStatus("fulfilment_status").default('pending_confirmation').notNull(),
	paymentStatus: paymentStatus("payment_status").default('unpaid').notNull(),
	paymentMethod: paymentMethod("payment_method").notNull(),
	customerName: text("customer_name").notNull(),
	phone: text().notNull(),
	phoneNormalized: text("phone_normalized").notNull(),
	email: text(),
	governorateId: uuid("governorate_id").notNull(),
	city: text().notNull(),
	addressLine: text("address_line").notNull(),
	deliveryNotes: text("delivery_notes"),
	shippingMethodId: uuid("shipping_method_id"),
	subtotalMillimes: integer("subtotal_millimes").notNull(),
	discountMillimes: integer("discount_millimes").default(0).notNull(),
	shippingMillimes: integer("shipping_millimes").default(0).notNull(),
	taxIncludedMillimes: integer("tax_included_millimes").default(0).notNull(),
	totalMillimes: integer("total_millimes").notNull(),
	refundedMillimes: integer("refunded_millimes").default(0).notNull(),
	couponCode: text("coupon_code"),
	termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true, mode: 'string' }).notNull(),
	purchaseTrackedAt: timestamp("purchase_tracked_at", { withTimezone: true, mode: 'string' }),
	placedAt: timestamp("placed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("orders_fulfilment_idx").using("btree", table.fulfilmentStatus.asc().nullsLast().op("enum_ops")),
	index("orders_governorate_idx").using("btree", table.governorateId.asc().nullsLast().op("uuid_ops")),
	index("orders_payment_method_idx").using("btree", table.paymentMethod.asc().nullsLast().op("enum_ops")),
	index("orders_payment_status_idx").using("btree", table.paymentStatus.asc().nullsLast().op("enum_ops")),
	index("orders_phone_idx").using("btree", table.phoneNormalized.asc().nullsLast().op("text_ops")),
	index("orders_placed_at_idx").using("btree", table.placedAt.desc().nullsFirst().op("timestamptz_ops")),
	index("orders_shipping_method_idx").using("btree", table.shippingMethodId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.governorateId],
			foreignColumns: [governorates.id],
			name: "orders_governorate_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.shippingMethodId],
			foreignColumns: [shippingMethods.id],
			name: "orders_shipping_method_id_fkey"
		}).onDelete("set null"),
	unique("orders_reference_key").on(table.reference),
	unique("orders_checkout_token_key").on(table.checkoutToken),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("orders_check", sql`(refunded_millimes >= 0) AND (refunded_millimes <= total_millimes)`),
	check("orders_check1", sql`total_millimes = ((subtotal_millimes - discount_millimes) + shipping_millimes)`),
	check("orders_discount_millimes_check", sql`discount_millimes >= 0`),
	check("orders_phone_normalized_check", sql`phone_normalized ~ '^\+216[0-9]{8}$'::text`),
	check("orders_reference_check", sql`reference ~ '^EVO-[A-Z0-9]{8}$'::text`),
	check("orders_shipping_millimes_check", sql`shipping_millimes >= 0`),
	check("orders_subtotal_millimes_check", sql`subtotal_millimes >= 0`),
	check("orders_tax_included_millimes_check", sql`tax_included_millimes >= 0`),
	check("orders_total_millimes_check", sql`total_millimes >= 0`),
]);

export const payments = pgTable("payments", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	provider: paymentMethod().notNull(),
	kind: paymentKind().default('charge').notNull(),
	status: paymentRecordStatus().default('pending').notNull(),
	amountMillimes: integer("amount_millimes").notNull(),
	providerRef: text("provider_ref"),
	raw: jsonb(),
	collectedBy: uuid("collected_by"),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("payments_collected_by_idx").using("btree", table.collectedBy.asc().nullsLast().op("uuid_ops")),
	index("payments_order_idx").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.collectedBy],
			foreignColumns: [adminUsers.userId],
			name: "payments_collected_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payments_order_id_fkey"
		}).onDelete("cascade"),
	unique("payments_provider_provider_ref_key").on(table.provider, table.providerRef),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	check("payments_amount_millimes_check", sql`amount_millimes >= 0`),
]);

export const couponCollections = pgTable("coupon_collections", {
	couponId: uuid("coupon_id").notNull(),
	collectionId: uuid("collection_id").notNull(),
}, (table) => [
	index("coupon_collections_collection_idx").using("btree", table.collectionId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.collectionId],
			foreignColumns: [collections.id],
			name: "coupon_collections_collection_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.couponId],
			foreignColumns: [coupons.id],
			name: "coupon_collections_coupon_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.couponId, table.collectionId], name: "coupon_collections_pkey"}),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
]);

export const productCategories = pgTable("product_categories", {
	productId: uuid("product_id").notNull(),
	categoryId: uuid("category_id").notNull(),
}, (table) => [
	index("product_categories_category_idx").using("btree", table.categoryId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [categories.id],
			name: "product_categories_category_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_categories_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.productId, table.categoryId], name: "product_categories_pkey"}),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads categories of published products", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const couponProducts = pgTable("coupon_products", {
	couponId: uuid("coupon_id").notNull(),
	productId: uuid("product_id").notNull(),
	mode: couponProductMode().default('include').notNull(),
}, (table) => [
	index("coupon_products_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.couponId],
			foreignColumns: [coupons.id],
			name: "coupon_products_coupon_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "coupon_products_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.couponId, table.productId], name: "coupon_products_pkey"}),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
]);

export const collectionProducts = pgTable("collection_products", {
	collectionId: uuid("collection_id").notNull(),
	productId: uuid("product_id").notNull(),
	position: integer().default(0).notNull(),
}, (table) => [
	index("collection_products_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.collectionId],
			foreignColumns: [collections.id],
			name: "collection_products_collection_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "collection_products_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.collectionId, table.productId], name: "collection_products_pkey"}),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads published collection products", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);

export const rateLimits = pgTable("rate_limits", {
	key: text().notNull(),
	windowStart: timestamp("window_start", { withTimezone: true, mode: 'string' }).notNull(),
	count: integer().default(0).notNull(),
}, (table) => [
	primaryKey({ columns: [table.key, table.windowStart], name: "rate_limits_pkey"}),
]);

export const lookbookProducts = pgTable("lookbook_products", {
	lookbookId: uuid("lookbook_id").notNull(),
	productId: uuid("product_id").notNull(),
	position: integer().default(0).notNull(),
}, (table) => [
	index("lookbook_products_product_idx").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.lookbookId],
			foreignColumns: [lookbooks.id],
			name: "lookbook_products_lookbook_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "lookbook_products_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.lookbookId, table.productId], name: "lookbook_products_pkey"}),
	pgPolicy("admins read all", { as: "permissive", for: "select", to: ["authenticated"], using: sql`( SELECT private.is_admin() AS is_admin)` }),
	pgPolicy("public reads published lookbook products", { as: "permissive", for: "select", to: ["anon", "authenticated"] }),
]);
