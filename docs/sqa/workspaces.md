# Vend3D workspace and reliability verification

Start from `6f70c24` on `codex/mega-ui-enhancement`. [Phase 17 evidence](excellence.md) records 518 unit tests, 98 public browser checks, 85.07% line coverage, and first-load JS of 199 kB for Home and 228 kB for Shop. Keep isolated integration and device checks open until observed. Each numbered section records implementation evidence, independent of release sign-off.

## Phase 18

Use the guest production suite with `npm run test:public -- studio-public`. It measures the stage, visible preview surface, control reach and overflow without relying on GPU-specific pixels. The reference phone 375 × 667 reserves 233 px for the stage and about 165 px for the contents after the 68 px toolbar inset. Compare the default view, open tool and keyboard separately. The Phase 17 renders are retained in the ignored local review directory. Compare typography, object occupancy and clipping by hand in software WebGL. Never replace authentication with localStorage flags.

| Scenario | Reproduction at baseline | Required outcome | Phase |
| --- | --- | --- | --- |
| Revisit a product | Open a second color or design for the same slug in one tab | Explicit selection wins after hydration | 22 |
| Same filename | Upload two different images named logo.png | Each design keeps its own asset | 21 |
| Account switch | Sign out while a draft is open and enter another account | No private draft or delayed response crosses accounts | 21–22 |
| Device switch | Reopen saved artwork in an empty browser profile | Editable artwork loads or recovery explains missing source | 21 |
| Undo deletion | Delete, undo, refresh | Design and thumbnail survive | 22 |
| Cart edit | Edit a line with quantity two, change color and submit | One replacement keeps quantity | 23 |
| Interrupted writes | Disconnect after save and retry | Pending work survives without duplicates | 22–23 |
| Server availability | Other admin edits a seeded product | Both customers see current settings and prices | 25 |

Use a dedicated disposable Supabase project and three distinct fixtures (two customers, one admin) for protected tests. Apply reviewed migrations there only, use isolated browser contexts and unique synthetic records, verify access boundaries, and clean up only those test records. No live credentials or test writes to the production service. This environment is not provisioned here. Local tests can use mocked persistence separately.

## Sequence

19 adaptive controls, 20 studio workspace, 21 private artwork, 22 restoration and library, 23 cart, 24 artwork editor, 25 product configuration, 26 rendering, 27 discovery, 28 accounts, 29 checkout, 30 administration, 31 information, 32 accessibility and motion, 33 performance, 34 verification. Run lint, typecheck, tests and build for each implementation commit. Keep missing external evidence explicit.

## Phase 19

Shared workspace uses one stable editing surface. Side tools move below the stage on narrow portrait screens. Selection survives rotation, inactive controls stay inert and Escape restores focus. Unit coverage checks mounted state and keyboard dismissal.

## Phase 20

Studio now fills the viewport. Product navigation and camera choices collapse into menus. The purchase bar remains visible at rest. Done returns from compact editing to purchase. The 15-size regression requires at least 60% viewport height and 62% width at rest, without scrolling to purchase. WebGL-disabled users see an explicitly static reference.

## Phase 21

Private uploads use a server-assigned UUID, scoped access and bounded PNG representation. Unit checks use a mocked bucket. Verify bucket configuration, CORS, actual owner isolation, persistence across devices and account changes against isolated storage before release. Existing name-only decals require deliberate reconnection. The private PNG preserves placement and appearance, while editable vectors stay in the browser draft.

## Phase 22

Explicit links reinitialize their own product, quantity and color after account hydration. Local drafts are owner scoped and sorted by edit time. A save retry reuses the initial UUID. Rename and delete require confirmation from the server. Undo cancels deletion before transmission. Retain shared thumbnails for order and duplicate references. Test two-account continuity, stale tabs and deletion against isolated fixtures.

## Phase 23

Stable cart UUIDs keep explicit edits on one line. Reject missing lines and duplicate edits. Preflight order quantities and review price changes before adding. Cart details collapse, with storage events refreshing idle tabs. Exercise simultaneous offline edits against isolated sessions before release.

