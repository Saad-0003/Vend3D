# Mega UI Enhancement verification

Local work on `codex/mega-ui-enhancement` from `main` at `7a40096`. Phase numbers below follow the [UI plan](../mega-ui-enhancement.md). Original MVP and launch acceptance remain separate.

| Phase | Implementation and evidence |
| --- | --- |
| 1 | Native scrolling, keyboard focus, contrast, font tokens and reduced motion. Captured baseline phone and desktop views. Baseline coverage passed with 451 tests and 73.22% lines. |
| 2 | Homepage product interaction, shorter mobile cards and keyboard search. Chromium and WebKit exercised search, selection movement, Enter, Escape and focus return. |
| 3 | Compact studio stage, swatches, price, purchase bar and scoped SVG commands. Chromium checked the cap stage and sign-in gate at 375 × 667 and 1440 × 900. Unit tests distinguish canvas keys from tab and button keys. |
| 4 | Shared checkout summary, clearer costs, saved designs and current catalog for repeat orders. 113 focused tests passed, including drawer focus, checkout and catalog regression cases. |
| 5 | Honest account and recovery previews, responsive admin tables, public guides and one main landmark. Account tests check reset, cancellation and failed sign-out. |

## Local checks

- Lint, typecheck and production builds passed. [Full coverage](coverage-report.md) exceeded the 70% line target.
- Next.js production first-load JS fell from 278 to 199 kB on the homepage and from 235 to 228 kB on Shop. Both fit the 250 kB budget. These are build estimates, separate from model and image transfers. Chromium loaded Geist, Geist Mono and Instrument Serif.
- Playwright passed 39 public cases in Chromium and the same 39 in WebKit. The selection covers signed-out redirects, rejection of a legacy browser session, recovery, footer navigation, guide links and layouts. A duplicate main landmark found on the first run was fixed before retesting. An additional 200% CSS zoom test passed in both browsers after the contact action was allowed to wrap. WebKit also passed a 640 × 450 reflow check on Studio, the cap preview and contact when navigation settled.
- A separate reduced-motion Chromium run disabled WebGL on home, Shop, Studio, contact, privacy, login, password recovery and forbidden pages. There was one main landmark and no document overflow at 360, 375, 390, 720, 768, 812, 1024 and 1440 CSS pixels, including 812 × 375 landscape. The home fallback showed a labeled product photo. Local review screenshots remain untracked.

## Suggested public CI smoke job

Run a production server on localhost with an isolated test configuration. Use the existing Playwright projects and a bounded worker count. The checkout agreement case requires a signed-in cart and belongs in the separate integration run.

```sh
npm run test:e2e -- guest.spec.ts info-pages.spec.ts legal-pages.spec.ts --grep-invert "checkout terms checkbox" --workers=1
```

## Pending acceptance

- Use an isolated Supabase project with shopper and administrator accounts. Replace remaining local-session seeds with authenticated fixtures. Verify role enforcement, account sync, offline reconciliation, expiry, duplicate submission, read-only order confirmation, unavailable items and order totals end to end. Do not write test orders to the live project.
- Exercise signed-in studio changes, artwork commands, interrupted GLB loading and retry, and short-phone checkout with a real software keyboard. Check the dark, metal and saturated models on physical devices. A full assistive-technology and contrast audit remains open.
- Lighthouse was unavailable locally. Historical scores in [the performance record](../perf.md) predate these changes. Keep storage maintenance and dependency work separate from UI acceptance. See [owner decisions](../known-limitations.md) before publishing commercial terms.
