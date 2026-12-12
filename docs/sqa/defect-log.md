# Defect log

| ID | Severity | Description | Status |
| --- | --- | --- | --- |
| DEF-01 | High | Hosted Supabase built-in SMTP allows 2 emails/hour, so repeated sign-ups return `over_email_send_rate_limit`. UI now shows the real error; mitigation is to disable Confirm email for the demo. | Mitigated (dashboard action required) |
| DEF-02 | High | `npm audit --omit=dev` reported 2 critical + 11 high advisories. Safe fixes applied (Next 15.5.29, Zod, cross-spawn, shadcn, etc.). Remaining 6 need major upgrades (Next 16, Prisma 7). | Partially fixed — majors deferred |
| DEF-03 | Medium | Storefront first-load JS was ~306 KB. Removed admin zod/schema imports from the storefront catalog seam; now 278 KB on `/` and 235 KB on `/shop`. Still above the 250 KB budget on `/`. | Partially fixed |
| DEF-04 | Medium | E2E auth/admin specs seed localStorage mock sessions; middleware now requires a real Supabase session, so those specs would fail. | Open — needs test project/branch |
| DEF-05 | Low | Phase 12 login rate limit (5/min/IP) is not wired because login calls Supabase Auth directly from the browser. Supabase Auth already enforces 30 requests/5 min per IP plus a per-address cooldown; only design/checkout/admin limits use the project RPC. | Mitigated by platform limits |
| DEF-06 | Medium | The project's Supabase hostname intermittently failed DNS from the development machine, blocking a live sign-up → checkout → Supabase row check. | Resolved — project reactivated, DNS recovered and the live flow was completed |
| DEF-07 | High | `listServerProducts()` called `.toISOString()` on dates returned by `unstable_cache`, which serialises them as strings; cached catalog reads threw 500s. | Fixed — `new Date(...)` at the read boundary |
| DEF-08 | High | Prisma's 5s interactive-transaction limit aborted cart sync (thumbnail upload inside the transaction) and order placement (nested writes + cart clear) against the hosted DB while the UI showed success. | Fixed — uploads moved before the transaction; 10s/30s transaction budgets |
| DEF-09 | High | `orderTotals()` called a `"use client"` store selector, so `listOrdersServer()`/`getOrderServer()` could not rebuild orders from Postgres. | Fixed — inline integer-cent subtotal; `/orders` now renders the live DB order |
| DEF-10 | Low | Server-rebuilt order items used the DB UUID as the image slug and requested `/products/<uuid>.png`. | Fixed — resolve the product slug, fall back to id after deletion |
