export const MAX_RECORDING_SECONDS = 180

export interface RecorderFormat {
  mimeType: string | undefined
  contentType: string
  extension: string
}

const CANDIDATE_FORMATS: Array<{
  mimeType: string
  contentType: string
  extension: string
}> = [
  { mimeType: 'audio/webm;codecs=opus', contentType: 'audio/webm', extension: 'webm' },
  { mimeType: 'audio/webm', contentType: 'audio/webm', extension: 'webm' },
  { mimeType: 'audio/mp4;codecs=mp4a.40.2', contentType: 'audio/mp4', extension: 'm4a' },
  { mimeType: 'audio/mp4', contentType: 'audio/mp4', extension: 'm4a' },
  { mimeType: 'audio/aac', contentType: 'audio/aac', extension: 'aac' },
  { mimeType: 'audio/ogg;codecs=opus', contentType: 'audio/ogg', extension: 'ogg' },
  { mimeType: 'audio/ogg', contentType: 'audio/ogg', extension: 'ogg' },
]

export function detectBestAudioFormat(): RecorderFormat {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: undefined, contentType: 'audio/webm', extension: 'webm' }
  }

  if (typeof MediaRecorder.isTypeSupported === 'function') {
    for (const candidate of CANDIDATE_FORMATS) {
      try {
        if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
          return candidate
        }
      } catch {
        // Ignore unsupported query errors
      }
    }
  }

  // Fallback for older iOS Safari where isTypeSupported may be missing or narrow
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const isAppleBrowser = /iPad|iPhone|iPod|Safari/i.test(ua) && !/Chrome|Android/i.test(ua)
  if (isAppleBrowser) {
    return { mimeType: undefined, contentType: 'audio/mp4', extension: 'm4a' }
  }

  return { mimeType: undefined, contentType: 'audio/webm', extension: 'webm' }
}

export function normalizeContentType(rawType: string | undefined, fallback: string): string {
  const base = rawType?.split(';')[0]?.trim().toLowerCase()
  if (!base || base === 'application/octet-stream') return fallback
  if (base === 'video/mp4') return 'audio/mp4'
  if (base === 'video/webm') return 'audio/webm'
  return base
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(clamped / 60)
  const secs = clamped % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
