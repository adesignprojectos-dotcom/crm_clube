-- Fotos de perfil públicas (para o avatar) com escrita limitada à pasta do próprio utilizador.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sci-profile-avatars',
  'sci-profile-avatars',
  true,
  1000000,
  array['image/jpeg']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "SCI profile avatars are publicly readable" on storage.objects;
create policy "SCI profile avatars are publicly readable"
on storage.objects for select
to public
using (bucket_id = 'sci-profile-avatars');

drop policy if exists "SCI users upload their own profile avatar" on storage.objects;
create policy "SCI users upload their own profile avatar"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "SCI users update their own profile avatar" on storage.objects;
create policy "SCI users update their own profile avatar"
on storage.objects for update
to authenticated
using (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "SCI users delete their own profile avatar" on storage.objects;
create policy "SCI users delete their own profile avatar"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
