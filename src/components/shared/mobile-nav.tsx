"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNavActive } from "@/components/shared/nav-links";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const links = [
  { href: "/shop", label: "Shop" },
  { href: "/studio", label: "Studio" },
  { href: "/designs", label: "Designs" },
  { href: "/orders", label: "Orders" },
];

/** Small-screen navigation. The desktop rail lives in the server header. */
export function MobileNav() {
  const pathname = usePathname();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation"
          className="text-muted-foreground hover:text-foreground size-11 rounded-full"
        >
          <Menu className="size-5" aria-hidden strokeWidth={1.5} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-[min(19rem,calc(100vw-1.5rem))] rounded-2xl p-2">
        {links.map((link) => (
          <DropdownMenuItem key={link.href} className="min-h-12 rounded-lg px-4 text-[15px] focus:bg-white/10 focus:text-foreground aria-[current=page]:text-signal" asChild>
            <Link href={link.href} aria-current={isNavActive(link.href, pathname) ? "page" : undefined}>
              {link.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
