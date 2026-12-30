# UI enhancement phases 06–17

Starting point `67c7175`. Local verification only. See [previous evidence](mega-ui.md) and [coverage](coverage-report.md). Baseline 456 tests, 73.58% lines, home 199 kB and Shop 228 kB first load. Source GLBs in bytes are shirt 177308, cap 10132, bottle 34980 and mug 7228. Existing desktop and phone captures stay in the ignored local review folder.

## Test isolation

Public suites cover guest redirects, help, legal navigation and responsive layout. Capture support screenshots at 320, 375, 768 and 1440 with fonts loaded and motion reduced. Compare the same engine and viewport. Fail on horizontal overflow above 1px or unreachable action. Review screenshots for typography and spacing. Keep dynamic 3D pixels outside deterministic comparisons.

Legacy browser seeds occur in auth, auth-gate, auth-recovery, catalog-live, admin, admin-products, admin-orders, checkout, checkout-scroll, final-loop, legal-pages, orders, receipt, studio and svg-editor. The guest suite verifies that fake browser state cannot grant access. Before running authenticated cases, provision an isolated backend with separate shopper and admin fixtures. Never target the live demo. Lighthouse and physical GPU measurements remain pending.

## Phase 6

Baseline reproduced on Chromium. Four responsive checks passed. Full lint, types, coverage and production build passed. No isolated project available for authenticated captures.

## Phase 7

455 tests passed. Superseded the optimistic ID swap case with rejection, retained cart, stable retry key and confirmed redirect checks. Added transaction tests for quantity and price changes. Offline replay and multi-session orders still require isolated integration verification.

## Phase 8

482 tests passed. Reused profile functionality from feature/edit-profile and separated shopping mirrors per verified account. Legacy unscoped caches are not imported automatically. Address persistence requires the new migration. No live changes, email delivery or Google provider configuration.

## Phase 9

Use a consistent radius scale, clearer labels and field boundaries, balanced headings and wrapping actions at narrow widths.

## Phase 10

Reuse the canvas renderer and release environment targets. Preserve geometry, use matte fabric and neutral fill, and orbit around the target rather than through it. Physical device and asset replacement reviews remain open.

## Phase 11

Link each homepage swatch to its catalog color. Keep the general studio available for product selection. Add a result count and recovery hint to search.

## Phase 12

Group the scrolling desktop controls above a persistent price and action row. Use mobile section jumps, a compact preview and a collapsible color code field. Physical keyboard overlap still needs device testing.

## Phase 13

Keep copied artwork within the active editor, expose selection state and support Escape. Label local saves and retry failed design uploads from the library.

## Phase 14

Surface failed cart synchronization on both cart and checkout, support retry, keep quantities and subtotals live and offer owner-scoped removal undo. Block early reorder before catalog hydration. Focus the checkout error after a failed submission.

## Phase 15

Wait for confirmed admin changes, retain editable forms on failure and show a separate cache warning after a successful write. Keep product actions visible in narrow rows. Add direct help links and explain address and avatar visibility.

## Phase 16

Respect reduced motion in product material transitions. Skip speculative model loading when the connection reports data saving or a slow network. Fit the desktop stage and checkout actions within the initial viewport and match the loading layout. Use a raised three-quarter view to show the cap brim.

The supplied cap normals were constant. Recalculate them on the studio copy of the indexed geometry. Keep the original asset and loader cache unchanged. At short landscape heights the action row scrolls with the content to leave room for editing.

## Phase 17

Run `npm run build` and `npm run test:public` with the existing Playwright browsers. The public configuration starts a dedicated loopback production server on port 3417. The CI workflow uses dummy values and loopback endpoints for guest testing. The workflow itself has not run remotely.

| Check | Local result |
| --- | --- |
| Local checks | Lint, typecheck, production build and all 518 Vitest tests passed. Line coverage reached 85.07% |
| Public journeys | 49 passed per engine in Chromium and WebKit, 98 total |
| Support | Responsive captures, one main landmark, 200% CSS zoom and help links |
| Guest | Protected redirects, rejection of obsolete browser credentials, recovery preview and hero-to-product color choice |
| Studio fallback | Keyboard quantity changes, totals, focus retention and visible purchase actions with WebGL disabled |
| Production bundles | Home 199 kB, Shop 228 kB first-load JavaScript, both below 250 kB |
| Baseline and final coverage | [Coverage report](coverage-report.md) |

With Chromium software WebGL and data saving enabled, opening the cap requested only its own GLB. The cap stage had no horizontal overflow at 320, 360, 375, 390, 430, 768, 812, 1024, 1280, 1440, 1920 and 2560 CSS pixels. The desktop purchase row ended 20 px above the viewport edge. At 812 × 375, scrolling exposed the full 44 px purchase action. Screenshots at 375 and 1440 showed visible shading on the crown and brim.

### Before release

- Apply the address book migration to an isolated project. Verify account switching, concurrent address edits, avatar access, cart recovery and sign-out with two accounts.
- Use a separate admin fixture to verify draft persistence, failed uploads and product status. Exercise a signed-in checkout, interrupted requests, duplicate submissions, receipts and repeat orders. Mock-backed tests cover these server boundaries only in isolation.
- Check mobile keyboard overlap, assistive technology, real GPU rendering, asset fidelity and Lighthouse results on representative hardware. Recheck any provider configuration and the [commercial decisions](../known-limitations.md) before publishing.
