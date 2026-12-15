import bundleAnalyzer from "@next/bundle-analyzer";
import type { NextConfig } from "next";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** Product previews, decals and thumbnails come from the Supabase Storage CDN. */
function storageRemotePatterns(): NonNullable<NextConfig["images"]>["remotePatterns"] {
  if (!supabaseUrl) {
    console.warn(
      "[next.config] NEXT_PUBLIC_SUPABASE_URL is unset — next/image will reject Supabase Storage URLs. " +
        "Set it in .env.local (see .env.example).",
    );
    return [];
  }

  try {
    return [
      {
        protocol: "https",
        hostname: new URL(supabaseUrl).hostname,
        pathname: "/storage/v1/object/public/**",
      },
    ];
  } catch {
    // Never fail the build on a malformed var: src/env.ts names the offending
    // key when the server boots, which is the actionable error surface.
    console.warn(
      `[next.config] NEXT_PUBLIC_SUPABASE_URL is not a valid URL (got ${supabaseUrl.length} chars) — skipping Supabase image patterns.`,
    );
    return [];
  }
}

/**
 * The CSP needs a host even when the var is absent or malformed. This module is
 * evaluated during `next build`, so an unguarded `new URL()` here turns a typo
 * in the Vercel dashboard into a bare TypeError with no key name (D-011/D-124).
 */
function supabaseHostForCsp(): string {
  if (!supabaseUrl) return "*.supabase.co";
  try {
    return new URL(supabaseUrl).hostname;
  } catch {
    console.warn(
      `[next.config] NEXT_PUBLIC_SUPABASE_URL is not a valid URL (got ${supabaseUrl.length} chars) — using the wildcard Supabase host for CSP.`,
    );
    return "*.supabase.co";
  }
}

const supabaseHost = supabaseHostForCsp();
const supabaseSources = `https://${supabaseHost} wss://${supabaseHost}`;

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      `img-src 'self' data: blob: https://${supabaseHost}`,
      `connect-src 'self' ${supabaseSources} blob: data:`,
      "worker-src 'self' blob:",
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: storageRemotePatterns(),
  },
  webpack(config) {
    // GLBs ship as hashed static assets served from the bundler's own output
    // (the dev static /public handler has proven unreliable for these bodies
    // on this machine); three.js loads the emitted URL at runtime.
    config.module.rules.push({
      test: /\.glb$/,
      type: "asset/resource",
      generator: { filename: "static/media/[name].[hash][ext]" },
    });
    return config;
  },
};

export default withBundleAnalyzer(nextConfig);
