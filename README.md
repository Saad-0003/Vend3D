<h1 align="center">
  <a href="https://vend3d.netlify.app/">
    <img src="public/brand/logo-lockup.png" width="288" alt="Vend3D">
  </a>
</h1>

<p align="center">
  <strong>Custom apparel and drinkware in 3D</strong><br>
  A print-on-demand storefront where you can place artwork on a model and inspect it from every angle.
</p>

<p align="center">
  <a href="https://vend3d.netlify.app/"><strong>Live demo</strong></a> &nbsp;·&nbsp;
  <a href="https://vend3d.netlify.app/products/heavyweight-boxy-tee?color=signal">Studio</a> &nbsp;·&nbsp;
  <a href="#local-development">Setup</a> &nbsp;·&nbsp;
  <a href="ARCHITECTURE.md">Architecture</a>
</p>

[![Vend3D Studio showing the Heavyweight Boxy Tee in Signal with the color picker, artwork tools and camera controls](docs/readme/studio.jpg)](https://vend3d.netlify.app/products/heavyweight-boxy-tee?color=signal)

## Product workflow

- **Browse the [catalog](https://vend3d.netlify.app/shop).** Choose a tee, cap, mug, or bottle. Select a color swatch to open that variant in Studio.
- **Customize in 3D.** Adjust colors and finishes, upload artwork, or draw a decal in the SVG editor. Each model defines its own printable areas and available options.
- **Save and order.** Sign in to revisit a design, add it to the cart, and complete a simulated checkout. Order history includes printable receipts.

**Demo payments only.** Use test details. The card number, expiry, and CVC stay in the browser. Orders record only the card brand and last four digits. No payment is collected.

## Architecture

Vend3D uses Next.js 15, React 19, and strict TypeScript. The browser renders the product and tracks edits. The server verifies ownership, checks current prices, and records orders.

| Layer | Implementation |
| --- | --- |
| [Storefront](src/app) | Next.js App Router and Tailwind CSS. Catalog filters and sorting live in the URL so shoppers can share a selection. |
| [3D Studio](src/components/studio) | React Three Fiber and Three.js render GLB models. Zustand tracks edits, undo, and redo. Konva powers the artwork editor. |
| [Checkout](src/server/actions/orders.ts) | Server actions validate input with Zod and recalculate totals in integer cents. A unique checkout key prevents duplicate orders on retry. |
| [Data and access](prisma/schema.prisma) | Prisma maps designs, carts, and orders to PostgreSQL. Supabase provides authentication and file storage. Server actions check access to each account’s records. |
| [Catalog management](src/server/actions/admin-products.ts) | Administrators can edit product listings and archive items while preserving order history. |

## Local development

Use **Node.js 24.15 or later**, **npm 11**, and a dedicated **Supabase** project with Auth, PostgreSQL, and Storage.

### 1. Install dependencies

Run these commands from the repository root.

```sh
npm ci
cp .env.example .env.local
```

In `.env.local`, configure Supabase and the database connections using the [configuration schema](src/env.ts). Set `NEXT_PUBLIC_APP_URL` to `http://localhost:3000`. Keep the service role key and both database URLs server-side.

### 2. Initialize the database

Apply all [migrations](prisma/migrations), including the address book. The command below loads the local configuration explicitly for Prisma.

```sh
node --env-file=.env.local node_modules/prisma/build/index.js migrate deploy
```

In the Supabase SQL editor, run [the database policies](prisma/sql/rls.sql) and then [the storage setup](prisma/sql/storage.sql) once per new project.

### 3. Seed the catalog and start the app

```sh
node --env-file=.env.local --run db:seed
npm run dev
```

Open [localhost:3000](http://localhost:3000) to browse the four seeded products.

## Verification

The [CI workflow](.github/workflows/ci.yml) checks code quality, runs the Vitest suite, builds the application, and tests public journeys in Chromium and WebKit.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium webkit
npm run test:public
```

The public tests start a local server on port `3417`. Use an isolated Supabase project for authenticated tests. See the [test plan](docs/sqa/test-plan.md) for coverage and limitations.

## Project documentation

[Engineering decisions](DECISIONS.md) · [3D model credits](docs/CREDITS.md) · [Initial review](docs/sqa/mega-ui.md) · [UI verification](docs/sqa/excellence.md) · [Known limitations](docs/known-limitations.md)
