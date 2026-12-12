-- Optional scheduled cleanup. NOT applied by `npm run db:apply` because it
-- requires the pg_cron extension and a Supabase dashboard/bucket decision.
-- Run in the Supabase SQL editor only after reviewing retention windows.

-- create extension if not exists pg_cron;

-- select cron.schedule(
--   'vend3d-rate-limit-cleanup',
--   '0 * * * *',
--   $$select public.cleanup_rate_limit_entries(interval '2 hours')$$
-- );

-- Storage orphan sweep (template only). Matches thumbnails/uploads older than
-- 24 hours that are not referenced by a Design or Product row. Review before use.
-- delete from storage.objects o
-- where o.bucket_id in ('thumbnails', 'uploads')
--   and o.created_at < now() - interval '24 hours'
--   and not exists (
--     select 1 from public."Design" d
--     where d."thumbnailUrl" like '%/' || o.name
--   )
--   and not exists (
--     select 1 from public."Product" p
--     where p."previewImageUrl" like '%/' || o.name
--   );
