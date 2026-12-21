# Known limitations (MVP)

- **Email**: Supabase's built-in SMTP sends 2 emails/hour per project with Confirm email on. For the demo, turn Confirm email off or use custom SMTP.
- **Rate limiting**: the Postgres sliding-window RPC is applied to design saves, checkout and admin mutations. Login is limited by Supabase Auth's own endpoint limits, not the project RPC. Stale rows are cleaned lazily per key; add a scheduled cleanup post-MVP.
- **Storage**: thumbnails/models are uploaded with a server-only service-role client. Orphan files from abandoned uploads are not swept automatically; add a scheduled Supabase function post-MVP.
- **Orphan uploads**: `public.cleanup_rate_limit_entries()` is applied and smoke-tested; schedule it hourly with the reviewed template in `prisma/sql/cron.sql` (requires pg_cron). The Storage orphan sweep in that file is a template only — it has not been applied.
- **UI checks** are tracked in the [verification record](sqa/mega-ui.md). The public Playwright suite can run without an account. Legacy authenticated specs still depend on mock sessions and need a dedicated Supabase project.
- **Demo boundaries** include a temporary profile and address preview, simulated recovery, simulated checkout and no contact form or newsletter delivery. Clearing local shopping data leaves server records intact.
- **Owner review before launch** covers operator identity, contact and privacy requests, retention and deletion, terms and artwork rights, tax and pricing, fulfillment regions, delivery windows, returns, refunds and warranty. Confirm material sourcing, measurements and print specifications before publishing production claims.
- **Dependencies**: safe `npm audit fix` updates were applied (including Next 15.5.29 and Zod), removing all critical advisories. Six high advisories remain and require major upgrades (Next 16, Prisma 7) that are deliberately deferred.