## Phase 24

The editor now shares the adaptive inspector. File operations, designs, layers and help have separate panels. One canvas and one set of selection controls remain mounted. Multi-object paste applies the same document limits as Duplicate. Test panel switching, shortcut scope, drag precision and export on an isolated account.

## Phase 25

Published products use verified settings over old browser data. Keep authored seed geometry and credit. A part selector supports independently editing finishes and colors. Product images describe the actual image until a real variant is available. Unit checks cover customized seeds and stale browser overrides.

## Phase 26

Bundled apparel gains a generated weave and stitching, with an independently painted rim on the mug and collars on the bottle. Preserve mesh credits and custom model boundaries. Check modeled detail, dark and bright fabrics, decal positioning and disposal on physical GPUs before sign-off.

## Phase 27

Hero visitors can pause motion, rotate manually or choose a color even on static fallback. Distinguish starting the tee from browsing the catalog. Compact shop category and filter controls on small screens. The Studio introduction explains where to find artwork tools.

## Phase 28

Keep guest artwork intent mounted through modal sign-in. Scope profile and address views to the verified account, provide address retry and include editor drafts in the explicit clear-local-copies action. No database change was applied. The existing address migration still needs a controlled rollout.

## Phase 29

Show failed synchronization before payment, require another review when cart data changes, and explain the USD and Pakistan delivery constraints. Offer manual entry if the address book is unavailable and check before overwriting typed delivery details. Keep card fields ephemeral and leave checkout-key authority on the existing submission path.

## Phase 30

The product list waits for the server response, with explicit connection errors. Form links jump to four focusable sections. Compact order rows put the customer and order link first, keeping totals, status and action controls in the same row group.

## Phase 31

Remove the illustrative review count, identify sample stories, explain touch and keyboard finish previews, and distinguish private artwork from potentially public thumbnails. Align callouts with the existing support typography and neutral border.

## Phase 32

Respect reduced motion on studio card tilt and product entry, keep touch and hover previews independent, and enlarge engraving and placement targets. Input method composition retains Escape priority over the inspector. Confirm actual device and assistive technology behavior separately.

## Phase 33

Pause rendering when the viewer is offscreen or the document is hidden. Respect the existing data saver and connection policy for card prefetch. Bounded checkout reads detect oversized carts and the latest catalog request wins after refresh. Recheck route bundle sizes and physically profile memory on mobile.

## Phase 34

### Workspace measurements

Chromium, production build, software WebGL, default zoom. Measurements refer to the visible page canvas element, before opening an inspector on phones. Camera tools overlay that element. The canvas rectangle is larger than the rendered product. A 15 px scrollbar is included in desktop browser viewport widths.

| Viewport | Canvas in CSS pixels | Height used | Layout |
| --- | --- | ---: | --- |
| 320 × 568 | 305 × 410 | 72% | Bottom tools, compact purchase |
| 375 × 667 | 360 × 509 | 76% | Bottom tools, compact purchase |
| 812 × 375 | 729 × 273 | 73% | Left tools, camera menu |
| 1080 × 730 | 693 × 612 | 84% | Side tools and open inspector |
| 1440 × 900 | 957 × 782 | 87% | Side tools and open inspector |

The original 375 × 667 layout left approximately 165 px for the preview, based on a 233 px stage and 68 px toolbar inset. The new default canvas gains 344 px. On short landscape screens the first revision put the camera controls over the brim of the cap. The revised camera menu cleared the brim in a follow-up screenshot.

### Final verification

- Lint, typecheck and production build passed. First-load JavaScript measured 199 kB on Home and 229 kB on Shop against a 250 kB budget.
- All 553 Vitest tests passed in 86 files. [Coverage](coverage-report.md) reached 93.22% lines, 90.98% statements, 83.45% branches and 92.94% functions.
- All 102 guest Playwright tests passed across Chromium and WebKit, including Studio checks at 15 viewport sizes. After normalizing the engraving fallback color, all 10 Studio tests passed again on the final build. These 10 are a subset of the 102.

