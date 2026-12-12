# Coverage report

`npm run test:coverage` — Vitest v8 provider, `src/lib`, `src/stores`, `src/server/actions`.

Latest run: **384 tests passing** across 49 files.

| Metric | Result | Exit criterion |
| --- | --- | --- |
| Statements | 70.10% (1651/2355) | ≥ 70% — **met** |
| Branches | 61.26% (960/1567) | not specified |
| Functions | 76.91% (513/667) | not specified |
| Lines | 71.66% (1411/1969) | ≥ 70% — **met** |

Added since the first measurement: catalog-query, design-export, designs-store, configurator-store, line-summary, SVG import and font tests. `designs-store.ts` reaches 95% lines, `configurator-store.ts` 100%.

Remaining low-coverage areas are `src/server/actions/*` (reached through dynamic imports with mocked Prisma/Supabase, so v8 attributes 0% to the action files), `src/lib/supabase/*` wrappers, and the SVG export/model internals.

Server actions are covered behaviourally by unit tests with mocked Prisma/Supabase modules and by the live rate-limit RPC smoke test, but the coverage instrumentation does not attribute those dynamic imports to the action files. A dedicated integration harness would be needed to report them as covered.
