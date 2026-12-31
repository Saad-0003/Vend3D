import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Logo } from "@/components/shared/logo";

const columns = [
  {
    heading: "Platform",
    links: [
      { href: "/shop", label: "Catalog" },
      { href: "/studio", label: "3D Studio" },
      { href: "/how-it-works", label: "How It Works" },
      { href: "/materials", label: "Materials Library" },
    ],
  },
  {
    heading: "Support",
    links: [
      { href: "/cad-specs", label: "CAD Specs" },
      { href: "/production-times", label: "Production Times" },
      { href: "/warranty", label: "Warranty" },
      { href: "/contact", label: "Help & contact" },
    ],
  },
  {
    heading: "Policies",
    links: [
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Service" },
      { href: "/shipping-returns", label: "Shipping & Returns" },
      { href: "/models/CREDITS.md", label: "Credits" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-foreground/10 bg-card/40 mt-6 w-full border-t md:mt-8">
      <div className="mx-auto grid w-full max-w-[1280px] gap-x-4 px-4 py-3 sm:grid-cols-[1.3fr_repeat(3,1fr)] sm:py-5 md:px-10 lg:grid-cols-12 lg:gap-x-6 lg:py-7">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 sm:flex-col sm:items-start sm:justify-start sm:pb-0 lg:col-span-6">
          <Logo className="max-sm:min-h-11" markClassName="h-6" />
          <p className="tracking-headline text-sm font-medium sm:text-lg lg:type-headline-sm">
            See it. Shape it. Own it.
          </p>
          <p className="type-body-md text-muted-foreground hidden max-w-sm sm:block">
            Create, preview and save your designs in 3D.
          </p>
        </div>

        {columns.map((column) => {
          const links = (
            <ul className="grid grid-cols-2 gap-x-3 sm:grid-cols-1">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    download={link.href.endsWith(".md") || undefined}
                    prefetch={link.href.endsWith(".md") ? false : undefined}
                    className="type-label-md text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center transition-colors sm:min-h-9 [@media(pointer:coarse)]:min-h-11"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          );
          return (
            <nav key={column.heading} aria-label={column.heading} className="lg:col-span-2">
              <details name="footer-links" className="group border-foreground/10 border-t sm:hidden">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
                  {column.heading}
                  <ChevronDown size={16} aria-hidden className="text-muted-foreground group-open:text-signal group-open:rotate-180" />
                </summary>
                {links}
              </details>
              <div className="hidden sm:block">
                <p className="text-muted-foreground mb-1 text-[11px] tracking-[0.14em] uppercase">
                  {column.heading}
                </p>
                {links}
              </div>
            </nav>
          );
        })}
      </div>
    </footer>
  );
}