The branch started this sequence at `6f70c24`. The root contract and design references guided each change. The Impeccable detector returned no component findings after the support callout change. Keyboard tests cover Escape focus restoration, composition, editor shortcuts and panel state. Regression tests exercise signed image access, interrupted saves, product settings, cart identity, modal controls and pricing. Final editor checks corrected distribution endpoints, locked layer movement, grouped bounds, hidden exports and multiline text alignment.

### UI review

My provisional assessment is **8.8/10**. This is a weighted design review of the available evidence. Actual shopper research and device testing could change the result.

| Area | Weight | Score | Evidence and limitation |
| --- | ---: | ---: | --- |
| Visual hierarchy | 15% | 8.9 | Consistent tool hierarchy and palette. Model finish still needs review on hardware. |
| Workspace | 20% | 9.3 | Large phone canvas, visible purchase actions at rest and collapsible panels. Test editing with the software keyboard. |
| Discovery | 10% | 9.0 | Product and color choices remain available through static fallback. |
| 3D and editing | 20% | 8.4 | Better placement and export consistency. Applied artwork travels as a PNG and the editable source stays local. |
| Commerce | 15% | 8.5 | Preflight checks and cart continuity have mock-backed tests. Multi-account checkout remains unverified. |
| Accessibility | 10% | 8.7 | Keyboard and reduced-motion paths tested. Physical assistive technology checks remain open. |
| Performance | 10% | 8.6 | Route budgets pass. Real mobile GPU cost and battery impact remain unknown. |

### Remaining release checks

- Use the existing migration for the address book in an isolated database. Verify owner-only reads, concurrent edits, unavailable storage, expired sessions and the admin role on that system. No migration was run here.
- Verify two images with identical filenames on separate devices, including original placement, deletion with Undo and duplicate thumbnail survival. A private PNG is an applied image. Editable vector history remains local. Name-only artwork requires reconnection.
- Test simultaneous edits from two disconnected tabs and confirm cart totals on reconnect. Idle tabs refresh from storage. Conflicting writes still need explicit verification.
- Confirm iOS and Android keyboard resizing and safe areas, touch precision, screen reader announcements, battery use and GPU memory on physical hardware. Browser emulation and source checks cannot certify these.
- Keep branch review and deployment separate. No merge, push, or deployment was performed.

## Phase 35

The responsive review covers the guest storefront, sign-in and signup pages, cart drawer, information pages and the public 3D editor. The original Phase 34 audit remains separate. The shared button and page changes also reach protected routes. Authenticated checkout, account and administrative screens still need isolated testing.

- The header keeps individual controls at least 44 px wide. Desktop navigation uses a centered row. The phone menu keeps the cart and account actions within reach.
- The four bundled products fit in the Shop viewport at 320 × 568, 375 × 667, 390 × 844, 768 × 1024 and 1440 × 900. Longer names, additional products or text enlargement may require scrolling.
- The public catalog tests exercise filter clearing with a category and sort applied, opening and dismissing filters, keyboard focus, search, the mobile menu and button overflow.
- The Studio matrix checks 15 viewport sizes, including landscape and tablet. The expanded controls and WebGL warning have separate checks. A supplementary Chromium inspection opened Color, Artwork, Finish and Options at widths of 320, 375, 540, 550, 667, 768 and 1366 px.
- Software rendering and emulated touch cannot establish physical GPU performance, screen-reader behavior or the way a phone keyboard covers content. Product photography remains fixed when no variant image is available. The live editor shows the chosen color.

Lint, typecheck and the production build passed. All 553 Vitest tests and 110 public Playwright checks passed in the final runs. V8 line coverage remained 93.22% for libraries, stores and server actions. The browser suite checks that the visible camera bar clears the canvas and that Escape returns focus after resizing the inspector.

## Phase 36

The homepage painting follows the existing scroll timeline. At widths below 1024 px, heights below 640 px or with reduced motion, the section shows the finished painting without sticky scrolling. The account illustration uses the existing 900 px breakpoint so smaller screens open directly on the form.

