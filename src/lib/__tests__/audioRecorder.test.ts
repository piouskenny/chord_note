import { describe, expect, it } from 'vitest'
import { formatDuration, normalizeContentType } from '../audioRecorder'

describe('audioRecorder helpers', () => {
  it('formats durations as m:ss', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(9)).toBe('0:09')
    expect(formatDuration(75)).toBe('1:15')
    expect(formatDuration(180)).toBe('3:00')
  })

  it('strips codec parameters and normalizes video container audio MIME types', () => {
    expect(normalizeContentType('audio/webm;codecs=opus', 'audio/webm')).toBe('audio/webm')
    expect(normalizeContentType('audio/mp4;codecs=mp4a.40.2', 'audio/mp4')).toBe('audio/mp4')
    expect(normalizeContentType('video/mp4', 'audio/mp4')).toBe('audio/mp4')
    expect(normalizeContentType(undefined, 'audio/webm')).toBe('audio/webm')
  })
})
