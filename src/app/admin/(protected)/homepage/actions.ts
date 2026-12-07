"use server";
import { requireAdmin } from "@/server/auth/require-admin";
import { sectionContentSchemas } from "@/lib/validation/catalog";
import { listAdminSections, moveSection, setSectionVisible, updateSectionContent } from "@/server/data";
import { failed, parseForm, refreshStore, type FormState } from "../_lib/form";

export async function moveSectionAction(fd: FormData) {
  const admin = await requireAdmin();
  await moveSection(String(fd.get("id")), fd.get("dir") === "up" ? -1 : 1, admin.id);
  refreshStore();
}

export async function toggleSectionAction(fd: FormData) {
  const admin = await requireAdmin();
  await setSectionVisible(String(fd.get("id")), fd.get("visible") === "true", admin.id);
  refreshStore();
}

export async function saveSectionAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const section = (await listAdminSections()).find((s) => s.id === fd.get("id"));
  if (!section) return failed(fd, "Section not found.");
  const p = parseForm(sectionContentSchemas[section.type], fd);
  if (!p.ok) return p.state;
  const r = await updateSectionContent(section.id, p.data, admin.id);
  if (!r.ok) return failed(fd, r.error, r.field);
  refreshStore();
  return { ok: "Saved — live on the homepage." };
}
