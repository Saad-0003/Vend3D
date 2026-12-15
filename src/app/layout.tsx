import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { CartDrawer } from "@/components/shared/cart-drawer";
import { OfflineNotice } from "@/components/system/offline-notice";
import { ThemeProvider } from "@/components/theme-provider";
import { SmoothScroll } from "@/components/smooth-scroll";
import { SiteChrome } from "@/components/shared/site-chrome";
import { ScrollToTop } from "@/components/shared/scroll-to-top";
import { AuthGateProvider } from "@/components/auth/auth-gate";
import { SupabaseAuthBootstrap } from "@/components/auth/supabase-auth-bootstrap";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Editorial display serif for the redesigned home page only (`.home-lux`
// consumes `--font-instrument`). Navbar / Footer / Testimonials keep Geist.
const instrumentSerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-instrument",
});

/** A malformed deploy-time value must not break `next build` (D-124). */
function metadataBase(): URL {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) return new URL("http://localhost:3000");
  try {
    return new URL(configured);
  } catch {
    console.warn(
      `[layout] NEXT_PUBLIC_APP_URL is not a valid URL (got ${configured.length} chars) — using http://localhost:3000 for metadata.`,
    );
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: metadataBase(),
  title: {
    default: "Vend3D — customize it in 3D",
    template: "%s · Vend3D",
  },
  description:
    "Browse blank products, customize color, material, decals and text in a live 3D viewer, then print them on demand.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} flex min-h-screen flex-col antialiased`}
      >
        <ThemeProvider>
          <SmoothScroll>
            <AuthGateProvider>
              <SupabaseAuthBootstrap />
              <ScrollToTop />
              <a
                href="#main"
              className="bg-glass text-foreground sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-100 focus:rounded-full focus:px-4 focus:py-2"
            >
              Skip to content
            </a>
            {/* Header/footer mount per route group: hidden on /admin, whose
                back-office frame (U4) carries its own top bar. */}
            <SiteChrome>
              <main id="main" className="flex-1">
                {children}
              </main>
            </SiteChrome>
            <Toaster position="bottom-center" />
            <CartDrawer />
            <OfflineNotice />
            </AuthGateProvider>
          </SmoothScroll>
        </ThemeProvider>
      </body>
    </html>
  );
}
