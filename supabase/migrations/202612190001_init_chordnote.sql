-- ChordNote initial schema: songs, audio_clips, RLS policies, indexes, and voice-sketches private storage bucket

-- 1. Helper trigger function for updated_at (SECURITY INVOKER, locked search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 2. Songs table
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'Untitled Song',
  musical_key text not null default 'C Major',
  bpm integer null,
  capo integer not null default 0,
  status text not null default 'idea',
  lyrics text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint songs_bpm_range check (bpm is null or (bpm >= 20 and bpm <= 300)),
  constraint songs_capo_range check (capo >= 0 and capo <= 12),
  constraint songs_status_valid check (status in ('idea', 'in_progress', 'finished'))
);

create index if not exists songs_user_id_updated_at_idx
  on public.songs (user_id, updated_at desc);

drop trigger if exists songs_set_updated_at on public.songs;
create trigger songs_set_updated_at
  before update on public.songs
  for each row
  execute function public.set_updated_at();

alter table public.songs enable row level security;

revoke all on public.songs from public, anon;
grant select, insert, update, delete on public.songs to authenticated;

drop policy if exists "songs_select_own" on public.songs;
create policy "songs_select_own"
  on public.songs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "songs_insert_own" on public.songs;
create policy "songs_insert_own"
  on public.songs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "songs_update_own" on public.songs;
create policy "songs_update_own"
  on public.songs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "songs_delete_own" on public.songs;
create policy "songs_delete_own"
  on public.songs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Audio clips table
create table if not exists public.audio_clips (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references public.songs (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null default 'Voice Sketch',
  storage_path text not null,
  mime_type text not null default 'audio/webm',
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now(),
  constraint audio_clips_duration_range check (duration_seconds >= 0 and duration_seconds <= 300)
);

create index if not exists audio_clips_song_id_created_at_idx
  on public.audio_clips (song_id, created_at desc);

create index if not exists audio_clips_user_id_idx
  on public.audio_clips (user_id);

alter table public.audio_clips enable row level security;

revoke all on public.audio_clips from public, anon;
grant select, insert, update, delete on public.audio_clips to authenticated;

drop policy if exists "audio_clips_select_own" on public.audio_clips;
create policy "audio_clips_select_own"
  on public.audio_clips
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "audio_clips_insert_own" on public.audio_clips;
create policy "audio_clips_insert_own"
  on public.audio_clips
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.songs s
      where s.id = song_id
        and s.user_id = (select auth.uid())
    )
  );

drop policy if exists "audio_clips_update_own" on public.audio_clips;
create policy "audio_clips_update_own"
  on public.audio_clips
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.songs s
      where s.id = song_id
        and s.user_id = (select auth.uid())
    )
  );

drop policy if exists "audio_clips_delete_own" on public.audio_clips;
create policy "audio_clips_delete_own"
  on public.audio_clips
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Private storage bucket for voice sketches
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'voice-sketches',
  'voice-sketches',
  false,
  15728640,
  array[
    'audio/webm',
    'audio/mp4',
    'audio/aac',
    'audio/mpeg',
    'audio/ogg',
    'audio/wav',
    'audio/x-m4a',
    'audio/flac'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "voice_sketches_select_own" on storage.objects;
create policy "voice_sketches_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'voice-sketches'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "voice_sketches_insert_own" on storage.objects;
create policy "voice_sketches_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'voice-sketches'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "voice_sketches_update_own" on storage.objects;
create policy "voice_sketches_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'voice-sketches'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'voice-sketches'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "voice_sketches_delete_own" on storage.objects;
create policy "voice_sketches_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'voice-sketches'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
