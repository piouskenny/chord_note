import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Loader2, Mic, Square, Waves } from 'lucide-react'
import type { AudioClip } from '../types/database'
import {
  MAX_RECORDING_SECONDS,
  detectBestAudioFormat,
  formatDuration,
  normalizeContentType,
} from '../lib/audioRecorder'
import { AudioClipCard } from './AudioClipCard'

interface VoiceSketchDockProps {
  songId: string
  clips: AudioClip[]
  loadingClips: boolean
  autoStartRecording?: boolean
  onAutoStartConsumed?: () => void
  onUploadClip: (params: {
    songId: string
    blob: Blob
    contentType: string
    extension: string
    durationSeconds: number
    label: string
  }) => Promise<void>
  onRenameClip: (clipId: string, newLabel: string) => Promise<void>
  onDeleteClip: (clip: AudioClip) => Promise<void>
}

export function VoiceSketchDock({
  songId,
  clips,
  loadingClips,
  autoStartRecording,
  onAutoStartConsumed,
  onUploadClip,
  onRenameClip,
  onDeleteClip,
}: VoiceSketchDockProps) {
  const [trayOpen, setTrayOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [inputLevel, setInputLevel] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [draftLabel, setDraftLabel] = useState('')

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const startedAtRef = useRef<number>(0)
  const timerIntervalRef = useRef<number | null>(null)
  const levelRafRef = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const formatRef = useRef(detectBestAudioFormat())

  const cleanupMedia = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current)
      levelRafRef.current = null
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined)
      audioCtxRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setInputLevel(0)
  }, [])

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop()
      }
      cleanupMedia()
    }
  }, [cleanupMedia])

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') {
      rec.stop()
    }
    setRecording(false)
  }, [])

  const startRecording = useCallback(async () => {
    setErrorMsg(null)

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('Audio recording is not supported in this browser or requires HTTPS.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      streamRef.current = stream

      const format = detectBestAudioFormat()
      formatRef.current = format

      const recorder = format.mimeType
        ? new MediaRecorder(stream, { mimeType: format.mimeType })
        : new MediaRecorder(stream)

      chunksRef.current = []
      startedAtRef.current = Date.now()
      setElapsedSeconds(0)

      // Set up optional Web Audio input level meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        if (AudioCtx) {
          const ctx = new AudioCtx()
          audioCtxRef.current = ctx
          const source = ctx.createMediaStreamSource(stream)
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 256
          source.connect(analyser)
          const data = new Uint8Array(analyser.frequencyBinCount)

          const tickLevel = () => {
            analyser.getByteTimeDomainData(data)
            let peak = 0
            for (let i = 0; i < data.length; i++) {
              const amp = Math.abs(data[i] - 128) / 128
              if (amp > peak) peak = amp
            }
            setInputLevel(Math.min(1, peak * 2.4))
            levelRafRef.current = requestAnimationFrame(tickLevel)
          }
          levelRafRef.current = requestAnimationFrame(tickLevel)
        }
      } catch {
        // Non-fatal if AudioContext meter fails
      }

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onstop = async () => {
        const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
        const rawMime = recorder.mimeType || formatRef.current.contentType
        const contentType = normalizeContentType(rawMime, formatRef.current.contentType)
        const extension =
          contentType.includes('mp4') || contentType.includes('aac')
            ? 'm4a'
            : contentType.includes('ogg')
              ? 'ogg'
              : 'webm'

        const blob = new Blob(chunksRef.current, { type: contentType })
        cleanupMedia()
        recorderRef.current = null

        if (blob.size < 200) {
          setErrorMsg('Recording was too short or empty.')
          return
        }

        const defaultTakeNumber = clips.length + 1
        const label = draftLabel.trim() || `Take ${defaultTakeNumber}`

        setUploading(true)
        try {
          await onUploadClip({
            songId,
            blob,
            contentType,
            extension,
            durationSeconds: Math.min(elapsed, MAX_RECORDING_SECONDS),
            label,
          })
          setDraftLabel('')
          setTrayOpen(true)
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Failed to upload voice sketch.'
          setErrorMsg(msg)
        } finally {
          setUploading(false)
        }
      }

      recorder.start(250)
      recorderRef.current = recorder
      setRecording(true)

      timerIntervalRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000)
        setElapsedSeconds(secs)
        if (secs >= MAX_RECORDING_SECONDS) {
          if (recorder.state !== 'inactive') {
            recorder.stop()
          }
          setRecording(false)
        }
      }, 250)
    } catch (err) {
      cleanupMedia()
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow microphone access in your browser settings.'
          : err instanceof Error
            ? err.message
            : 'Could not start recording.'
      setErrorMsg(msg)
    }
  }, [cleanupMedia, clips.length, draftLabel, onUploadClip, songId])

  useEffect(() => {
    if (autoStartRecording && !recording && !uploading) {
      onAutoStartConsumed?.()
      void startRecording()
    }
  }, [autoStartRecording, onAutoStartConsumed, recording, startRecording, uploading])

  const nearCap = recording && elapsedSeconds >= MAX_RECORDING_SECONDS - 20

  return (
    <div className="sticky bottom-0 z-20 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md pb-safe">
      <div className="max-w-4xl mx-auto px-4">
        {/* Expandable Clips Tray */}
        {trayOpen && (
          <div className="py-3 border-b border-[var(--border-subtle)] max-h-[42dvh] overflow-y-auto space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                Pinned Voice Sketches ({clips.length})
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                3:00 max per clip
              </span>
            </div>

            {loadingClips ? (
              <div className="py-4 text-center text-xs text-[var(--text-muted)]">
                Loading voice takes...
              </div>
            ) : clips.length === 0 ? (
              <div className="py-4 text-center text-xs text-[var(--text-muted)]">
                No voice sketches pinned to this song yet. Tap Record below to capture a melody or riff.
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {clips.map((clip) => (
                  <AudioClipCard
                    key={clip.id}
                    clip={clip}
                    onRename={onRenameClip}
                    onDelete={onDeleteClip}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Dock Bar */}
        <div className="py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTrayOpen((open) => !open)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-xs font-medium transition cursor-pointer shrink-0"
          >
            <Waves className="w-4 h-4 text-[var(--chord-text)]" />
            <span>
              Sketches <span className="font-mono-studio">({clips.length})</span>
            </span>
            {trayOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            )}
          </button>

          {recording ? (
            <div className="flex-1 flex items-center justify-end gap-3 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <div className="hidden sm:flex items-center gap-0.5 h-5 w-16 bg-[var(--bg-input)] rounded-full px-1.5 overflow-hidden">
                  <div
                    className="h-2 rounded-full bg-amber-400 transition-all duration-75"
                    style={{ width: `${Math.max(12, Math.round(inputLevel * 100))}%` }}
                  />
                </div>
                <span
                  className={`font-mono-studio text-xs font-semibold ${
                    nearCap ? 'text-amber-400' : 'text-rose-400'
                  }`}
                >
                  {formatDuration(elapsedSeconds)} / {formatDuration(MAX_RECORDING_SECONDS)}
                </span>
              </div>

              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-semibold text-xs sm:text-sm transition cursor-pointer shrink-0 shadow-md"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop & Save
              </button>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
              <input
                type="text"
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                placeholder={`Label (e.g. Take ${clips.length + 1})`}
                disabled={uploading}
                className="hidden sm:block w-48 px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] focus:border-amber-500 focus:outline-none text-xs"
              />
              <button
                type="button"
                onClick={() => void startRecording()}
                disabled={uploading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm transition cursor-pointer shrink-0 shadow-md"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    Record Sketch
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="pb-2.5 text-xs text-rose-400 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
