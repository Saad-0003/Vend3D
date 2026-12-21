# Vend3D · Mega UI Enhancement

**Status — five local implementation phases.** See the [verification record](sqa/mega-ui.md) for browser results and acceptance checks that still require an isolated test project.

## Scope and working agreement

Work locally on `codex/mega-ui-enhancement`, created from `main` at `7a40096`. Commit each verified change on this branch. No pushes, merges, or writes to main. Keep the original MVP boundaries, integer-cent pricing, server authorization, ownership checks and browser-only demo card handling.

The previous audit covered `feat/payment-checkout-ui-enhancement` at `d2b29dd`. Two commits on that branch are absent from this baseline. Main already has card-only demo checkout with test guidance. Adapt the compact progress header and accessible summary drawer where useful. Carry over relevant interaction tests. Leave the separate profile persistence feature on its existing branch. Recheck the audit findings against this branch before treating them as defects.

## Creative direction

Make the product the focal point. On the homepage, a large interactive product sits beside a short editorial headline and a clear **Start designing** action. A shopper should see a visible change on the model after one tap. Carry the chosen product and appearance through the studio, cart and receipt wherever a preview is available. Identify sample imagery and fallback previews clearly.

Keep the near-black canvas, ivory type, acid lime accent, Instrument Serif headlines and Geist controls. Use mono for short values and technical readouts. Give secondary text enough contrast for everyday reading. Use open space and dividers to group content. Reserve elevated panels for controls that need separation from the product. Use lime for the primary action or current selection within each group. Keep admin layouts compact and easy to scan.

Use UI/UX Pro Max for task and touch patterns, Impeccable for composition and visual critique, and Vercel Web Design Guidelines for interaction and accessibility review. Follow the repository design references and record approved changes to the current system in docs/DESIGN.md.

## Implementation sequence

### 1. Establish the baseline and design system

- Capture the current home, shop, studio, editor, cart and checkout on desktop and mobile. Include the darkest product, slow model loading, WebGL failure, empty cart and long product names. Check old screenshots against live behavior.
- Record the current build, initial JS, Lighthouse results, test counts and coverage. Confirm the three font families load in a clean build. If network restrictions block Google Fonts, check whether licensed local assets are available before proposing a font packaging change.
- Define semantic text, surface, focus and action tokens across the existing storefront and studio styles. Replace faint instructional text first. Aim for 16 px body copy, 14 px control labels, and smaller text only for supplementary information.
- Standardize navigation, page gutters, buttons, form fields, dialogs, loading, empty, error, disabled and offline states. Maintain keyboard access, skip links and visible focus. Aim for 44 × 44 CSS px touch targets with space between adjacent actions.

**Exit check** — Normal text reaches 4.5:1 contrast. Large text and meaningful control boundaries reach 3:1. Verify actual rendered backgrounds, including overlays. Text zoom at 200% keeps every action reachable.

### 2. Homepage, navigation and catalog

- Replace unsupported customer counts and unverified ratings with a factual product benefit. Clearly label illustrative reviews. Remove unsupported performance promises. Show how to orbit and change color with touch, mouse and keyboard.
- Give Shop and Studio distinct purposes. Shop supports comparing products and prices. Studio opens a product or resumes work. Preserve existing URLs, filters and back navigation.
- Shorten mobile cards by reducing image height and repeated labels. Keep product name, price and customization action visible together. Use a compact list at narrow widths if two columns truncate names or shrink controls.
- Show Ctrl+K or Command+K by platform. Verify search opens, arrow keys move the result cursor, Enter selects, Escape closes and focus returns.

**Exit check** — A first-time shopper can start customizing from the hero and compare products on a narrow phone without horizontal scrolling or hover-only actions.

### 3. Studio and SVG editor

- On desktop, align a large preview with a single grouped control panel. On phones, keep the preview visible while editing and let it shrink as controls open. Keep the current price and purchase action clear of inputs, safe areas and the on-screen keyboard.
- Improve separation between dark models and the backdrop with neutral lighting and a subtle stage contrast adjustment. Check black fabric, glossy metal and saturated colors. Preserve color accuracy, camera reset, zoom, presets, fullscreen and undo.
- Make the first edit obvious with visible color choices. Reveal finish, artwork, engraving and precision fields when relevant. Keep save status, unsaved-change warnings, draft recovery and upload errors close to the affected action.
- Scope SVG shortcuts to the active canvas. Let buttons, sliders, tabs and inputs handle their native keys. Test keyboard-only selection, grouping, duplicate, copy/paste, nudge, delete, pan, undo and redo. Expose a compact shortcut reference that works on touch screens.
- Retain lazy 3D loading, texture limits, resource disposal, bounded retries, 20-second timeout and WebGL fallback. Clearly distinguish a fallback image from an editable live preview.

