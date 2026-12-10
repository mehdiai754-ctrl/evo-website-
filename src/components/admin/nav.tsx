"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/collections", label: "Collections" },
  { href: "/admin/size-guides", label: "Size guides" },
  { href: "/admin/promo-codes", label: "Promo codes" },
  { href: "/admin/homepage", label: "Homepage" },
  { href: "/admin/lookbook", label: "Lookbooks" },
  { href: "/admin/media", label: "Media" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav() {
  return <NavList path={usePathname()} />;
}

/** Also the Suspense fallback (no current page) while the pathname streams in. */
export function NavList({ path }: { path: string }) {
  return (
    <nav aria-label="Admin">
      <ul className="flex flex-col gap-1">
        {links.map((l) => {
          const current = path === l.href || path.startsWith(`${l.href}/`);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={current ? "page" : undefined}
                className={`eyebrow block px-3 py-2.5 whitespace-nowrap ${current ? "bg-ink text-paper" : "hover:bg-stone"}`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
