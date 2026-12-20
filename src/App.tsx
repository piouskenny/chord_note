import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AlertTriangle, Disc3 } from 'lucide-react'
import { isSupabaseConfigured, missingSupabaseEnvVars, supabase } from './lib/supabase'
import { applyTheme, getInitialTheme, type ThemeMode } from './lib/theme'
import {
  createSong,
  deleteSongAndClips,
  getClipCountsBySong,
  listSongs,
} from './lib/songsApi'
import type { Song } from './types/database'
import { AuthView } from './components/AuthView'
import { SongDashboard } from './components/SongDashboard'
import { SongWorkspace } from './components/SongWorkspace'

const DEMO_SONG_LYRICS = `[Verse 1]
[Am7]Rain on the windshield, [Fmaj7]two in the morning
[C]Radio humming a [G]half-written tune
[Am7]Streetlights are blurring like [Fmaj7]gold on the pavement
[C]Tracing the chords to a [G]melody new

[Chorus]
[Fmaj7]Hold onto the [G]spark before it fades
[Am7]Sing it out rough in the [Em7]quiet haze
[Fmaj7]Every little [G]chord and crooked line
[C]Sounds like [G/B]something [Am7]truly [G]mine`

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme())
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)

  const [songs, setSongs] = useState<Song[]>([])
  const [clipCounts, setClipCounts] = useState<Record<string, number>>({})
  const [loadingSongs, setLoadingSongs] = useState(false)
  const [creatingSong, setCreatingSong] = useState(false)
  const [activeSongId, setActiveSongId] = useState<string | null>(null)
  const [autoRecordOnOpen, setAutoRecordOnOpen] = useState(false)
  const [globalError, setGlobalError] = useState<string | null>(null)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true)
      return
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) {
        setSongs([])
        setActiveSongId(null)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const loadLibrary = useCallback(async () => {
    if (!session) return
    setLoadingSongs(true)
    setGlobalError(null)
    try {
      const [songList, counts] = await Promise.all([listSongs(), getClipCountsBySong()])
      setSongs(songList)
      setClipCounts(counts)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load songs.'
      setGlobalError(msg)
    } finally {
      setLoadingSongs(false)
    }
  }, [session])

  useEffect(() => {
    if (session) {
      void loadLibrary()
    }
  }, [session, loadLibrary])

  async function handleCreateSong(options?: {
    startRecording?: boolean
    template?: 'blank' | 'demo'
  }) {
    if (creatingSong) return
    setCreatingSong(true)
    setGlobalError(null)
    try {
      const nowLabel = new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
      const created = await createSong(
        options?.template === 'demo'
          ? {
              title: 'Midnight Windshield (Sample)',
              musical_key: 'C Major',
              bpm: 92,
              capo: 0,
              status: 'idea',
              lyrics: DEMO_SONG_LYRICS,
            }
          : options?.startRecording
            ? {
                title: `Quick Sketch — ${nowLabel}`,
                musical_key: 'C Major',
                status: 'idea',
                lyrics: '[Chorus]\n',
              }
            : {
                title: 'Untitled Song',
                musical_key: 'C Major',
                status: 'idea',
                lyrics: '',
              }
      )

      setSongs((prev) => [created, ...prev])
      setActiveSongId(created.id)
      setAutoRecordOnOpen(Boolean(options?.startRecording))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create song.'
      setGlobalError(msg)
    } finally {
      setCreatingSong(false)
    }
  }

  async function handleDeleteSong(songId: string) {
    setGlobalError(null)
    await deleteSongAndClips(songId)
    setSongs((prev) => prev.filter((s) => s.id !== songId))
    setClipCounts((prev) => {
      const copy = { ...prev }
      delete copy[songId]
      return copy
    })
    if (activeSongId === songId) {
      setActiveSongId(null)
    }
  }

  const handleSongUpdated = useCallback((updated: Song) => {
    setSongs((prev) => {
      const exists = prev.some((s) => s.id === updated.id)
      const mapped = exists
        ? prev.map((s) => (s.id === updated.id ? updated : s))
        : [updated, ...prev]
      return [...mapped].sort(
        (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      )
    })
  }, [])

  const handleClipCountChange = useCallback((songId: string, count: number) => {
    setClipCounts((prev) => ({ ...prev, [songId]: count }))
  }, [])

  async function handleSignOut() {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-amber-500/40 bg-[var(--bg-surface)] p-6 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 font-semibold">
            <AlertTriangle className="w-5 h-5" />
            Supabase Environment Required
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Missing{' '}
            <code className="font-mono-studio text-[var(--chord-text)]">
              {missingSupabaseEnvVars.join(' and ')}
            </code>
            . Add them to <code className="font-mono-studio">.env.local</code> (local) or your
            Netlify/Vercel environment settings, then trigger a fresh build/redeploy so Vite injects
            them into the bundle.
          </p>
        </div>
      </div>
    )
  }

  if (!authReady) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
        <Disc3 className="w-8 h-8 text-amber-400 animate-spin" />
        <p className="text-sm">Loading ChordNote Studio...</p>
      </div>
    )
  }

  if (!session) {
    return <AuthView theme={theme} onToggleTheme={toggleTheme} />
  }

  const activeSong = activeSongId ? songs.find((s) => s.id === activeSongId) : undefined

  return (
    <>
      {globalError && (
        <div className="bg-rose-500/15 border-b border-rose-500/30 text-rose-400 text-xs px-4 py-2 flex items-center justify-between gap-2">
          <span>{globalError}</span>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeSong ? (
        <SongWorkspace
          song={activeSong}
          autoStartRecording={autoRecordOnOpen}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => {
            setAutoRecordOnOpen(false)
            setActiveSongId(null)
          }}
          onSongUpdated={handleSongUpdated}
          onAutoStartConsumed={() => setAutoRecordOnOpen(false)}
          onClipCountChange={handleClipCountChange}
        />
      ) : (
        <SongDashboard
          songs={songs}
          clipCounts={clipCounts}
          loading={loadingSongs}
          creating={creatingSong}
          userEmail={session.user.email ?? 'Signed in'}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSignOut={() => void handleSignOut()}
          onCreateSong={(opts) => void handleCreateSong(opts)}
          onOpenSong={(id) => {
            setAutoRecordOnOpen(false)
            setActiveSongId(id)
          }}
          onDeleteSong={handleDeleteSong}
        />
      )}
    </>
  )
}

export default App
