import { relations } from "drizzle-orm/relations";
import { categories, sizeGuides, products, productVariants, coupons, couponRedemptions, orders, usersInAuth, adminUsers, auditLogs, productImages, shippingZones, governorates, shippingMethods, shippingRates, orderItems, orderEvents, inventoryMovements, lookbooks, lookbookImages, mediaAssets, payments, collections, couponCollections, productCategories, couponProducts, collectionProducts, lookbookProducts } from "./schema";

export const categoriesRelations = relations(categories, ({one, many}) => ({
	category: one(categories, {
		fields: [categories.parentId],
		references: [categories.id],
		relationName: "categories_parentId_categories_id"
	}),
	categories: many(categories, {
		relationName: "categories_parentId_categories_id"
	}),
	productCategories: many(productCategories),
}));

export const productsRelations = relations(products, ({one, many}) => ({
	sizeGuide: one(sizeGuides, {
		fields: [products.sizeGuideId],
		references: [sizeGuides.id]
	}),
	productVariants: many(productVariants),
	productImages: many(productImages),
	productCategories: many(productCategories),
	couponProducts: many(couponProducts),
	collectionProducts: many(collectionProducts),
	lookbookProducts: many(lookbookProducts),
}));

export const sizeGuidesRelations = relations(sizeGuides, ({many}) => ({
	products: many(products),
}));

export const productVariantsRelations = relations(productVariants, ({one, many}) => ({
	product: one(products, {
		fields: [productVariants.productId],
		references: [products.id]
	}),
	orderItems: many(orderItems),
	inventoryMovements: many(inventoryMovements),
}));

export const couponRedemptionsRelations = relations(couponRedemptions, ({one}) => ({
	coupon: one(coupons, {
		fields: [couponRedemptions.couponId],
		references: [coupons.id]
	}),
	order: one(orders, {
		fields: [couponRedemptions.orderId],
		references: [orders.id]
	}),
}));

export const couponsRelations = relations(coupons, ({many}) => ({
	couponRedemptions: many(couponRedemptions),
	couponCollections: many(couponCollections),
	couponProducts: many(couponProducts),
}));

export const ordersRelations = relations(orders, ({one, many}) => ({
	couponRedemptions: many(couponRedemptions),
	orderItems: many(orderItems),
	orderEvents: many(orderEvents),
	inventoryMovements: many(inventoryMovements),
	governorate: one(governorates, {
		fields: [orders.governorateId],
		references: [governorates.id]
	}),
	shippingMethod: one(shippingMethods, {
		fields: [orders.shippingMethodId],
		references: [shippingMethods.id]
	}),
	payments: many(payments),
}));

export const adminUsersRelations = relations(adminUsers, ({one, many}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [adminUsers.userId],
		references: [usersInAuth.id]
	}),
	auditLogs: many(auditLogs),
	orderEvents: many(orderEvents),
	inventoryMovements: many(inventoryMovements),
	mediaAssets: many(mediaAssets),
	payments: many(payments),
}));

export const usersInAuthRelations = relations(usersInAuth, ({many}) => ({
	adminUsers: many(adminUsers),
}));

export const auditLogsRelations = relations(auditLogs, ({one}) => ({
	adminUser: one(adminUsers, {
		fields: [auditLogs.actorId],
		references: [adminUsers.userId]
	}),
}));

export const productImagesRelations = relations(productImages, ({one}) => ({
	product: one(products, {
		fields: [productImages.productId],
		references: [products.id]
	}),
}));

export const governoratesRelations = relations(governorates, ({one, many}) => ({
	shippingZone: one(shippingZones, {
		fields: [governorates.zoneId],
		references: [shippingZones.id]
	}),
	orders: many(orders),
}));

export const shippingZonesRelations = relations(shippingZones, ({many}) => ({
	governorates: many(governorates),
	shippingRates: many(shippingRates),
}));

