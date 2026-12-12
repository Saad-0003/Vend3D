# Vend3D

A 3D print-on-demand storefront: browse four blank products, customise colour,
finish/metal, decals and engraving in a live in-browser 3D studio, save designs,
add them to a cart, and check out with a **demo** card form. No real payment
gateway is used and no card data ever leaves the browser.

**Status:** the UI/UX is complete and the backend is wired. Supabase Auth,
middleware and RLS protect the app; the catalog, saved designs, cart, orders and
admin product writes persist in Postgres through server actions in
`src/server/actions/`, with Storage buckets for models and thumbnails. The
zustand stores are optimistic browser mirrors of that server state — they keep
the screens instant and degrade gracefully when a server call fails, but the
database is the source of truth for signed-in shoppers. See `ARCHITECTURE.md`
§13 and `DECISIONS.md` D-108..D-117.

## Requirements

- Node.js 20 or newer, npm (the lockfile is committed)
- A Supabase project is required for sign-in and for persisted designs, cart and
  orders. The static catalog still renders without one, but protected routes
  redirect to `/login`.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the values you have; demo vars have defaults
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | client | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client | public anon key, RLS-scoped |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | bypasses RLS; never in a client bundle |
| `DATABASE_URL` | server | pooled Postgres URL (port 6543) |
| `DIRECT_URL` | server | direct/session URL (port 5432) for migrations |
| `NEXT_PUBLIC_APP_URL` | client | canonical app origin |
| `NEXT_PUBLIC_DEMO_ADMIN_EMAIL` | client | demo admin sign-in email (default `admin@vend3d.demo`) |
| `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD` | client | **public demo credential**, default `DemoAdmin!2026` |

`src/env.ts` validates all of them with zod. `.env*` is gitignored;
`.env.example` is committed with empty values only. The two demo admin vars are
public by design — the browser-local guard is a demo prompt, not security.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | local development server |
| `npm run build` / `npm run start` | production build / serve |
| `npm run lint` / `npm run typecheck` | static checks (both must be clean) |
| `npm run test` / `npm run test:e2e` | Vitest / Playwright suites |
| `npm run optimize:models` | meshopt + prune pipeline → `public/models/optimized/` |
| `npm run db:apply` | apply migration + RLS + storage SQL idempotently |
| `npm run db:seed:local` | seed 4 products (upsert by slug) through `.env.local` |
| `npm run db:migrate` / `npm run db:seed` | Prisma CLI equivalents (need CLI DB access) |

> On networks where the Prisma CLI cannot reach Supabase (P1001) but
> `PrismaClient` can, use `db:apply` and `db:seed:local`. They load `.env.local`
> silently — no value is printed. Run `npm run build` with no dev server
> running (D-025).

## Demo flow

1. Browse `/shop`, open a product, orbit the 3D stage, change colour/finish,
   upload a decal, add engraving, then **Add current design to cart**.
2. `/cart` → `/checkout`: shipping details, then **Demo payment, no real
   charge**. Use test card `4242 4242 4242 4242`, any future expiry, any 3-digit
   CVC. Only the brand and last four digits are stored.
3. Confirmation is read-only at `/order/[id]`; the order appears in `/orders`.
4. Admin: sign in with a Supabase account whose `Profile.role` is `admin`
   (set that row in the Supabase dashboard — self-service signup always creates
   a customer), then manage products at `/admin`. Product saves write to Postgres
   and revalidate the cached catalog, so created/edited products appear in the
   shop and studio, and archived ones disappear, without a redeploy.

Legal pages (`/privacy`, `/terms`, `/shipping-returns`) are intentionally
reachable only from inline links in checkout, signup and the info pages.

## Architecture

Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4, shadcn/ui,
three.js + R3F (lazy, client-side), zustand. One WebGL shell
(`src/components/three/product-viewer-3d.tsx`) serves the hero and the studio.
Screens read through `src/lib/data/repository.ts` and the zustand stores;
`src/lib/backend-sync.ts` mirrors signed-in mutations to the server actions,
which are the only writers to Postgres (with ownership checks via
`requireUser()` / `requireAdmin()`). Catalog reads are cached and tagged for
revalidation. Models are CC0/CC-BY — see `docs/CREDITS.md`.

## Known limitations (MVP)

- Browser mirrors are optimistic: a failed server write stays local until the
  next pull; there is no offline write queue.
- Auth/admin Playwright specs still seed mock sessions and need a dedicated
  Supabase test project before they can pass against the live middleware.
- Demo payment only; no real charge, gateway or email sending.
- Legal pages are labelled drafts pending review by the owner/counsel.
- Recommended: `npm audit` and a Lighthouse pass before a public launch.
