# DECISIONS

Deviations and setup decisions, per `agent.md` §2.6 (deviation without a log entry = failure).
Format: **what** · **why** · **alternatives rejected**.

---

## Stack setup (before Phase 1)

### D-001 · Prisma pinned to v6, not v7

**What:** `prisma` / `@prisma/client` at `^6.19.3`.
**Why:** `plan.md` §2.3 defines `npm run db:migrate` as `prisma migrate dev` with a committed
`prisma/schema.prisma` + `prisma/migrations/` (architecture.md §12). Prisma 7 moves configuration
to `prisma.config.ts`, requires driver adapters, and changes the migration/client generation flow —
that is a workflow change the plan does not describe, and it would have to be written up in
Phase 2. v6 keeps `schema.prisma` as the single source of truth.
**Alternatives rejected:** Prisma 7 with `prisma.config.ts` + adapter (cleaner long-term, wrong
tooling contract for this plan); Drizzle (not in the plan).

### D-002 · shadcn/ui via `shadcn` CLI v4 with the **radix** base

**What:** `components.json` uses `"style": "radix-nova"`, `"base": radix`; the CLI installed
`radix-ui`, `shadcn`, `cn` and `tw-animate-css` as dependencies, and `globals.css` now imports
`shadcn/tailwind.css`.
**Why:** `plan.md` §1.1 pins "shadcn/ui (Radix primitives)". The CLI's default preset (`base-nova`)
is built on `@base-ui/react`, which contradicts that pin, so init was re-run with `-b radix`.
**Alternatives rejected:** default Base UI preset (violates the plan's Radix pin); vendoring
shadcn components by hand (agent.md §3: no unjustified deviation).

### D-003 · Env validation runs in `src/instrumentation.ts`, not in `next.config.ts`

**What:** `register()` calls `getEnv()` when `NEXT_RUNTIME === "nodejs"`.
**Why:** `plan.md` §2.2 wants a crash-fast boot check, but Phase 1's acceptance criteria also require
`npm run build` to pass on a clean clone with no `.env.local`. `instrumentation.ts` runs on server
boot (dev + production runtime) and not during the build, so both requirements hold.
**Alternatives rejected:** validating inside `next.config.ts` (breaks clean-clone builds);
`SKIP_ENV_VALIDATION` build flag (POSIX-only env syntax on Windows, and it weakens the guarantee).

### D-004 · Stricter `tsconfig` than the create-next-app default

**What:** added `noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnusedLocals`,
`noUnusedParameters`, `forceConsistentCasingInFileNames`, `target: ES2022`, and explicit
`types: ["node", "vitest/globals", "@testing-library/jest-dom"]`.
**Why:** `agent.md` §3 requires TypeScript strict with `any` effectively banned; the extra flags
catch unsafe indexed access early, which matters for money/config code in later phases.
**Alternatives rejected:** plain `strict: true` only (weaker than the plan's spirit).

### D-005 · `@types/node` bumped to `^24`

**What:** dev dependency `@types/node@^24` instead of the scaffold's `^20`.
**Why:** Vitest 5 / Vite 8 declare `peerOptional @types/node@^22 || >=24`; the scaffold version
made `npm install` fail with ERESOLVE.
**Alternatives rejected:** `--legacy-peer-deps` (agent.md §4: no papering over).

### D-006 · `analyze` script wraps the build in `scripts/analyze.mjs`

**What:** `npm run analyze` → `node scripts/analyze.mjs`, which spawns `next build` with
`ANALYZE=true`.
**Why:** `ANALYZE=true next build` is POSIX shell syntax and fails on Windows, where this repo is
developed. `next.config.ts` reads `process.env.ANALYZE` to switch on `@next/bundle-analyzer`.
**Alternatives rejected:** `cross-env` dependency (extra dep for one script).

### D-007 · `optimize:models` script is declared but not implemented yet

**What:** `npm run optimize:models` → `node scripts/optimize-models.mjs`; the file does not exist.
**Why:** `agent.md` §4 lists the script as part of the command surface, so the name is reserved
now. The `@gltf-transform/cli` pipeline itself is Phase 11 work and was not written early.
**Alternatives rejected:** implementing it now (would be executing Phase 11 out of order);
omitting the script name (breaks the documented command surface).

### D-008 · Versions resolved at setup time, pinned by the lockfile

**What:** installed and committed `package-lock.json`; notable resolved versions: Next 15.5.27,
React 19.1.0, three 0.186, @react-three/fiber 9.8, @react-three/drei 10.7, zustand 5.0,
zod 4.6, framer-motion 14, Vitest 5.0 (Vite 8), Playwright 1.63, @gltf-transform/cli 4.5.
**Why:** `plan.md` §2.2 requires a committed lockfile so a clean clone is reproducible. Where the
plan pins a major (`@react-three/fiber v9`, `@react-three/drei v10`, Tailwind v4) the caret range
enforces it.
**Alternatives rejected:** floating ranges without a lockfile (non-reproducible installs).

### D-009 · Design mockups live in `docs/ui-reference/`, gitignored from Prettier

**What:** the human supplied the screen mockups plus brand documents; they live in
`docs/ui-reference/` (each screen folder = `code.html` + `screen.png`), documented by a
`README.md` inside that folder and listed as a contract file in `AGENTS.md`. The folder is added
to `.prettierignore`. The pack was re-supplied on 2026-10-04 in a new shape — four sibling
exports, each nesting `stitch_vend3d_3d_storefront_customizer/` — and the folder README plus
D-012 now describe that layout.
**Why:** `ARCHITECTURE.md` §12 already reserves `docs/` for non-shipped material, so the pack
sits there rather than in `public/` (which would bundle ~9 MB of PNGs into the production
build and serve them to visitors) or `src/` (which would pollute the import graph). The
`.prettierignore` entry is required because `npm run format` runs `prettier --write .` and
Prettier formats `.html`/`.md` — without it, every mockup would be rewritten in place.
**Alternatives rejected:** `public/ui-reference/` (ships to production); `src/components/mockups/`
(enters the type-check and import graph); gitignoring the pack (future agents and CI would
have no design reference, and a dead external design link is worse than a stale image).

### D-010 · Conflicting design tokens in `DESIGN.md` resolved in favour of the prose

**What:** `DESIGN.md` specifies some tokens twice with different values — accent lime
`#c2ed30` (frontmatter) vs `#C6F135` (prose), background `#131315` vs `#0A0A0B`, surface
`#131315` vs `#121214`, raised surface `#39393b` vs `#1A1A1D`, text primary `#e5e1e4` vs
`#EDEDED`, text-muted `#c7c7bf` vs `#7C7C82`, plus a `rounded` scale that does not yield the
prose radii (16px inputs, 28–32px panels). Phase 1 wrote the **prose** values into
`src/app/globals.css`: `--stage #0A0A0B`, `--deck #121214`, `--glass #1A1A1D`, hairline
`rgba(255,255,255,0.08)`, foreground `#EDEDED`, muted `#7C7C82`, `--signal #C6F135`,
`--radius: 1rem` (16px, so `rounded-lg` is the input radius) with panels written as explicit
`rounded-[28px]` / `rounded-[32px]`. The conflict table is reproduced in
`docs/ui-reference/README.md`.
**Why:** the human was asked to settle it (D-010 originally blocked Phase 1 on this) and the
pack README plus the DESIGN.md prose itself both declare the prose canonical; the frontmatter
is a machine export of a different palette generation and disagrees on eight tokens. Guessing
between two documented brand values would bake a silent design decision into every later
screen.
**Alternatives rejected:** picking the frontmatter values (it is a machine export, and it
contradicts the written spec on eight tokens); averaging the values (inventing a third brand);
blocking the phase again (the human has now ruled, and the rule is documented).

### D-011 · `next.config.ts` no longer crashes the build on a malformed public URL

**What:** the Supabase Storage `images.remotePatterns` derivation wraps `new URL(...)` in a
`try/catch` and logs a length-only warning instead of throwing. `src/env.ts` remains the
single validator and still fails the server boot naming the offending key.
**Why:** the config module is loaded during `next build`, so a typo in
`NEXT_PUBLIC_SUPABASE_URL` previously broke `npm run build` with a bare
`TypeError: Invalid URL` — no key name, no hint. The warning deliberately prints only the
character count, never the value, per `AGENTS.md` §0.1.
**Alternatives rejected:** dropping the Supabase image pattern entirely (breaks Phase 4
previews); validating inside the config and throwing (same unhelpful failure mode).

---

## Phase 1 — Project Scaffolding & Design System

### D-012 · Two brand documents ship in the pack; the storefront one owns the global tokens

**What:** the human re-supplied the mockup pack on 2026-10-04 as four sibling exports, and it
now contains **two** brand documents: `vend3d/DESIGN.md` ("Vend3D" — Geist, storefront, dark
obsidian) and `vend3d_studio/DESIGN.md` ("Vend3D Studio" — Space Grotesk + Inter, CAD hairline
studio). `globals.css` implements the **storefront** document only. The studio document's
differing surfaces (`#0E0E0E`/`#161616`/`#1F1F1F`), 10–12px control radii and two-family type
stack are recorded for Phases 5–6 rather than merged into the global tokens now.
**Why:** the storefront and the 3D studio are two different surfaces in one product, and Phase 1
only builds storefront chrome. Writing both sets into `:root` would mean every later screen has
to remember which palette is in force — the exact "silent design decision" D-010 exists to
avoid. Acid Lime `#C6F135` is identical in both documents, so the accent is genuinely global.
**Alternatives rejected:** blending both into one token set (unusable, two bg values per
element); ignoring the studio document (loses the reference for Phases 5–6); adding a runtime
theme switch per route (scope creep for Phase 1).

### D-013 · `src/components/ui/form.tsx` written by hand — the shadcn registry item is empty

**What:** the `form` component was written directly instead of installed. Every other base
component (button, input, card, dialog, dropdown-menu, sonner, skeleton, tabs, table, badge,
label) came from `shadcn add`.
**Why:** `shadcn view form` resolves to `{"type":"registry:ui"}` with no files, and
`shadcn add form` exits 0 having written nothing (verified on CLI v4.21). The hand-written file
is the canonical shadcn form API — `FormField`/`FormItem`/`FormLabel`/`FormControl`/
`FormDescription`/`FormMessage` over `react-hook-form` — adapted to this repo's unified
`radix-ui` and `cn` imports.
**Alternatives rejected:** shipping Phase 1 without a form component (`plan.md` lists `form` as
a Phase 1 deliverable, and Phase 3 login/signup need it); pinning an older CLI that still served
the file (a dependency change for one component).

### D-014 · Flat route tree in Phase 1; no `(store)` group yet

**What:** routes live at `src/app/<route>` with no `(store)` route group, unlike the target
directory map in `ARCHITECTURE.md` §12. Navbar, footer and the error boundary therefore render
on every route, including `/checkout` and `/admin`.
**Why:** the group exists to give the storefront a different shell from the app shell (a
chrome-free checkout, a sidebar admin). Neither exists yet — `/checkout` is a placeholder and
`/admin` gets its layout in Phase 10 — so the group would be an empty abstraction with one
member. Splitting it later is a pure file move.
**Alternatives rejected:** creating `(store)/` now with every route inside it (a group that does
not change anything, and a move later anyway); hiding the chrome with per-route CSS (spookier
than a route group).

### D-015 · `next-themes` added and pinned to dark

**What:** `next-themes@^0.4.6` is a dependency, and `src/components/theme-provider.tsx` renders
`<ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} forcedTheme="dark">`.
**Why:** the shadcn `sonner` component reads the theme from `next-themes`, and it is a Phase 1
deliverable ("toast (sonner)"). Forcing dark matches DESIGN.md's "Dark Canvas (Default)" and
removes an OS-dependent flash of the wrong canvas.
**Alternatives rejected:** editing `sonner.tsx` to hardcode `theme="dark"` (breaks the shadcn
file so a future `shadcn add` re-introduces the import); `enableSystem` (light mode would follow
the OS against the brand default).

### D-016 · Light canvas ships as an opt-in `.light` class, not a toggle

**What:** `globals.css` defines the prose light-canvas values under `.light`; nothing in the app
applies that class.
**Why:** DESIGN.md documents a light canvas as an alternative, so the tokens belong in the file,
but Phase 1 has no theme switch in scope and `plan.md` asks only for "dark theme tokens via CSS
variables".
**Alternatives rejected:** a light/dark toggle in the navbar (unrequested UI, and it would need
the Phase 3 session to persist the choice); omitting the light values (loses documented brand
work).

### D-017 · No git pre-commit hook; `format:check` and `lint` are the gate

**What:** no husky / lint-staged / pre-commit hook was added. Verification is
`lint → typecheck → test → build → format:check`, matching `AGENTS.md` §2.3.
**Why:** `plan.md` §2.3 lists "Prettier + pre-commit lint (`lint-staged` optional)" — the hook is
explicitly optional, and adding husky means three more dev dependencies plus a `.husky` directory
that `AGENTS.md` §3 wants justified in this file.
**Alternatives rejected:** husky + lint-staged (three dependencies to save one manual command;
Phase 13's GitHub Actions CI is the real enforcement point).

### D-018 · Placeholder segment is `/products/[id]`, renamed to `[slug]` in Phase 4

**What:** the Phase 1 detail placeholder is `src/app/products/[id]/page.tsx` and the catalog
placeholder links to `/products/<slug>`.
**Why:** `plan.md` Phase 1 names the route `/products/[id]`, while Phase 4 specifies
`/products/[slug]` because lookups are by slug. Phase 1 must build exactly what the plan says;
the rename in Phase 4 is a directory rename with no behaviour change.
**Alternatives rejected:** building `[slug]` in Phase 1 (deviates from the phase's own task
list); supporting both segments (two routes for one page).

### D-019 · Landing-page prices are display strings, not `formatCents`

**What:** the Phase 1 featured grid hardcodes `"$48.00"`-style strings. `src/lib/money.ts` and
`formatCents()` are Phase 4 work; no arithmetic happens on money anywhere in Phase 1.
**Why:** `AGENTS.md` §3 forbids floats for currency, which a display string trivially satisfies,
and Phase 4 owns the single formatting helper the catalog and cart will share.
**Alternatives rejected:** adding `formatCents` now (Phase 4 scope, and it would have no second
caller to justify its API); deriving prices from a cents constant (money math outside the
catalog's home).

### D-020 · Type-scale utilities are prefixed `type-*`, not `text-*`

**What:** the DESIGN.md type scale is exposed as `type-display-hero`, `type-headline-lg`,
`type-title-md`, `type-body-md`, `type-label-sm` and friends (declared with
`@utility` in `src/app/globals.css`), instead of Tailwind's default `--text-*` names.
**Why:** `cn` (the shadcn v4 helper) runs tailwind-merge. tailwind-merge cannot know custom
theme keys, so `text-title-md` was classified as an unknown **text colour** and, appearing after
`text-primary-foreground`, silently replaced it. Every element mixing a custom size token with a
colour lost its colour — the hero CTA rendered as a white pill with white text, and all
`text-muted-foreground` body copy fell back to the default foreground. The failure is invisible in
the DOM source and in typecheck, which is why it was caught by screenshotting the page rather than
by the test suite.
**Alternatives rejected:** dropping the type tokens and hardcoding `text-[64px]` everywhere
(lose the documented scale and readability); removing `cn` in favour of plain `clsx` (loses
conflict-free class merging that shadcn components depend on); configuring tailwind-merge with the
custom type scale (`cn` is a third-party package, so its config is not ours to extend).

### D-021 · The five product renders ship from `public/`, sourced from `docs/ui-reference/assets`

**What:** `public/products/{heavyweight-boxy-tee,luna-glazed-mug,structured-6-panel-cap,insulated-steel-bottle}.png`
(1024x1024) and `public/images/studio-scene.png` (1376x768) are the human-supplied product
photography, copied out of the reference pack and imported through `next/image`.
**Why:** the storefront cannot ship a hero or a collection grid without real product imagery, and
these are the renders the human provided for exactly that purpose. Keeping the originals in
`docs/ui-reference/assets/` preserves provenance; D-009's "never put the pack in `public/`" rule
still holds for the mockup _screens_, which were removed instead (D-022).
**Alternatives rejected:** generated SVG stand-ins (visually wrong next to real photography, and
the human has the real assets); hotlinking Supabase Storage before Phase 2 exists (nothing to host
them); shipping the mockup `screen.png` full-page captures as card images (a screenshot of a
screenshot).
**Known cost:** ~1.2 MB per source PNG. `next/image` serves optimised derivatives per request, and
Phase 4 replaces these with the product previews seeded next to each GLB model.

### D-022 · The superseded mockup pack was deleted

**What:** the four `stitch_vend3d_3d_storefront_customizer*` export folders (30 screen mockups from
the previous design generation) were deleted from `docs/ui-reference/`. What remains is
`DESIGN.md`, `DESIGN_STUDIO.md`, `HOMEPAGE.md`, `assets/` (the five renders) and a README.
**Why:** the human supplied a new storefront direction as full-scroll screens and asked for the pack
to be reduced to what those screens need, stating further screens arrive section by section as each
phase runs. Keeping ~9 MB of renders for a design that no longer exists invites the next agent to
build the wrong thing — the exact failure D-009 was written to prevent.
**Alternatives rejected:** keeping the screens under a `_superseded/` subfolder (still dead weight,
and the human asked for removal); keeping only the storefront screens (they are the ones the new
direction replaced).

### D-023 · The reviews section was cut from the landing page

**What:** the "Verified studio builds" block (4.9 summary card with distribution bars plus four
review cards) was removed; the page now runs hero -> precision -> collection -> steps -> stats ->
launch banner.
**Why:** the human's revision removed it. Reviews/ratings are also listed as out of scope in
`plan.md` §3, so a second, subtler reason applies: the launch banner already carries social proof
(5.0 (28) plus three testimonials), and duplicating it invites scope creep into a feature the plan
excludes.
**Alternatives rejected:** keeping a single testimonial strip to replace the section (the launch
banner already does this); keeping the section but hiding it (`hidden` markup that still ships).

### D-024 · The logo mark is the supplied bitmap, cropped; the wordmark stays live text

**What:** `public/brand/logo-mark.png` (376x409) is the isometric cube cropped out of
`docs/ui-reference/logo.png` by clustering the lime pixels into columns and keeping the widest
cluster (the cube, x 130-485), padded by 10px. `LogoMark` renders it through `next/image` at 22px
tall in the navbar and 24px in the footer. The wordmark next to it is live text: `vend` in the
primary text colour, `3d` in Acid Lime, Geist semibold with -0.03em tracking. The full lockup is
also kept as `public/brand/logo-lockup.png` for social/OG use later.
**Why:** an earlier hand-built SVG approximation was rejected by the human — the facet shading and
the black Y across the top face are brand artwork, not geometry worth approximating. Keeping the
wordmark as text means it inherits the font stack, stays selectable, scales cleanly and can be
translated; the mark itself is a picture because it is a picture.
**Alternatives rejected:** redrawing the cube in SVG (visually wrong, already attempted); using the
whole lockup as one image (loses selectable, translatable text and breaks at small sizes); tracing
the PNG into an SVG path by hand (no tooling, no benefit at 22px).

### D-025 · Never run `next build` while `next dev` is running

**What:** the verification chain must run `npm run build` with no dev server holding `.next`.
**Why:** two failures during Phase 1 looked like source bugs and were not. With a dev server
running, `npm run build` failed with `ENOENT .next/server/pages-manifest.json` and then, on a
clean `.next`, with `Cannot find module for page: /_document` while prerendering `/404` and
`/500`. Both are `.next` write races between the two processes; both disappeared once the dev
server was stopped and `.next` removed.
**Alternatives rejected:** separate build dirs per command (`distDir` juggling for a phase that
does not need it); ignoring the error (AGENTS.md §4: never paper over a failure).

### D-026 · Landing motion layer: framer-motion reveals + lenis smooth scrolling

**What:** every landing section is wrapped in a `BlurFade` reveal (the hero fades up on mount; the
other sections reveal on scroll via `inView` — 6px rise with a blur dissolve, ~0.4s ease-out, grid
rows lagging their headers by 0.08s), and a `SmoothScroll` provider mounted in the root layout runs
lenis inertial scrolling. Dependencies: `lenis@1.3.26` added (~33 KB unminified ESM + 0.5 KB CSS
before minification); `motion@14` was installed and then **removed** — the three registry components
that imported `motion/react` (`blur-fade`, `border-beam`, `number-ticker`) now import from
`framer-motion`, the animation library pinned in `plan.md` §1 and already installed at the same
`14.0.0`.
**Why:** `plan.md` §1 names framer-motion as the animation library, so the pinned stack wins over
the shadcn registry's newer `motion/react` import style — `motion` and `framer-motion` are the same
codebase at the same version, and carrying both would be two names for one library with no bundle
benefit (a one-line import swap per file). lenis is the one genuinely new dependency: client-only,
imported solely by `SmoothScroll`, and it refuses to start when `prefers-reduced-motion: reduce` is
set — silently overriding a user's scroll preference is exactly the kind of motion DESIGN.md's
restraint rules exist to prevent.
**Alternatives rejected:** keeping `motion` and dropping `framer-motion` (deviates from the pinned
stack for import-style vanity); CSS-only IntersectionObserver reveals (bespoke code for the same
effect, while framer-motion is already pinned for Phase 6 micro-interactions); running lenis
unconditionally (scroll hijack for reduced-motion users); per-section scroll listeners (reinvents
what lenis already does).
**Bundle:** `/` First Load JS is 233 kB per `next build` — under the 250 KB storefront guard, and
three.js still shares nothing with it (§6.5).

### D-027 · Seven registry components ship as unused inventory

**What:** `border-beam`, `hover-card`, `marquee`, `number-ticker`, `shimmer-button`, `slider` and
`tooltip` were added to `src/components/ui/` alongside `blur-fade`, together with the `--animate-*`
keyframes their animations need in `globals.css`. Only `blur-fade` is wired into the landing page;
the other seven are compiled and linted but rendered nowhere.
**Why:** each of the seven has no spec-compliant home on `/` today: `marquee` — the hero's spec
strip is static and a perpetually running marquee cuts against "Invisibility over Decor";
`shimmer-button` — homepage CTAs are `Link`-backed buttons per `HOMEPAGE.md`, and a shimmer implies
a loading state that does not exist there; `number-ticker` — spec'd figures must not first paint as
`0`; `border-beam` — an animated beam would spend Acid Lime as decoration (Accent Discipline);
`slider`, `tooltip`, `hover-card` — Phase 6 studio controls and general-purpose UI with no
`HOMEPAGE.md` slot. Keeping them means later phases place rather than repair them; forcing them
onto `/` just to "use" them would violate the mockup-as-contract rule.
**Alternatives rejected:** deleting them (each has a planned consumer and they cost nothing until
imported); wiring all eight into `/` (invents UI the supplied mockups do not show).

### D-028 · Prettier ignores the `.kilo` worktrees

**What:** `.prettierignore` gained `.kilo` (Kilo Code agent worktrees).
**Why:** `.kilo/worktrees/detailed-atrociraptor` is a separate checkout of this repo — a registered
git worktree, already kept out of `git status` by `.git/info/exclude` and its own nested
`.gitignore`. `npm run format:check` (D-017's gate) does not read git's ignore files and walked the
stale worktree, failing on source this repo does not own.
**Alternatives rejected:** deleting the worktree (it belongs to the human's other agent session);
fixing its formatting (overwritten, and not this repo's source); hard-coded pathspecs in the npm
script (fragile — `.prettierignore` is the tool's own mechanism).

---

## Home page "Midnight atelier" refactor (visual redesign)

### D-029 · `--lime` reuses the shipped brand lime `#c6f135`, not the brief's `#C8F23D`

**What:** the redesigned home page's `--lime` token is `#c6f135` (the existing `--signal`), sampled
from the current hero/testimonial accents.
**Why:** the task explicitly allows this ("match the existing brand lime exactly… use that value if
it differs"). Using one lime keeps the redesigned sections harmonious with the untouched Navbar,
Testimonials and Footer, which already render `#c6f135`.
**Alternatives rejected:** the literal `#C8F23D` from the brief (creates two near-identical limes on
one page); recolouring the untouched shared sections to match `#C8F23D` (violates the hard scope rule).

### D-030 · Scoped tokens live in `globals.css` under a `.home-lux` class, not a `@theme` block

**What:** the "Midnight atelier" tokens/utility classes are defined inside `.home-lux { … }` in
`src/app/globals.css`; sections consume them via `bg-[var(--surface-1)]` etc.
**Why:** a global Tailwind `@theme` remap would rebind shared colour tokens (`--background`,
`--foreground`) and change how the Navbar / Testimonials / Footer render — forbidden by the hard
scope rules. Scoping to `.home-lux` (wrapped once around the page composition) guarantees zero
leakage. Tailwind v4 inlines `@import`ed local CSS poorly, so the tokens were inlined into
`globals.css` rather than kept in a separate imported file.
**Alternatives rejected:** a separate `home-lux.css` imported via `@import` (Tailwind v4/PostCSS
"Missing opening {" parse failure); a global `@theme` block (repaints protected sections).

### D-031 · Display serif loaded as `Instrument_Serif` via `next/font`, exposed only as `--font-instrument`

**What:** `layout.tsx` adds `Instrument_Serif` with `variable: "--font-instrument"`; `.home-lux`
display rules reference it. Headings previously rendered in Geist Sans because `--font-heading`
mapped to it — no serif was ever loading.
**Why:** the brief calls for an editorial serif that stays harmonious with the untouched sections.
Adding a font *variable* is additive and does not touch Navbar/Footer/Testimonials, which keep Geist.
**Alternatives rejected:** remapping the global `--font-heading` to the serif (would change shared
component headings); Fraunces (Instrument Serif is the brief's first choice and loads fine).

### D-032 · Old landing section files deleted once fully replaced

**What:** `components/landing/{hero,precision-grid,collection-grid,steps,stats}.tsx` were removed;
replaced by `components/home/*`. `launch-banner.tsx` (Testimonials) is untouched.
**Why:** the redesign replaces those sections 1:1; leaving dead components would be unused code. The
only importer was `app/page.tsx`, which now points at `components/home/*`.
**Alternatives rejected:** keeping the old files "just in case" (dead code, violates the
"delete only the old section markup you are replacing" instruction's intent); editing them in place
(mixes old and new styling).

### D-033 · `ResizeObserver` stub added to `tests/setup.ts`

**What:** the test setup now polyfills `ResizeObserver` alongside the existing `IntersectionObserver`
and `matchMedia` stubs.
**Why:** the redesigned home renders shadcn `Slider` (bento micro-demos) and `Tabs` (collection
filter), whose Radix primitives (`@radix-ui/react-use-size`) require `ResizeObserver`, absent in
jsdom. Without the stub the landing-page suite throws `ResizeObserver is not defined`.
**Alternatives rejected:** mocking per-test (repetitive, the whole suite shares the page render);
downgrading the components (loses required interactivity).


### D-034 · `docs/DESIGN.md` is the extracted system; the UI reference is demoted to history

**What:** added `docs/DESIGN.md` at the repo root, recording the tokens/type/shape/motion
actually shipped by the landing page (two token layers, Instrument Serif + Geist + Geist Mono,
`--card-radius: 28px`, `EASE [0.22,1,0.36,1]`, `framer-motion` 14 + `lenis` 1.3) plus the 13
binding global rules. `docs/ui-reference/DESIGN.md` and `DESIGN_STUDIO.md` stay as supplied
reference material but are explicitly **not** the contract.
**Why:** the mockups describe a Material-3 system (Space Grotesk, `#0e0e0e` canvas, `16px`
input radius, `#c8c6c2` surface tint) that no code implements. Reading them as the contract
produces screens that clash with the shipping Navbar/Footer. The root `DESIGN.md` also resolves
one factual conflict with the brief: the largest card radius in the code is `28px`
(`--card-radius`), with `36px` reserved for the 3D stage — there is no 40px radius anywhere.
**Alternatives rejected:** rewriting `docs/ui-reference/DESIGN.md` in place (it is human-supplied
reference and must never be reformatted per `AGENTS.md`); inventing a third token set for the
new screens (the storefront `:root` tokens already cover them).

### D-035 · Landing bento controls **moved** (not copied) to `components/studio/controls/`

**What:** `ColorDemo`, `MaterialDemo` and `DecalsDemo` in `src/components/home/precision-demos.tsx`
were moved to `HueColorControl`, `FinishControl` and `DecalDropzone` under
`src/components/studio/controls/`; `precision-demos.tsx` now just renders them. `EngraveControl`
(the `DEPTH: 0.12mm FIBER` chip from `docs/ui-reference/HOMEPAGE.md`) is new.
**Why:** rule 3 forbids a second slider/dropzone style, and the bento section is deleted in
prompt 01 — leaving the markup inside `home/` would have meant copying it into the studio. The
controls keep the landing behaviour by default (`decorative` hover-only, resets to brand lime on
pointer leave) and add an `interactive` mode (pointer drag, arrow keys, `role="slider"`,
`aria-valuetext`, `aria-live`) for real use. `DecalDropzone` additionally became functional:
PNG/JPG/SVG, ≤2 MB, validated client-side with the actionable message from `AGENTS.md` §8.
**Alternatives rejected:** copying the markup (two sources of truth, guaranteed drift);
rewriting the landing page to import from a new location without moving (leaves dead files
behind); replacing the bespoke hue/gloss bars with the shadcn `Slider` (different visual
language than the shipped bento demos).

### D-036 · Product card extracted to `components/ui/product-card.tsx` and re-exported on the landing page

**What:** the collection card moved to `src/components/ui/product-card.tsx` with a small additive
API (`href`, `className`, `index`); `home/collection.tsx` imports it unchanged.
**Why:** every later screen (`/products`, `/designs`, `/cart`, `/admin`) needs the identical card.
One behaviour change was made deliberately: the hover colour wash now reads `colorways[0]` instead
of a rotating `activeSw` index that only ever advanced on hover — visually identical at rest, but
deterministic and reusable outside the collection's own state.
**Alternatives rejected:** a `card` slot prop threaded through the collection component (still one
component doing two jobs); a wrapper that recomputed the classes (duplicate styling).

---

## /shop screen (prompt 02)

### D-037 · Hand-written `popover`/`select`, Dialog-based ⌘K search, catalog in `lib/catalog.ts`

**What:** `src/components/ui/popover.tsx` and `src/components/ui/select.tsx` were written by hand
over the installed `radix-ui` meta-package (the shape D-002/D-013 established) instead of
`npx shadcn add`. The ⌘K search surface is built on the existing `Dialog` primitive (roving ↑/↓
cursor, Enter to open, Radix focus trap) rather than a `cmdk` dependency. The catalog data lives in
`src/lib/catalog.ts` (`Product`, `listProducts()`, `priceBounds`, `allColorways`) as the shared
client source for the landing page and `/shop`, and `src/lib/catalog-query.ts` holds the pure
filter/sort/parse/serialise logic that the URL state drives. Prices stay integer cents end-to-end;
`formatCents()` in `src/lib/format.ts` remains the single UI-edge formatter.
**Why:** the `shadcn` CLI hangs on this machine's network (the registry fetch never responds), and
the screen could not ship without a Popover (desktop filters), a Select (sort) and a search surface.
The two hand-written files follow the installed CLI's own output shape (`data-slot` attributes,
`cn`, the `radix-ui` sub-path import) so a future CLI install stays recognisable and the files can
be diffed against upstream. `cmdk` was not added because AGENTS.md §3 forbids new dependencies
without a logged justification, and the required behaviour is ~40 lines over a primitive the repo
already ships (D-027's inventory discipline). `lib/catalog.ts` is one client source so the landing
grid and the archive can never disagree; Phase 4 replaces the body of `listProducts()` with a
Prisma query and every consumer keeps working because the data already speaks cents.
**Alternatives rejected:** retrying `npx shadcn add` until the registry responds (network is
offline; no amount of retrying helps); adding `cmdk` for the command palette (a dependency plus
bundle cost for behaviour the Dialog primitive already covers); per-screen product arrays (the
drift D-036 exists to prevent); caching the registry response by hand (fighting the tool instead
of matching D-013's precedent).

### D-038 · Lux token selectors widened from `.home-lux` to `:is(.home-lux, .lux)`

**What:** the token block and every `.lux-*` utility selector in `src/app/globals.css` now match a
plain `.lux` class as well as `.home-lux` (`:is(.home-lux, .lux) …`), while only `.home-lux` paints
its own canvas (`background-color` / `color`). The shared primitives (`PageHeader`, `PageShell`,
`ProductCard`, `SectionSkeletons`, the studio controls) therefore render identically on content
routes; `/shop` carries `className="lux"` and inherits the storefront body background so the
header/footer keep their tokens.
**Why:** D-030 scoped the lux tokens to `.home-lux` so the redesign could not repaint the protected
Navbar / Testimonials / Footer, and that guarantee still holds — those sections carry neither class.
But `/shop` needs the same primitives, and the alternatives were either a second copy of every
primitive or a second copy of every token, both of which are the drift D-035/D-036 were logged to
prevent. Widening the selector keeps one source while the protected sections stay untouched.
**Alternatives rejected:** moving the tokens into a global `@theme` block (D-030's already-rejected
option — repaints shared sections); duplicating the primitives under a second class (two sources of
truth); copying the token block into a separate `.lux` scope (two values to keep in sync);
recolouring the shared components to the storefront tokens (a visible redesign of protected
sections, forbidden by DESIGN.md rule 4).



## Studio engine (prompt 03)

### D-039 · One studio screen driven by `lib/products/config.ts`

**What:** `StudioScreen` renders every product. Sections, scroll-spy chips, decal zones, engrave
fonts, extras and the details accordion all come from a `ProductConfig` entry. No component
branches on the slug. Four entries ship (tee, mug, cap, bottle), seeded from `lib/catalog.ts` so
name, price and swatches cannot drift from the shop.
**Why:** prompts 03a–03d add products by data alone; per-product components would multiply the
maintenance cost of the same behaviour.
**Alternatives rejected:** a component per product (duplicates the sidebar four times); reading
the config from Prisma now (Phase 4 has not landed, and the catalog already speaks cents).

### D-040 · Zustand stores keyed by slug; configuration persisted per slug

**What:** `getConfiguratorStore(product)` returns one store per slug, with `history`, `quantity` and
`hydrated`. Only the present configuration is written to `localStorage` under
`vend3d-configurator:<slug>`. History is not persisted. `init()` runs after `persist.rehydrate()`
and applies `?color=` on top.
**Why:** switching products must never leak colours or decals across products, and undo history
across a reload would be confusing.
**Alternatives rejected:** one global configurator store with the slug as a field (cross-product
leakage risk); persisting history (large and not requested).

### D-041 · Cart and designs are client mirrors until Phases 7 and 8

**What:** `stores/cart-store.ts` and `stores/designs-store.ts` persist to `localStorage`. The cart
line stores `unitCents` as a snapshot at add-time. Thumbnails are PNG data URLs captured from the
canvas.
**Why:** the studio needs working add-to-cart and save flows now. The server contracts land in
Phases 7 and 8; these stores are the drop-in client side.
**Alternatives rejected:** server actions before the schema exists (would invent Phase 7/8 tables).

### D-042 · Placeholder model when the GLB is missing or fails to load

**What:** `useModelSource` issues a HEAD request for the GLB with a 20s abort. Missing or slow files
resolve to `placeholder`. A GLB that exists but fails to parse is caught by `GlbErrorBoundary`,
which renders the same placeholder. The stage shows a "Placeholder model" badge in both cases.
**Why:** the owner supplies GLBs later; the page must work without them and must never crash on a
bad file.
**Alternatives rejected:** blocking the page until a model loads (the owner has not supplied files,
so the page would never render).

### D-043 · Shared `FinishControl` and `HueColorControl` no longer reset on pointer leave when interactive

**What:** both controls committed a default (matte 30, lime hue) on `onPointerLeave` in every mode.
Now the reset runs only when `interactive` is false, so the landing page keeps its hover-reset
behaviour and the studio keeps the user's value.
**Why:** a studio change must not vanish when the cursor leaves the bar.
**Alternatives rejected:** a separate studio control (two controls for the same job, which the
DESIGN.md rule 3 forbids).

### D-044 · Switch, ToggleGroup and Accordion wrappers hand-written

**What:** `components/ui/switch.tsx`, `toggle-group.tsx` and `accordion.tsx` follow the same
`data-slot` and `radix-ui` sub-path shape as `popover.tsx` and `select.tsx` (D-037).
**Why:** the shadcn CLI cannot reach its registry from this machine (D-037), and the studio needs
all three. Radix already ships each primitive; no new dependency.
**Alternatives rejected:** adding a second Radix package (AGENTS §3 requires logging a new dependency).

### D-045 · `/customize/[productId]` redirects to `/products/[id]`

**What:** the customize route forwards to the product route and keeps the query string.
**Why:** the studio has one URL. Two screens would drift.
**Alternatives rejected:** rendering the studio from both routes (duplicate screens, duplicate
metadata).

### D-046 · Decals are validated, not uploaded

**What:** PNG/JPG/SVG under 2 MB, validated client-side by `DecalDropzone` (its existing rule).
The prompt asked for 5 MB; I kept the 2 MB rule already in `DECAL_MAX_BYTES` and plan.md §Phase 5.
Artwork is an object URL held in memory (`lib/products/decal-assets.ts`) and is not persisted.
**Why:** plan.md is the contract, and the existing validator already enforces it. After a reload the
user re-uploads artwork; the persisted configuration keeps only the decal settings.
**Alternatives rejected:** raising the limit to 5 MB (conflicts with plan.md; logged here so the
owner can decide).

### D-047 · Price is the base catalog price

**What:** the footer total is `unit price × quantity` in integer cents. No add-on fees.
**Why:** plan.md defines no add-ons (prompt rule: do not invent add-on fees).

### D-048 · `/checkout` ships as a client island with a client order store

**What:** the prompt's three-step checkout (Details → Payment → Review) with the demo card is
built as a client component tree: `components/checkout/*`, driven by pure helpers in
`lib/payment/card.ts`, `lib/checkout/{schemas,shipping,address,order}.ts`, and a persisted
`stores/orders-store.ts` reachable at `/order/[id]`.

Three deviations from plan.md Phase 9 as written, all forced by phases that are not built yet
(Phase 2's schema, Phase 3's auth, Phase 8's server cart):

1. **Order records live in a zustand persisted store, not the DB.** Phase 2's `Order` table and
   Phase 9's `placeOrder` server action do not exist, and `src/server/` is empty. The store keeps
   Phase 9's exact contract (id, snapshotted items + address, integer-cent totals, status,
   `checkoutKey`) and its idempotency rule, so the swap is a store-body change (D-041).
2. **`status` is `"Placed"`, not `PAID`.** The prompt's word; `PAID` belongs to the enum the
   migration will define, and `placeOrder` remains the only writer then. Logged so the mapping is
   deliberate rather than an oversight.
3. **Confirmation is `/order/[id]`**, the prompt's route, instead of `/checkout/success?order=`
   from plan.md. It is read-only: it only reads a record `placeOrder` already wrote.

Shipping prices are placeholders ($0 / $9.00) marked `TODO(Phase 9)` in code and on screen
("Placeholder rates — plan.md sets no shipping rule yet."), because plan.md defines no shipping
rule and inventing carrier prices would be scope the prompt forbade.

Card data is held only by the payment step's own `useForm`, and that step resets its form on a
valid submit, so number/expiry/CVC cannot outlive it — the screen keeps brand + last4 and nothing
else, matching plan.md's "Card data stays in the browser".

**Why:** build the whole shopper-visible flow now without inventing a backend, and keep every
seam (field names, idempotency, totals) so Phase 9's server work replaces bodies, not callers.

**Alternatives rejected:** a `placeOrder` server action with a stubbed DB (needs Phase 2); keeping
the old placeholder screen (the prompt replaces it); inventing courier rates.

#### D-048 addendum · localStorage quota hardening (review finding, fixed)

**What:** the orders store persisted the whole order, including `thumbnail` — a full-canvas
`canvas.toDataURL("image/png")` that is commonly megabytes at the studio's `dpr`. The ~5 MB origin
quota is shared with `vend3d-cart` and `vend3d-designs`, which already hold the same data URLs.
When `setItem` threw `QuotaExceededError`, it propagated *after* the order had been written to
memory: the cart never cleared, `/order/[id]` was never reached, and every retry failed the same
way because `checkoutKeyRef` is committed before the call.

**Fix:** `persistedOrders()` strips thumbnails from what is written (`JSON.stringify` drops
`undefined`, so no data URL is ever stored), and a `safeStorage` wrapper swallows write errors so
persistence failure degrades to an in-memory order instead of an exception. `OrderItem.thumbnail`
became optional; `/order/[id]` falls back to the product image, the same fallback the cart already
uses for an uncaptured snapshot. `clearCart()` is guarded in the checkout screen, so a cart
persistence failure cannot turn a placed order into an error message.

**Why:** losing reload durability is recoverable; failing an order that already succeeded is not.

**Alternatives rejected:** letting the error surface (reproduces the dead-end); downscaling the
thumbnail with canvas work inside `lib/checkout/order.ts` (breaks the purity the 100%-coverage
threshold on `src/lib/**` depends on).

### Open items (not done in this prompt)

- **Phase 3's server half is still unwritten.** `src/middleware.ts` (session refresh + route
  protection for `/cart`, `/checkout`, `/orders`, `/designs`, `/admin`), `requireUser()` /
  `requireAdmin()` in `src/server/auth.ts`, the idempotent Profile upsert on first login, the admin
  403 gate, graceful session expiry, and Google OAuth. The mock's sign-in is browser-local, so
  nothing here survives a reload on another device.
- `/checkout`, `/cart`, `/orders` and `/designs` are **not yet route-guarded**. plan.md Phase 3
  puts `/checkout` behind auth; guarding it now would break the guest demo checkout the earlier
  prompt built and shipped (and its passing e2e flow), so the guard is deferred to the middleware
  work above rather than added as a client-side half-measure.
- **Server-rendered forms and hydration timing.** Auth, checkout and order forms attach handlers
  only after hydration, so a click that lands in that window is a no-op. `AuthForm` removes the
  native-submit escape hatch and gates its button; the other forms still use `onSubmit` and should
  get the same treatment when Phase 3 touches them.
- `lib/cart`, `lib/products` and `lib/designs` are below the coverage thresholds (`cart-store`,
  `config.ts`, `library.ts`); `src/lib/auth/**` and `src/stores/auth-store.ts` are at 100%.

- `placeOrder` server action, price recomputation from the DB, auth + rate limiting, and the
  `PAID`/`DEMO_CARD` enum — Phase 9's server half, blocked on Phase 2.
- **`OrderRecord` is a superset of ARCHITECTURE.md §5's `Order` table.** The prompt required
  address, subtotal, shipping and `shippingMethodId` in the order record; §5 defines only
  id/userId/status/totalCents/checkoutKey/paymentMethod/cardBrand/cardLast4/createdAt. Phase 9 must
  either extend `Order` with those columns or move them to a shipping-address table — and add the
  `userId` FK (no auth exists yet) and `paymentMethod`. Logged now because it is a requirement that
  contradicts the schema, not something to discover mid-Phase-9.
- `/checkout/success`, `/checkout/cancelled` and `/orders` history remain out of scope here; the
  phase's plan.md checkboxes stay unchecked until Phase 9 is complete.
- The order is not emailed (plan.md documents the confirmation email as a stub), and orders are
  per-browser until the server holds them.
- `/checkout` adds ~24 kB route-local JS (react-hook-form + zod) over `/cart`; three.js stays out
  of the graph, so the customizer budget is untouched.
- **Cart drawer Checkout link intermittently did not navigate** (link takes focus, drawer stays
  open, nothing happens — reproduced ~1 in 3 with no load). This was the same hydration mismatch
  as D-050, not a Radix animation problem as first guessed; the drawer's link is one of the links
  that lost hydration. Fixed by D-050.
- **`/cart` and `/products/[id]` log the LCP warning** — their product `next/image` has no
  `priority`, so Next asks for it on the above-the-fold thumbnail. Dev-only, no test catches it.
  `/order/[id]` was fixed in this prompt (same class).

### Review findings left open (chose "fix critical only")

From the `/review uncommitted` pass, four non-blocking findings were deliberately left:

- `src/lib/checkout/order.ts:115` — `sortOrdersNewest` is exported with no production consumer
  (only its own test uses it); the store already prepends newest-first.
- `src/components/order/order-screen.tsx:29` — reads with an inline `orders.find()` instead of the
  store's `findOrder` action, leaving that action production-dead with its logic duplicated.
- `src/components/order/order-screen.tsx:93` — the order line-item and totals rows are duplicated
  in `order-summary-card.tsx` (~40 lines of identical JSX, including a verbatim chip class string),
  and the two copies have already drifted on how shipping is displayed.
- Unused exports introduced: `CheckoutStepId` (`checkout-progress.tsx`), `CARD_NUMBER_LENGTH`
  (`card.ts`), the `ORDER_STATUS` re-export (`orders-store.ts`), `toOrderItems` (`order.ts`).

### Carried over from earlier prompts (still open)

- Real GLBs are not present. Models come from `public/models/*.glb` when the owner adds them.
- `docs/assets` poster image is missing, so the loading state uses a skeleton instead of a poster.
- Cart drawer and bag-icon fly-to animation are not built; the toast opens the drawer state.
- "You may also like" uses the catalog; per-product cards reuse `ProductCard` unchanged.
- Responsive checks at 390, 768, 1024, 1440 and 1920 have not been run in a browser yet. (This
  prompt verified 1440 by hand and 390 in a mobile emulator.)

### D-049 · `/order/[id]` redesigned as a centred confirmation page

**What:** the prompt replaced the two-column confirmation with a calm centred column (640px):
a self-drawing SVG tick in a lime-glow ring (`pathLength`, ~900ms, no confetti, opacity-only under
reduced motion), serif H1 "Your order is in production.", muted "A demo confirmation, no real charge
was made.", the order number in mono, a fulfilment stepper (Placed → Proofing → Production →
Dispatched, horizontal from `sm`, vertical below) with "Dispatch within 48 hours", one Order
summary card holding items + config chips + address + totals, and the CTAs Back to shop `/shop`,
View designs `/designs`, Print receipt (browser print). The old "Thank you." / lime "Order placed"
panel, the right-hand sticky card and the "Back to cart" CTA are gone.

**Why:** the prompt's layout. The copy also drops the old screen's implication that anything was
taken, and the stepper gives the demo a production narrative without inventing a fulfilment
status field the order record does not have — only "Placed" is attested, so the other three stages
stay dim rather than claiming progress.

**Alternatives rejected:** deriving stage progress from `status` (the record has one value);
confetti or a looping animation (the prompt forbade it; DESIGN.md §1 keeps motion quiet).

### D-050 · `PageShell` and hero `initial` no longer branch on reduced motion

**What:** `PageShell` and `home/hero.tsx` computed `initial` from `useReducedMotion()`
(`reduced ? {opacity: 0} : {opacity: 0, y: 8}` / `y: "110%"`). `useReducedMotion()` resolves the
preference **synchronously on the client** (it seeds state from `matchMedia`) but cannot on the
server, so a reduced-motion visitor hydrated with a *different* style than the server rendered.
React logs "A tree hydrated but some attributes … didn't match", refuses to patch the subtree, and
the shell's contents lose hydration — which is why links inside it intermittently did nothing on
click. It reproduced 1-in-3 with no load on `/cart`'s Checkout button, and it hit every content page.

The initial style is now the same on both sides; the preference lives in the transition instead
(`duration: reduced ? 0 : 0.85`), which is SSR-safe and still skips the motion.

**Why:** it was the root cause of two flaky e2e failures, not a test-only problem: real shoppers
with `prefers-reduced-motion: reduce` were meeting dead links on the storefront's shell. Verified
after the fix: hydration is clean on `/`, `/shop`, `/cart` and `/order/[id]` in both motion modes,
`/cart`'s Checkout navigates, and the hero still rises 110% → 0% for everyone else.

**Alternatives rejected:** branching only inside `animate` (the mismatch is in `initial`, so it
would still mismatch); `suppressHydrationWarning` (silences the warning without restoring
hydration); detecting the preference on the server (impossible without a cookie round-trip).

**Scope note:** `checkout-screen`, `step-error`, `cart-button`, `shop-screen` and
`studio-section-card` carry the same `initial={reduced ? …}` shape, but each renders *after*
hydration (inside `AnimatePresence`, on interaction, or on error) so none of them mismatches today.
They are flagged in the open items below so the next person does not copy the pattern.

### D-051 · Auth UI built against a swappable `AuthService`

**What:** the prompt's auth surface — `AuthDialog` (Radix Dialog; Radix `Tabs` `variant="line"` for
the sliding underline, floating-label fields, lime pill, ghost "Open full page"), `/login` and
`/signup` as a 50/50 split (dark stage with the slowly rotating poster and the serif "See it. Shape
it. Own it." on the left; form Card on the right, stage `hidden lg:block` so mobile gets just the
form), and `/account` as the guarded landing page. Navbar wiring only: signed out opens the dialog,
signed in opens the Account / Designs / Orders / Sign-out Popover, plus the "Welcome back." toast.

**Why an interface rather than direct Supabase:** plan.md defines the approach (Supabase Auth,
`middleware.ts`, `requireUser()` / `requireAdmin()`, a Profile row), but Phase 2's schema and Phase
3's wiring do not exist — there is no `prisma/`, no `src/server/`, no `src/middleware.ts`. So
`src/lib/auth/service.ts` declares that contract (`AuthService`) and implements it as a
browser-local mock; the store and every component speak only the interface, so Phase 3 replaces one
module rather than every caller.

The mock **never stores a password** — not even a hash. Rehearsing "keep the credential in the
store" would be exactly the habit the real swap has to un-learn, so the mock establishes that an
account exists rather than checking a secret.

**Two decisions worth recording:**

- **Sign-in and sign-up use different existence messages, deliberately.** Wrong credentials return
  "Incorrect email or password." for both an unknown email and a wrong password, so the form is not
  an account-enumeration oracle; sign-up must be unambiguous ("already exists"), which is the
  trade-off plan.md Phase 3 sanctions.
- **The auth form has no native submit path at all.** The button is `type="button"` and Enter is
  handled explicitly, because on a client-side navigation React attaches the form's `onSubmit` only
  once hydration finishes — and a click in that window performs a native **GET** submit, which puts
  the password straight into the URL (verified reachable via `/login` → "Create one"). The e2e spec
  pins this. `/login` and `/signup` also link to each other with plain `<a>` for the same reason: a
  soft navigation can leave the target form non-interactive for a beat.

**Navbar carries no `useSearchParams()`** — the hook needs a Suspense boundary and this island
renders on every route, including the statically generated ones (it broke `next build` on
`/account`). The `?next=` contract belongs to the full pages, which read `next` server-side and
re-sanitise it. `/account` is guarded client-side by `RequireAuth` (redirect to `/login?next=`,
return after), which is a convenience until `middleware.ts` exists — plan.md Phase 3 is explicit that
only middleware can be trusted.

**Alternatives rejected:** calling Supabase with a stubbed DB (needs Phase 2); storing a password to
make the mock "work" (rehearses a real anti-pattern); server actions for the mock (there is no
`src/server/` yet).

### D-052 · Local e2e runs are serial (dev-server route compilation is the bottleneck)

**What:** `playwright.config.ts` now runs `workers: 1` — the same value CI already used — so a
local `npm run test:e2e` executes one test at a time. The webServer is still `npm run dev`.

**Why:** the suite failed 5 of 58 in ways that looked like product bugs but were not. `next dev`
compiles each route on its first hit and those compiles are CPU-bound and serial per route; on this
machine `/customize/[productId]` alone is 3.8s over 3719 modules. When two browsers cold-hit
different routes at once they starve each other, and a starved navigation is indistinguishable
from a broken one: `router.push` waits on a flight payload that never arrives (sign-up had clearly
completed — the navbar showed the signed-in "Account menu" — while the URL sat on `/signup`), the
cart's plain `<Link href="/checkout">` click "did nothing", or hydration never landed and the
submit button stayed disabled for the whole timeout. The failing test changed between runs at the
same worker count, which is the giveaway.

Confirmed with instrumented runs rather than by guessing: the dev server log shows exactly one
compile per route with no watcher churn, first hits costing 2-6s and later hits 100-800ms. The
checkout spec already mitigates this on purpose — it seeds the cart through an init script because
"compiling it in every parallel worker starves the rest of the suite" — so serialising the suite is
the same fix applied to the runner instead of to one spec.

**Alternatives rejected:** raising the `test.slow()` budgets (hides a real resource limit and slows
everyone's runs); pointing the suite at a production build (the genuinely deterministic option, but
it changes every run's semantics and the specs were written and verified against dev); a local
retry (D-050's lesson — retries hide causes, and the repo already documents them as masking).

### D-053 · Portalled surfaces carry `lux` themselves

**What:** `lux` added to the className of the portalled contents that consume lux tokens —
`auth-dialog.tsx`, `account-menu.tsx` (auth), `designs-screen.tsx` (two Selects, the card
DropdownMenu and the delete Dialog) and `studio-footer.tsx` (save-design Popover).
`search-dialog.tsx` already did this, so it was the convention, not a new pattern.

**Why:** the lux tokens (`--surface-1`, `--hairline`, `--ivory`, `--card-radius`,
`--inner-highlight`) are scoped to `.home-lux, .lux` (D-030, deliberately, so nothing leaks to the
Navbar/Footer/Testimonials). Radix Dialog/Popover/Select/DropdownMenu render through a portal at
`document.body` — outside every `.lux` ancestor. Every `var(--…)` on those nodes therefore resolved
to nothing: `background-color` came out `rgba(0, 0, 0, 0)` (the login dialog was, per the human,
"totally transparent"), the border and `--inner-highlight` ring vanished, the 28px/16px radii
collapsed to `0`, and text colours fell back to inheritance. The markup stayed perfect, which is why
typecheck, lint and every DOM-based e2e assertion were blind to it — only computed style exposes it.

**Alternatives rejected:** moving the tokens to `@theme`/`:root` (fixes all eight at a stroke but
discards D-030's scoping guarantee, so the palette becomes global); duplicating hex values at each
call site (drifts from the palette); a `.lux-scope` alias class (a second name for one thing).
A comment in `globals.css` now states the portal rule, and an e2e test asserts the computed
background of the auth dialog and the account menu so the regression cannot come back silently.

### D-054 · `/account` is a shell, and `Tabs` now forwards `orientation`

**What:** `/account` rebuilt as a five-panel shell (Profile · Orders · Saved designs · Addresses ·
Settings) behind a vertical tab list that collapses to a scrolling chip row below `lg`. The header
greets the shopper by first name. Orders and Saved designs read the same client stores their full
screens use, so they show real data; Profile, Addresses and Settings hold local state only, and
"Delete account" clears the local stores and signs out. `DesignCard` moved out of
`designs-screen.tsx` into `components/designs/design-card.tsx` so both screens share one card.

**Why:** the prompt asked for the shell and the UX only, with the backend left to later phases, so
nothing here invents persistence — the panels are honest about it in their own copy. Sharing
`DesignCard` follows DESIGN.md rule 3 (never a second card style) and keeps the library and the
account grid from drifting.

The tab list also exposed a bug in the shared primitive: `components/ui/tabs.tsx` destructured
`orientation` and passed it only as a `data-orientation` attribute, so Radix never received it. The
tablist therefore kept `aria-orientation="horizontal"` and roving focus kept moving left/right
inside a vertically stacked list — the arrow keys simply did nothing on desktop. `orientation` now
reaches the primitive as well as the attribute, which is what the shadcn wrapper meant to do.

**Alternatives rejected:** a persisted account store for the mock (the shell does not need one, and
it would have to be torn out in Phase 3); copying the design card into the account panel; keeping
horizontal arrow keys on a vertical list to avoid touching a shared primitive.
### D-055 · One informational template, and the tables are a plain grid

**What:** `/how-it-works`, `/materials`, `/cad-specs`, `/production-times`, `/warranty` and
`/contact` are six pages assembled from one template (`components/info/info-page.tsx` + a block
renderer), with a `/reviews` placeholder behind the testimonials link so nothing 404s while the
reviews grid waits for its own pass. Footer hrefs, the testimonials "See all reviews" target and the
newsletter "Join" were wired; all three diffs are href/handler lines only.

**Why:** the template keeps six pages on one layout (DESIGN.md rule 3) and makes the seventh a data
file. Its copy is generated from `productConfigs` rather than retyped, so `/materials` and
`/cad-specs` cannot drift from what the studio actually offers. Anything the site does not state —
warranty length, certifications, carriers, contact addresses — ships as a styled
"TODO: confirm with owner" note instead of invented copy.

**Alternatives rejected:** a shadcn `Table` with class overrides (it carries fills and row hover that
this spec forbids, so fighting it would be worse than the 40-line block); six bespoke page layouts;
filling the gaps with plausible marketing copy. The doc tables use `border-collapse` with a 1px
border on every cell, which is what makes a Word-like grid without doubled lines.

### D-056 · Legal pages are templates, and every gap is marked

**What:** `/privacy`, `/terms` and `/shipping-returns` on the same `InfoPage` template. `InfoPage`
gained two optional props — `notice` (rendered under the header) and `closingNote` (rendered after
the sections) — so a page can end in a line of links instead of the CTA band; the six
informational pages are untouched because `closing` stays optional. The draft banner and the
`Last updated: [date]` line live in `info-blocks.tsx` as `LegalDraftNotice`/`LegalUpdatedLine` so
the three pages cannot drift. `InfoLink` gained a `newTab` flag for links that sit inside a label.

Two link surfaces now exist as specified: the checkout review step's checkbox label reads
"I agree to the Terms of Service and Shipping & Returns" with both phrases opening in a new tab,
and the sign-up form carries "By creating an account you agree to the Terms of Service and Privacy
Policy" (sign-up only — sign-in has nothing to agree to). The cart-seeding helper moved to
`tests/e2e/seed-cart.ts` so the checkout and legal specs share one seed shape instead of two.

**Why:** the prompt is explicit that these are templates, so nothing invents a jurisdiction, a
refund window, a duration or a registration detail. Every one of those is a marked
"TODO: owner to confirm" note, `[Company legal name]` and `[Effective date]` stay as visible
placeholders, and each page opens with the reviewer's banner. A plausible-looking but invented
liability clause is worse than an obvious hole, because it looks finished.

**Alternatives rejected:** three bespoke page layouts (rule 3 — one template); a second inline-link
style for the label links; softening the TODO notes into vague prose that reads as settled policy.

### D-057 · Static demo reviews page

**What:** `/reviews` is a full-length page using one centralized demo review data file. The
three existing testimonial quotes remain verbatim; twelve supplied demo entries are appended.
The route labels its score and count as illustrative and unverified. The testimonials band's
"See all reviews" link opens the route in a new tab, "Launch Your Canvas" links to `/studio`, and
the per-card "Read all" links remain unchanged.

**Why:** the owner explicitly approved this one-off exception to `plan.md` Appendix A's
out-of-scope reviews/ratings rule. The copy is demo data, not asserted customer evidence.

**Alternatives rejected:** leaving `/reviews` as a placeholder; implying the sample copy is
verified feedback; changing the existing testimonial cards or their "Read all" behavior.

### D-058 · Route-level skeletons are one shared vocabulary, proven in jsdom

**What:** `components/ui/route-skeletons.tsx` holds one skeleton per page (`ShopPageSkeleton`,
`StudioHubPageSkeleton`, `DesignsPageSkeleton`, `AccountPageSkeleton`,
`StudioProductPageSkeleton`), each in two layers: a body block the screen itself can render around
its own header (`/studio` and `/account` do, while their client stores hydrate) and a page block the
route's `loading.tsx` owns. `studio-screen.tsx` and `account-screen.tsx` now import the shared
blocks instead of carrying private copies. `/products/[id]`'s Suspense fallback became the stage
shape instead of a product grid, which was the wrong layout for that route. The 404 and error stages
were rebuilt to the requested shapes, and `OfflineNotice` reuses `ErrorState`.

**Why:** a skeleton that reserves different geometry from the page it stands in for is the thing
that causes layout shift, so the shapes are asserted against the real screens' classes rather than
eyeballed. They are built from raw `Skeleton` blocks rather than `SectionSkeletons` so each one
carries exactly one `role="status"` — nesting a second one inside the first announces the pending
load twice.

**Alternatives rejected:** asserting the route-level `loading.tsx` from Playwright. It is not
observable in this app: Next renders nothing new until the flight response starts streaming, so a
held request just keeps showing the old page, and an aborted request is silently recovered from the
prefetch cache (both verified against `/shop`). Forcing it with network tricks made the test flaky,
which AGENTS.md forbids, so the contract is proven in `tests/unit/route-skeletons.test.tsx` where
it is deterministic. Also rejected: adding a `role="alert"` beside `ErrorState`'s own (it double-
announces), and a second shimmer animation on `Skeleton` — the house primitive is the documented
`animate-pulse` (DESIGN.md §5), so "shimmer, no spinners" is satisfied by reusing it.
### D-059 · Real GLB filenames `{bottle, cap, shirt, mug}.glb` (not `{slug}.glb`)

**What:** the four baked models ship as `public/models/bottle.glb`, `cap.glb`, `shirt.glb`,
`mug.glb` + `public/models/CREDITS.md`; `ProductConfig.model.glb` points at those literal names.
**Why:** the mega-task spec fixed the filenames; architecture.md's `{slug}.glb` naming
(`heavyweight-boxy-tee.glb`) was the alternative.
**Alternatives rejected:** renaming to `{slug}.glb` (touches the brief); dual aliases (dead weight).

### D-060 · Model sources: Poly by Google (CC BY 3.0) ×3 + MilkAndBanana (CC0)

**What:** bottle `dm0ZTuKAs45`, cap `aaC5GgcWEhM`, tee `bdOMzzh-fSl` (Poly by Google, CC BY 3.0);
mug `54cOZNS04L` (MilkAndBanana, CC0 1.0). Credits live in `CREDITS.md`, the hero shows an
attribution chip and the studio stage an attribution link (required for CC BY).
**Why:** free, no Draco/meshopt needed, materials baked into the GLBs, and all four ship
separable meshes matching `PartConfig.meshNames` (body/lid/trim, crown/brim, body, body/handle).
**Alternatives rejected:** Sketchfab/fab downloads (licence terms vary); paid libraries.

### D-061 · No mesh compression for the four models

**What:** GLBs ship as plain glTF-binary (10–35 KB each), no Draco/meshopt, no texture repack.
**Why:** every file is far below the 200 KB budget already; compression adds a decoder to the
bundle which the budget does not justify for four tiny meshes.
**Alternatives rejected:** Draco/meshopt pipelines (`optimize:models`) — kept for future heavy assets.

### D-062 · Studio loads GLBs with a manual fetch + `GLTFLoader.parse`, not `useLoader`

**What:** `GlbModelInner` owns the load: `fetch(url, { cache: "no-store" })` → `loader.parse()`
with a 20 s watchdog; hooks stay unconditional (`useMemo` before any early return); a failed or
timed-out load throws into `GlbErrorBoundary` → placeholder.
**Why:** r3f v9's `useLoader` suspense cache aborts an entry when its boundary unmounts
mid-flight (StrictMode remounts do exactly that), leaving a forever-suspended component — a
blank stage with no error. A local load owns its lifecycle and surfaces failures.
**Alternatives rejected:** drei `useGLTF.preload` (same cache); disabling StrictMode (global).

### D-063 · The studio GLB request bypasses the HTTP cache

**What:** both the model `GET` (`cache: "no-store"`) and the `HEAD` probe in `useModelSource`
skip the HTTP cache.
**Why:** during verification the app's own GET arrived with an empty body or hung against the
dev server's `public, max-age=0` + ETag revalidation when a HEAD for the same URL had warmed an
entry; production serves cleanly but `no-store` on a ≤35 KB one-shot fetch costs nothing.
**Alternatives rejected:** `headers()` cache rules in `next.config.ts` (wider blast radius);
keeping default caching (reproduced again on the second dev cold start).

### D-064 · Models centre on the origin; the shell sets scale, not multiplies

**What:** `ModelShell` fit now centres the mid-box on the origin (the old `min.y` floor-rest is
gone) and uses `setScalar(fit)` instead of `multiplyScalar`.
**Why:** the placeholder geometry (and the decal anchors, ContactShadows plane at `y = -1.15`
and camera presets) is authored for a model centred at the origin; floor-resting pushed the top
half of every real model out of frame and left it floating above its shadow. `setScalar` keeps
the fit idempotent under StrictMode's double-invoke of layout effects in dev.
**Alternatives rejected:** retuning the four camera presets (re-scaling per product instead
reuses the existing `model.scale` lever); leaving the fit as-is (models clipped).

### D-065 · Per-product `model.scale`: tee 0.9, mug 0.8, cap 1.3

**What:** config values tuned so each product composes with its own camera preset distances.
**Why:** the shell normalises the longest side to 2.2, but framing depends on each preset's
distance; the mug (wide + close cameras) overflowed, the cap's source bounding box far exceeds
its visual extent so it under-sized.
**Alternatives rejected:** one global target size (can't fit all four cameras); moving presets.

### D-066 · Product-card preload via plain `fetch`, not `useGLTF.preload`

**What:** hovering a product card warms the browser cache with a module-level `prefetchedModels`
`fetch()` instead of drei's `useGLTF.preload`.
**Why:** drei's preload imports the three.js module graph into the shared storefront bundle —
the exact leak AGENTS §6.5 forbids; a fetch warms only the HTTP cache.
**Alternatives rejected:** `next/dynamic` at the card level (heavier island).

### D-067 · The 3D spec runs Chromium-only and hard against pixels

**What:** `tests/e2e/three-d.spec.ts` pins `browserName: "chromium"` with
`--enable-unsafe-swiftshader`; the studio test reads the last WebGL frame via `readPixels`
(`preserveDrawingBuffer` is on) and demands ≥2 % opaque coverage per product.
**Why:** headless WebKit WebGL is unreliable in CI drivers, and DOM-only assertions passed a
known blank-stage failure mode; pixel coverage is the contract.
**Alternatives rejected:** asserting the store's `onReady` flag (indirect); permanent
triage-free retries (AGENTS: retries only in CI).

### D-068 · Vitest renders an empty inline PostCSS pipeline

**What:** `vitest.config.mts` sets `css: { postcss: { plugins: [] } }`.
**Why:** with the consumer CSS imported by the landing page, Vitest ran `.css` files through
the project PostCSS config and crashed on a plugin ("Invalid PostCSS Plugin at plugins[0]"),
an unrelated pre-existing failure that blocked the whole unit suite; JS-less CSS processing
keeps the module graph intact for component tests.
**Alternatives rejected:** altering `postcss.config.mjs` (consumer-facing); dropping the CSS
import (weakens the test).

### D-069 · Hero bottle: full pointer orbit, click-to-cycle colourways, circles removed

**What:** the hero bottle now orbits on drag in both axes — yaw (inertia preserved) plus a
clamped pitch (`±0.95 rad`, OrbitControls direction: drag down brings the camera above) — and
a no-movement click on the bottle advances the colourway, which re-tints the `body` mesh via a
300 ms material tween. The disabled row of swatch circles under the visual is gone; a small
"Drag to orbit · Click to try <name>" hint sits below the visual instead.
**Why:** the circles were dead UI (disabled buttons), and the brief asked for a real 360 view
from above/below plus working colours — clicking the object is the discoverable interaction.
**Alternatives rejected:** keeping working circles (the brief said remove); unclamped pitch
(the bottle would flip upside down); recolouring lid/trim too (loses the authored identity).

### D-070 · Module-level caches so the studio survives StrictMode remounts

**What:** `loadGlb` memoises the fetch+parse promise per GLB URL (failures evict), the resolved
source answer is memoised per path in `useModelSource`, and `ProductCanvas` keeps its WebGL
verdict and fade state at module scope so remounts resume exactly where the first mount left.
**Why:** in dev StrictMode tears the whole screen down and re-mounts it: the old code reset to
"checking" (canvas unmounts — the model visibly disappears) and refetched the GLB, a request
that can wedge against the dev static pipeline, leaving a permanently blank stage. The caches
make the remount reuse the resolved answer and already-parsed scene with no repaint.
**Alternatives rejected:** disabling StrictMode globally (masks real dev-time issues); passing
state down from the screen (spreads the cache across the component tree and still repaints).

### D-071 · Three-step artboard size trimmed

**What:** `--board-size` in `process.module.css` reduced from `min(42vw, 520px, 100svh-252px)`
to `min(37vw, 460px, 100svh-280px)`; the reduced-motion fallback height matches.
**Why:** the palette nearly touched the viewport borders at common desktop sizes. Purely
dimensional — the artboard artwork, keyframes and scroll animation are untouched.
**Alternatives rejected:** adding page-edge padding (changes the whole section's rhythm).

### D-072 - GLB assets move into `src/assets/models` and are bundled

**What:** the four GLBs moved from `public/models/` to `src/assets/models/` and are imported as
module assets (`import bottleGlb from "@/assets/models/bottle.glb"`). `next.config.ts` gains an
`asset/resource` rule emitting `static/media/[name].[hash][ext]`, `src/types/glb.d.ts` types the
import, and `vitest.config.mts` sets `assetsInclude: ["**/*.glb"]` so unit tests can import the
product config. `public/models/CREDITS.md` stays where it is as the licence document.

**Why:** serving the GLBs from `public/` made the dev static pipeline part of the load path; the
hashed, build-time asset URLs remove that variable entirely and give immutable caching in prod.

**Alternatives rejected:** keeping `public/models/*.glb` (dev static server flakiness); inlining
the GLBs as base64 data URLs (they would land in the JS bundle four times over).

### D-073 - Module-init GLB prefetch; PMREM bake could wedge a pending fetch

**What:** `product-model.tsx` kicks off `loadGlbEntry()` for every product config at studio chunk
evaluation (`if (typeof window !== "undefined")`), before any canvas exists. The studio loader also
grew a render-time suspense over a module-level entry cache with a 20 s watchdog.

**Why:** the blank stage had a specific cause, isolated with a throwaway `/debug-glb` page: a GLB
`fetch` that starts or settles while `StudioEnvironment` synchronously bakes
`PMREMGenerator.fromScene` never resolves its promise, even though the network layer has delivered
the full 200 body. The prefetch finishes before the first bake, so the bake can no longer race a
live request. The debug page and probe scripts were deleted once the fix was proven in dev and prod.

**Alternatives rejected:** replacing the PMREM bake with a downloaded HDRI (new binary asset, worse
first paint); moving the bake after the model mounts (the environment would pop in late).

### D-074 - Hero: true 360 orbit, adaptive studio zoom bounds

**What:** the hero bottle uses drei `OrbitControls` with free yaw, pitch clamped to
`[0.2, PI-0.2]`, auto-rotate at 2.73 (one revolution every ~22 s) that pauses while dragging,
no zoom/pan, and `reset()` on double click; a sub-6 px press still advances the colourway. The
studio derives its zoom limits from the canvas: `fitScale = clamp(min(w,h)/790, 0.6, 1.25)`,
`minDistance = preset*0.5*fitScale`, `maxDistance = max(preset*2*fitScale, preset*1.2)`.

**Why:** dragging shipped as a 180-degree tilt only; users asked for a full 360 spin in place and
for zoom that tracks the stage size rather than a fixed camera distance.

**Alternatives rejected:** hand-rolled spherical math (drei's controls already handle inertia and
touch); fixed zoom bounds (over-zoom on phones, under-zoom on wide screens).

### D-075 - Studio round 2: section order, engraving colour/fonts, finish range, static model

**What:**
- Section chips read Colour, Finish, Engrave, Decal, Options, Details and wrap onto a second row
  instead of scrolling horizontally (the last chip used to clip under the card edge).
- Engraving gained a `color` field (zod `.default("#f2f0eb")`, so saved designs stay valid) with a
  six-swatch palette, a live text preview, and real 3D output: the text is drawn into a transparent
  canvas texture in the chosen font/colour and projected onto the part's front decal zone, sunk by
  `depthMm`.
- The finish control maps its whole track onto the part's `glossRange` (the mug's 60-100 previously
  left half the bar dead) and drives `envMapIntensity` alongside roughness, so matte vs gloss reads
  as a reflection change rather than a flat tint. The decorative sphere preview above the bar is
  gone.
- The studio model is static by default: auto-rotate is opt-in via the toolbar and orbiting simply
  pauses it (the 4 s idle resume was removed).

**Why:** the brief called out overlapping chips, wrong order, non-working engraving colour/fonts,
a finish slider that did little, wasted vertical space and a model that never sat still.

**Alternatives rejected:** true carved geometry for engraving (needs per-glyph CSG; a tinted
projection is the honest preview for a laser etch); keeping the multi-part finish subranges but
remapping only the label (the dead track half is the bug).

### D-076 - `.tmp-*` ignored

**What:** `.gitignore` ignores `.tmp-*`. **Why:** verification screenshots and one-off Playwright
probes are written there and should never be staged.

### D-077 - One customization panel beside the stage; purchase bar below

**What:** the studio's right column lost its header card (product name, rating, price and the
section chips) and its pinned footer. It is now a single scrolling panel, same 440/460 px width
and the same `calc(100svh-108px)` height as the stage, holding every option section in order:
colour, finish, engrave, decal, options, details. The decal upload moved into that panel with
them. The price, dispatched line, quantity stepper, Save design and Add to cart moved out of the
column into a full-width bar under the stage and panel. The product name stays as an `sr-only`
`h1` so the page keeps a heading without spending layout space. The loading skeleton and its unit
test follow the new shape (`100svh-150px` was never the real stage height anyway).

**Why:** the header + footer ate most of the column, so only three sections fitted before
scrolling and the decal/options/details grid sat far below the model. One panel beside the stage
keeps every control within a scroll of the object and frees the space the brief asked for.

**Alternatives rejected:** keeping the chips as in-panel navigation (needs a header row again, and
the panel now starts with the first section); leaving the purchase footer pinned inside the panel
(that was the space being reclaimed).

### D-078 - Camera presets scale with the stage aspect

**What:** `CameraRig` now measures the fitted model's bounding radius (`ModelShell` normalises the
longest axis to 2.2 units), computes the distance at which that sphere fits the narrower of the
vertical/horizontal field of view, and pushes every preset back by a uniform factor when the stage
is narrower than the authored framing. Reset, preset glides, the mount/resize snap and the zoom
bounds all use the scaled distance.

**Why:** presets only considered the vertical FOV. Once the panel matches the stage height, a
1080p screen gives a 692x972 stage and the mug was clipped left and right. The factor keeps the
detail preset closer than the front preset and leaves wide, short stages exactly as they were.

**Alternatives rejected:** per-preset absolute distances (loses the authored close-up); fitting the
model to the canvas at render time (would fight the per-product `model.scale`).

### D-079 - Details below the bar again; product line inside the purchase bar

**What:** the Details card left the customization panel and is full width again, directly under the
purchase bar and above the suggestions. `StudioSidebar` filters `details` out of `sectionsFor` and
renders the remaining five sections as explicit conditionals (no switch with a dead case). The
purchase bar now opens with the product name — the page's visible `h1`, replacing the `sr-only` one
— and a one-line description, both above the price. `ProductConfig` gained `description: string`
(one factual line per product), deliberately not a copy of `details.materials` so the accordion does
not repeat the bar verbatim. Skeleton updated: taller bar plus a details card.

**Why:** the panel is for controls; the details are read after the decision to buy, so they read
better next to the price and stay full width where the accordion has room. The bar was only a number
and two buttons — without the name it was unclear what the total refers to once scrolled past the
model.

**Alternatives rejected:** keeping details in the panel (forces a long scroll past controls for
reference copy, and it was never a customization); reusing `details.materials` as the bar copy
(repeats the Materials accordion on the same screen); hiding the description under `sm` (measured:
saves only ~25 px at 360 px, so the line stays on phones too). At 360 px the sticky bar is ~272 px
tall; accepted, since the name, total, quantity and both actions must stay one tap away while the
panel scrolls.


### D-077 - plan.md revised to reflect the UI-first build

**What:** `plan.md` was updated (commit 837693d) to document how the project is actually built: a new "Implementation Style (revised Oct 2026)" section under the title describing the UI-first vertical-slice approach (all data in static files or localStorage behind swap-ready seams - AuthService, catalog, cart, designs, orders, configurator - with the server half replacing seam implementations, never components); every checkbox re-checked, with phase 5's WebGL fallback, dispose-on-unmount, 20 s load timeout and corrupt-GLB error boundary re-ticked and 30 phase 3-9 lines tagged "(client-only)" or "(UI done, server pending)" instead of edited; a new Phase 1B (U1-U6: orders/route cleanup, studio completion, auth/session screens, admin shell, admin products, admin orders) inserted between Phase 1 and Phase 2 without renumbering, gating Phase 2; "Deviations to reconcile" lists added under Phases 1, 2, 3, 4, 9 and 11; and a Revised Build Order (1B -> 2 -> 3 -> 4 -> 7/8/9 -> 10 -> 11 -> 12 -> 13 -> 14). Checkbox totals moved from 29/185 to 33/191.

**Why:** the plan's checkboxes lagged the shipped UI (only 29 ticked against a much larger client surface) and overstated the backend; unchecked-and-untouched server lines stay checked against the server, while the tags record exactly which half of each line exists. The plan text itself was left additively intact so nothing already agreed is reworded or renumbered.

**Alternatives rejected:** editing existing plan lines in place (forbidden by the revision's rules; loses the original contract wording); marking server-pending work as fully done (would misstate Phase 2+ scope); leaving the plan stale (the next contributor would re-derive these facts from DECISIONS stories).

**Note:** the "touch no other file" rule of the plan-revision prompt deferred this D-077 entry out of that commit; it is logged here before any further coding task so the rule "log every new decision" is restored.

### D-080 - `/orders` history on the existing orders seam

**What:** `/orders` is now a real list built from the persisted orders store. Filtering, id
search and the 10-at-a-time load-more live in pure selectors (`src/lib/orders/history.ts`) so
Phase 9 can swap the store body for a paginated query without touching the screen. Status chips
are derived from the statuses present in the records (currently only `Placed`) plus `All`; the
search matches the full id or the short display id, case-insensitively and with or without `#`.
Each card uses the shop/account card recipe, the account panels' `BlurFade` stagger, up to three
item thumbnails (falling back to the product image after the store drops persisted snapshots)
with a `+N` tile, and `View order` / `Reorder`. The screen rehydrates explicitly so a blocked or
corrupt storage read can render the shared `ErrorState` with a retry, and it wraps the page in
`MotionConfig reducedMotion="user"` so the entrance motion respects the preference. Filters are
local state rather than URL state: this list is short, private and not a shareable view.

**Why:** the placeholder had no data; the store already exposes everything a history needs, so
the screen only needed selectors and a card, not a second data path.

**Alternatives rejected:** URL-backed filters and search (matches `/designs`, but a filtered
private order list is not a link worth sharing); page-number pagination (the brief asks for
"Load more"); a bespoke order card style (would be the second card language, against DESIGN.md
rule 3).

### D-081 - Reorder is one shared helper, still through `addLine`

**What:** the account panel's local `reorder()` moved to `src/lib/orders/reorder.ts` and
`/orders` calls the same `reorderOrder(order)`. It copies each line's slug, name, configuration,
thumbnail fallback, quantity and unit-price snapshot through the existing cart `addLine` seam,
then opens the drawer and toasts the item count.

**Why:** two entry points must not drift; the brief's "existing cart merge logic" is the cart
store's `addLine` path, and reusing it keeps the price snapshot and configuration identical to a
manual add. The store currently appends lines rather than merging identical configurations; that
behaviour is unchanged here and applies equally to both entry points.

**Alternatives rejected:** adding a new dedupe/merge action to the cart store (changes `/cart`,
the drawer and checkout line identity, and needs its own test pass; outside this UI slice);
duplicating the loop in the new screen (guarantees drift).

### D-082 - Legacy routes redirect on the server

**What:** `/products` is a server `redirect("/shop")`; `/checkout/success?order=ID` is a server
`redirect("/order/<encoded id>")`, with a missing/blank `order` falling back to `/orders`.
`/products/[id]` stays the studio route, untouched.

**Why:** the canonical archive is `/shop` (D-037/D-038) and the canonical receipt is
`/order/[id]` (D-048). A server redirect has no client-side flicker and keeps the old URLs valid.
`redirect()` (307) rather than `permanentRedirect()` because the demo URL set is still moving and
browsers must not cache the hop.

**Alternatives rejected:** a client `useEffect` redirect (renders the stale placeholder first);
`permanentRedirect` (caches a temporary routing choice in every visitor's browser).

### D-083 - Ownership for browser-local orders is `RequireAuth`, not a `userId` filter

**What:** `/orders` mounts behind `RequireAuth`, matching `/account`. The order records do not
carry a `userId` yet, so the selector filters by status/search only; the ownership boundary is
the session guard plus the fact that the records live in this browser's localStorage.

**Why:** adding a `userId` column now would touch `OrderRecord`, `buildOrderRecord`, checkout and
the account panel, and would hide every order already placed before the field existed � that is
Phase 9 server-persistence work, which this slice explicitly excludes. When the server query
lands it scopes by the session user; that replaces `selectOrders`' input, not its callers.

**Alternatives rejected:** stamping `userId` on new orders and filtering in `/orders` only
(inconsistent with the account panel and invisible to pre-existing records); filtering by email
(the order snapshot's address email is not a session identity and can be edited per checkout).

### D-084 - WebKit e2e runs against `next start`, not `next dev`

**What:** the WebKit project fails under `next dev` with `page.goto: Navigation to "<route>" is
interrupted by another navigation to "http://localhost:3000/shop"`, on any spec that visits a second
route after `/shop` — `account.spec.ts` already did this before the `/orders` work. The same specs
pass on WebKit against a production build (`next build` + `next start`), and on Chromium under
`next dev`.

**Why:** the dev server logs `Fast Refresh had to perform a full reload` as the suite starts; that
full reload is a real document navigation to the current route (`/shop`), so WebKit aborts the
`page.goto` that happens to be in flight. It is a dev-server reload, not a redirect or a router
transition in our code: nothing in the app pushes `/shop` on these paths (`RequireAuth` pushes
`/login?next=`, `AccountMenu` pushes `/shop` only on sign-out).

**Verified:** `npx playwright test tests/e2e/orders.spec.ts --project=webkit` — 0 passed under
`next dev`, 2/2 against `next start` on port 3100.

**Alternatives rejected:** adding `waitForTimeout` or retries to paper over the interrupt (banned by
AGENTS.md §3, and it hides any genuine navigation regression); dropping WebKit from the config
(loses the only Safari-engine signal). Use `npm run build` then `next start` for a full WebKit run;
Chromium stays on the dev server for the fast loop.

### D-085 - GLB load state is a pure registry; retries live in the loader

**What:** `src/lib/studio/glb.ts` holds one state per GLB URL (`idle | loading | ready |
failed`, bytes loaded, total, attempt). The loader streams the response body to report real
byte progress, retries up to three attempts in total under a single 20s deadline, and aborts the
in-flight request when the deadline expires (a task that ignores its signal is raced against the
abort, so Suspense can never hang). Failure marks the URL failed; the stage keeps the existing
placeholder mesh and the overlay adds the message and a manual `Try again`, which drops the
parsed cache, resets the state and remounts the model subtree so its error boundary resets.
The boundary's placeholder fallback deliberately does not call `onReady` - otherwise the
placeholder would report the failed URL as ready and hide the message.

**Why:** progress needs the response stream, not `arrayBuffer()`, and the state has to be
readable by an HTML overlay while the loader lives inside the three chunk. Keeping the retry
policy in a dependency-free module makes the attempt count, backoff and timeout unit-testable
without WebGL.

**Alternatives rejected:** tracking progress through `FileLoader` (its request/signal stack is
what stalled in the field - see the loader comment); three retries after the first attempt
(four loads for a broken asset; the brief says "after the third failure"); per-attempt 20s
timeouts (would stretch the budget to a minute); an indeterminate bar only (the requirement is
determinate, and Next serves a Content-Length for static assets).

### D-086 - The load overlay, fullscreen and reset live at the stage layer

**What:** the progress/failure overlay renders inside `product-canvas` (the lazy chunk), not in
`studio-stage`, so reading load state never pulls three into the main bundle. Fullscreen targets
the stage `<section>` rather than `documentElement`, keeps the toolbar available, follows
`fullscreenchange` (so Esc and the OS update the icon), hides the button when
`document.fullscreenEnabled`/`requestFullscreen` are missing, and forces `height: 100dvh` inline
because the stage's Tailwind heights (`52svh` / `calc(100svh-108px)`) would otherwise win inside
`:fullscreen`. Navigating away while fullscreen exits it first.

**Why:** the canvas resizes through R3F's resize observer in both directions once the section
changes size; using the section also keeps the toolbar/preset chips in the fullscreen view.

**Alternatives rejected:** `documentElement` fullscreen (the rest of the page stays in view or the
canvas is letterboxed); a `fullscreen:` Tailwind variant (the arbitrary height utilities still
apply and need `!important`); local `esc` key handling (the browser already owns Esc, and
synthesising it would fight the API on Safari).

### D-087 - Reset confirms only when the configuration is not the default

**What:** the toolbar's reset still resets the camera and commits the default configuration, but
it opens an AlertDialog ("Reset all changes?") only when `isConfigurationDefault` is false. At the
defaults it resets straight away, because there is no design to lose. The reset stays a history
commit, so Undo brings the previous configuration back.

**Why:** matches the brief's "only when the configuration differs from the default" and avoids
nagging on a stage the shopper only orbited.

**Alternatives rejected:** always confirming (nags); never confirming (silently discards a decal
and engraving); making the reset non-undoable (a destructive action behind a confirm is the worst
of both).

### D-088 - Unsaved-changes guard: baseline, interception, and its limits

**What:** the guard compares the live configuration with a baseline: the saved design restored
via `?design` (or the cart line via `?line`), otherwise the product defaults, with `?color`
applied in both cases - so a restored session's unsaved work is still flagged, and picking a
colour on a shop card is not. Dirty state adds a `beforeunload` prompt and a capture-phase click
listener that holds same-origin link navigations and opens an AlertDialog with
`Save design` / `Leave` / `Stay`. `Save design` opens the footer's existing save popover (scrolled
into view after the dialog unlocks the page) and, once saved, finishes the navigation; `Stay`
clears the pending href. Saving and adding to cart both set the baseline to the current
configuration, which clears the guard. Modified clicks (new tab), downloads and external links are
left to the browser.

**Why:** every in-app exit in this app is an anchor (navbar, footer, breadcrumb, card links), so a
click listener covers the requirement without a router-level dependency. The baseline is the
saved/default design, not the persisted working copy, exactly as the brief states.

**Not covered:** browser Back/Forward between App Router routes. Next 15 exposes no navigation
guard for the App Router; intercepting `popstate` requires duplicating history entries and breaks
with multiple guards. The tab-close/reload case is covered by `beforeunload`.

**Alternatives rejected:** `next/navigation` `useBeforeUnload`-style hacks (no interception API
exists); a full-screen "unsaved" banner (the studio has no room for it and it is not a gate);
saving under "Untitled design" from the dialog (silently names the shopper's work); a second save
form inside the dialog (two save flows to keep in sync).

### D-089 - Numeric decal fields use the contract limits from one place

**What:** `DECAL_LIMITS` now feeds the v1 zod schema, the sliders and the new number fields
(values and ranges unchanged). The number fields are text inputs with `inputMode="decimal"`,
clamped to the range and rounded to the step; non-numeric or empty text never commits and reverts
on blur. They write through the same `onChange` as the sliders, so the 3D scene and undo/redo stay
in sync, and re-sync when the value changes elsewhere (slider, undo, restored design).

**Why:** controlled `type="number"` inputs drop the value of an in-progress entry such as `0.`
to `""`, which makes decimals impossible to type; `inputMode` still gives phones a numeric keypad.
Clamping against the schema's own constants is the only way the UI cannot drift from the contract.

**Alternatives rejected:** `type="number"` with uncontrolled drafts (resetting on external
changes needs remounts); duplicating 0.3/1.5/-180/180 in the component (already drifted once when
the schema changed); clamping a blank field to the floor (turning a typo into a silent edit).

### D-090 - Multiple decals and multiple texts are deferred to a v2 contract

**What:** the studio keeps one decal and one engraving text. Supporting several of each is
recorded as post-Phase 1B work and is **not** stubbed in the UI.

**Why:** `Configuration` v1 models `decal: DecalSettings | null` and `engrave: { text }`; multi
slots need a new schema version, migration of saved designs and carts, new decal anchors and a
zod union - a contract change this task explicitly excludes. Shipping hidden UI for it would
promise a capability the store cannot persist.

**Alternatives rejected:** an array under the existing v1 field (old saved designs would fail
validation and the version bump rule would be broken); a client-only extra decal outside the
configuration (would not survive save/cart/checkout).

### D-091 - The studio route skeleton reserves the real mobile stage height

**What:** `StageWithSidebarSkeleton` now reserves `h-[52svh]` on mobile instead of an `aspect-[4/5]`
media box, matching `studio-stage`'s `max-lg:h-[52svh]`; `tests/unit/route-skeletons.test.tsx`
asserts both the mobile and desktop heights and that the 4:5 box is gone.

**Why:** the old placeholder was taller than the stage, so the panel below jumped upward when the
route resolved. The height is intentional: 52svh is what the sticky stage uses on phones, and
DESIGN.md rule 12 requires skeletons to reserve the same geometry as the screen they stand in for.

**Alternatives rejected:** changing the stage to a 4:5 box (would make the phone stage much taller
and push the customization panel off-screen); leaving the test as-is (it only pinned desktop).

### D-092 - Studio e2e notes: SwiftShader flag, slow canvas sizing, WebKit on prod

**What:** the Chromium project now passes `--enable-unsafe-swiftshader` (the flag three-d.spec
already needed) and the fullscreen spec waits up to 15s for R3F's resize observer to size the
canvas. Studio specs follow D-084: Chromium may run on `next dev`, WebKit against
`next build` + `next start`. In headless Chromium `Escape` does not leave fullscreen, so that
spec exits through the toggle button; WebKit presses `Escape` and asserts the icon/state follow.

**Why:** without the flag, headless software WebGL intermittently mounts a canvas that never
renders; under load the first resize can take several seconds, and a 5s wait produced a ~1-in-3
false failure (18/18 passed after widening it). Both facts are driver artefacts, not product
behaviour.

**Alternatives rejected:** forcing `browserName: "chromium"` for the whole studio spec (the brief
asks for both engines); screenshot/pixel assertions for the toggle (the canvas width and
`document.fullscreenElement` are the actual contract); retries (would hide real regressions).

### D-093 - Auth-adjacent screens (U3): role is a UI flag, expiry is a mount-time decision

**What:** Phase 1B U3 adds the missing auth surfaces against the mock service:
`/forbidden`, `/forgot-password`, `/auth/check-email`, `SessionExpiredDialog`, `RequireAdmin`,
and a disabled "Continue with Google" button. `AuthUser` gains `role: "user" | "admin"`; a demo
admin (`admin@vend3d.demo`) is auto-seeded by the first mock `signIn`, and the `/admin`
placeholder requires it.

**Why / scope notes:**
- **The demo admin is not security.** The mock AuthService has no real authn/authz; `role` is a
  client-side UI flag and `RequireAdmin` a UX affordance. Real enforcement arrives with Supabase
  (Phase 2 app auth, Phase 14 admin), per ARCHITECTURE.md §7 — never a role stored in
  localStorage.
- `/forbidden` is a 200, `noindex`, statically generated page: App Router cannot emit 403 from a
  static route, and a 403 would require per-request rendering the MVP doesn't need.
- **Session expiry is a decision at guard mount, not a timer.** The mock session carries a 24h
  `expiresAt`; `getCurrentUser()` returns null once expired, and the pure `decideGuard()` in
  `src/lib/auth/guards.ts` makes every expired-session path testable without jsdom's
  non-configurable `location.replace` (redirect URLs themselves are pinned by e2e). Expired
  sessions show `SessionExpiredDialog` and fall back to `/login?next=…` on dismissal instead of a
  silent mid-action redirect. `forceSessionExpiry()` is a dev/test helper and a no-op in
  production.
- **Sign-up now lands on `/auth/check-email?email=…&next=…`** (previously `/account` - signing up
  and being immediately signed in made "check your inbox" meaningless); `next` survives the hop.
- `/forgot-password` deliberately never consults the account registry (non-enumeration) and
  always shows the same "check your inbox" outcome, plus a visible "demo only - no email is
  sent" notice. Resend is a 30s client cooldown with no service call.
- **Store hydration is ordered:** `hydrate()` awaits `useAuthStore.persist.rehydrate()` first and
  then lets `authService.getSessionState()` be the final word - the persisted snapshot can be
  stale relative to the session payload's `expiresAt`. `AuthUser` itself carries no expiry.

**Alternatives rejected:** redirecting expired sessions straight to `/login` (loses unsaved
context and mid-flow work; the dialog names the state and offers the same destination);
emitting `/forbidden` with a 403 status (impossible without dynamic rendering, and the page is
content-free); wiring forgot-password to the mock account list (enumeration - the screen exists
to prove the flow's shape before Supabase owns it); Google button hidden until Phase 2 (the
disabled-with-tooltip state documents the real layout contract now, per U3).

**Test structure:** unit tests pin the pure decision logic (`guards`, cooldown, service expiry, `RequireAdmin`
branching, store hydrate ordering); e2e (`auth-recovery.spec.ts`) pins the flows - forgot-password
walk, resend cooldown, non-admin → `/forbidden`, forced expiry → dialog → sign-in → return.
`orders.spec.ts` seeds the session via `addInitScript` instead of walking the sign-up UI, because
sign-up no longer lands on `/shop` and the in-flight soft push breaks the following `goto` on
WebKit (same interruption class as D-084).

### D-094 - The /admin tree gets its own back-office frame on the AdminService seam

**What:** the Phase 1B U4 admin shell replaces `/admin`'s placeholder: a fixed sidebar (Dashboard
link; Products/Orders visible but disabled with a "Soon" chip naming their phases U5/U6), a top
bar (breadcrumbs, "Back to store", the account menu), a mobile slide-in sheet (radix `Dialog`,
the same slide-in pattern as `cart-drawer.tsx`), and a "Demo data from this browser" banner on
every admin route. The dashboard reads totals through the new `AdminService` interface -
`createLocalAdminService({ storage, readProducts })` over the zustand stores' persisted
`{ state, version }` envelopes - so Phase 10 swaps the service body, not the screen. The whole
`/admin` tree is guarded by `RequireAdmin` from `admin/layout.tsx`.

**Why / scope notes:**
- The storefront chrome (header/footer) does not mount on `/admin` (`site-chrome.tsx`, a
  `usePathname` gate around the root layout's existing components): the admin top bar is the
  only chrome there, so the logo and the account menu never appear twice. The navbar and footer
  themselves are untouched.
- "New product" / "View all orders" quick actions and the sidebar's Products/Orders items are
  disabled-with-"Soon" rather than links into unbuilt routes - the same honesty rule the U3
  Google button used. The recent-orders row *does* link to `/admin/orders/[id]`, so that route
  ships as a PagePlaceholder ("arrives with U6") rather than a 404; the screen behind it stays
  U6 scope.
- A corrupt or partial storage payload reads as empty demo data (the lenience zustand rehydrate
  gives the storefront), but a *blocked* storage propagates as the dashboard's error state with
  a retry - "all zeros" would lie about data the browser actually holds.
- Products count reads the static catalog via an injectable `readProducts` so Phase 4's query is
  a drop-in; console says this is demo data (banner), not an authoritative store.

**Alternatives rejected:** a `(storefront)` route-group refactor to move the header/footer (a
repo-wide mechanical move, not a targeted diff) vs selectively hiding the two components -
chose the gate; rendering the storefront header above the admin shell (duplicate logo + account
menu in one screen); linking the unbuilt orders list ("/admin/orders" would 404 today); enabling
the email-revenue split on stat cards (no per-order server seams exist yet).

**Tests:** `tests/unit/admin-service.test.ts` pins the aggregation (cents, newest-first via
checkout's `sortOrdersNewest`, latest-5 slice, corrupt-payload lenience, throwing storage ?
rejection ? error state, explicit `null` storage = the SSR rejection path). `tests/e2e/admin.spec.ts`
pins: the admin's seeded dashboard (stats, latest-three table, disabled "Soon" actions), the
non-admin bounce to `/forbidden`, an empty browser rendering the empty state, the order-row link
into the placeholder, and on a 360px viewport the sheet opening via button and closing via both
its close button and Escape. Seeds note: an init script must be literal-only - module constants
do not exist in the page world, and a throwing seed silently reads as "not signed in".

### D-095 - U5: the admin products screens read and write a CatalogAdminService seam

**What:** the products list (`/admin/products`), the one create/edit form
(`/admin/products/new`, `/admin/products/[id]`) and its upload UI replace the
sidebar's "Soon" row (which is now a real link; dashboard "New product" became
a real quick action). Data flows through `CatalogAdminService`
(`createLocalCatalogAdminService({ storage, readCatalog })`) - the same swap
contract as D-094's AdminService. Records live under
`vend3d-admin-products` as a `{ state: { records }, version: 0 }` envelope;
edits to a static catalog product persist as an override keyed by its catalog
id, so "Edit" always starts from what the storefront actually shows, and the
four seeds are never eliminated from the list.

**Why / scope notes:**
- **Three statuses, not two.** The prompt's table said "Active or Draft", but
  the Archive action needed somewhere to *put* a product and a way to restore
  it: status is `active | draft | archived`, the chip/filter show all three
  (round-trip verifiable), and archive is a list-level confirm, not a delete.
  A duplicate of an archived source reopens as a draft. This also matches
  Phase 10's soft-delete contract (active=false) better than demoting archive
  into Draft.
- **The product id is the initial slug and never renames.** Slug edits change
  the record's slug; the id stays put, so detail links (and later order
  history) survive renames - the catalog seeds already work this way.
- **Demo upload caps are smaller than the server's.** plan.md §10 caps GLBs at
  15 MB, but ~5 MB of shared localStorage cannot hold a 15 MB data URL, so the
  demo caps are 1.5 MB (model) and 400 KB (card image), surfaced in the zone
  copy and validated inline. Phase 10's server-side limit and magic-bytes pass
  replace these; the zod rules in `product-schema.ts` are the shared skeleton.
- **The live preview is the studio's real `ProductCanvas`** (dynamically
  imported, `ssr:false`) fed a `ProductConfig` built from the form snapshot;
  an uploaded data URL flows straight through the existing GLTF loader's
  `fetch`, and three's cache is isolated per file by keying the canvas on the
  upload. A catalog product previews its bundled GLB; a product without one
  shows a "placeholder model" panel. No second 3D component.
- **The customization block mirrors `ProductConfig` 1:1** (part id/label/
  default colour/mesh names/finishable+gloss range, decal zones, engrave
  on/off). Extras and the details accordion are not editable in U5 - a
  duplicate inherits theirs; a fresh product gets safe defaults.
- **Validation is one contract, two surfaces:** basics via react-hook-form +
  zodResolver (RHF owns focus-first-error; customization then runs its zod
  schema and scrolls/focuses the first invalid control, reduced-motion aware),
  all landing in the same `CatalogProductDraft`.
- **The dirty-leave guard was re-housed, not extracted:** use-dirty-leave.ts
  replicates the studio's beforeunload + capture-phase link interception +
  three-way dialog (AGENTS' three-similar-lines rule; a shared hook waits for
  a third user).
- **A row's "busy" ref-guard was dropped:** `(alive)` refs break under React
  StrictMode's double mount (cleanup never re-arms), silently skipping the
  toast/reload and leaving rows disabled forever in dev. React 18 makes
  unmounted setState a no-op, so there is nothing to guard against.
- **Dashboard coherence:** AdminService's `readProducts` default now reads the
  merged catalog-admin list (`{ id }` shape), so the "Products" stat counts
  what the products screen shows - prompts rule 2's seam pattern extended one
  inch, and `computeAdminOverview` only ever consumed the count.

**Alternatives rejected:** storing uploads as object URLs (dies on reload; the
record must survive), a hand-rolled preview three component (duplicates the
studio viewer), separating the form per tab/screen, an explicit archived
option in create (service demotes it; the Select still shows all three for
edits so an archived product's status never silently flips on save).

**Tests:** `tests/unit/admin-catalog.test.ts` (22) pins money in cents
("12.99"→1299, the $10,000 cap), slugify/uniqueSlug across catalog ids, the
three zod schemas (inline-ready messages, corrupt-record dropping), the merged
list/service behaviours (override writes, id-stability, archive→draft
duplicates, capture/restore, corrupt payload lenience, a blocked store turning
into a friendly `{ ok: false, error }` instead of an unhandled rejection) and
the preview-config bridge. `tests/e2e/admin-products.spec.ts` (6) pins the
seeded list + banner + filters, duplicate/archive/restore with confirmation,
create (inline errors + focus-first-error, slug auto-follow, price dollars→
cents, the ≥1-part rule), edit with seeded parts and a persisted price change,
upload type/size refusals plus a real repo GLB accepted through hidden inputs
(`data-testid` hooks; `setInputFiles` cannot target the zone button), and the
discard-to-baseline sticky bar. The U4 spec's disabled "New product" assertion
became a real-link assertion. Unit totals 241→263; e2e green across both
engines except the two pre-existing three-d exclusions.

### D-096 - U6: the admin order screens share the checkout's `vend3d-orders` envelope through AdminOrdersService

**What:** the orders list (`/admin/orders`), the order detail
(`/admin/orders/[id]`, replacing the U4 `PagePlaceholder`), the status
timeline/updater and internal notes land as Phase 1B's last task. Data flows
through `AdminOrdersService` (`createLocalAdminOrdersService({ storage, now })`)
over the SAME `vend3d-orders` `{ state: { orders }, version: 0 }` envelope the
checkout's `useOrdersStore` persists - the admin edits records in place, so
the customer's `/order/[id]` reflects each change on its next hydrate, and
Phase 10 swaps only the service body.

**Demo status vocabulary (maps to the planned enum):** `Placed | Processing |
Shipped | Delivered | Cancelled` on `OrderRecord.status` (previously the
single `"Placed"` literal). ARCHITECTURE.md �5's Order enum is only
`PENDING / PAID / FAILED / CANCELLED` (a checkout-transaction state); the
demo's fulfilment words map as `Placed<->PAID` (D-048: `placeOrder` stays the
only writer of an initial PAID), `Cancelled<->CANCELLED`, while
Processing/Shipped/Delivered are fulfilment states beyond the MVP schema -
Phase 10's server admin either extends the enum or reads a fulfilment
side-table. `placeOrder` still seeds `statusHistory: [{ status: "Placed",
at: createdAt }]`, so pre-U6 records normalize from their `createdAt`.

**Transitions are limited to the demo states (plan.md Phase 10's stricter
`PAID->CANCELLED` remotes server-side):** forward-only
`Placed->Processing->Shipped->Delivered`, cancel allowed only before shipment,
Delivered/Cancelled terminal. Every change appends a timestamped
`statusHistory` entry; the customer timeline `order-timeline.tsx` now renders
the same four words (replacing U1's decorative "Proofing/Production/Dispatched"
stage labels, which claimed progress the store never had) with a quiet
cancelled variant, and the screen's heading switches to "This order was
cancelled."

**Other notes:** list search matches id or the customer email (the customer
history selector stays untouched; admin selectors live in
`lib/admin/orders-ops.ts` and reuse U1's `ORDER_PAGE_SIZE` load-more triplet);
payment renders as `cardBrandLabel` + last4 only; per-item "Download design
JSON" exports `{ orderId, itemId, product, quantity, configuration }`
(`lib/orders/design-export.ts`) - the serialisable v1 Configuration contract;
the dashboard's last "Soon" quick action ("View all orders") became a real
link and the U4 spec's Soon-row/placeholder assertions were brought up to the
built sidebar. Lenience follows D-094/D-095: corrupt payload reads as empty
demo data, blocked storage returns a friendly `{ ok: false, error }`.

**Alternatives rejected:** a separate `vend3d-admin-orders` key (two stores
writing one order breaks the single-writer contract and the customer page
would never see the change); deriving states from `statusHistory` only
(pre-U6 records would render empty timelines); rendering cancelled orders as
"final with toast only" (the confirm copy is explicit that cancellation is the
demo's only near-irreversible step, and the customer page says it honestly).

**Tests:** `tests/unit/admin-orders.test.ts` (22) pins the transition map
(forward path, out-of-map rejection leaving the record untouched, cancel
before shipment only, terminal cancelled/Delivered, unknown id, unknown status
value), history append + envelope non-interference, notes (append, blank and
>500-char rejection), corrupt/legacy/missing-envelope lenience, blocked-store
write errors and newest-first listing. `tests/e2e/admin-orders.spec.ts` (6,
both engines) walks place-order -> admin status change -> customer timeline,
and pins pagination/search/filter/sort, the confirmed inline change landing in
the envelope, a terminal row without transitions, item/config/last4 detail
rendering with a real JSON download, the final-state disabled updater, and the
not-found panel. The three U4-era templates tests (Soon button, placeholder
detail, mobile sheet) were updated to the built reality. Unit totals 263->287;
e2e green across both engines except the pre-existing three-d failures (the
user's in-flight hero edits) and the known studio leave-guard flake, which
passes in isolation.

### D-098 - Shipped runtime stays browser-local; Supabase is the swap target

**What:** the approved UI keeps the static catalog + localStorage seam at
runtime. `src/lib/data/repository.ts` is the single access module; a
Supabase/Prisma implementation can replace it via `setRepository()` with no UI
changes. The Prisma schema, generated initial migration, RLS/CHECK SQL, storage
SQL and idempotent seed are committed and were applied to the provided project.

**Why:** the finishing brief makes "do not change approved UI/UX" and
"surgical diffs" hard constraints, and explicitly permits keeping localStorage
when the MVP does not need a backend. Going live against the DB would require
async-ifying every screen and rewriting auth/cart ownership end to end — a UI
and behaviour change far outside the brief.

**Alternative rejected:** switching all screens to server actions in this pass
(breaks the frozen UI, huge diff, no test budget).

### D-099 - Migration applied via generated SQL, not `prisma migrate dev`

**What:** `prisma migrate dev` could not connect from this network (P1001 on
both the direct and pooled hosts) although `PrismaClient` could. Generated
`migrate diff --from-empty --to-schema-datamodel` SQL was applied statement by
statement through the direct connection with retries and duplicate-error
tolerance; `npm run db:apply` repeats it idempotently. `npm run db:seed:local`
runs the seed through a silent `.env.local` loader (Prisma CLI ignores that
file).

**Why:** the acceptance criterion is a migrated, seeded DB — the tool used to
get there is incidental. No UI or schema rule was weakened.

**Alternative rejected:** editing `.env.local` by hand into `DATABASE_URL` so
the CLI would load it (would risk committing/echoing a secret and contradicts
the repo's secrets rule).

### D-100 - Demo admin credential is public on purpose

**What:** `NEXT_PUBLIC_DEMO_ADMIN_EMAIL` / `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD`
(defaults `admin@vend3d.demo` / `DemoAdmin!2026`) seed the demo admin guard.

**Why:** the brief asks for a demo admin credential from an env var with no new
backend; in a browser-only app any guard is a UI prompt, not security. The
prefix makes that honesty explicit.

**Alternative rejected:** a server-only admin var (unreachable from the
existing client guard without changing the approved UI).


### D-101 - SVG editor uses Konva, opentype.js and bundled OFL fonts

**What:** added `konva@^10`, `react-konva@19.0.10` (the last 19.x line whose peer range accepts the repo's pinned React 19.1 — 19.3.x requires React ^19.3), `opentype.js@1.3.4` and `@types/opentype.js`, plus five static OFL TTF files and their licences in `public/fonts/editor/`. The editor canvas is loaded through `next/dynamic({ ssr: false })`, so Konva never enters the storefront's initial JS and stays out of the 250 KB budget.

**Why:** the brief requires a real canvas engine (Fabric or Konva), not a hand-rolled one, and React 19 + declarative state fits react-konva directly. Text must be converted to paths on export for identical rendering everywhere, which needs font outlines; fetching Google Fonts at runtime would make export network-dependent, so the curated fonts are vendored with their OFL licences.

**Alternatives rejected:** Fabric.js (framework-agnostic imperative API, heavier to keep in sync with a versioned JSON model); upgrading React to 19.3 (would touch every screen and violate "only changes needed for this feature"); runtime Google Fonts fetch (offline/flare breaks export); `--legacy-peer-deps` install (AGENTS.md §4 forbids papering over dependency conflicts).

### D-102 - Editor output enters the existing single-decal pipeline unchanged

**What:** "Apply" sanitises the exported SVG, wraps it in a `File` named `<slug>-<name>.svg`, and calls the studio's existing `handleFile` — the same `setDecalAsset` + `configuration.decal` + `FileReader` → `rememberDecalAsset` path an uploaded file uses. No new config fields, no `CONFIGURATION_VERSION` bump, no second decal renderer. Live preview reuses the same asset registry (without persistence churn) after the first explicit Apply.

**Why:** the brief's hard rule is one decal pipeline. The shipped config has one nullable `decal` slot per product (`configuration.ts:41-51`), so "multiple decals per product" is provided as multiple saved designs in localStorage plus per-zone placement (shirt chest/back), not by inventing a `decals[]` array that would invalidate cart merge keys, order snapshots and the Prisma schema.

**Alternatives rejected:** a second `Decal` component or texture path (drift from uploads); a v2 `DesignConfig` with `decals[]` (breaks cart/order regression tests and the server schema seam for no shopper-visible gain); bypassing `isDecalAccepted` (would let unsafe files in).

### D-103 - Text is outlined from vendored fonts; missing font degrades gracefully

**What:** `documentToSvg` converts every text node to one or more `<path>` elements using `opentype.js` and the curated Poppins / Anton / Courier Prime files. Fonts are prefetched when the editor opens and cached per (family, weight). If a font cannot be fetched or parsed, export emits a system-font `<text>` and reports `fontsMissing` so the UI warns once instead of silently diverging.

**Why:** receipt, cart and 3D texture must render text identically on every device; a system-font fallback is the graceful degradation required for unavailable features.

**Alternatives rejected:** rasterising text into an embedded PNG (fidelity but not real paths, and it cannot be searched or edited on re-export); requiring a network font at export (offline failure).

### D-106 - Demo admin email is actually read from its env var

**What:** `DEMO_ADMIN_ACCOUNT.email` now comes from `NEXT_PUBLIC_DEMO_ADMIN_EMAIL` (trimmed, with the documented `admin@vend3d.demo` fallback), matching the password half that already came from `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD`. The e2e demo sign-in walk reads both vars with the same defaults, and Playwright loads `.env.local` so the spec runner and dev server agree.

**Why:** `src/env.ts` and `.env.example` declared the email var from the start (D-100), but `src/lib/auth/accounts.ts` hardcoded it, so changing it in `.env.local` silently did nothing. Wiring the declared var instead of inventing a new one keeps the documented contract honest; the fallback preserves every existing default, local account and test fixture.

**Alternatives rejected:** hardcoding a different address in source (ignores the declared env var and breaks the documented default); changing the default itself (would invalidate the `.demo` domain choice, fixtures and docs); a server-only admin credential (no server seam exists yet, and D-100 already settled this as public on purpose).

### D-107 - Admin catalog edits publish to the live storefront seam

**What:** admin product writes dispatch `vend3d:catalog-changed`; a new `catalog-store` merges the zod-validated `vend3d-admin-products` records over the static catalog and is read by `/shop`, the home grid, `/studio`, `/products/[id]`, the cart suggestions and the repository's `products` seam. Only `active` rows reach shoppers. Archived/draft rows disappear immediately; edits and uploads show a storefront `Product` plus a studio `ProductConfig` built by the existing `toPreviewConfig` helper. The shell-wide "Demo data from this browser" banner was removed.

**Why:** the U5 seam was documented as storefront-inert until Phase 4, but a demo admin that creates a product and sees nothing change on the site is a broken demo. A single reactive mirror keeps one source of truth without adding a server, and unchanged seed rows still use their shipped config/image/rating so existing screens and tests are unaffected.

**Alternatives rejected:** making `listProducts()` reach into admin storage directly (would invert the seam's dependency direction and make the admin service's own `readCatalog` recursive); patching each screen with a local reload (misses cross-tab edits and duplicates the merge logic); a hard page reload after save (the behaviour being fixed).

### D-108 - Phase 3 server auth wired, verification left to the human

**What:** Supabase Auth now backs the `AuthService` contract through a settable service (mock stays the unit-test default). Cookie sessions are created by `@supabase/ssr`, refreshed in `middleware.ts`, and verified server-side; `/cart`, `/checkout`, `/orders`, `/designs` and `/admin` redirect to `/login?next=`. `/admin/*` additionally reads the caller's `Profile.role` with their own session under RLS and bounces non-admins to `/forbidden`. First sign-in/sign-up upserts a `Profile` through a service-role server action that starts with `requireUser()`. Sign-up with no session (email confirmation on) reports success without caching a signed-in user.

**Why:** ownership and the admin gate must be server-verified before any user-owned data moves to Postgres. The edge middleware deliberately uses only the anon key + RLS; the service key stays in server actions.

**Alternatives rejected:** storing a role in a client cookie (untrusted); reading `Profile` with the service key inside middleware (no service key at the edge, and it would bypass RLS); switching every unit test to live Supabase (the human asked for read-only, mocked tests and manual verification).

**Status:** code-complete; not marked done in `plan.md` — the round-trip needs a real sign-up/sign-in and an admin `Profile.role`, which the human will verify manually.

### D-109 - Phase 4 catalog read comes from Postgres, tagged for revalidation

**What:** `listServerProducts()` reads active `Product` rows through a cached, `products`-tagged Prisma query. The catalog store merges those rows into the existing live catalog by slug; browser-local admin records still win per slug, so the local admin demo keeps working while the storefront's base catalog is now database-backed. The server action is imported dynamically so unit tests without `DATABASE_URL` fall back to the local seam.

**Why:** first step of the approved swap path — public reads have no ownership concerns, so they can move before authenticated cart/design/order writes. Keeping the same `LiveCatalog` shape means no screen changed.

**Alternatives rejected:** replacing the store with a Prisma-only source (would break the still-local admin write flow and its live preview); static import of the server action into the store (Prisma constructor throws in jsdom tests).

### D-110 - Phase 7 designs persist to Postgres with ownership and Storage thumbnails

**What:** server actions list/save/rename/duplicate/delete designs for the verified session user. Every action calls `requireUser()` and scopes writes by `userId`; configs are zod-validated with `configurationSchema`. Thumbnails are uploaded to the private `thumbnails/{userId}/{designId}.png` path with a server-only service-role client and served via a public URL. The zustand mirror keeps optimistic local writes, swaps temp ids for DB ids when the server replies, and pulls server rows on sign-in while preserving unsynced local drafts.

**Why:** designs are the first user-owned table and have a clean 1:1 fit with the existing `Design` model, so ownership can be enforced before tackling the cart/order mapping gaps.

**Alternatives rejected:** storing data-URL thumbnails in Postgres (no size guard at the column level and it duplicates Storage); asking the browser to upload with the service key (forbidden); hard-replacing local designs on pull (would erase drafts saved while signed out).

### D-111 - Phases 8–9 cart and orders mirrored to Postgres

**What:** `syncCartServer`/`getCartServer` replace the signed-in cart in one transaction; because `CartItem` has no config column, each line's validated config is stored in a `Design` row and linked by `designId`. `placeOrderServer` is idempotent on `checkoutKey`, reads the cart from the DB, recomputes every unit price from `Product.basePriceCents`, writes `Order`/`OrderItem` in one transaction, clears the cart, and returns the same `OrderRecord` shape the UI already renders. Store actions mirror local mutations and replace temp ids/server records on reply; pulls run on sign-in.

**Why:** the UI keeps optimistic local behaviour while Postgres becomes the durable source across devices. Card number/expiry/CVC are never part of the server schema — only brand + last4.

**Alternatives rejected:** incremental line actions with client-generated ids (unique-constraint and out-of-order write problems in a demo); trusting the client's subtotal (price tampering); storing configs directly on `CartItem` (requires a migration the approved schema deliberately omits).

### D-112 - Phase 10 admin writes and Phase 12 baseline headers

**What:** admin create/update/status actions run under `requireAdmin()`, write validated records to `Product`, upload GLB/card assets to Storage, and `revalidateTag('products')` so the cached storefront read updates without redeploy. The local admin service mirrors writes to those actions. A baseline CSP plus `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` is applied to every route, allowing Supabase Storage/Auth origins and the blob/data URLs the 3D stage needs.

**Why:** completes the server-side admin loop opened in D-107/D-109 and closes the simplest phase-12 security gaps without changing the approved UI.

**Alternatives rejected:** client-side storage uploads with a public key (would expose write access); a strict nonce-based CSP (requires build/runtime plumbing beyond this MVP and risks breaking the canvas).

### D-113 - Postgres rate-limit RPC and SQA scaffolding

**What:** applied `public.check_rate_limit(key, max, window_seconds)` as a `SECURITY DEFINER` function with a pinned `search_path`, granted only to `service_role`. Server actions call it for design saves (30/min/user), checkout (10/min/user) and admin mutations (60/min/user); limiter outages fail open so the UI stays usable. Live smoke test returned true then false at max=1, and the test row was deleted. Added CI workflow and SQA/known-limitations docs that record the remaining gaps honestly.

**Why:** closes the core of Phase 12 without Redis. Login remains governed by Supabase Auth's own endpoint limits because browser sign-in never reaches a project server action.

**Alternatives rejected:** in-memory counters (per-instance, unreliable); Redis (explicitly out of MVP scope); failing closed on limiter errors (a DB blip would lock every shopper out).

### D-114 - Admin product list reads Postgres truth

**What:** `ProductsScreen` now loads the browser-local list first for instant paint, then pulls `listAdminProductsServer()` and replaces DB-backed rows while keeping local-only drafts. This closes the loop opened by D-112: admin writes reach Postgres and the admin list reflects them without relying on the local mirror alone.

**Why:** the admin back office is a server-backed surface; reading only localStorage would hide writes made from another browser or by a teammate.

**Alternatives rejected:** blocking the first paint on the server pull (slower, no graceful offline fallback); deleting local drafts on pull (would erase work saved while signed out).

### D-115 - Safe dependency advisories fixed; majors deferred

**What:** ran `npm audit fix` and pinned Next to 15.5.29. This removed all critical advisories and the non-major highs; lint, typecheck, 358 unit tests and the production build remain green. Six high advisories remain, all requiring major upgrades (Next 16, Prisma 7).

**Why:** the critical Next.js image/server-action advisories were patched within the same major line, which is low risk. Prisma 7 and Next 16 change APIs and could invalidate the schema/client and the middleware/SSR wiring, so they need a dedicated reviewed pass rather than a silent upgrade.

**Alternatives rejected:** `npm audit fix --force` (would install breaking majors unattended); ignoring the audit entirely (leaves known critical RCE exposure).

### D-116 - Storefront catalog seam no longer imports admin schemas

**What:** `catalog-live.ts` now parses stored admin records with a small local guard and builds studio configs itself, instead of importing `admin/product-schema` (zod) and `admin/catalog-ops`. Product identity, archived filtering and config behaviour are unchanged; tests still pass.

**Why:** those admin-only modules were pulled into the shared storefront graph, inflating `/` to 306 KB. Removing them brought `/` to 278 KB and `/shop` to 235 KB without changing the UI.

**Alternatives rejected:** moving the whole catalog store behind a dynamic boundary (would delay first paint and complicate every screen); dropping admin-created studio configs (would break the live preview shipped in D-107).

### D-117 - Cleanup function, k6 smoke script, store coverage

**What:** applied `public.cleanup_rate_limit_entries(interval)` (smoke-tested, 0 rows removed) and added a reviewed pg_cron/Storage template in `prisma/sql/cron.sql` that is intentionally not applied. Added `tests/k6/smoke.js` (50 VUs / 1 min) and docs for running it. Added designs-store unit tests, raising that store to 95% lines and total coverage to 65.22% statements / 66.78% lines.

**Why:** closes the documented orphan-cleanup and load-test gaps without auto-applying destructive Storage SQL or requiring a new Supabase project.

**Alternatives rejected:** applying the Storage sweep template automatically (could delete referenced assets if URL patterns drift); forcing coverage to 70% with low-value mock tests (would inflate numbers without proving behaviour).

### D-118 - Coverage exit criterion met with behavioural tests

**What:** added configurator-store, line-summary, SVG import and font tests to the earlier catalog-query/design-export/designs-store suites. Final coverage: 70.10% statements and 71.66% lines across 384 tests, meeting the ≥70% SQA exit criterion. Recorded in `docs/sqa/coverage-report.md`.

**Why:** these suites exercise real state transitions and fallback behaviour (undo/redo, finish labels, sanitised SVG embedding, failed font fetch) rather than padding numbers.

**Alternatives rejected:** lowering the coverage threshold; adding trivial getter tests with no behavioural assertion.

### D-104 - Printable area, clipping and texture quality

**What:** canvas dimensions come from each product's `DecalZone.maxSize` ratio (`sizeForZone`), with a dashed safe-zone guide at a 6% inset. Export always wraps content in `clip-path="url(#print-safe)"` and `printWarnings()` warns for out-of-bounds artwork and low-resolution imported images. Texture SVG is 2048×2048 with `preserveAspectRatio="xMidYMid meet"` (power-of-two, transparent letterbox, no stretched artwork); the existing `THREE.TextureLoader`/`DecalGeometry` path already sets sRGB colour space, transparency and disposal, so it is left untouched.

**Why:** meets the 2048px power-of-two and no-stretch rules without changing the projection maths that already handles curved surfaces and mirroring for uploaded art.

**Alternatives rejected:** a second NPOT texture path with custom mirroring (regression risk on bottle/mug/cap); silently clipping without a warning (shopper would not know artwork was cut).

### D-105 - Drafts, quota errors and session expiry

**What:** `vend3d-svg-editor:drafts` indexes a draft per slug; each draft/saved design is a versioned document validated by zod on read. Autosave is debounced 700 ms; quota failures surface as an inline message and never discard the open document. Editor actions go through `useAuthAction`, so a logged-out shopper signs in and the pending action resumes; mid-edit session loss keeps the draft and the editor open.

**Why:** matches the static/localStorage seam (D-098) and the upload gate (D-051) without adding a backend.

### D-119 - Backend sync review fixes (confirmation id, postal code, cart designs, bottle category)

**What:** four defects found by reading the store/action seams, not in a browser:

1. `OrderRecord` gained an optional `localId`. Checkout pushes `/order/<browser id>` before the DB reply; the store now keeps that browser id as a lookup alias when it swaps in the server record, and carries aliases across `hydrateFromServer()` by `checkoutKey`. `findOrder()` matches both ids and `OrderScreen` now goes through that lookup instead of an inline `orders.find()`.
2. `placeOrderServerSchema` moved to `src/lib/checkout/schemas.ts` and accepts a blank or missing `postalCode` (default `""`, max 12), matching the form's "(optional)" label. An empty postal code previously made zod reject the whole payload, so the order was never written while the UI still showed success.
3. `syncCartServer` resolves products and existing `Cart · …` designs before writing and reuses one row per (product, config) via the pure `matchCartDesigns()` helper. A repeated full-cart sync no longer adds fresh designs to the library; a reused row keeps its uploaded thumbnail.
4. `dbCategoryFor()` preserves a stored `BOTTLE`/`MUG` subtype when an admin saves the form's single `Drinkware` category. Editing the insulated bottle no longer rewrites its DB category to `MUG`.

**Why:** each is a correctness bug in the server-backed seams shipped in D-108–D-114. They are fixed in the pure/store layers so the approved screens stay untouched and the behaviour is unit-testable (15 new assertions).

**Alternatives rejected:** awaiting the DB reply before navigating to the server id (changes the checkout flow and breaks offline success); making the form require a postal code (contradicts the shipped, approved "(optional)" field); deleting unmatched cart designs on every sync (could remove a row an order still references); adding a "Bottle" admin category (changes the approved form and storefront filter vocabulary).

### D-120 - Follow-up fixes: cart support rows, active products, explicit Bottle category

**What:** supersedes two "alternatives rejected" notes in D-119 after the human asked for the remaining three issues to be fixed:

1. `listDesignsServer()` hides rows named `Cart · …`, and `syncCartServer()` deletes its unmatched support designs after placing the new cart lines. Removing a cart line (or clearing the cart) now removes its internal design row on the next sync, and the library never shows those rows in the meantime.
2. `priceOrderLines()` (pure, in `src/lib/checkout/order.ts`) prices only lines whose `Product.active` is true and whose stored config parses; archived products are excluded, counted, and surfaced as an inline notice on `/order/[id]`. If every line is unavailable the checkout returns an actionable error instead of placing an empty order.
3. The admin category select gained an explicit **Bottle** option. It maps to DB `BOTTLE` (so a newly created bottle is no longer saved as `MUG`), while `storefrontCategory()` maps it back to `Drinkware` for the approved three-tab shop vocabulary. Existing `BOTTLE` rows now load into the form as `Bottle`; `dbCategoryFor("Drinkware", existing)` still preserves the stored subtype for older records.

**Why:** D-119's re-use fix stopped duplicate designs but left orphaned support rows visible; the order transaction priced soft-deleted products; and the create path had no way to express the DB's BOTTLE enum. Each is fixed at the seam with pure helpers so screens stay unchanged apart from the one new select option and the confirmation notice.

**Alternatives rejected:** relying on library filtering alone (rows would still accumulate in Postgres); rejecting an order containing one archived line (plan.md Phase 9 says available items should still be ordered and the shopper told); inferring BOTTLE from a name/slug keyword (fragile for "Vacuum Flask"-style products); a new Prisma column or migration to flag support rows (schema change for a demo-only internal detail).

### D-121 - Bugs found by running the live checkout against Supabase

**What:** a real sign-up → add-to-cart → blank-postal-code checkout exposed three failures that the offline suites could not:

1. `listServerProducts()` called `.toISOString()` on `unstable_cache` values; the cache serialises `Date` to `string`, so every cached catalog read threw. Now `new Date(row.createdAt).toISOString()`.
2. `syncCartServer()` uploaded a multi-megabyte stage thumbnail *inside* the Prisma interactive transaction, exceeding its 5s limit (P2028) and leaving the DB cart empty. Uploads now happen before the transaction with a deterministic SHA-256 key derived from the configuration, so repeated syncs reuse the same Storage object; only DB statements stay in the transaction.
3. `placeOrderServer()`'s nested order/order-item writes plus cart clear also exceeded 5s over the pooled connection, so the UI navigated to `/order/<id>` while no row existed. Both transactions now pass `{ maxWait: 10_000, timeout: 30_000 }`.
4. `orderTotals()` imported `selectSubtotalCents` from the `"use client"` cart store, so every server rebuild of an order (`listOrdersServer`, `getOrderServer`) threw a client-boundary error. Subtotal is now reduced inline in the pure lib function.
5. `toRecord()` used `OrderItem.productId` (a UUID) as the product slug, so order history requested `/products/<uuid>.png` and got an invalid image. It now resolves the current product slug from Postgres, falling back to the id only after deletion.

**Why:** these are silent data-loss bugs — the UI reports success while Postgres has no cart/order. A live blank-postal-code order was then written (`shippingPostalCode = ""`, status `PAID`, one `OrderItem`), and `/order/<browser id>` still rendered after a refresh.

**Alternatives rejected:** raising the cart transaction timeout while keeping the upload inside it (holds a DB transaction open across a network call); typing cached dates as strings everywhere (the Prisma type is still `Date` on a cold read); removing the transaction (partial orders/carts); direct SQL inserts to fake the order (would not exercise the two app fixes).

### D-122 - Shared auth stage: one morphing object, camera fit, single-screen layout

**What:** replaced the `AuthCube` primitive with one morphing object in `src/components/auth/auth-morph.tsx`, and extracted `AuthScreen` as the single layout for `/login` + `/signup`.

1. **One topology, three targets.** A welded `IcosahedronGeometry(1, 3)` (642 vertices / 1280 faces) is deformed into a rounded cube (L8 ball), an organic blob (smooth sine displacement of the unit direction), and a cube for the solid state. All three targets are position arrays of the same length, so the CPU lerp can never pop or tear. Detail 3 is the smallest density that still reads as a lattice at the panel's ~550px width.
2. **Materials crossfade, not swap.** Lime wireframe and solid lime live on the same geometry; a timeline drives both opacities and the logo's. The Y is a `ShapeGeometry` at `z = 1.045` (no texture, so nothing stretches or z-fights) and only fades in once the mesh is >70% solid.
3. **Timeline in `src/lib/auth/stage-timeline.ts`.** 4s per state (1s eased morph, 3s hold), 12s loop, one shared clock for geometry and headline, so the highlighted line cannot disagree with the shape. Unit-tested without WebGL.
4. **Camera fit in `src/lib/auth/stage-fit.ts`.** Distance is derived from the largest bounding sphere across all three targets (rotation-invariant), the panel aspect, and a 7%-per-side margin. Recomputed from R3F's size on every resize, so the object keeps its breathing room at any panel shape.
5. **Single-viewport layout.** `AuthScreen` sizes the page to `100dvh - var(--site-header-height)` with `clamp()` paddings/gaps/type tied to `vh`; sign-up pairs name + email; below 900px the stage hides and the form is the only column. The footer is not rendered on `/login` or `/signup` (it was the only thing making the document taller than the viewport). `/forgot-password` and `/auth/check-email` still use `AuthStage` and were moved to the same 900px breakpoint so the shared stage cannot appear above a one-column grid.
6. **Frame control.** `ProductViewer3D` gained an optional `frameloop` prop; the stage uses `demand` under reduced motion and `never` when the tab or panel is off-screen (IntersectionObserver + `visibilitychange`), with all geometries/materials disposed on unmount.

**Why:** the brief asks for a three-state morph synchronized with the headline, fit to the panel, and a login/signup pair that fits one desktop viewport; a single shared component is the only way the two pages cannot drift.

**Alternatives rejected:** separate morph components per page (drift); morph targets with different vertex counts (popping/tearing); a vertex shader morph (harder to test, no benefit at 642 vertices); `transform: scale()` to force the fit (blurs type and breaks 44px targets); hiding overflow on the page to mask a too-tall layout (hides the problem instead of fixing it); keeping the footer and letting the page scroll (violates the single-screen requirement).

### D-123 - Orders read from Postgres everywhere (admin, account, confirmation)

**What:** fixed the split where checkout wrote orders to `public.Order` but both surfaces read the browser mirror:

1. **Admin orders/dashboard are DB-backed.** `src/server/actions/admin-orders.ts` adds `requireAdmin()`-guarded `listAdminOrdersServer`, `getAdminOrderServer`, `getAdminOverviewDataServer`, `setAdminOrderStatusServer` and `addAdminOrderNoteServer`. The screens now consume `serverAdminOrdersService` / `serverAdminService`; the old localStorage factories stay only as unit-test seams. Status changes append to the `Order.statusHistory` JSON column and notes to `Order.notes`; cancelling also sets the coarse `Order.status = CANCELLED`.
2. **The record mapper respects stored history.** `src/server/order-records.ts` replaces the duplicated `toRecord()`: fulfilment status is the last valid `statusHistory` event (falling back to the payment enum), notes are normalized, and the product slug comes from the design snapshot instead of a live product lookup (so thumbnails survive deleted products).
3. **Customer surfaces pull the server.** `/orders` rehydrates the local mirror then calls `hydrateFromServer()`; `/account` does the same before rendering its Orders tab. `/order/[id]` is now a server-rendered DB read (`getOrderServer`) passed to the client as `initialOrder`, so a bookmarked link works in a fresh browser.
4. `listOrdersServer()` returns `null` without a session (instead of `[]`), so an anonymous/local-only visitor is never treated as someone whose account has zero orders.

**Why:** the DB already held every placed order (two `PAID` rows with valid snapshots), yet admin and the customer account showed none because they only read `vend3d-orders` from localStorage. The confirmation mapper also ignored `statusHistory`, so any admin status change could never round-trip.

**Alternatives rejected:** keeping the admin on localStorage and syncing it into the DB (two sources of truth); a new fulfilment enum/migration (the shipped record's history already models the demo states); client-side fetching on `/order/[id]` (a "not found" flash and a second render path); treating a missing session as an empty history (would wipe the local mirror).

### D-124 - Production deployment hardening (Vercel / Netlify / CI)

**What:** guarded the two build-time `new URL(...)` parses that D-011 missed —
the CSP host in `next.config.ts` and `metadataBase` in `src/app/layout.tsx` —
so a malformed `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_APP_URL` can no longer
fail `next build` with a bare `TypeError`; both warn with the value's character
count only and fall back (`*.supabase.co` / localhost). Hardened
`.github/workflows/ci.yml` with least-privilege `contents: read`, run
concurrency and a 30-minute job timeout, and added explicit deployment steps
(Vercel env injection, seed, admin role, redirect URLs, rollback) plus the
Netlify runtime requirement and the CI contract to `README.md`. Ran the
non-breaking `npm audit fix`: `undici` 8.11.2→8.14.1 and `ws` 7.5.13→7.5.15
(dev-only transitive), taking advisories from 12 (7 high) to 10 (5 high).
Verified lint, typecheck, all 430 unit tests, a normal build and a build with
`.env.local` temporarily removed (the CI shape) all pass.

**Why:** the app compiles cleanly from a clean clone already; these are the
remaining platform-level failure modes. `next.config.ts` and `layout.tsx` are
evaluated during `next build`, so one typo in a Vercel dashboard turns into an
unhelpful build crash. Documenting the env/boot split stops the common
"build passed but every route 500s" surprise, and keeping CI secret-free keeps
pull requests from depending on production Supabase.

**Alternatives rejected:** adding `format:check` to CI (the repo is CRLF on this
machine while Prettier defaults to `lf`, so 329 files fail for line endings,
not code — reformatting them is noise, not hardening); adding `vercel.json`
with a `maxDuration` override or `@netlify/plugin-nextjs` as a dependency
(both platforms auto-detect/configure these, so it would be config for config's
sake and a new dependency to justify); `npm audit fix --force` (would install
Next 16 / Prisma 7 / gltf-transform 3 breaking majors, which D-115 deferred);
making middleware degrade when env vars are absent (would silently disable
route protection — fail closed is correct at the edge).

### D-125 - Prisma prepared statements fail on the Supabase transaction pooler

**What:** `runtimeDatabaseUrl()` in `src/lib/db-url.ts` appends `pgbouncer=true` to `DATABASE_URL` when it targets port 6543, before the URL reaches `new PrismaClient()` in `src/server/db.ts`. Direct/session URLs (5432) and malformed strings pass through untouched, and no value is ever logged. Covered by `tests/unit/db-url.test.ts`; `.env.example` and the README now state the pooled-URL contract.

**Why:** the admin dashboard and `/admin/orders` were persistently returning 500s with `PrismaClientUnknownRequestError ... PostgresError { code: "26000", message: "prepared statement \"s5\" / \"s18\" does not exist" }` from `requireUser()` (`profile.findUnique`) and `toOrderRecord()` (`orderItem.findMany`). Supabase's transaction pooler on port 6543 (Supavisor/PgBouncer) does not support named prepared statements, so Prisma reuses a statement name that no longer exists on the next pooled server connection. Supabase's Prisma troubleshooting guide prescribes `pgbouncer=true`, which disables them. Fixing it at the single client-construction point also applies on Vercel without editing a dashboard secret.

**Verification limit:** the rewrite was confirmed to emit `pgbouncer=true`; a live query from this machine still returns P1001 (the network limitation documented in D-099), so end-to-end confirmation must come from the app's own environment.

**Alternatives rejected:** asking the human to edit `.env.local` and every Vercel env var (one missed value reintroduces the bug, and the secret cannot be inspected here); `statement_cache_size=0` (a driver flag Prisma does not read); catching code 26000 in `requireAdmin` and retrying (the next query fails again, and it could turn an authz failure into a false pass); switching `DATABASE_URL` to direct 5432 (IPv6-only from this machine and wrong for serverless).

### D-126 - Hero loading state is a CSS scan over the LCP poster

**What:** `home/hero-loading.tsx` overlays the hero poster with a rotating lime orbit arc, a diagonal light sweep and a "Preparing 3D preview" frosted pill while the lazy `HeroModel` chunk and GLB resolve; it fades on the same clock as the poster once `onLoaded` fires. The keyframes live under `.home-lux` in `globals.css` with a reduced-motion branch. No dependency and no three.js import were added.

**Why:** the browser check showed the poster sitting static for the whole chunk-load window (several seconds on a cold dev compile), which reads as a broken image rather than a 3D preview starting up. Because `HeroModel` is a `ssr: false` dynamic chunk, any three.js-based placeholder would arrive no earlier than the model itself; a CSS-only layer paints with the server HTML. The poster is kept as the LCP image and the existing crossfade is unchanged.

**Alternatives rejected:** reusing the auth stage's procedural morph mesh as the hero placeholder (it lives in the same three chunk, so it cannot cover the wait it is meant to fill); replacing the poster with a wireframe/SVG shirt illustration (loses the real product image and the LCP paint); adding a loading spinner library (new dependency for three CSS keyframes); preloading the hashed dynamic chunk via a manual `<link rel="modulepreload">` (build-hash coupling, and it only shortens the gap it does not make the wait legible).

### D-127 - Hero loading state becomes an inline SVG shirt outline (supersedes D-126)

**What:** `home/shirt-loader.tsx` replaces the scan overlay with a self-drawing acid-lime shirt silhouette: one inline SVG path with `pathLength={1}`, a clipped sheen band and a "Preparing 3D preview" pill. The poster PNG is no longer the loading visual — it is retained only as the failure fallback. `HeroModel` now reports failures through `onFailed` (error boundary plus a WebGL-unavailable notice) so the loader cannot hang forever when the chunk, GLB or WebGL is missing.

**Why:** the owner asked for a ~1 KB, request-free, CSS-only placeholder that previews the shape being loaded rather than a lit-up photograph. The outline fills the same square slot, fades out on the same clock as the canvas fades in, and honours reduced motion. Keeping the poster as a fallback avoids trading a dead still for a permanent spinner when 3D is unavailable.

**Alternatives rejected:** the CSS scan-over-poster from D-126 (still shows a static photo as the main loading visual); a three.js placeholder (arrives with the chunk it is meant to cover); dropping the poster entirely (no product image when WebGL is unavailable). D-126's reasoning about not pulling three.js into the shared bundle still stands.

### D-128 - CI and the repo require Node 24, not the pinned Node 20

**What:** `.github/workflows/ci.yml` moves to `actions/checkout@v7`, `actions/setup-node@v7` and `node-version: 24`; `package.json` engines and plan.md §1 now state Node 24.15+. The GitHub annotation about v4 actions targeting Node 20 was a warning, not the failure.

**Why:** the failing step was `npm run test`: all 57 Vitest forks died at import with `TypeError: Cannot read properties of undefined (reading 'bind')` from `undici/lib/interceptor/decompress.js`. jsdom 30.1.2 (pinned in the stack) depends on undici 8.14.1, whose engines require Node >=22.19 and whose code calls `zlib.createZstdDecompress`, absent on the Node 20 that CI pinned. Local Node 24.15.0 passes all 437 tests. Moving to Node 24 also removes the runner's Node 20 action-runtime deprecation warning.

**Alternatives rejected:** downgrading jsdom to a Node-20-compatible release (would rewrite the test environment for a stack already running on Node 24 locally); patching/skipping the undici interceptor (hides a hard engine mismatch); keeping Node 20 and only bumping the actions (would fix the warning but leave every test worker crashing).

### D-129 - Graceful offline handling replaces the reload-only error panel

**What:** `src/components/system/offline-notice.tsx` is now a slim, non-blocking banner (bottom-centre on mobile, top on desktop) instead of a full `ErrorState` that called `window.location.reload()`. It uses the existing `lux` tokens — neutral surfaces and the warm `--brass` accent (amber, not the destructive red) — with a scoped 220ms slide/fade disabled under `prefers-reduced-motion`. Retry calls a new uncached `/api/health` probe with a 5s abort timeout (`src/lib/offline/connectivity.ts`); only a real 2xx flips the shared `useOfflineStore` back to online. `online`/`offline` events trigger verification with 2s/5s/10s→30s backoff (`src/lib/offline/backoff.ts`). On recovery it refetches the catalog, revalidates cart prices/soft-deleted products (`src/lib/offline/revalidation.ts`), flushes the cart queue, then shows a ~2s green "Back online" message (followed by a cart-change notice when prices/stock moved). A failed manual retry shows "Still offline" and keeps the banner. Cart mutations made offline leave a `vend3d-cart-sync-pending` marker and are pushed on reconnect; checkout/payment/order buttons are disabled offline with "Reconnect to place your order", and `handlePlaceOrder` refuses a disconnected attempt. The banner carries `role="status"`/`aria-live="polite"` and a native, focusable button.

**Why:** the old notice could not recover without destroying in-progress work and relied on `navigator.onLine` alone, which reports an interface, not server reachability. The change is presentation- and seam-local: layout.tsx is untouched, no new dependency was added, and no other screen's markup or theme changed. Cart, designs and configurator state were already persisted in localStorage through their existing zustand stores; there is no wishlist feature in this MVP, so there is no wishlist state to persist.

**Alternatives rejected:** a service worker with background sync (heavy, caches the app shell and changes loading UX); React Query (new dependency for a codebase with no query layer); `navigator.onLine`-only detection (false positives behind a captive portal); reloading on retry (loses unsaved customization); blocking the whole page with a modal/overlay (the brief requires the page stay interactive); red/destructive styling and a full-width bar (would change the approved theme/layout).

### D-130 - The connection popup is event-driven, not load-time state

**What:** `useOfflineStore` always starts `online`; the banner no longer seeds itself from `navigator.onLine` at mount. It opens only on a mid-session `offline` window event and closes after a verified recovery. The popup now uses the existing `framer-motion` dependency (`AnimatePresence` + `motion.div`) for a scale/translate/fade pop-in and pop-out, with `useReducedMotion` collapsing it to a plain fade; the CSS keyframes from D-129 were removed. Offline and Checking share one motion key so the label swaps in place instead of stacking two popups. The health probe falls back to `HEAD /` when `/api/health` returns 404, so an older deploy without the route can still recover.

**Why:** a fresh load with healthy internet showed the banner because the browser reported a stale/false `navigator.onLine`, leaving the popup stuck on the page. The requirement is a transient notification of a connection lost *during* the session, not a permanent status strip.

**Alternatives rejected:** keeping `navigator.onLine` as the initial value (causes the stuck banner); polling on mount to "confirm" offline before showing (adds a request to every healthy page load); a CSS-only exit animation with manual mount timers (two popups overlap during state changes); adding a toast library (sonner is already present but its default theme would change the approved look).

### D-131 · Shared storefront interaction and contrast

Use the browser's native scrolling with explicit smooth anchor jumps and reduced-motion support. The previous global Lenis instance intercepted nested panels and added work on every route. Defer the sign-in form until the dialog opens. Use shared focus, input-border and readable secondary text tokens across both palettes. Keep the existing font families and brand accent.

### D-132 · Product-first storefront

Use visible customization links and full touch targets instead of hover-only actions. Replace unsupported metrics with product tasks and identify illustrative reviews. Keep keyboard-operated color and rotation buttons alongside pointer orbit. The hero times out to a product photo when the model cannot load.

The production build reported 278 kB on home and 235 kB on Shop at baseline. Rendering the banner link directly instead of crossing the Radix barrel from a Server Component brought the revised page totals to 199 kB and 229 kB, respectively. Keep the shared button where its behavior is required.

### D-133 · Studio and editor interaction

Reserve 40svh, clamped to 240–420px, for the narrow stage and its skeleton. Float history separately, expose camera presets and put actual color swatches first. The sample and hex use the same color, replacing the fabricated PMS number with measured hue. Scope editor keys to a focusable canvas and delegate tab navigation to the existing tabs primitive.

### D-134 · Compact checkout with one summary component

Reuse the same order lines and cents totals inside a small-screen dialog and the sticky desktop summary. Keep one working demo method and natural scrolling. Use the current catalog for repeat orders and clearly label unavailable designs so historical prices and archived products do not silently enter a new cart.

### D-135 · Demo disclosures and account controls

The approved UI plan supersedes the placeholder copy and simulated submit confirmations in the original info and legal templates. Publish verifiable demo behavior and keep unresolved terms in known limitations. Replace inactive forms and social destinations with support and policy links. Keep the account preview temporary and name the local reset explicitly. Recovery previews no longer put the submitted address in the URL. Preserve server authorization and test guest redirects independently of mock sign-in fixtures.

### D-136 · Follow-up UI verification

Use reduced-motion Playwright captures plus layout assertions for public screens. Avoid checking machine-dependent screenshots into source or using live customer records for testing. Track unverified integration requirements independently of local checks.

### D-137 · Confirm checkout on the server

Replace optimistic placement and the simulated delay with a server result. Refuse partial archived orders and stale prices before writing. Preserve the reviewed cart for retry instead of redirecting to an unconfirmed browser record. Older local order aliases remain readable.

### D-138 · Account persistence and guest previews

Reuse the local profile implementation with authenticated avatar storage and a public URL notice. Keep guest preview edits local until protected actions. Separate saved shipping details from orders using a bounded, versioned address book and owner-only server actions. The first address is the default. Require a deliberate autofill click to avoid replacing typed details. Migration is staged for a separate database rollout. Unavailable OAuth is hidden and email recovery remains a preview.

### D-139 · Confirm product administration

Local-first writes could show a published product after a server rejection. Confirm each mutation before updating the browser mirror and keep the isolated in-memory service for tests. Keep draft state and validated editor settings alongside existing zone IDs in product JSON so reopening a draft preserves its controls. The active flag still governs storefront visibility.

### D-140 · Separate public browser checks

A dedicated production server on loopback makes the public suite independent of the configured deployment URL. Use bundled products and dummy loopback services in CI. Keep authenticated flows separate until an isolated backend is available. Reusing a browser-local sign-in seed cannot verify a protected server action.

### D-141 · Immutable artwork identity

Keep the v1 transform schema compatible by adding an optional UUID. Rasterize sanitized artwork in the browser, validate bounded PNG headers server-side and upload through an authenticated same-origin endpoint so the server can check the file before storage. Use short-lived signed reads and revoke transient browser URLs. Filename matches cannot establish ownership for legacy drafts. Ask for reconnection instead. Keep private images when a design is removed because orders and duplicates can still reference them.

### D-142 · Server catalog precedence

A successful catalog response owns availability, published metadata and prices. Keep browser mirrors only as an offline fallback. Validate extended settings at the server boundary to avoid shipping the admin schema in the storefront. Preserve authored presets for identifier-only seed records.

### D-143 · Viewport allocation supersedes D-133

The former fixed mobile stage left about 165 px of preview at 375 × 667. Let the Studio and editor take the remaining viewport height. Put tools below the canvas in narrow portrait layouts and beside it in landscape. Keep each tool mounted to preserve edits. Hide the phone purchase bar while editing and restore it on Done or when the save form opens. This avoids covering the preview with floating purchase controls.

### D-144 · Responsive storefront and product selection

The Phase 35 design brief replaces the floating pill header with a single aligned row. Keep the logo, navigation destinations, cart and account actions. Use the shared text-button minimum heights and allow labels to wrap when space runs out. Scaling the page down would also shrink the touch targets.

Shop and the home collection share a two-column phone grid, four columns from 720 px and matching loading placeholders. The Studio chooser uses compact rows and an explicit starting color. A Shop swatch opens the selected color in Studio. Keep the original product photograph when no variant exists because tinting the whole image would also recolor the background.

### D-145 · Adjustable phone controls and static previews

Extend D-143 with an Expand or Shrink control in the portrait inspector and a side inspector on tablets from 760 px. Use discrete sizes to keep the operation accessible by keyboard and avoid competing with canvas drag gestures. With WebGL unavailable, put Reset beside the history controls and reserve the bottom of the preview for the warning. Camera tools apply only to an interactive model.

### D-146 · The studio as a painting and a shopping bag

The Phase 36 brief replaces the generic scroll shape with an easel and a brush. Use the existing scroll clock and SVG rulers for the painting. A settled view on smaller screens avoids pinning the section or loading a second WebGL scene. The sign-in and signup illustration uses the existing Three.js stage and timeline to unfold the Vend3D cube into a bag of art supplies. Procedural geometry keeps the shapes connected through the transition and needs no external asset download.

Make the shirt itself the color control. Retain keyboard selection, drag rotation and the Studio color query. Three transparent WebP renders of the credited shirt mesh give browsers without WebGL the same color choices without tinting the product photograph. Move the attribution to the footer Credits link. Keep checkout disclosures at the point of use and keep the centered Customize label specific to the homepage.

### D-147 · Separate laptop layout from scroll animation

Edge reproduced the stacked view with a fresh profile at 1264 × 639. The old 640 px height test and reduced-motion preference both selected the tablet layout. Keep side cards from 1024 px wide and fit their spacing to shorter laptop windows. Disable pinning below 520 px high or with reduced motion and keep the finished painting in place. This avoids requiring a browser cache reset or forcing animation on people who opted out.

The updated brief places the homepage Customize label at the bottom right, removes both moving hero strips and enlarges the existing account scene. Increase the canvas height and adjust its camera fit together to preserve margins through the three shapes. Keep the original form layout.

### D-148 · Separate header navigation from protected actions

The signed-out header icon links directly to `/login`. Keep the existing sign-in dialog for protected actions so a shopper can finish saving a design or uploading a file without leaving Studio. Signed-in shoppers still use the account menu.

Floating labels overlapped entered values in compact fields. Use native placeholders with associated screen-reader labels across the shared auth forms. Keep one password reveal control in Edge. The cart drawer and cart page now share an open-box illustration and a shop link, removing the catalog fetch and suggested photos from their empty states.

### D-149 · Original Blender models for the four Studio products

The owner requested new unbranded models under `src/assets/3D`. Keep the editable Blender scene there alongside the four original exports. This supersedes the source choice in D-060 and the source directory in D-072. Keep the hashed imports and public seed URLs so existing designs and catalog records use the same parts. The old source labels no longer apply.

Use the exported UVs, normals, vertex shading and modeled rims in place of the old runtime geometry repairs. Retain uncompressed GLBs under the 1.5 MiB upload limit for compatibility with both loaders. The optional meshopt pipeline produced copies of 209 KiB (tee), 57 KiB (mug), 108 KiB (cap) and 89 KiB (bottle).

A damped spring drives the tee's Drape shape key in the hero and Studio. This avoids a cloth solver dependency and keeps the chest steady. Hold the rest pose for reduced motion and for projected artwork, which uses static geometry.

### D-150 · Relaxed tee and garment motion

The owner requested a narrower second cut with visible follow-through during rotation. Keep the same catalog slug, product name, parts and configuration so saved designs and links still resolve. The new shirt is the default in Studio and the hero. Preserve the original as shirt-boxy.glb without adding a second shop entry.

This supersedes the single spring and persistent decal pause in D-149. Separate damped springs control torso twist, trailing hem, sleeve swing and fold movement. Blender morph normals preserve lighting as the cloth flexes. Quantizing the export keeps the four deformations under the upload budget without adding a decoder or a runtime cloth solver.

Project ink from the garment's rest pose in the shirt material. A separate rigid decal would slide during motion. Pause automatic motion in the Artwork panel, keep manual camera controls available, and respect reduced motion throughout.

### D-151 · Full-height hero and Studio

Size the hero to the viewport minus the shared header. Keep the content free to grow on short screens and at increased text sizes. Render the shop PNGs and hero posters from the same Blender models as Studio.

The Phase 39 brief supersedes the purchase bar in D-143. Put quantity, total, saving and cart actions after the editor. A header link reaches them without closing the current tool or adding another group to the narrow tool rail. Let scrolling over the model reach the order section. Alt + scroll, pinch and the zoom buttons adjust the camera. Fullscreen keeps ordinary wheel zoom.

Match ESLint to the existing Git exclusion for root `.tmp-*` artifacts. Local preview copies contain generated Next.js bundles and duplicate source trees that do not ship with the application.

### D-152 · Cart recovery and compact navigation

Allow validated delivery details to open the local demo payment form while a failed cart write retries. Only a confirmed, unchanged cart can reach the order action. Compare identifiers, products, configurations, quantities and integer prices so a refreshed thumbnail alone does not invalidate review. Server pricing, account checks and checkout keys remain authoritative.

Use a small canvas preview for saved designs and cart lines. The separate download still captures the full PNG. Older carts can exceed the 1 MiB action limit, so budget optional thumbnails across the request and let a failed preview upload fall back to the product image. Raising the global request limit would still leave large screenshots in browser storage.

In Studio the product name identifies the current design. Keep the back arrow and use a labelled shopping bag on narrow screens. The mobile footer groups links in native disclosures and tablets use the desktop column arrangement to reduce scrolling without shrinking touch targets.

### D-153 · Obsidian demo payment preview

Use Black as the initial finish and let shoppers compare it with Gold on the Payment step. Both faces share a single artwork file per finish. Rendering the name, number and expiry over the artwork keeps the preview in sync with the form. The back always masks the CVC. The comparison uses fixed sample details so it never duplicates the shopper’s entries.

Keep the finish local to the payment step. The order still receives only the card brand and last four digits. A native disclosure below the card keeps the total visible and the item list available without displacing the form. Details and Review retain their existing summaries.

### D-154 · Final payment card

The approved finish is Obsidian Gold. This supersedes the temporary comparison in D-153. Remove the selector, comparison dialog and Black artwork so Payment opens directly on the Gold card. Keep the live form preview, masked back and collapsible order summary.

### D-155 · Payment and Shop controls

Remove the green notice from Payment. The heading, test-card instructions and Gold artwork still identify the demo. The order summary and Review retain their no-charge wording.

Use a pill-shaped search button in the Shop header. Omit the visible shortcut hint and platform detection. Keep keyboard access through Control+K and Command+K and expose both shortcuts to assistive technology.

### D-156 · Hero preview and responsive storefront

Render the tee as a lightweight SVG contour mesh while the interactive model loads. The first completed WebGL frame triggers the reveal. Keep the existing poster, error handler and 20-second timeout. A fixed delay would slow cached visits, and the model download alone cannot measure shader preparation. Reduced motion keeps the mesh still.

On phones and portrait tablets, center the copy above the preview. Use the available width beside the copy in landscape. Keep vertical gestures available for page scrolling over the hero. Below 1024 px, keep the bag and account accessible in the header and use the existing navigation menu. Give Shop category and sort matching dropdowns and move filters into a sheet or dialog. Portrait tablets use two product columns and open Studio tools below the stage so choosing a tool does not squeeze the product sideways.

The layout follows [web.dev’s content-based breakpoints](https://web.dev/articles/responsive-web-design-basics) and [W3C’s reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Shrinking the desktop layout left the portrait hero mostly empty and crowded the product controls.
