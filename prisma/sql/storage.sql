-- Phase 2 storage buckets + policies (ARCHITECTURE.md §6).
-- Run in the Supabase SQL editor (service role context) or via psql with the
-- direct URL — the `storage` schema lives on the Supabase project itself.

insert into storage.buckets (id, name, public)
values ('models', 'models', true)
  on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', false)
  on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('thumbnails', 'thumbnails', true)
  on conflict (id) do nothing;

-- models: public read, admin (service role in MVP) writes.
create policy "models_public_read" on storage.objects
  for select using (bucket_id = 'models');

-- uploads: user-scoped folder — write/read only own {userId}/ prefix.
create policy "uploads_own_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "uploads_own_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

-- thumbnails: public read, owner-scoped write.
create policy "thumbnails_public_read" on storage.objects
  for select using (bucket_id = 'thumbnails');

create policy "thumbnails_own_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'thumbnails' and (storage.foldername(name))[1] = auth.uid()::text);
