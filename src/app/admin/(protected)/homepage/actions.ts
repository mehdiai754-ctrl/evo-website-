"use server";
import { sectionContentSchemas } from "@/lib/validation/catalog";
import { listAdminSections, moveSection, setSectionVisible, updateSectionContent } from "@/server/data";
import { failed, parseForm, revalidateStore, type FormState } from "../_lib/form";

// Every change revalidates "/" so the demo homepage shows it on the next load.
export async function moveSectionAction(fd: FormData) {
  await moveSection(String(fd.get("id")), fd.get("dir") === "up" ? -1 : 1);
  revalidateStore();
}

export async function toggleSectionAction(fd: FormData) {
  await setSectionVisible(String(fd.get("id")), fd.get("visible") === "true");
  revalidateStore();
}

export async function saveSectionAction(_: FormState, fd: FormData): Promise<FormState> {
  const section = (await listAdminSections()).find((s) => s.id === fd.get("id"));
  if (!section) return failed(fd, "Section not found.");
  const p = parseForm(sectionContentSchemas[section.type], fd);
  if (!p.ok) return p.state;
  const r = await updateSectionContent(section.id, p.data);
  if (!r.ok) return failed(fd, r.error, r.field);
  revalidateStore();
  return { ok: "Saved — live on the homepage." };
}
