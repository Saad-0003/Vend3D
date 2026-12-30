import { Logo } from "@/components/shared/logo";
import { CartButton } from "@/components/shared/cart-button";
import { MobileNav } from "@/components/shared/mobile-nav";
import { NavLinks } from "@/components/shared/nav-links";
import { NavAuthButton } from "@/components/shared/nav-auth-button";

/**
 * Sticky storefront header. Auth state is Phase 3: the avatar opens a sign-in
 * dialog when signed out and the account menu when signed in, with the cart
 * badge alongside. `NavAuthButton` is the one client island here, so the sticky
 * shell itself still renders server-side.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[59px] max-w-[1280px] items-center justify-between gap-2 pl-4 pr-2 sm:pl-6 sm:pr-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-10">
        <Logo className="min-h-11 justify-self-start" />

        <nav className="hidden md:block" aria-label="Main">
          <NavLinks />
        </nav>

        <div className="flex items-center justify-self-end gap-1 min-[360px]:gap-2">
          <CartButton />
          <NavAuthButton />
          <div className="md:hidden">
            <MobileNav />
          </div>
        </div>
      </div>
    </header>
  );
}
