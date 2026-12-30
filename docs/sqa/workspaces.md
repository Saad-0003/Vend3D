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