**Exit check** — At 375 × 667, a shopper can change a color, see the result, edit artwork, undo, save and add to cart. Test keyboard-only operation and interrupted model loading separately.

### 4. Cart, checkout and repeat orders

- Keep product thumbnails, readable design details, quantity, edit and remove actions together. Label amounts before shipping clearly. Check cart, drawer, checkout and confirmation totals against the same order.
- Keep the single usable demo payment option. Show the demo notice and test-card hint before entry. Bring the current step, payable amount and summary trigger together on compact screens. Restore focus when the drawer closes. Keep the full summary visible on wider screens when space permits.
- Permit natural scrolling on short screens. Focus the new step heading or the first invalid field. Preserve safe shipping details on back navigation and clear sensitive card fields according to the existing contract.
- Make saved-design duplication, edit-in-studio and reorder easy to find. Exercise unavailable products, offline cart reconciliation, expired sessions, failed submissions and repeat clicks.

**Exit check** — Verify the complete demo purchase, back navigation, summary keyboard controls, price consistency, duplicate-submit protection and read-only confirmation. Include a short phone with the keyboard open.

### 5. Account, administration, support and trust

- Apply the shared typography, focus, form and status patterns to authentication, recovery, account, designs, orders and admin. Keep long tables usable on small screens and destructive actions explicit. Check signed-out, forbidden and empty states.
- Replace misleading newsletter and contact success messages with truthful pre-submit disclosure. Hide inactive submission controls where there is no useful demo interaction. Keep live email delivery outside the MVP.
- Inventory public TODOs and obsolete browser-only storage claims across privacy, terms, warranty, shipping and returns. Explain verified demo behavior in plain language. Flag owner-dependent terms for review and keep them out of published promises.
- Reconcile the README, plan status, architecture notes, design guide, limitations and SQA reports with verified behavior. Record deviations in DECISIONS.md. Track operational items such as storage cleanup and deferred dependency upgrades separately from UI work.

**Exit check** — Every visible action has an accurate outcome. Sample content is labeled. Identify any unresolved owner decisions explicitly before describing the storefront as launch-ready.

## Motion across all phases

| Interaction | Proposed behavior |
| --- | --- |
| Buttons, swatches and focus | Immediate focus and selection feedback. Use 120–180 ms for color and press transitions. |
| Product loading | Keep a stable poster frame. Crossfade to the ready model in 200–300 ms. Show progress and retry on failure. |
| Panels and checkout | Use 180–250 ms for drawers and short step transitions. Move focus as soon as the destination is ready. |
| Homepage | One restrained entrance for the headline and product. Keep the primary action available immediately. |
| Studio and cart | Update the model directly during input. Briefly highlight a changed total or save state. Announce important results to assistive technology. |

Reuse the existing motion stack. Favor opacity and transforms. Avoid scroll interception and delays before input. With reduced motion, remove auto-orbit, decorative movement, smooth scrolling and spatial transitions. Keep state changes clear.

## Verification and branch commits

1. Inspect rendered pages at 360, 375, 390, 768, 1024 and 1440 px. Include short heights, landscape, touch, keyboard, reduced motion, 200% zoom, and Chromium and WebKit. Capture before/after evidence for the key journeys. Use Impeccable critique and Vercel guidelines to refine each phase.
2. Add regression tests for the failures above. Reconcile outdated mock-session specs with the current auth flow. Use an isolated Supabase test project for authenticated end-to-end checks when available. Keep unavailable integration checks explicitly pending. Propose a public-route browser smoke job for CI once deterministic.
3. Run lint, typecheck, Vitest, coverage, relevant Playwright suites and production build. Retry worker startup failures with bounded concurrency. Require a complete coverage run with at least 70% lines across the configured libraries, stores and server actions. Record statements, branches and functions separately. Compare with the previous partial audit only as context.
4. Measure initial gzipped storefront JavaScript against the under-250 KB budget. Inspect shared imports, defer heavy editor and 3D code, reserve image space and verify the hero remains usable while assets load. Record measured results and any blocked checks.
5. Commit each completed slice locally with the applicable project phase and decision summary. Verify the branch and staged paths before each commit. Update checklists only after their acceptance checks pass. Finish with a local commit list, evidence, remaining risks and owner decisions.