export const shippingRatesRelations = relations(shippingRates, ({one}) => ({
	shippingMethod: one(shippingMethods, {
		fields: [shippingRates.methodId],
		references: [shippingMethods.id]
	}),
	shippingZone: one(shippingZones, {
		fields: [shippingRates.zoneId],
		references: [shippingZones.id]
	}),
}));

export const shippingMethodsRelations = relations(shippingMethods, ({many}) => ({
	shippingRates: many(shippingRates),
	orders: many(orders),
}));

export const orderItemsRelations = relations(orderItems, ({one}) => ({
	order: one(orders, {
		fields: [orderItems.orderId],
		references: [orders.id]
	}),
	productVariant: one(productVariants, {
		fields: [orderItems.variantId],
		references: [productVariants.id]
	}),
}));

export const orderEventsRelations = relations(orderEvents, ({one}) => ({
	adminUser: one(adminUsers, {
		fields: [orderEvents.actorId],
		references: [adminUsers.userId]
	}),
	order: one(orders, {
		fields: [orderEvents.orderId],
		references: [orders.id]
	}),
}));

export const inventoryMovementsRelations = relations(inventoryMovements, ({one}) => ({
	adminUser: one(adminUsers, {
		fields: [inventoryMovements.actorId],
		references: [adminUsers.userId]
	}),
	order: one(orders, {
		fields: [inventoryMovements.orderId],
		references: [orders.id]
	}),
	productVariant: one(productVariants, {
		fields: [inventoryMovements.variantId],
		references: [productVariants.id]
	}),
}));

export const lookbookImagesRelations = relations(lookbookImages, ({one}) => ({
	lookbook: one(lookbooks, {
		fields: [lookbookImages.lookbookId],
		references: [lookbooks.id]
	}),
}));

export const lookbooksRelations = relations(lookbooks, ({many}) => ({
	lookbookImages: many(lookbookImages),
	lookbookProducts: many(lookbookProducts),
}));

export const mediaAssetsRelations = relations(mediaAssets, ({one}) => ({
	adminUser: one(adminUsers, {
		fields: [mediaAssets.uploadedBy],
		references: [adminUsers.userId]
	}),
}));

export const paymentsRelations = relations(payments, ({one}) => ({
	adminUser: one(adminUsers, {
		fields: [payments.collectedBy],
		references: [adminUsers.userId]
	}),
	order: one(orders, {
		fields: [payments.orderId],
		references: [orders.id]
	}),
}));

export const couponCollectionsRelations = relations(couponCollections, ({one}) => ({
	collection: one(collections, {
		fields: [couponCollections.collectionId],
		references: [collections.id]
	}),
	coupon: one(coupons, {
		fields: [couponCollections.couponId],
		references: [coupons.id]
	}),
}));

export const collectionsRelations = relations(collections, ({many}) => ({
	couponCollections: many(couponCollections),
	collectionProducts: many(collectionProducts),
}));

export const productCategoriesRelations = relations(productCategories, ({one}) => ({
	category: one(categories, {
		fields: [productCategories.categoryId],
		references: [categories.id]
	}),
	product: one(products, {
		fields: [productCategories.productId],
		references: [products.id]
	}),
}));

export const couponProductsRelations = relations(couponProducts, ({one}) => ({
	coupon: one(coupons, {
		fields: [couponProducts.couponId],
		references: [coupons.id]
	}),
	product: one(products, {
		fields: [couponProducts.productId],
		references: [products.id]
	}),
}));

export const collectionProductsRelations = relations(collectionProducts, ({one}) => ({
	collection: one(collections, {
		fields: [collectionProducts.collectionId],
		references: [collections.id]
	}),
	product: one(products, {
		fields: [collectionProducts.productId],
		references: [products.id]
	}),
}));

export const lookbookProductsRelations = relations(lookbookProducts, ({one}) => ({
	lookbook: one(lookbooks, {
		fields: [lookbookProducts.lookbookId],
		references: [lookbooks.id]
	}),
	product: one(products, {
		fields: [lookbookProducts.productId],
		references: [products.id]
	}),
}));