import { supabase } from './supabase'
import type { AudioClip, Song, SongInsert, SongUpdate } from '../types/database'

const BUCKET_NAME = 'voice-sketches'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
  }
  return supabase
}

export async function listSongs(): Promise<Song[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('songs')
    .select('*')
    .order('updated_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function getSongById(songId: string): Promise<Song | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('songs')
    .select('*')
    .eq('id', songId)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function createSong(input: Partial<SongInsert> = {}): Promise<Song> {
  const client = requireSupabase()
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser()

  if (authError || !user) {
    throw new Error('Please sign in before creating a song.')
  }

  const payload: SongInsert = {
    user_id: user.id,
    title: input.title ?? 'Untitled Song',
    musical_key: input.musical_key ?? 'C Major',
    bpm: input.bpm ?? null,
    capo: input.capo ?? 0,
    status: input.status ?? 'idea',
    lyrics: input.lyrics ?? '',
  }

  const { data, error } = await client
    .from('songs')
    .insert(payload)
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function updateSong(songId: string, patch: SongUpdate): Promise<Song> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('songs')
    .update(patch)
    .eq('id', songId)
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteSongAndClips(songId: string): Promise<void> {
  const client = requireSupabase()

  // Clean up any attached storage objects before deleting the song row
  const { data: clips, error: fetchError } = await client
    .from('audio_clips')
    .select('storage_path')
    .eq('song_id', songId)

  if (fetchError) throw fetchError

  const paths = (clips ?? []).map((c) => c.storage_path).filter(Boolean)
  if (paths.length > 0) {
    const { error: storageError } = await client.storage.from(BUCKET_NAME).remove(paths)
    if (storageError) {
      throw storageError
    }
  }

  const { error: deleteError } = await client.from('songs').delete().eq('id', songId)
  if (deleteError) throw deleteError
}

export async function listAudioClips(songId: string): Promise<AudioClip[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('audio_clips')
    .select('*')
    .eq('song_id', songId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function getClipCountsBySong(): Promise<Record<string, number>> {
  const client = requireSupabase()
  const { data, error } = await client.from('audio_clips').select('song_id')
  if (error) throw error

  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    counts[row.song_id] = (counts[row.song_id] ?? 0) + 1
  }
  return counts
}

export async function uploadVoiceSketch(params: {
  songId: string
  blob: Blob
  contentType: string
  extension: string
  durationSeconds: number
  label: string
}): Promise<AudioClip> {
  const client = requireSupabase()
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser()

  if (authError || !user) {
    throw new Error('Please sign in to upload voice sketches.')
  }

  const clipId = crypto.randomUUID()
  const storagePath = `${user.id}/${params.songId}/${clipId}.${params.extension}`

  const { error: uploadError } = await client.storage
    .from(BUCKET_NAME)
    .upload(storagePath, params.blob, {
      contentType: params.contentType,
      upsert: false,
    })

  if (uploadError) throw uploadError

  const { data, error: dbError } = await client
    .from('audio_clips')
    .insert({
      id: clipId,
      song_id: params.songId,
      user_id: user.id,
      label: params.label.trim() || 'Voice Sketch',
      storage_path: storagePath,
      mime_type: params.contentType,
      duration_seconds: Math.max(1, Math.min(300, Math.round(params.durationSeconds))),
    })
    .select('*')
    .single()

  if (dbError) {
    // Roll back uploaded file if DB insert failed
    await client.storage.from(BUCKET_NAME).remove([storagePath]).catch(() => undefined)
    throw dbError
  }

  return data
}

export async function renameAudioClip(clipId: string, label: string): Promise<AudioClip> {
  const client = requireSupabase()
  const trimmed = label.trim() || 'Voice Sketch'
  const { data, error } = await client
    .from('audio_clips')
    .update({ label: trimmed })
    .eq('id', clipId)
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteAudioClip(clip: AudioClip): Promise<void> {
  const client = requireSupabase()
  const { error: storageError } = await client.storage
    .from(BUCKET_NAME)
    .remove([clip.storage_path])

  if (storageError) throw storageError

  const { error: dbError } = await client.from('audio_clips').delete().eq('id', clip.id)
  if (dbError) throw dbError
}

export async function createSignedAudioUrl(storagePath: string): Promise<string> {
  const client = requireSupabase()
  const { data, error } = await client.storage
    .from(BUCKET_NAME)
    .createSignedUrl(storagePath, 3600)

  if (error || !data?.signedUrl) {
    throw error ?? new Error('Unable to generate playback URL.')
  }
  return data.signedUrl
}
