# Test cases (traceability)

| ID | Phase | Requirement | Method | Status |
| --- | --- | --- | --- | --- |
| TC-01 | 3 | Email/password sign-up creates a Supabase user and a Profile | Manual (live project) | Pending human verification |
| TC-02 | 3 | Non-admin is redirected from `/admin/*` to `/forbidden` | Playwright `admin.spec.ts` | Needs real session |
| TC-03 | 3 | Auth error surfaces verbatim (rate limit vs duplicate) | Unit `auth-store.test.tsx` | Passing |
| TC-04 | 4 | Postgres rows appear in shop/studio; local overrides win by slug | Unit `catalog-live.test.ts` | Passing |
| TC-05 | 7 | Save → list → reopen preserves configuration; other user cannot read | Unit mock + manual | Partially automated |
| TC-06 | 8 | Cart mirrors to DB and survives re-login | Manual across two browsers | Pending |
| TC-07 | 9 | Same `checkoutKey` produces one order; no card data in payload; blank postal code writes and survives a confirmation refresh | Unit `place-order-server.test.ts` + `checkout-order.test.ts`; live Supabase checkout | Passing — live order row with empty postal code verified |
| TC-08 | 10 | Admin create/update retags catalog; cached shop reflects it | Manual | Pending |
| TC-09 | 12 | Rate limiter returns false after threshold | Live RPC smoke test | Passing |
| TC-10 | 12 | Security headers present on responses | Response inspection | Pending |
| TC-11 | 13 | XSS strings render inert | Grep (no `dangerouslySetInnerHTML`) | Passing statically |