- Capture the three scroll positions at 1440 × 900 and 1024 × 640. Check that the brush follows the new paint edge and settles inside the board.
- Verify that a drag keeps the shirt color, a tap changes it, and the selected color reaches Studio. Check Enter and Space with WebGL blocked. The homepage should have no demo labels or model caption.
- Check the cube, empty bag and filled bag in the sign-in loop, the reduced-motion view and the fallback logo. Inspect the Studio panels, centered homepage product labels and footer at 320, 390, 768 and 1440 px.
- Browser emulation does not establish performance or accessibility on physical devices.

Lint, typecheck and production build passed. All 553 unit tests and 129 public, account layout and 3D browser checks passed. After fixing the reduced-motion hydration mismatch, the final build passed the 22 homepage and layout checks in Chromium and WebKit and 14 focused unit tests. The 3D animation checks use Chromium software rendering.

## Phase 37

A fresh Edge browser reproduced the stacked desktop cards at 1264 × 639. At 640 px high the cards returned to the sides, unless reduced motion was enabled. After the change, the three cards and the painting fit together at 1024 × 520, 1264 × 639, 1280 × 640 and 1366 × 768. Toggling reduced motion in Edge at 1264 × 639 kept the same layout and showed the finished painting. Narrower screens keep the existing stacked view.

The shared account scene uses a taller canvas and a tighter camera fit. Captures cover the three login stages, signup, the hero and bottom-right product labels. Mobile checks use browser emulation.

Lint, typecheck, production build and 553 unit tests passed. The final live motion adjustment passed the seven landing page tests and 27 focused browser checks across Chromium and WebKit.

## Phase 38

The signed-out header opens the login page. Studio’s Add to cart action still opens the dialog and Escape returns to the product. Login and signup fields use native placeholders while retaining accessible names. The cart drawer and cart page share the same empty-box SVG and shop link.

Edge checks at 1264 × 639, 390 × 844, 812 × 375 and 320 × 568 found no horizontal overflow. The landscape cart button fits before scrolling. Screenshots used sample text and emulated mobile viewports. No live account was created. Unit tests covered sign-in callbacks with the mock service.

Lint, typecheck, production build, 553 unit tests and 34 focused Chromium and WebKit checks passed.

## Phase 39

The hero fills the viewport below the site header. In Chromium the shop started at 568, 667, 844, 1024, 639 and 1080 CSS pixels for windows of those heights. The live shirt and the three static color previews use the relaxed tee. The shop uses four matching Blender renders with versioned image URLs so existing catalog records can keep their paths.

The Studio workspace fills the screen. Scroll or follow Save & order to reach quantity, total, saving and cart controls. Back to editing returns focus inside the workspace. Wheel zoom uses Alt outside fullscreen. The 320 px header shortens the visible link to Order.

Lint, typecheck, 560 unit tests and the production build passed. All 18 focused Chromium and WebKit checks passed against the local production build, including 15 viewport sizes, keyboard focus, quantity changes, the save form and the guest cart prompt. The viewport test used a six-minute limit for software WebGL rendering. Mobile sizes were emulated. No live orders were placed.

## Phase 40

Component tests covered entry to demo payment while cart sync is pending or failed, retrying saved addresses without losing typed values, and refusing an unconfirmed or repriced cart. Cart synchronization tests covered a legacy PNG over 1 MiB and an unavailable thumbnail upload. Checkout tests used simulated server responses. No live account or order was used.

The Studio header retains the back arrow and one product title. The footer measured 212 px collapsed at 320 and 390 px wide, 238 px at 640 and 768 px, and 254 px at 1366 px with touch emulation. Lint, typecheck, production build, 564 unit tests and 14 focused Chromium and WebKit checks passed.

## Phase 41

The demo payment step opens with Obsidian Black. Compare shows both finishes with sample details and flips both cards together. Selecting a finish keeps the form values. The order total stays visible when the payment summary is collapsed. Details and Review keep their standard summary.

