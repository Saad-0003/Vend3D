# Test plan (Vend3D MVP)

## Scope
Unit/integration tests (Vitest) cover pure business logic, stores, and server-action contracts with mocked Prisma/Supabase. Playwright covers the shopper-visible flows. The shipped runtime uses browser-local mirrors for catalog/admin writes and Postgres for auth, catalog reads, designs, cart, orders, and admin product writes.

## Strategy
- **Unit**: zod schemas, catalog merge/mapping, auth guards, store transitions, payment helpers.
- **Integration**: server actions are exercised through unit tests with mocks; the live rate-limit RPC was smoke-tested with `select check_rate_limit('smoke-test',1,60)` (true then false) and the test row removed.
- **E2E**: `npm run test:e2e` (Chromium + WebKit). The auth/admin specs still seed mock localStorage sessions and must be updated for real Supabase sessions before they can pass again.
- **Environment**: `.env.local` points at the demo Supabase project. There is no `.env.test` / branch DB yet, so automated tests must not write to the live project.

## Entry / exit criteria
- Entry: lint, typecheck and unit tests green locally.
- Exit: all suites green on a dedicated test project, coverage ≥70% on `src/lib`, `src/stores`, `src/server/actions`, and security headers verified from a response.
- Current status: **exit criteria not met** (see defect log and coverage report).
