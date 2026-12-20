import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Volume2 } from 'lucide-react'
import {
  SECTION_PRESETS,
  getWordAtCursor,
  parseLyricsDocument,
} from '../lib/lyrics'
import { getDiatonicChordsForKey } from '../lib/musicTheory'
import { playChordPreview } from '../lib/audioPreview'

interface LyricEditorProps {
  lyrics: string
  musicalKey: string
  mode: 'edit' | 'preview'
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  onChange: (nextLyrics: string) => void
  onCursorWordChange: (word: string) => void
  onInsertSnippet: (snippet: string) => void
}

export function LyricEditor({
  lyrics,
  musicalKey,
  mode,
  textareaRef,
  onChange,
  onCursorWordChange,
  onInsertSnippet,
}: LyricEditorProps) {
  const mirrorRef = useRef<HTMLDivElement | null>(null)
  const gutterRef = useRef<HTMLDivElement | null>(null)
  const [lineHeights, setLineHeights] = useState<number[]>([])
  const [playingChord, setPlayingChord] = useState<string | null>(null)

  const parsedLines = useMemo(() => parseLyricsDocument(lyrics), [lyrics])
  const diatonicChords = useMemo(
    () => getDiatonicChordsForKey(musicalKey),
    [musicalKey]
  )

  const measureLineHeights = useCallback(() => {
    const mirror = mirrorRef.current
    if (!mirror) return
    const children = mirror.children
    const heights: number[] = []
    for (let i = 0; i < children.length; i++) {
      heights.push((children[i] as HTMLElement).getBoundingClientRect().height)
    }
    setLineHeights(heights)
  }, [])

  useEffect(() => {
    if (mode !== 'edit') return
    const raf = requestAnimationFrame(measureLineHeights)
    return () => cancelAnimationFrame(raf)
  }, [lyrics, mode, measureLineHeights])

  useEffect(() => {
    if (mode !== 'edit') return
    const textarea = textareaRef.current
    if (!textarea || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(() => {
      measureLineHeights()
    })
    observer.observe(textarea)
    return () => observer.disconnect()
  }, [mode, textareaRef, measureLineHeights])

  function handleScroll() {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop
    }
  }

  function handleSelectionSync() {
    const el = textareaRef.current
    if (!el) return
    const word = getWordAtCursor(lyrics, el.selectionStart, el.selectionEnd)
    onCursorWordChange(word)
  }

  async function handlePreviewChordClick(chord: string) {
    setPlayingChord(chord)
    try {
      await playChordPreview(chord)
    } finally {
      window.setTimeout(() => {
        setPlayingChord((curr) => (curr === chord ? null : curr))
      }, 450)
    }
  }

  function handleInsertSection(sectionName: string) {
    const el = textareaRef.current
    const cursor = el?.selectionStart ?? lyrics.length
    const needsLeadingNewline = cursor > 0 && lyrics[cursor - 1] !== '\n'
    const prefix = needsLeadingNewline ? '\n\n' : ''
    onInsertSnippet(`${prefix}[${sectionName}]\n`)
  }

  if (mode === 'preview') {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 min-h-[340px]">
        {lyrics.trim().length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--text-muted)]">
            Switch to <strong>Edit</strong> mode and write lines like{' '}
            <code className="font-mono-studio text-[var(--chord-text)]">
              [Am7]Late night [G]driving home
            </code>{' '}
            to see floating chords here.
          </div>
        ) : (
          <div className="space-y-4">
            {parsedLines.map((line) => {
              if (line.kind === 'empty') {
                return <div key={line.lineIndex} className="h-3" />
              }

              if (line.kind === 'section') {
                return (
                  <div key={line.lineIndex} className="pt-2 first:pt-0">
                    <span className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-sky-500/10 text-[var(--section-text)] border border-sky-500/20">
                      {line.sectionTitle}
                    </span>
                  </div>
                )
              }

              if (line.kind === 'chords_only') {
                return (
                  <div
                    key={line.lineIndex}
                    className="flex flex-wrap items-center gap-2 py-1"
                  >
                    {line.segments.map((seg, idx) =>
                      seg.chord ? (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handlePreviewChordClick(seg.chord!)}
                          className={`inline-flex items-center gap-1 font-mono-studio text-xs font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                            playingChord === seg.chord
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[var(--accent-amber-soft)] text-[var(--chord-text)] border-amber-500/30 hover:border-amber-400'
                          }`}
                        >
                          {seg.chord}
                        </button>
                      ) : null
                    )}
                  </div>
                )
              }

              return (
                <div
                  key={line.lineIndex}
                  className="flex items-end justify-between gap-4 border-b border-[var(--border-subtle)]/40 pb-2"
                >
                  <div className="flex flex-wrap items-end leading-relaxed text-[15px] sm:text-base">
                    {line.segments.map((seg, idx) => (
                      <span
                        key={idx}
                        className="inline-flex flex-col items-start align-bottom"
                      >
                        <span className="h-5 flex items-end">
                          {seg.chord ? (
                            <button
                              type="button"
                              onClick={() => void handlePreviewChordClick(seg.chord!)}
                              title={`Hear ${seg.chord}`}
                              className={`font-mono-studio text-xs font-bold px-1.5 py-0.5 rounded transition cursor-pointer -ml-0.5 ${
                                playingChord === seg.chord
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'text-[var(--chord-text)] hover:bg-[var(--accent-amber-soft)]'
                              }`}
                            >
                              {seg.chord}
                            </button>
                          ) : (
                            <span className="text-xs opacity-0 select-none">.</span>
                          )}
                        </span>
                        <span className="whitespace-pre-wrap">
                          {seg.text || '\u00A0'}
                        </span>
                      </span>
                    ))}
                  </div>

                  {line.syllables !== null && (
                    <span
                      title={`${line.syllables} syllables`}
                      className="shrink-0 font-mono-studio text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    >
                      {line.syllables}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      {/* Quick Insert Strip: Sections + Diatonic Chords */}
      <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)] shrink-0 px-1">
            Sections:
          </span>
          {SECTION_PRESETS.map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => handleInsertSection(section)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:border-sky-500/40 border border-transparent text-xs font-medium text-[var(--section-text)] whitespace-nowrap transition cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              {section}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)] shrink-0 px-1">
            Key Chords:
          </span>
          {diatonicChords.map((chord) => (
            <button
              key={chord.degree}
              type="button"
              onClick={() => {
                onInsertSnippet(`[${chord.triad}]`)
                void handlePreviewChordClick(chord.triad)
              }}
              title={`Insert [${chord.triad}] (${chord.degree}) and preview`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-amber-soft)] hover:bg-amber-500/25 border border-amber-500/25 text-xs font-mono-studio font-semibold text-[var(--chord-text)] whitespace-nowrap transition cursor-pointer"
            >
              {chord.triad}
            </button>
          ))}
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] ml-auto pl-2 shrink-0">
            <Volume2 className="w-3 h-3" />
            Tap chord to insert & hear
          </span>
        </div>
      </div>

      {/* Editor + Synchronized Live Syllable Counter Gutter */}
      <div className="relative rounded-2xl border border-[var(--border-subtle)] focus-within:border-amber-500/70 bg-[var(--bg-surface)] overflow-hidden transition">
        <div className="flex items-stretch">
          <div className="relative flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              value={lyrics}
              onChange={(e) => onChange(e.target.value)}
              onScroll={handleScroll}
              onClick={handleSelectionSync}
              onKeyUp={handleSelectionSync}
              onSelect={handleSelectionSync}
              placeholder={`[Verse 1]\n[Am7]Late night streetlights on the [F]glass\n[C]Counting every mile we [G]passed\n\nTip: Wrap chords in [brackets] and sections like [Chorus].`}
              spellCheck
              className="w-full min-h-[340px] sm:min-h-[420px] resize-y bg-transparent py-4 pl-4 pr-3 text-[15px] leading-[1.7] font-normal text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/70 focus:outline-none"
            />

            {/* Hidden mirror container matching textarea typography & width for exact wrapped-line heights */}
            <div
              ref={mirrorRef}
              aria-hidden="true"
              className="pointer-events-none invisible absolute top-0 left-0 right-0 py-4 pl-4 pr-3 text-[15px] leading-[1.7] font-normal whitespace-pre-wrap break-words"
            >
              {parsedLines.map((line) => (
                <div key={line.lineIndex}>{line.raw || '\u200b'}</div>
              ))}
            </div>
          </div>

          {/* Synchronized Syllable Counter Gutter */}
          <div
            ref={gutterRef}
            aria-label="Syllable counts per line"
            className="w-11 sm:w-12 shrink-0 border-l border-[var(--border-subtle)]/70 bg-[var(--bg-input)]/60 py-4 overflow-hidden select-none"
          >
            {parsedLines.map((line, index) => {
              const measuredHeight = lineHeights[index]
              return (
                <div
                  key={line.lineIndex}
                  style={measuredHeight ? { height: `${measuredHeight}px` } : undefined}
                  className="flex items-start justify-center pt-[2px]"
                >
                  {line.syllables !== null ? (
                    <span className="font-mono-studio text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                      {line.syllables}
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]/35">
                      {line.kind === 'section' ? '§' : ''}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
