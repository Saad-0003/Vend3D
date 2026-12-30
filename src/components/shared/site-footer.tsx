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
    heading: "About the demo",
    links: [
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Service" },
      { href: "/shipping-returns", label: "Shipping & Returns" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-8 w-full md:mt-12 border-t border-foreground/10 bg-card/40">
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-2 gap-6 sm:grid-cols-3 px-4 py-8 md:py-12 md:px-10 lg:grid-cols-12">
        <div className="col-span-2 flex flex-col gap-3 sm:col-span-3 lg:col-span-6">
          <Logo markClassName="h-6" />
          <p className="type-headline-sm tracking-headline font-medium">
            See it. Shape it. Own it.
          </p>
          <p className="type-body-md text-muted-foreground max-w-sm">
            Preview a custom product in 3D. Try checkout with a test card. No charge or shipment.
          </p>
        </div>

        {columns.map((column) => (
          <nav key={column.heading} aria-label={column.heading} className="last:max-sm:col-span-2 lg:col-span-2">
            <ul className="flex flex-col gap-1">
              <li className="text-muted-foreground text-[11px] tracking-[0.14em] uppercase">
                {column.heading}
              </li>
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="type-label-md inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground transition-colors"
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
