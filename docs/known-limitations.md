# Known limitations (MVP)

- **Email**: Supabase's built-in SMTP sends 2 emails/hour per project with Confirm email on. For the demo, turn Confirm email off or use custom SMTP.
- **Rate limiting**: the Postgres sliding-window RPC is applied to design saves, checkout and admin mutations. Login is limited by Supabase Auth's own endpoint limits, not the project RPC. Stale rows are cleaned lazily per key; add a scheduled cleanup post-MVP.
- **Storage**: thumbnails/models are uploaded with a server-only service-role client. Orphan files from abandoned uploads are not swept automatically; add a scheduled Supabase function post-MVP.
- **Orphan uploads**: `public.cleanup_rate_limit_entries()` is applied and smoke-tested; schedule it hourly with the reviewed template in `prisma/sql/cron.sql` (requires pg_cron). The Storage orphan sweep in that file is a template only — it has not been applied.
- **Bundle budget**: the storefront first-load JS is 278 KB on `/` (down from 306 KB) and 235 KB on `/shop`. The homepage remains above the 250 KB target; the customizer chunk is still lazily loaded.
- **E2E**: auth/admin specs still assume the browser-local mock session. A dedicated Supabase test project is required before they can be re-enabled.
- **Dependencies**: safe `npm audit fix` updates were applied (including Next 15.5.29 and Zod), removing all critical advisories. Six high advisories remain and require major upgrades (Next 16, Prisma 7) that are deliberately deferred.
