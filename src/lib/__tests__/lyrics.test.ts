import { describe, expect, it } from 'vitest'
import {
  countLineSyllables,
  getWordAtCursor,
  isSectionHeaderLine,
  parseLyricLine,
} from '../lyrics'

describe('lyrics parser and syllable counter', () => {
  it('recognizes standalone section headers', () => {
    expect(isSectionHeaderLine('[Verse 1]')).toBe('Verse 1')
    expect(isSectionHeaderLine('  [Chorus]  ')).toBe('Chorus')
    expect(isSectionHeaderLine('[Pre-Chorus]')).toBe('Pre-Chorus')
    expect(isSectionHeaderLine('[Am7]')).toBeNull()
    expect(isSectionHeaderLine('[Am7]Late night driving')).toBeNull()
  })

  it('strips inline chord tags when counting syllables', () => {
    expect(countLineSyllables('[Am7]Late night [G]driving home')).toBe(5)
    expect(countLineSyllables('[Fmaj7]City lights are [C]fading out')).toBe(7)
    expect(countLineSyllables('[Verse 1]')).toBeNull()
    expect(countLineSyllables('   ')).toBeNull()
    expect(countLineSyllables('[Am7]  [G]  [F]')).toBeNull()
  })

  it('handles contractions, silent-e, and -le words accurately', () => {
    expect(countLineSyllables("I don't wanna waste tonight")).toBe(7)
    expect(countLineSyllables('Little candle on the table')).toBe(8)
    expect(countLineSyllables('Walked away and smiled')).toBe(5)
  })

  it('parses chord-over-lyric segments for preview mode', () => {
    const parsed = parseLyricLine('[Am7]Late night [G/B]driving [C]home', 0)
    expect(parsed.kind).toBe('lyric')
    expect(parsed.segments).toEqual([
      { chord: 'Am7', text: 'Late night ' },
      { chord: 'G/B', text: 'driving ' },
      { chord: 'C', text: 'home' },
    ])

    const chordsOnly = parseLyricLine('[Am7]   [D9]   [Gmaj7]', 1)
    expect(chordsOnly.kind).toBe('chords_only')
    expect(chordsOnly.segments.map((s) => s.chord)).toEqual(['Am7', 'D9', 'Gmaj7'])
  })

  it('extracts active lyric word around cursor while ignoring chord brackets', () => {
    const text = '[Am7]Midnight streetlights glow'
    expect(getWordAtCursor(text, 8, 8)).toBe('midnight')
    expect(getWordAtCursor(text, 2, 2)).toBe('')
    expect(getWordAtCursor(text, 14, 26)).toBe('streetlights')
  })
})
