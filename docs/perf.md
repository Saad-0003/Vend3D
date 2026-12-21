# Performance & accessibility record (finishing pass)

> The Lighthouse scores below are historical. See the [UI enhancement verification record](sqa/mega-ui.md) for current bundle measurements and browser coverage.

Measured on the production build (`npm run build && npm run start`) with the
in-app Chromium/Lighthouse runner.

| Page | Accessibility | Best practices | SEO |
| --- | --- | --- | --- |
| `/` (hero + shop strip + testimonials) | 0.92 | 1.00 | 1.00 |
| `/products/heavyweight-boxy-tee` (studio) | 0.90 | 1.00 | 1.00 |

The studio audit flagged an unlabelled hidden file input; it now has
`aria-label="Upload decal artwork"`. Remaining accessibility findings are
**low-contrast muted text** and, on the studio, a heading-order warning and a
Radix `aria-controls` target that is not always mounted. Fixing the contrast
would alter the frozen approved palette, so those are documented as known
limitations rather than silently restyled.

- Responsive smoke (`tests/e2e/quality.spec.ts`): `/`, `/shop`, two studio
  products, `/cart`, `/checkout`, `/orders`, `/login`, `/reviews` and
  `/how-it-works` at **375 / 768 / 1440 px** — no horizontal overflow and zero
  console/page errors on all three passes.
- 3D assets are lazy-loaded (`next/dynamic`, `ssr:false`), capped at
  `dpr={[1, 1.75]}`, and source GLBs are 7–177 KB (meshopt copies 5–50 KB in
  `public/models/optimized/`). The storefront's shared first-load JS is 103 KB.
- Reduced-motion is respected by the hero orbit, studio auto-rotate, reviews
  marquee and motion layers; all studio controls are keyboard reachable and the
  decal file input carries an accessible name.
