import { useMemo, useState } from 'react'
import {
  Disc3,
  LogOut,
  Mic,
  Moon,
  Music2,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react'
import type { Song, SongStatus } from '../types/database'
import type { ThemeMode } from '../lib/theme'
import { stripChordTags } from '../lib/lyrics'

interface SongDashboardProps {
  songs: Song[]
  clipCounts: Record<string, number>
  loading: boolean
  creating: boolean
  userEmail: string
  theme: ThemeMode
  onToggleTheme: () => void
  onSignOut: () => void
  onCreateSong: (options?: { startRecording?: boolean; template?: 'blank' | 'demo' }) => void
  onOpenSong: (songId: string) => void
  onDeleteSong: (songId: string) => Promise<void>
}

const STATUS_LABELS: Record<SongStatus, string> = {
  idea: 'Idea',
  in_progress: 'In Progress',
  finished: 'Finished',
}

const STATUS_STYLES: Record<SongStatus, string> = {
  idea: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  in_progress: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  finished: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return new Date(isoDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function getLyricPreview(lyrics: string): string {
  const lines = lyrics
    .split('\n')
    .map((line) => stripChordTags(line).trim())
    .filter((line) => line.length > 0 && !/^\[.*\]$/.test(line))
  return lines.slice(0, 2).join(' · ')
}

export function SongDashboard({
  songs,
  clipCounts,
  loading,
  creating,
  userEmail,
  theme,
  onToggleTheme,
  onSignOut,
  onCreateSong,
  onOpenSong,
  onDeleteSong,
}: SongDashboardProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SongStatus>('all')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return songs.filter((song) => {
      if (statusFilter !== 'all' && song.status !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        song.title.toLowerCase().includes(q) ||
        song.musical_key.toLowerCase().includes(q) ||
        song.lyrics.toLowerCase().includes(q)
      )
    })
  }, [songs, search, statusFilter])

  async function handleConfirmDelete(songId: string) {
    setDeletingId(songId)
    try {
      await onDeleteSong(songId)
      setConfirmDeleteId(null)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[var(--bg-canvas)]/85 border-b border-[var(--border-subtle)]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Disc3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-lg tracking-tight leading-none">
                ChordNote
              </h1>
              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{userEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateSong({ startRecording: true })}
              disabled={creating}
              title="Create a song and start recording immediately"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Mic className="w-3.5 h-3.5" />
              Quick Sketch
            </button>

            <button
              type="button"
              onClick={() => onCreateSong({ template: 'blank' })}
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50 shadow-sm"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New Song</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-rose-400 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 space-y-4 pb-20 sm:pb-10">
        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, lyrics, or keys..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-amber-500 focus:outline-none text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(['all', 'idea', 'in_progress', 'finished'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
                  statusFilter === status
                    ? 'bg-[var(--accent-amber-soft)] border-amber-500/40 text-[var(--chord-text)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {status === 'all' ? `All (${songs.length})` : STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </div>

        {/* Song List */}
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-32 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse"
              />
            ))}
          </div>
        ) : filteredSongs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[var(--accent-amber-soft)] text-[var(--chord-text)] flex items-center justify-center mx-auto">
              <Music2 className="w-6 h-6" />
            </div>
            {songs.length === 0 ? (
              <>
                <div>
                  <h2 className="text-base font-semibold">Your songwriting notebook is ready</h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md mx-auto">
                    Start with a blank lyric sheet, open a sample song with inline chords, or tap Quick Sketch to record a melody right away.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onCreateSong({ template: 'blank' })}
                    disabled={creating}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Blank Song
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateSong({ template: 'demo' })}
                    disabled={creating}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-amber-500/50 text-sm font-medium transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[var(--chord-text)]" />
                    Try Sample Song
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateSong({ startRecording: true })}
                    disabled={creating}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-sm font-medium transition cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    Quick Voice Sketch
                  </button>
                </div>
              </>
            ) : (
              <div>
                <h2 className="text-base font-semibold">No songs match your filter</h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Try clearing your search or switching status filters.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredSongs.map((song) => {
              const clipCount = clipCounts[song.id] ?? 0
              const preview = getLyricPreview(song.lyrics)
              const statusKey = (song.status in STATUS_LABELS ? song.status : 'idea') as SongStatus
              const isConfirming = confirmDeleteId === song.id

              return (
                <div
                  key={song.id}
                  className="group relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] transition p-4 flex flex-col justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSong(song.id)}
                    className="text-left flex-1 space-y-2.5 cursor-pointer focus:outline-none"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold text-base leading-snug line-clamp-1 group-hover:text-[var(--chord-text)] transition">
                        {song.title || 'Untitled Song'}
                      </h2>
                      <span
                        className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full border ${STATUS_STYLES[statusKey]}`}
                      >
                        {STATUS_LABELS[statusKey]}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 min-h-[2rem]">
                      {preview || 'No lyrics yet — tap to start writing or humming...'}
                    </p>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]/70">
                    <div className="flex items-center flex-wrap gap-1.5 text-[11px] font-mono-studio">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--chord-text)]">
                        {song.musical_key}
                      </span>
                      {song.bpm && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                          {song.bpm} BPM
                        </span>
                      )}
                      {song.capo > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                          Capo {song.capo}
                        </span>
                      )}
                      {clipCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-400">
                          <Mic className="w-3 h-3" />
                          {clipCount}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatRelativeTime(song.updated_at)}
                      </span>
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === song.id}
                            onClick={() => void handleConfirmDelete(song.id)}
                            className="px-2 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            {deletingId === song.id ? '...' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(song.id)}
                          aria-label={`Delete ${song.title}`}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* Mobile Floating Quick Capture Bar */}
      <div className="sm:hidden fixed bottom-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCreateSong({ startRecording: true })}
          disabled={creating}
          aria-label="Quick voice sketch"
          className="h-12 px-4 rounded-full bg-rose-500 text-white font-semibold text-xs shadow-lg shadow-rose-950/40 flex items-center gap-1.5 cursor-pointer"
        >
          <Mic className="w-4 h-4" />
          Quick Sketch
        </button>
      </div>
    </div>
  )
}
