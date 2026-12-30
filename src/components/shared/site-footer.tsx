import Link from "next/link";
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
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-2 gap-x-6 gap-y-4 px-4 py-5 sm:grid-cols-3 md:px-10 md:py-7 lg:grid-cols-12">
        <div className="col-span-2 flex flex-col gap-2 sm:col-span-3 lg:col-span-6">
          <Logo markClassName="h-6" />
          <p className="type-headline-sm tracking-headline font-medium">
            See it. Shape it. Own it.
          </p>
          <p className="type-body-md text-muted-foreground max-w-sm">
            Create, preview and save your designs in 3D.
          </p>
        </div>

        {columns.map((column) => (
          <nav
            key={column.heading}
            aria-label={column.heading}
            className="last:max-sm:col-span-2 lg:col-span-2 last:max-sm:[&_ul]:grid last:max-sm:[&_ul]:grid-cols-2 last:max-sm:[&_ul]:gap-x-6"
          >
            <ul className="flex flex-col">
              <li className="text-muted-foreground col-span-2 mb-1 text-[11px] tracking-[0.14em] uppercase">
                {column.heading}
              </li>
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
          </nav>
        ))}
      </div>
    </footer>
  );
}
