"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/shop", label: "Shop" },
  { href: "/studio", label: "Studio" },
  { href: "/designs", label: "Designs" },
];

/**
 * Route-based active state — the one wiring DESIGN.md rule 4 allows on the
 * navbar. `/shop` owns the catalog and the legacy `/products` index (which
 * redirects there). `/products/[id]` is the Studio screen, not a product
 * detail page, so it and the `/customize/*` forwarding path belong to Studio.
 * Everything else matches exactly so a tab never lights up for a sibling
 * section.
 */
export function isNavActive(href: string, pathname: string): boolean {
  if (href === "/shop") return pathname === "/shop" || pathname === "/products";
  if (href === "/studio") {
    return (
      pathname === "/studio" ||
      pathname.startsWith("/products/") ||
      pathname.startsWith("/customize/")
    );
  }
  return pathname === href;
}

/**
 * Desktop tab bar, split out of the server `<SiteHeader>` so the header itself
 * stays a Server Component (AGENTS.md §3). `usePathname` resolves during SSR,
 * so the active tab is already correct in the server-rendered HTML.
 */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <ul className="bg-foreground/[0.04] hidden items-center gap-1 rounded-full p-1 md:flex">
      {links.map((link) => {
        const active = isNavActive(link.href, pathname);
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`type-label-md flex min-h-11 items-center rounded-full px-5 transition-colors duration-150 ${
                active
                  ? "bg-foreground/[0.09] text-signal"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
