# Vend3D

[UI verification and outstanding checks](docs/sqa/excellence.md) · [Initial review](docs/sqa/mega-ui.md)

Run `npm run build` followed by `npm run test:public` for guest, studio, help and policy journeys on local Chromium and WebKit. The public tests start their own server on port 3417. Keep authenticated tests on an isolated project. The saved address book requires the migration in `prisma/migrations/20261221000000_address_book`.

**A 3D print-on-demand storefront** — browse blank products, customise them in a live in-browser 3D studio, save designs, cart & check out. All demo, no real charges.

[![Live Demo](https://img.shields.io/badge/Live_Demo-vend3d.netlify.app-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://vend3d.netlify.app/)
[![Next.js](https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React_19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![three.js](https://img.shields.io/badge/three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org)
[![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)

</div>

---

## 🚀 What's new

- 🌐 **Graceful offline handling** — detects mid-session disconnects, verifies reconnect and re-syncs your cart
- ✏️ **Full-screen SVG decal editor** — draw custom artwork right inside the studio (Konva + opentype)
- 🔐 **Polished auth** — morphing 3D-cube stage with a single-viewport login/signup
- 🧾 **Printable demo receipt** — dedicated one-page receipt page
- 🛒 **Live backend** — designs, cart and orders persist in Supabase Postgres via server actions, protected by middleware & RLS
- ⚡ **Production hardened** — zero-config Vercel/Netlify deploys, green CI on Node 24, fast-fail env validation

## ✨ Features

|  |  |
| --- | --- |
| 🎨 | Live 3D studio — colour, finish/metal, decals, engraving, orbiting stage |
| 💾 | Save designs, cart merge across sessions (optimistic UI, DB as source of truth) |
| 🛍️ | Shop → cart → checkout → order history, all backed by Postgres |
| 👑 | Admin panel — create/edit/archive products, no redeploy needed |
| 🃏 | Demo checkout — test card `4242 4242 4242 4242`, card number, expiry and CVC stay in the browser. Account and order data can sync to the server |
| 📴 | Offline-aware UI with verified reconnect & cart re-sync |

## 🛠️ Tech Stack

`Next.js 15` · `React 19` · `TypeScript strict` · `Tailwind v4` · `shadcn/ui` · `three.js / R3F` · `zustand` · `Supabase (Auth, Postgres, RLS, Storage)` · `Prisma` · `Vitest + Playwright`

## ⚡ Quick Start

```bash
npm install
cp .env.example .env.local   # fill in Supabase vars
npm run dev                  # http://localhost:3000
```

Deploys cleanly to **Vercel** or **Netlify** — just copy the env vars from `.env.example`, set `NEXT_PUBLIC_APP_URL`, run `npm run db:apply && npm run db:seed:local` once, and promote one user to `admin` in the Supabase dashboard.

## 🔗 Links

- **Live demo:** https://vend3d.netlify.app/
- Docs: `ARCHITECTURE.md` · `DECISIONS.md` · `docs/sqa/test-plan.md`
- Model credits: `docs/CREDITS.md`
