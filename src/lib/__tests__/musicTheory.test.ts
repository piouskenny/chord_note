import { describe, expect, it } from 'vitest'
import {
  getChordVoicingNotes,
  getDiatonicChordsForKey,
  getProgressionPresetsForKey,
} from '../musicTheory'

describe('musicTheory powered by tonal', () => {
  it('computes 7 diatonic chords for Major and Minor keys', () => {
    const cMajor = getDiatonicChordsForKey('C Major')
    expect(cMajor).toHaveLength(7)
    expect(cMajor.map((c) => c.triad)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'])
    expect(cMajor.map((c) => c.seventh)).toEqual([
      'Cmaj7',
      'Dm7',
      'Em7',
      'Fmaj7',
      'G7',
      'Am7',
      'Bm7b5',
    ])

    const fSharpMinor = getDiatonicChordsForKey('F# Minor')
    expect(fSharpMinor).toHaveLength(7)
    expect(fSharpMinor[0].triad).toBe('F#m')
  })

  it('builds progression presets transposed to the active key', () => {
    const presets = getProgressionPresetsForKey('G Major')
    expect(presets.length).toBeGreaterThanOrEqual(4)
    const pop = presets.find((p) => p.id === 'pop-four')
    expect(pop?.chords).toEqual(['G', 'D', 'Em', 'C'])
  })

  it('resolves chord symbols into playable Tone.js note voicings', () => {
    const notes = getChordVoicingNotes('Am7')
    expect(notes.length).toBeGreaterThanOrEqual(4)
    expect(notes[0]).toMatch(/^A\d$/)
  })
})
