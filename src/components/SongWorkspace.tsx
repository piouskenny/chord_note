import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Eye,
  Lightbulb,
  Loader2,
  Moon,
  Music,
  PenLine,
  Sun,
} from 'lucide-react'
import type { AudioClip, Song, SongStatus, SongUpdate } from '../types/database'
import type { ThemeMode } from '../lib/theme'
import { ALL_MUSICAL_KEYS } from '../lib/musicTheory'
import { createTapTempoState, registerTap } from '../lib/tapTempo'
import {
  deleteAudioClip,
  listAudioClips,
  renameAudioClip,
  updateSong,
  uploadVoiceSketch,
} from '../lib/songsApi'
import { LyricEditor } from './LyricEditor'
import { VoiceSketchDock } from './VoiceSketchDock'
import { HelperDrawer, type HelperTab } from './HelperDrawer'

interface SongWorkspaceProps {
  song: Song
  autoStartRecording?: boolean
  theme: ThemeMode
  onToggleTheme: () => void
  onBack: () => void
  onSongUpdated: (updated: Song) => void
  onAutoStartConsumed: () => void
  onClipCountChange: (songId: string, count: number) => void
}

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error'

interface SongDraft {
  title: string
  musical_key: string
  bpm: number | null
  capo: number
  status: SongStatus
  lyrics: string
}

function toDraft(song: Song): SongDraft {
  return {
    title: song.title,
    musical_key: song.musical_key,
    bpm: song.bpm,
    capo: song.capo,
    status: (song.status || 'idea') as SongStatus,
    lyrics: song.lyrics,
  }
}

