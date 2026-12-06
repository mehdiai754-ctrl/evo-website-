"use server";
import { ga4Schema, metaPixelSchema, paymentSettingsSchema, shippingZoneSchema, storeSettingsSchema } from "@/lib/validation/catalog";
import { listAdminProducts, saveSettings, updateShippingZone } from "@/server/data";
import { failed, parseForm, revalidateStore, type FormState } from "../_lib/form";

// shortcut: Phase 1 settings are forms over in-memory values; B5 persists them (owner-only), B7 wires Pixel/GA4.
const SAVED = { ok: "Saved." };

export async function saveStoreAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(storeSettingsSchema, fd);
  if (!p.ok) return p.state;
  await saveSettings("store", p.data);
  return SAVED;
}

export async function savePaymentsAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(paymentSettingsSchema, fd);
  if (!p.ok) return p.state;
  await saveSettings("payments", p.data);
  return SAVED;
}

export async function saveMetaPixelAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(metaPixelSchema, fd);
  if (!p.ok) return p.state;
  await saveSettings("metaPixel", p.data);
  return SAVED;
}

export async function saveGa4Action(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(ga4Schema, fd);
  if (!p.ok) return p.state;
  await saveSettings("ga4", p.data);
  return SAVED;
}

export async function saveZoneAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = parseForm(shippingZoneSchema, fd);
  if (!p.ok) return p.state;
  const r = await updateShippingZone(p.data);
  if (!r.ok) return failed(fd, r.error);
  revalidateStore(...(await listAdminProducts()).map((x) => `/products/${x.slug}`)); // product pages show delivery rates; checkout quotes live
  return SAVED;
}
