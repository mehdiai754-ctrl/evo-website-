"use client";

import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useState } from "react";

type Suggestion = { slug: string; name: string; price: string; image: string };

export function SearchBox({ defaultValue = "" }: { defaultValue?: string }) {
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const listId = useId();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return; // list is hidden below 2 chars anyway
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then(setItems)
        .catch(() => {}); // aborted or offline: keep the last list; the form still submits.
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const showList = open && q.trim().length >= 2;

  return (
    // Blur outside the box closes the list; focus moving to a suggestion link keeps it open.
    <div className="relative" onFocus={() => setOpen(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <Form action="/search" role="search" className="flex border-b border-ink">
        <label htmlFor={`${listId}-q`} className="sr-only">
          Search products
        </label>
        <input
          id={`${listId}-q`}
          name="q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tees, hoodies, denim…"
          autoComplete="off"
          aria-controls={listId}
          maxLength={100}
          className="min-h-14 flex-1 bg-transparent text-xl placeholder:text-muted focus:outline-none"
        />
        <button type="submit" className="eyebrow px-2">
          Search
        </button>
      </Form>
      <div id={listId} hidden={!showList} className="absolute inset-x-0 top-full z-30 border border-t-0 border-line bg-paper shadow-sm">
        <p className="sr-only" aria-live="polite">
          {showList ? `${items.length} suggestions` : ""}
        </p>
        {items.length ? (
          <ul>
            {items.map((s) => (
              <li key={s.slug}>
                <Link href={`/products/${s.slug}`} className="flex items-center gap-4 px-4 py-3 hover:bg-stone focus-visible:bg-stone">
                  <span className="relative size-12 shrink-0 bg-stone">
                    <Image src={s.image} alt="" fill sizes="48px" className="object-cover" />
                  </span>
                  <span className="flex-1 text-sm font-medium">{s.name}</span>
                  <span className="text-sm text-muted tabular-nums">{s.price}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-3 text-sm text-muted">No matching products. Press Search to see all results.</p>
        )}
      </div>
    </div>
  );
}
