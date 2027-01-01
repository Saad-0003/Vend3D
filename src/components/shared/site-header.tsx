import { Logo } from "@/components/shared/logo";
import { CartButton } from "@/components/shared/cart-button";
import { MobileNav } from "@/components/shared/mobile-nav";
import { NavLinks } from "@/components/shared/nav-links";
import { NavAuthButton } from "@/components/shared/nav-auth-button";

/** The guest avatar links to /login. Signed-in shoppers get their account menu. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[59px] max-w-[1280px] items-center justify-between gap-2 pl-4 pr-2 sm:pl-6 sm:pr-4 md:pl-10 md:pr-7 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-10">
        <Logo className="min-h-11 justify-self-start" />

        <nav className="hidden lg:block" aria-label="Main">
          <NavLinks />
        </nav>

        <div className="flex items-center justify-self-end gap-1 min-[360px]:gap-2">
          <CartButton />
          <NavAuthButton />
          <div className="lg:hidden">
            <MobileNav />
          </div>
        </div>
      </div>
    </header>
  );
}
