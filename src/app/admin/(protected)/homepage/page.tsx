import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActionForm, type FieldSpec } from "@/components/admin/action-form";
import { AdminHeader } from "@/components/admin/ui";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { listAdminSections, type HomepageSection } from "@/server/data";
import { moveSectionAction, saveSectionAction, toggleSectionAction } from "./actions";
import { requireAdmin } from "@/server/auth/require-admin";

export const metadata: Metadata = { title: "Homepage" };

const TYPE_LABEL: Record<HomepageSection["type"], string> = {
  hero: "Hero", featured_collections: "Featured collections", product_rail: "Product rail", editorial: "Editorial",
  brand_story: "Brand story", lookbook_preview: "Lookbook preview", banner: "Banner",
};

/** Editable text per section type (matches sectionContentSchemas). */
function fieldsFor(s: HomepageSection): FieldSpec[] {
  switch (s.type) {
    case "hero": return [
      { name: "eyebrow", label: "Eyebrow", value: s.content.eyebrow, maxLength: 60 },
      { name: "title", label: "Title", value: s.content.title, maxLength: 80 },
      { name: "ctaLabel", label: "Button label", value: s.content.cta.label, maxLength: 40 },
      { name: "ctaHref", label: "Button link", value: s.content.cta.href, hint: "A path such as /shop" },
      { name: "image", label: "Image", type: "media", required: true, accept: "image/jpeg,image/png,image/webp,image/avif", value: s.content.image,
        hint: "Shown behind the title; with a video it is the poster and the fallback. Under 10 MB." },
      { name: "video", label: "Video (optional)", type: "media", accept: "video/mp4,video/webm", value: s.content.video ?? "",
        hint: "Plays muted on a loop instead of the image. MP4 or WebM, under 10 MB." },
      { name: "countdownEnd", label: "Countdown ends (Tunis time)", type: "datetime-local", value: s.content.countdown?.endsAt.slice(0, 16) ?? "",
        hint: "Days, hours, minutes and seconds over the image or video. It disappears when it reaches zero." },
      { name: "countdownVisible", label: "Show the countdown", type: "checkbox", value: s.content.countdown?.visible ?? false },
    ];
    case "featured_collections": return [{ name: "title", label: "Title", value: s.content.title, maxLength: 80 }];
    case "product_rail": return [
      { name: "title", label: "Title", value: s.content.title, maxLength: 80 },
      { name: "limit", label: "Products shown", type: "number", step: "1", value: s.content.limit, hint: `Source: ${s.content.source.replace("_", " ")}` },
    ];
    case "editorial": return [
      { name: "title", label: "Title", value: s.content.title, maxLength: 80 },
      { name: "href", label: "Link", value: s.content.href },
      { name: "body", label: "Text", type: "textarea", value: s.content.body, maxLength: 600, wide: true },
    ];
    case "brand_story": return [
      { name: "title", label: "Title", value: s.content.title, maxLength: 120, wide: true },
      { name: "body", label: "Text", type: "textarea", value: s.content.body, maxLength: 800, wide: true },
    ];
    case "lookbook_preview": return [{ name: "lookbookSlug", label: "Lookbook slug", value: s.content.lookbookSlug }];
    case "banner": return [
      { name: "text", label: "Text", value: s.content.text, maxLength: 120 },
      { name: "href", label: "Link", value: s.content.href },
    ];
  }
}

export default function HomepageEditor() {
  return (
    <>
      <AdminHeader eyebrow="Content" title="Homepage">
        <ButtonLink href="/" target="_blank" variant="outline">Open homepage ↗</ButtonLink>
      </AdminHeader>
      <p className="max-w-2xl text-sm text-muted">Reorder, hide or edit sections. Changes are live on the homepage as soon as you save.</p>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Sections />
      </Suspense>
    </>
  );
}

async function Sections() {
  await requireAdmin(); // the layout gate does not stop this segment rendering
  await connection();
  const sections = await listAdminSections();
  return (
    <ol className="flex flex-col gap-4">
      {sections.map((s, i) => {
        const name = `${i + 1}. ${TYPE_LABEL[s.type]}`;
        return (
          <li key={s.id} className={`border p-5 ${s.visible ? "border-ink" : "border-line opacity-70"}`}>
            <details>
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <span className="eyebrow">{name}</span>
                  {!s.visible && <Badge tone="muted">Hidden</Badge>}
                  <span className="text-sm text-muted">{"title" in s.content ? s.content.title : ""}</span>
                </span>
                <span className="eyebrow text-muted">Edit ▾</span>
              </summary>
              <div className="mt-5 border-t border-line pt-5">
                <ActionForm action={saveSectionAction} submit="Save section" fields={[{ name: "id", label: "", type: "hidden", value: s.id }, ...fieldsFor(s)]} />
              </div>
            </details>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["up", "down"] as const).map((dir) => (
                <form key={dir} action={moveSectionAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="dir" value={dir} />
                  <Button type="submit" variant="outline" className="min-h-10 px-4" disabled={dir === "up" ? i === 0 : i === sections.length - 1} aria-label={`Move ${name} ${dir}`}>
                    {dir === "up" ? "↑ Up" : "↓ Down"}
                  </Button>
                </form>
              ))}
              <form action={toggleSectionAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="visible" value={String(!s.visible)} />
                <Button type="submit" variant="outline" className="min-h-10 px-4" aria-label={`${s.visible ? "Hide" : "Show"} ${name}`}>{s.visible ? "Hide" : "Show"}</Button>
              </form>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
