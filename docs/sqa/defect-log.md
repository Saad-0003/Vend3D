# Defect log

| ID | Severity | Description | Status |
| --- | --- | --- | --- |
| DEF-01 | High | Hosted Supabase built-in SMTP allows 2 emails/hour, so repeated sign-ups return `over_email_send_rate_limit`. UI now shows the real error; mitigation is to disable Confirm email for the demo. | Mitigated (dashboard action required) |
| DEF-02 | High | `npm audit --omit=dev` reported 2 critical + 11 high advisories. Safe fixes applied (Next 15.5.29, Zod, cross-spawn, shadcn, etc.). Remaining 6 need major upgrades (Next 16, Prisma 7). | Partially fixed — majors deferred |
| DEF-03 | Medium | Storefront first-load JS was ~306 KB. Removed admin zod/schema imports from the storefront catalog seam; now 278 KB on `/` and 235 KB on `/shop`. Still above the 250 KB budget on `/`. | Partially fixed |
| DEF-04 | Medium | E2E auth/admin specs seed localStorage mock sessions; middleware now requires a real Supabase session, so those specs would fail. | Open — needs test project/branch |
| DEF-05 | Low | Phase 12 login rate limit (5/min/IP) is not wired because login calls Supabase Auth directly from the browser. Supabase Auth already enforces 30 requests/5 min per IP plus a per-address cooldown; only design/checkout/admin limits use the project RPC. | Mitigated by platform limits |
| DEF-06 | Medium | The project's Supabase hostname does not resolve from the development machine (`ERR_NAME_NOT_RESOLVED` in the browser, `ENOTFOUND` in Node/Code Mode), so a live sign-up → checkout → Supabase row check cannot be run here. The project itself is active and reachable through the Supabase MCP. | Open — environment/network; blank-postal-code write and active-product filtering covered by `tests/unit/place-order-server.test.ts` |