export function SongWorkspace({
  song,
  autoStartRecording,
  theme,
  onToggleTheme,
  onBack,
  onSongUpdated,
  onAutoStartConsumed,
  onClipCountChange,
}: SongWorkspaceProps) {
  const [draft, setDraft] = useState<SongDraft>(() => toDraft(song))
  const [bpmText, setBpmText] = useState<string>(song.bpm ? String(song.bpm) : '')
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('edit')

  // Helper drawer state (open by default on wide screens? closed by default to stay distraction-free!)
  const [helperOpen, setHelperOpen] = useState(false)
  const [helperTab, setHelperTab] = useState<HelperTab>('chords')
  const [cursorWord, setCursorWord] = useState('')

  // Tap tempo state
  const tapStateRef = useRef(createTapTempoState())
  const [tapPulse, setTapPulse] = useState(false)

  // Audio clips state
  const [clips, setClips] = useState<AudioClip[]>([])
  const [loadingClips, setLoadingClips] = useState(true)

  // Editor & Save Refs
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const latestDraftRef = useRef<SongDraft>(toDraft(song))
  const lastSavedJsonRef = useRef<string>(JSON.stringify(toDraft(song)))
  const debounceTimerRef = useRef<number | null>(null)
  const activeSongIdRef = useRef<string>(song.id)

  useEffect(() => {
    activeSongIdRef.current = song.id
    const initial = toDraft(song)
    setDraft(initial)
    setBpmText(song.bpm ? String(song.bpm) : '')
    latestDraftRef.current = initial
    lastSavedJsonRef.current = JSON.stringify(initial)
    setSaveStatus('saved')
    setSaveError(null)
  }, [song.id])

  // Load audio clips for the current song
  useEffect(() => {
    let cancelled = false
    setLoadingClips(true)
    listAudioClips(song.id)
      .then((rows) => {
        if (!cancelled) {
          setClips(rows)
          onClipCountChange(song.id, rows.length)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClips([])
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingClips(false)
      })
    return () => {
      cancelled = true
    }
  }, [song.id, onClipCountChange])

  const performSave = useCallback(async () => {
    const songId = activeSongIdRef.current
    const snapshot = latestDraftRef.current
    const snapshotJson = JSON.stringify(snapshot)

    if (snapshotJson === lastSavedJsonRef.current) {
      setSaveStatus('saved')
      return
    }

    setSaveStatus('saving')
    setSaveError(null)

    const patch: SongUpdate = {
      title: snapshot.title.trim() || 'Untitled Song',
      musical_key: snapshot.musical_key,
      bpm: snapshot.bpm,
      capo: snapshot.capo,
      status: snapshot.status,
      lyrics: snapshot.lyrics,
    }

    try {
      const updated = await updateSong(songId, patch)
      lastSavedJsonRef.current = snapshotJson
      onSongUpdated(updated)
      const currentJson = JSON.stringify(latestDraftRef.current)
      setSaveStatus(currentJson === snapshotJson ? 'saved' : 'unsaved')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Auto-save failed.'
      setSaveError(msg)
      setSaveStatus('error')
    }
  }, [onSongUpdated])

  const scheduleAutoSave = useCallback(
    (nextDraft: SongDraft) => {
      latestDraftRef.current = nextDraft
      const isClean = JSON.stringify(nextDraft) === lastSavedJsonRef.current
      if (isClean) {
        setSaveStatus('saved')
        return
      }

      setSaveStatus('unsaved')
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null
        void performSave()
      }, 2000)
    },
    [performSave]
  )

  const flushPendingSave = useCallback(async () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    await performSave()
  }, [performSave])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSave()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
      void performSave()
    }
  }, [flushPendingSave, performSave])

  function updateField<K extends keyof SongDraft>(key: K, value: SongDraft[K]) {
    const nextDraft = { ...latestDraftRef.current, [key]: value }
    setDraft(nextDraft)
    scheduleAutoSave(nextDraft)
  }

  function handleBpmInput(raw: string) {
    setBpmText(raw)
    if (!raw.trim()) {
      updateField('bpm', null)
      return
    }
    const num = Number.parseInt(raw, 10)
    if (Number.isFinite(num)) {
      const clamped = Math.min(300, Math.max(20, num))
      updateField('bpm', clamped)
    }
  }

  function handleTapTempo() {
    const nextTap = registerTap(tapStateRef.current, performance.now())
    tapStateRef.current = nextTap
    setTapPulse(true)
    window.setTimeout(() => setTapPulse(false), 140)
    if (nextTap.bpm !== null) {
      setBpmText(String(nextTap.bpm))
      updateField('bpm', nextTap.bpm)
    }
  }

  function handleInsertAtCursor(snippet: string) {
    if (editorMode !== 'edit') {
      setEditorMode('edit')
    }

    const el = textareaRef.current
    const currentText = latestDraftRef.current.lyrics
    const start = el ? el.selectionStart : currentText.length
    const end = el ? el.selectionEnd : currentText.length

    const nextLyrics = currentText.slice(0, start) + snippet + currentText.slice(end)
    updateField('lyrics', nextLyrics)

    requestAnimationFrame(() => {
      const target = textareaRef.current
      if (!target) return
      const nextPos = start + snippet.length
      target.focus()
      target.setSelectionRange(nextPos, nextPos)
    })
  }

  async function handleBackClick() {
    await flushPendingSave()
    onBack()
  }

  function openHelperWithTab(tab: HelperTab) {
    if (helperOpen && helperTab === tab) {
      setHelperOpen(false)
    } else {
      setHelperTab(tab)
      setHelperOpen(true)
    }
  }

  async function handleUploadClip(params: {
    songId: string
    blob: Blob
    contentType: string
    extension: string
    durationSeconds: number
    label: string
  }) {
    const created = await uploadVoiceSketch(params)
    setClips((prev) => {
      const next = [created, ...prev]
      onClipCountChange(song.id, next.length)
      return next
    })
  }

  async function handleRenameClip(clipId: string, newLabel: string) {
    const updated = await renameAudioClip(clipId, newLabel)
    setClips((prev) => prev.map((c) => (c.id === clipId ? updated : c)))
  }

  async function handleDeleteClip(clip: AudioClip) {
    await deleteAudioClip(clip)
    setClips((prev) => {
      const next = prev.filter((c) => c.id !== clip.id)
      onClipCountChange(song.id, next.length)
      return next
    })
  }

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Top Workspace Header */}
      <header className="sticky top-0 z-20 h-[60px] backdrop-blur-md bg-[var(--bg-canvas)]/90 border-b border-[var(--border-subtle)] px-3 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => void handleBackClick()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-xs font-medium transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Songs</span>
          </button>

          {/* Auto-Save Status Pill */}
          <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] shrink-0">
            {saveStatus === 'saving' && (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                <span className="text-[var(--text-secondary)]">Saving...</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-[var(--text-muted)]">Saved</span>
              </>
            )}
            {saveStatus === 'unsaved' && (
              <>
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-[var(--text-secondary)]">Editing</span>
              </>
            )}
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={() => void flushPendingSave()}
                title={saveError ?? 'Retry save'}
                className="inline-flex items-center gap-1 text-rose-400 hover:underline cursor-pointer"
              >
                <AlertCircle className="w-3 h-3" />
                Retry save
              </button>
            )}
          </div>
        </div>

        {/* Center/Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Edit / Preview Segmented Toggle */}
          <div className="grid grid-cols-2 p-0.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs">
            <button
              type="button"
              onClick={() => setEditorMode('edit')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                editorMode === 'edit'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('preview')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                editorMode === 'preview'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Preview
            </button>
          </div>

          {/* Helper Drawer Quick Buttons */}
          <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button
              type="button"
              onClick={() => openHelperWithTab('chords')}
              title="Chords & Progressions"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                helperOpen && helperTab === 'chords'
                  ? 'bg-[var(--accent-amber-soft)] text-[var(--chord-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Chords</span>
            </button>
            <button
              type="button"
              onClick={() => openHelperWithTab('rhymes')}
              title="Lyric & Rhyme Finder"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                helperOpen && helperTab === 'rhymes'
                  ? 'bg-[var(--accent-amber-soft)] text-[var(--chord-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Rhymes</span>
            </button>
            <button
              type="button"
              onClick={() => openHelperWithTab('tips')}
              title="Writing Tips & Prompts"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                helperOpen && helperTab === 'tips'
                  ? 'bg-[var(--accent-amber-soft)] text-[var(--chord-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Tips</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="hidden sm:inline-flex p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Workspace + Side Helper Layout */}
      <div className="flex-1 flex min-w-0">
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-4 sm:py-5 space-y-4">
            {/* Song Title & Metadata Bar */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4 space-y-3">
              <input
                type="text"
                value={draft.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Song Title..."
                aria-label="Song title"
                className="w-full bg-transparent text-lg sm:text-2xl font-bold tracking-tight focus:outline-none placeholder:text-[var(--text-muted)]"
              />

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                {/* Key Selector */}
                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs">
                  <span className="text-[var(--text-muted)] shrink-0">Key</span>
                  <select
                    value={draft.musical_key}
                    onChange={(e) => updateField('musical_key', e.target.value)}
                    aria-label="Musical key"
                    className="bg-transparent font-medium text-[var(--chord-text)] focus:outline-none w-full"
                  >
                    {ALL_MUSICAL_KEYS.map((k) => (
                      <option key={k} value={k} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                        {k}
                      </option>
                    ))}
                  </select>
                </label>

                {/* BPM + Tap Tempo */}
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs">
                  <span className="text-[var(--text-muted)] shrink-0">BPM</span>
                  <input
                    type="number"
                    min={20}
                    max={300}
                    value={bpmText}
                    onChange={(e) => handleBpmInput(e.target.value)}
                    placeholder="—"
                    aria-label="Tempo BPM"
                    className="w-12 bg-transparent font-mono-studio font-semibold focus:outline-none text-center"
                  />
                  <button
                    type="button"
                    onClick={handleTapTempo}
                    title="Tap rhythm to detect BPM"
                    className={`px-2 py-1 rounded-lg font-mono-studio text-[11px] font-bold transition cursor-pointer ${
                      tapPulse
                        ? 'bg-amber-500 text-slate-950 scale-95'
                        : 'bg-[var(--bg-elevated)] text-[var(--chord-text)] hover:bg-amber-500/20'
                    }`}
                  >
                    TAP
                  </button>
                </div>

                {/* Capo Selector */}
                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs">
                  <span className="text-[var(--text-muted)] shrink-0">Capo</span>
                  <select
                    value={draft.capo}
                    onChange={(e) => updateField('capo', Number(e.target.value))}
                    aria-label="Capo fret"
                    className="bg-transparent font-mono-studio font-medium focus:outline-none"
                  >
                    {Array.from({ length: 13 }, (_, fret) => (
                      <option
                        key={fret}
                        value={fret}
                        className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      >
                        {fret === 0 ? 'None (0)' : `Fret ${fret}`}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Status Selector */}
                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs">
                  <span className="text-[var(--text-muted)] shrink-0">Status</span>
                  <select
                    value={draft.status}
                    onChange={(e) => updateField('status', e.target.value as SongStatus)}
                    aria-label="Song status"
                    className="bg-transparent font-medium focus:outline-none"
                  >
                    <option value="idea" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      Idea
                    </option>
                    <option value="in_progress" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      In Progress
                    </option>
                    <option value="finished" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      Finished
                    </option>
                  </select>
                </label>
              </div>
            </section>

            {/* Smart Lyric & Chord Editor */}
            <LyricEditor
              lyrics={draft.lyrics}
              musicalKey={draft.musical_key}
              mode={editorMode}
              textareaRef={textareaRef}
              onChange={(nextLyrics) => updateField('lyrics', nextLyrics)}
              onCursorWordChange={setCursorWord}
              onInsertSnippet={handleInsertAtCursor}
            />
          </main>

          {/* Pinned Voice Sketch Recorder Dock */}
          <VoiceSketchDock
            songId={song.id}
            clips={clips}
            loadingClips={loadingClips}
            autoStartRecording={autoStartRecording}
            onAutoStartConsumed={onAutoStartConsumed}
            onUploadClip={handleUploadClip}
            onRenameClip={handleRenameClip}
            onDeleteClip={handleDeleteClip}
          />
        </div>

        {/* Collapsible Songwriting Helper Drawer */}
        <HelperDrawer
          open={helperOpen}
          activeTab={helperTab}
          musicalKey={draft.musical_key}
          bpm={draft.bpm}
          cursorWord={cursorWord}
          editorMode={editorMode}
          onClose={() => setHelperOpen(false)}
          onTabChange={setHelperTab}
          onKeyChange={(nextKey) => updateField('musical_key', nextKey)}
          onInsertAtCursor={handleInsertAtCursor}
        />
      </div>
    </div>
  )
}
