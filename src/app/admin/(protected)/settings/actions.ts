"use server";
import { requireAdmin } from "@/server/auth/require-admin";
import { ga4Schema, metaPixelSchema, shippingZoneSchema, storeSettingsSchema } from "@/lib/validation/catalog";
import { saveSettings, updateShippingZone, type StoreSettings } from "@/server/data";
import { failed, parseForm, refreshStore, type FormState } from "../_lib/form";
import type { z } from "zod";

// Owner-only. Saved to store_settings; the storefront layout reads Pixel/GA4 from the store cache.
const SAVED = { ok: "Saved." };

function settingsAction<K extends keyof StoreSettings>(key: K, schema: z.ZodType<StoreSettings[K], unknown>) {
  return async (_: FormState, fd: FormData): Promise<FormState> => {
    const admin = await requireAdmin("owner");
    const p = parseForm(schema, fd);
    if (!p.ok) return p.state;
    await saveSettings(key, p.data, admin.id);
    refreshStore(); // the storefront layout reads the Pixel / GA4 IDs
    return SAVED;
  };
}

export const saveStoreAction = settingsAction("store", storeSettingsSchema);
export const saveMetaPixelAction = settingsAction("metaPixel", metaPixelSchema);
export const saveGa4Action = settingsAction("ga4", ga4Schema);

export async function saveZoneAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin("owner");
  const p = parseForm(shippingZoneSchema, fd);
  if (!p.ok) return p.state;
  const r = await updateShippingZone(p.data, admin.id);
  if (!r.ok) return failed(fd, r.error);
  refreshStore(); // product pages show delivery rates
  return SAVED;
}