Lint, typecheck, 565 unit tests and the production build passed. Both artwork files returned optimized WebP images from the local production server. An isolated payment component preview used a sample cart and the built styles. Chromium and WebKit checks at 320, 390, 768, 1024 and 1366 px covered typing, changing finishes, manual and CVC flips, summary expansion, dialog dismissal and horizontal overflow. The cards stack below 768 px. The signed-in flow was tested with simulated responses. No live order was placed.

## Phase 42

Payment now opens directly on Obsidian Gold. The Black artwork and comparison controls are gone. Lint, typecheck, 565 unit tests and the production build passed.

Chromium and WebKit checks used the isolated payment preview with a sample cart and production styles at 320, 390, 768, 1024 and 1366 px. They verified the Gold artwork, absence of finish controls, live name updates, keyboard and CVC flips, form retention, summary expansion and layout without horizontal overflow. No live order was placed.

## Phase 43

Lint, typecheck, 565 unit tests and the production build passed. Eight Shop tests passed in Chromium and WebKit at 320, 390, 768 and 1366 px. They covered the search button, product results, Control+K, Escape and focus restoration.

The isolated payment preview used a sample cart. Chromium checks at 320, 390 and 1366 px confirmed the banner was absent and verified the card flip and order summary. Desktop and mobile screenshots were captured for both pages. No live order was placed.

## Phase 45

The favicon uses the official cube from `public/brand/logo-mark.png`. All six embedded sizes from 16 to 256 px matched the scaled artwork. The home and Shop pages linked to a single versioned icon. Both the versioned URL and the standard favicon path served the same file. Lint, typecheck, 565 unit tests, the production build and the focused Chromium and WebKit checks passed.

## Phase 46

The favicon uses a transparent cutout of the cube. The site header and footer retain the original artwork. All six sizes had transparent corners and a solid center. Chromium and WebKit displayed the icon on light and dark backgrounds and passed the new transparency check against the local build. Lint, typecheck, 565 unit tests and the production build passed.

## Phase 47

All 26 pre-rendered HTML pages used the exact title `Vend3D`. The local home, Shop, Studio, tee and cart routes also returned that title. Chromium and WebKit passed the title and transparent icon checks. Lint, typecheck, 565 unit tests and the production build passed.

## Phase 48

The hero reserves the same footprint while loading, displaying the live tee and showing the static fallback. On Chromium, holding the GLB request kept the wireframe visible. Switching to reduced motion stopped the scan. Releasing the request showed the canvas without moving the preview. A touch swipe starting on the tee scrolled the page. With WebGL disabled, keyboard color changes and the Studio link still worked.

Checked portrait and landscape layouts, the hamburger menu, Shop, the Studio picker and editor, the sign-in form and the filter sheet in local browsers. The resize test exercises ten viewports from 320 × 568 to 1920 × 1200. It has a 150-second budget for software rendering. The Studio suite also checks rotation, the ordering controls and the no-WebGL fallback.

WebKit sometimes left focus on the document after a Shop selection updated the URL. The category and sort dropdowns restore focus to the initiating button when the document has lost focus. The test checks the updated URL, product count, trigger focus and keyboard dismissal.

Lint, typecheck, 565 unit tests and the production build passed. The guest, hero, public layout and Studio suites passed across runs after the focused reruns. The held-download WebGL test runs only in Chromium. All 24 catalog checks passed in three consecutive runs per browser at 320, 390, 768 and 1366 px. These checks use browser emulation. No physical devices or live orders were used.

## Phase 49

Shop uses the same text-only Customize action as the homepage. Both show the label at 1024 px and above and leave the photo unobstructed below that width. The product and color links are unchanged.

The Codex hook uses the Impeccable skill at `.agents/skills/impeccable`. This checkout links that path to the existing local installation. The link, local consent and hook cache stay out of Git. Impeccable Doctor returned no findings, and the Windows hook ran against the Shop edit. Codex may require a settings reload and one-time approval in `/hooks`.

Lint, typecheck, 565 unit tests and the production build passed. Chromium and WebKit passed all eight catalog checks at 320, 390, 768 and 1366 px, including label visibility and the absence of arrows on all four product photos.
