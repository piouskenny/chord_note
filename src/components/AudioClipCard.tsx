import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, Pause, Pencil, Play, Trash2, X } from 'lucide-react'
import type { AudioClip } from '../types/database'
import { createSignedAudioUrl } from '../lib/songsApi'
import { formatDuration } from '../lib/audioRecorder'

interface AudioClipCardProps {
  clip: AudioClip
  onRename: (clipId: string, newLabel: string) => Promise<void>
  onDelete: (clip: AudioClip) => Promise<void>
}

export function AudioClipCard({ clip, onRename, onDelete }: AudioClipCardProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [urlFetchedAt, setUrlFetchedAt] = useState<number>(0)
  const [loadingUrl, setLoadingUrl] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [actualDuration, setActualDuration] = useState<number>(clip.duration_seconds)
  const [playError, setPlayError] = useState<string | null>(null)

  const [editing, setEditing] = useState(false)
  const [labelDraft, setLabelDraft] = useState(clip.label)
  const [savingLabel, setSavingLabel] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setLabelDraft(clip.label)
  }, [clip.label])

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
    }
  }, [])

  async function ensureSignedUrl(): Promise<string> {
    const isFresh = signedUrl && Date.now() - urlFetchedAt < 45 * 60 * 1000
    if (isFresh && signedUrl) return signedUrl

    setLoadingUrl(true)
    try {
      const url = await createSignedAudioUrl(clip.storage_path)
      setSignedUrl(url)
      setUrlFetchedAt(Date.now())
      return url
    } finally {
      setLoadingUrl(false)
    }
  }

  async function handleTogglePlay() {
    setPlayError(null)
    const audio = audioRef.current
    if (!audio) return

    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
      return
    }

    try {
      const url = await ensureSignedUrl()
      if (audio.src !== url) {
        audio.src = url
      }
      await audio.play()
      setIsPlaying(true)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to play audio clip.'
      setPlayError(msg)
      setIsPlaying(false)
    }
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const nextTime = Number(e.target.value)
    setCurrentTime(nextTime)
    if (audioRef.current) {
      audioRef.current.currentTime = nextTime
    }
  }

  async function handleSaveLabel(e: React.FormEvent) {
    e.preventDefault()
    if (savingLabel) return
    setSavingLabel(true)
    try {
      await onRename(clip.id, labelDraft)
      setEditing(false)
    } finally {
      setSavingLabel(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      audioRef.current?.pause()
      await onDelete(clip)
    } finally {
      setDeleting(false)
    }
  }

  const maxDur = actualDuration > 0 ? actualDuration : Math.max(clip.duration_seconds, 1)

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-3 space-y-2">
      <audio
        ref={audioRef}
        preload="none"
        playsInline
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d) && d > 0) {
            setActualDuration(d)
          }
        }}
        onEnded={() => {
          setIsPlaying(false)
          setCurrentTime(0)
        }}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false)
          setPlayError('Playback failed. Tap play to retry.')
          setSignedUrl(null)
        }}
      />

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handleTogglePlay()}
          disabled={loadingUrl}
          aria-label={isPlaying ? `Pause ${clip.label}` : `Play ${clip.label}`}
          className="w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-60"
        >
          {loadingUrl ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          {editing ? (
            <form onSubmit={handleSaveLabel} className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                placeholder="Clip label (e.g. Chorus vocal)"
                className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[var(--bg-input)] border border-amber-500 text-xs focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingLabel}
                aria-label="Save label"
                className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false)
                  setLabelDraft(clip.label)
                }}
                aria-label="Cancel rename"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 text-left min-w-0 group cursor-pointer"
                title="Rename voice sketch"
              >
                <span className="text-xs sm:text-sm font-medium truncate group-hover:text-[var(--chord-text)] transition">
                  {clip.label}
                </span>
                <Pencil className="w-3 h-3 text-[var(--text-muted)] opacity-70 group-hover:opacity-100 shrink-0" />
              </button>
              <span className="font-mono-studio text-[11px] text-[var(--text-muted)] shrink-0">
                {formatDuration(currentTime)} / {formatDuration(maxDur)}
              </span>
            </div>
          )}

          <input
            type="range"
            min={0}
            max={maxDur}
            step={0.1}
            value={Math.min(currentTime, maxDur)}
            onChange={handleSeek}
            aria-label={`Seek ${clip.label}`}
            className="w-full mt-1.5 h-1.5 accent-amber-500 cursor-pointer"
          />
        </div>

        {confirmDelete ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="px-2 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-semibold cursor-pointer"
            >
              {deleting ? '...' : 'Delete'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label={`Delete ${clip.label}`}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {playError && <p className="text-[11px] text-rose-400">{playError}</p>}
    </div>
  )
}
