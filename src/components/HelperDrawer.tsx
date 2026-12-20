import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  Lightbulb,
  Loader2,
  Music,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react'
import {
  ALL_MUSICAL_KEYS,
  getDiatonicChordsForKey,
  getProgressionPresetsForKey,
} from '../lib/musicTheory'
import {
  playChordPreview,
  playProgressionPreview,
  stopAllPreviews,
} from '../lib/audioPreview'
import { fetchRhymeBundle, type RhymeBundle } from '../lib/datamuse'
import { WRITING_TIPS } from '../data/writingTips'

export type HelperTab = 'chords' | 'rhymes' | 'tips'

interface HelperDrawerProps {
  open: boolean
  activeTab: HelperTab
  musicalKey: string
  bpm: number | null
  cursorWord: string
  editorMode: 'edit' | 'preview'
  onClose: () => void
  onTabChange: (tab: HelperTab) => void
  onKeyChange: (nextKey: string) => void
  onInsertAtCursor: (text: string) => void
}

export function HelperDrawer({
  open,
  activeTab,
  musicalKey,
  bpm,
  cursorWord,
  editorMode,
  onClose,
  onTabChange,
  onKeyChange,
  onInsertAtCursor,
}: HelperDrawerProps) {
  // Chords state
  const [chordFlavor, setChordFlavor] = useState<'triad' | 'seventh'>('triad')
  const [activeChordPlaying, setActiveChordPlaying] = useState<string | null>(null)
  const [playingProgId, setPlayingProgId] = useState<string | null>(null)
  const [playingProgStep, setPlayingProgStep] = useState<number | null>(null)

  // Rhymes state
  const [rhymeInput, setRhymeInput] = useState('')
  const [rhymeSubTab, setRhymeSubTab] = useState<'perfect' | 'slant' | 'related'>('perfect')
  const [rhymeResults, setRhymeResults] = useState<RhymeBundle>({
    perfect: [],
    slant: [],
    related: [],
  })
  const [searchedWord, setSearchedWord] = useState('')
  const [rhymeLoading, setRhymeLoading] = useState(false)
  const [rhymeError, setRhymeError] = useState<string | null>(null)
  const [copiedOrInsertedWord, setCopiedOrInsertedWord] = useState<string | null>(null)
  const rhymeAbortRef = useRef<AbortController | null>(null)

  // Tips state
  const [tipCategory, setTipCategory] = useState<'all' | 'structure' | 'rhyme' | 'prompt'>('all')

  const diatonicChords = useMemo(
    () => getDiatonicChordsForKey(musicalKey),
    [musicalKey]
  )
  const progressions = useMemo(
    () => getProgressionPresetsForKey(musicalKey),
    [musicalKey]
  )

  useEffect(() => {
    if (!open) {
      stopAllPreviews()
      setPlayingProgId(null)
      setPlayingProgStep(null)
    }
  }, [open])

  useEffect(() => {
    return () => {
      stopAllPreviews()
      rhymeAbortRef.current?.abort()
    }
  }, [])

  async function runRhymeLookup(wordToSearch: string) {
    const clean = wordToSearch.trim().toLowerCase()
    if (!clean) return

    rhymeAbortRef.current?.abort()
    const controller = new AbortController()
    rhymeAbortRef.current = controller

    setRhymeLoading(true)
    setRhymeError(null)
    setSearchedWord(clean)
    setRhymeInput(clean)

    try {
      const bundle = await fetchRhymeBundle(clean, controller.signal)
      setRhymeResults(bundle)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      const msg = err instanceof Error ? err.message : 'Failed to load rhymes.'
      setRhymeError(msg)
    } finally {
      if (!controller.signal.aborted) {
        setRhymeLoading(false)
      }
    }
  }

  // Auto-populate rhyme finder if user opens Rhymes tab with a word under cursor
  useEffect(() => {
    if (open && activeTab === 'rhymes' && cursorWord && !searchedWord && !rhymeInput) {
      void runRhymeLookup(cursorWord)
    }
  }, [open, activeTab, cursorWord, searchedWord, rhymeInput])

  async function handlePlayChord(chordSymbol: string) {
    stopAllPreviews()
    setPlayingProgId(null)
    setPlayingProgStep(null)
    setActiveChordPlaying(chordSymbol)
    try {
      await playChordPreview(chordSymbol)
    } finally {
      window.setTimeout(() => {
        setActiveChordPlaying((prev) => (prev === chordSymbol ? null : prev))
      }, 450)
    }
  }

  async function handleToggleProgression(progId: string, chords: string[]) {
    if (playingProgId === progId) {
      stopAllPreviews()
      setPlayingProgId(null)
      setPlayingProgStep(null)
      return
    }

    setPlayingProgId(progId)
    await playProgressionPreview(chords, bpm, (stepIdx) => {
      setPlayingProgStep(stepIdx)
      if (stepIdx === null) {
        setPlayingProgId((curr) => (curr === progId ? null : curr))
      }
    })
  }

  async function handleWordPick(word: string) {
    if (editorMode === 'edit') {
      onInsertAtCursor(`${word} `)
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(word).catch(() => undefined)
    }
    setCopiedOrInsertedWord(word)
    window.setTimeout(() => {
      setCopiedOrInsertedWord((curr) => (curr === word ? null : curr))
    }, 1200)
  }

  const filteredTips = useMemo(() => {
    if (tipCategory === 'all') return WRITING_TIPS
    return WRITING_TIPS.filter((t) => t.category === tipCategory)
  }, [tipCategory])

  if (!open) return null

  const activeRhymeList =
    rhymeSubTab === 'perfect'
      ? rhymeResults.perfect
      : rhymeSubTab === 'slant'
        ? rhymeResults.slant
        : rhymeResults.related

  return (
    <>
      {/* Backdrop for mobile / tablet overlay */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-30 bg-black/55 backdrop-blur-[1px] lg:hidden"
        aria-hidden="true"
      />

      <aside
        aria-label="Songwriting Helper Drawer"
        className="fixed inset-x-0 bottom-0 z-40 max-h-[82dvh] rounded-t-2xl border-t border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl flex flex-col lg:static lg:inset-auto lg:z-auto lg:w-[376px] lg:max-h-none lg:h-[calc(100dvh-60px)] lg:sticky lg:top-[60px] lg:rounded-none lg:border-t-0 lg:border-l lg:border-[var(--border-subtle)] lg:shadow-none shrink-0"
      >
        {/* Mobile drag handle + header */}
        <div className="px-4 pt-2.5 pb-3 border-b border-[var(--border-subtle)] shrink-0">
          <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mb-2.5 lg:hidden" />
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--chord-text)]" />
              <h2 className="text-sm font-semibold">Songwriting Helper</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close helper drawer"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Helper Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => onTabChange('chords')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'chords'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              Chords
            </button>
            <button
              type="button"
              onClick={() => onTabChange('rhymes')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'rhymes'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Rhymes
            </button>
            <button
              type="button"
              onClick={() => onTabChange('tips')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'tips'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Tips
            </button>
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {activeTab === 'chords' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <label htmlFor="helper-key-select" className="text-xs text-[var(--text-muted)] shrink-0">
                    Key:
                  </label>
                  <select
                    id="helper-key-select"
                    value={musicalKey}
                    onChange={(e) => onKeyChange(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs font-medium focus:border-amber-500 focus:outline-none"
                  >
                    {ALL_MUSICAL_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px]">
                  <button
                    type="button"
                    onClick={() => setChordFlavor('triad')}
                    className={`px-2 py-1 rounded-md font-medium cursor-pointer transition ${
                      chordFlavor === 'triad'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Triads
                  </button>
                  <button
                    type="button"
                    onClick={() => setChordFlavor('seventh')}
                    className={`px-2 py-1 rounded-md font-medium cursor-pointer transition ${
                      chordFlavor === 'seventh'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    7ths
                  </button>
                </div>
              </div>

              {/* 7 Diatonic Chords */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Diatonic Chords in {musicalKey}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                    <Volume2 className="w-3 h-3" />
                    Tap to hear
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {diatonicChords.map((chord) => {
                    const symbol = chordFlavor === 'seventh' ? chord.seventh : chord.triad
                    const isPlaying = activeChordPlaying === symbol
                    return (
                      <div
                        key={chord.degree}
                        className={`flex items-center justify-between rounded-xl border transition p-2 ${
                          isPlaying
                            ? 'border-amber-400 bg-amber-500/15'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handlePlayChord(symbol)}
                          className="flex-1 text-left min-w-0 cursor-pointer pr-1"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono-studio text-[var(--text-muted)] w-6">
                              {chord.degree}
                            </span>
                            <span className="font-mono-studio font-bold text-sm text-[var(--chord-text)] truncate">
                              {symbol}
                            </span>
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate pl-7">
                            {chord.notes.join(' · ')}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onInsertAtCursor(`[${symbol}]`)}
                          title={`Insert [${symbol}] at cursor`}
                          aria-label={`Insert ${symbol}`}
                          className="p-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-amber-500/60 text-[var(--text-secondary)] hover:text-[var(--chord-text)] transition shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Progression Presets */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Progression Presets
                </h3>

                <div className="space-y-2">
                  {progressions.map((prog) => {
                    const isPlayingThis = playingProgId === prog.id
                    return (
                      <div
                        key={prog.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold">{prog.name}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {prog.style} · <span className="font-mono-studio">{prog.numerals}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleProgression(prog.id, prog.chords)}
                              aria-label={isPlayingThis ? `Stop ${prog.name}` : `Play ${prog.name}`}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                isPlayingThis
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-amber-500/15 text-[var(--chord-text)] hover:bg-amber-500/25'
                              }`}
                            >
                              {isPlayingThis ? (
                                <>
                                  <Square className="w-3 h-3 fill-current" />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 fill-current" />
                                  Hear
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onInsertAtCursor(
                                  `${prog.chords.map((c) => `[${c}]`).join('   ')}\n`
                                )
                              }
                              title="Insert progression line at cursor"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-amber-500/50 text-[11px] font-medium cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Insert
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {prog.chords.map((ch, idx) => {
                            const activeStep = isPlayingThis && playingProgStep === idx
                            return (
                              <button
                                key={`${ch}-${idx}`}
                                type="button"
                                onClick={() => void handlePlayChord(ch)}
                                className={`font-mono-studio text-xs font-bold px-2 py-0.5 rounded-md border transition cursor-pointer ${
                                  activeStep
                                    ? 'bg-amber-500 text-slate-950 border-amber-400 scale-105'
                                    : 'bg-[var(--bg-surface)] text-[var(--chord-text)] border-[var(--border-subtle)] hover:border-amber-500/40'
                                }`}
                              >
                                {ch}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'rhymes' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void runRhymeLookup(rhymeInput)
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={rhymeInput}
                    onChange={(e) => setRhymeInput(e.target.value)}
                    placeholder="Enter a lyric word (e.g. fire, midnight)"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] focus:border-amber-500 focus:outline-none text-xs sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={rhymeLoading || !rhymeInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs transition cursor-pointer"
                >
                  Find
                </button>
              </form>

              {cursorWord && cursorWord !== searchedWord && (
                <button
                  type="button"
                  onClick={() => void runRhymeLookup(cursorWord)}
                  className="w-full text-left px-3 py-2 rounded-xl bg-[var(--accent-amber-soft)] border border-amber-500/30 text-xs text-[var(--chord-text)] hover:bg-amber-500/20 transition cursor-pointer flex items-center justify-between"
                >
                  <span>
                    Rhyme with word at cursor: <strong>“{cursorWord}”</strong>
                  </span>
                  <span className="font-semibold">Lookup →</span>
                </button>
              )}

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px]">
                <button
                  type="button"
                  onClick={() => setRhymeSubTab('perfect')}
                  className={`py-1.5 rounded-lg font-medium transition cursor-pointer ${
                    rhymeSubTab === 'perfect'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Perfect ({rhymeResults.perfect.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRhymeSubTab('slant')}
                  className={`py-1.5 rounded-lg font-medium transition cursor-pointer ${
                    rhymeSubTab === 'slant'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Slant ({rhymeResults.slant.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRhymeSubTab('related')}
                  className={`py-1.5 rounded-lg font-medium transition cursor-pointer ${
                    rhymeSubTab === 'related'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Related ({rhymeResults.related.length})
                </button>
              </div>

              {rhymeLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--chord-text)]" />
                  Querying Datamuse...
                </div>
              ) : rhymeError ? (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
                  {rhymeError}
                </div>
              ) : !searchedWord ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Type a word or place your cursor on a lyric word to discover perfect rhymes, slant rhymes, and related vocabulary.
                </div>
              ) : activeRhymeList.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  No {rhymeSubTab} matches found for “{searchedWord}”. Try another tab or word.
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {editorMode === 'edit'
                      ? 'Tap any word to insert at cursor:'
                      : 'Tap any word to copy to clipboard:'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRhymeList.map((item) => {
                      const activeToast = copiedOrInsertedWord === item.word
                      return (
                        <button
                          key={item.word}
                          type="button"
                          onClick={() => void handleWordPick(item.word)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs transition cursor-pointer ${
                            activeToast
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                              : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-amber-500/40 text-[var(--text-primary)]'
                          }`}
                        >
                          <span>{item.word}</span>
                          {activeToast ? (
                            <Check className="w-3 h-3" />
                          ) : item.numSyllables ? (
                            <span className="font-mono-studio text-[10px] text-[var(--text-muted)]">
                              {item.numSyllables}
                            </span>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'tips' && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    ['all', 'All'],
                    ['structure', 'Structures'],
                    ['rhyme', 'Rhyme Craft'],
                    ['prompt', 'Prompts'],
                  ] as const
                ).map(([cat, label]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTipCategory(cat)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
                      tipCategory === cat
                        ? 'bg-[var(--accent-amber-soft)] border-amber-500/40 text-[var(--chord-text)]'
                        : 'bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {filteredTips.map((tip) => (
                  <div
                    key={tip.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-semibold leading-snug">
                        {tip.title}
                      </h3>
                      <span className="font-mono-studio text-[10px] px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--chord-text)] border border-[var(--border-subtle)] shrink-0">
                        {tip.badge}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{tip.summary}</p>
                    <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc pl-4">
                      {tip.details.map((detail, i) => (
                        <li key={i}>{detail}</li>
                      ))}
                    </ul>
                    {tip.example && (
                      <pre className="p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px] font-mono-studio text-[var(--text-primary)] whitespace-pre-wrap">
                        {tip.example}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
