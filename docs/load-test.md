# Load test

Smoke script: `tests/k6/smoke.js` — 50 VUs for 1 minute against `/products` and a product detail page, with p95 < 1000 ms and error rate < 1% as thresholds.

```bash
BASE_URL=http://localhost:3000 k6 run tests/k6/smoke.js
```

Run against a staging deployment, never the demo Supabase project. Results are not recorded yet — paste the k6 summary here after a run.

The catalog read is cached with `unstable_cache` (tag `products`, 300s revalidate), so cached pages are expected to hold comfortably at this scale.
