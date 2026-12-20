import { Chord, Key, Note } from 'tonal'

export const MAJOR_KEYS = [
  'C Major',
  'Db Major',
  'D Major',
  'Eb Major',
  'E Major',
  'F Major',
  'F# Major',
  'G Major',
  'Ab Major',
  'A Major',
  'Bb Major',
  'B Major',
] as const

export const MINOR_KEYS = [
  'C Minor',
  'C# Minor',
  'D Minor',
  'Eb Minor',
  'E Minor',
  'F Minor',
  'F# Minor',
  'G Minor',
  'G# Minor',
  'A Minor',
  'Bb Minor',
  'B Minor',
] as const

export const ALL_MUSICAL_KEYS = [...MAJOR_KEYS, ...MINOR_KEYS] as const

export interface DiatonicChordInfo {
  degree: string
  triad: string
  seventh: string
  quality: string
  notes: string[]
}

export interface ProgressionPreset {
  id: string
  name: string
  style: string
  numerals: string
  chords: string[]
}

function parseKeyName(musicalKey: string): { tonic: string; mode: 'major' | 'minor' } {
  const cleaned = musicalKey.trim()
  const parts = cleaned.split(/\s+/)
  if (parts.length >= 2) {
    const tonic = parts[0]
    const modeWord = parts[1].toLowerCase()
    return {
      tonic,
      mode: modeWord.startsWith('min') ? 'minor' : 'major',
    }
  }

  if (cleaned.endsWith('m') && cleaned.length >= 2 && !cleaned.endsWith('dim')) {
    return { tonic: cleaned.slice(0, -1), mode: 'minor' }
  }

  return { tonic: cleaned || 'C', mode: 'major' }
}

function simplifyChordSymbol(symbol: string): string {
  // Normalize verbose tonal symbols into clean songwriter-friendly notation
  return symbol
    .replace(/m7b5/g, 'm7b5')
    .replace(/maj7/g, 'maj7')
    .replace(/dim7/g, 'dim7')
    .replace(/dim$/g, 'dim')
    .trim()
}

export function getDiatonicChordsForKey(musicalKey: string): DiatonicChordInfo[] {
  const { tonic, mode } = parseKeyName(musicalKey)

  if (mode === 'major') {
    const info = Key.majorKey(tonic)
    const numerals = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']
    return info.triads.map((triadSymbol, index) => {
      const seventh = info.chords[index] ?? triadSymbol
      const triadClean = simplifyChordSymbol(triadSymbol)
      const parsed = Chord.get(triadClean)
      return {
        degree: numerals[index] ?? `${index + 1}`,
        triad: triadClean,
        seventh: simplifyChordSymbol(seventh),
        quality: parsed.quality || '',
        notes: parsed.notes,
      }
    })
  }

  const minorInfo = Key.minorKey(tonic)
  const natural = minorInfo.natural
  const harmonic = minorInfo.harmonic
  const numerals = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']

  return natural.triads.map((triadSymbol, index) => {
    // Include harmonic minor V7 on degree 5 (index 4) as seventh option for strong cadence
    const seventhRaw =
      index === 4 ? (harmonic.chords[4] ?? natural.chords[4]) : natural.chords[index]
    const triadClean = simplifyChordSymbol(triadSymbol)
    const parsed = Chord.get(triadClean)
    return {
      degree: numerals[index] ?? `${index + 1}`,
      triad: triadClean,
      seventh: simplifyChordSymbol(seventhRaw ?? triadClean),
      quality: parsed.quality || '',
      notes: parsed.notes,
    }
  })
}

export function getProgressionPresetsForKey(musicalKey: string): ProgressionPreset[] {
  const diatonic = getDiatonicChordsForKey(musicalKey)
  const { tonic, mode } = parseKeyName(musicalKey)
  if (diatonic.length < 7) return []

  const t = (idx: number) => diatonic[idx]?.triad ?? ''
  const s = (idx: number) => diatonic[idx]?.seventh ?? diatonic[idx]?.triad ?? ''

  if (mode === 'major') {
    const dom5 = s(4)
    return [
      {
        id: 'pop-four',
        name: 'Pop Anthem',
        style: 'Upbeat / Hook',
        numerals: 'I – V – vi – IV',
        chords: [t(0), t(4), t(5), t(3)],
      },
      {
        id: 'rnb-neosoul',
        name: 'R&B Neo-Soul',
        style: 'Warm / Jazzy',
        numerals: 'ii7 – V7 – Imaj7 – vi7',
        chords: [s(1), s(4), s(0), s(5)],
      },
      {
        id: 'classic-50s',
        name: 'Golden Ballad',
        style: 'Doo-wop / Acoustic',
        numerals: 'I – vi – IV – V',
        chords: [t(0), t(5), t(3), t(4)],
      },
      {
        id: 'indie-lift',
        name: 'Indie Folk Lift',
        style: 'Open / Driving',
        numerals: 'IV – I – V – vi',
        chords: [t(3), t(0), t(4), t(5)],
      },
      {
        id: 'sensitive-minor-start',
        name: 'Bittersweet Loop',
        style: 'Introspective',
        numerals: 'vi – IV – I – V7',
        chords: [t(5), t(3), t(0), dom5],
      },
    ]
  }

  // Minor progressions (including harmonic V7 for pull)
  const harmonicV7 = Key.minorKey(tonic).harmonic.chords[4] ?? s(4)
  return [
    {
      id: 'minor-pop',
      name: 'Late-Night Pop',
      style: 'Modern / Cinematic',
      numerals: 'i – VI – III – VII',
      chords: [t(0), t(5), t(2), t(6)],
    },
    {
      id: 'minor-rnb',
      name: 'R&B Slow Burn',
      style: 'Neo-Soul / Moody',
      numerals: 'i7 – iv7 – VI – V7',
      chords: [s(0), s(3), t(5), simplifyChordSymbol(harmonicV7)],
    },
    {
      id: 'minor-andalusian',
      name: 'Dramatic Descent',
      style: 'Ballad / Acoustic',
      numerals: 'i – VII – VI – V7',
      chords: [t(0), t(6), t(5), simplifyChordSymbol(harmonicV7)],
    },
    {
      id: 'minor-indie',
      name: 'Indie Minor Drift',
      style: 'Dreamy / Guitar',
      numerals: 'i – iv – VII – III',
      chords: [t(0), t(3), t(6), t(2)],
    },
    {
      id: 'minor-jazz',
      name: 'Minor Turnaround',
      style: 'Jazz / Soul',
      numerals: 'iiø7 – V7 – i7 – VI',
      chords: [s(1), simplifyChordSymbol(harmonicV7), s(0), t(5)],
    },
  ]
}

/**
 * Resolves a chord symbol into playable Tone.js note names (e.g. ['A2', 'A3', 'C4', 'E4', 'G4']).
 */
export function getChordVoicingNotes(chordSymbol: string): string[] {
  const cleaned = chordSymbol.trim()
  if (!cleaned) return []

  const parsed = Chord.get(cleaned)
  let pitchClasses = parsed.notes

  // Handle slash bass if present and Chord.get didn't parse or to separate bass note
  if (pitchClasses.length === 0 && cleaned.includes('/')) {
    const [rootChord, bass] = cleaned.split('/')
    const baseParsed = Chord.get(rootChord)
    pitchClasses = baseParsed.notes
    if (pitchClasses.length > 0 && bass) {
      const voiced = buildOctaveVoicing(pitchClasses, bass)
      return voiced
    }
  }

  if (pitchClasses.length === 0) return []
  return buildOctaveVoicing(pitchClasses, parsed.bass || pitchClasses[0])
}

function buildOctaveVoicing(pitchClasses: string[], bassNote?: string): string[] {
  const notes: string[] = []
  const bassPc = Note.pitchClass(bassNote || pitchClasses[0])
  if (bassPc) {
    notes.push(`${bassPc}3`)
  }

  let currentOctave = 4
  let prevMidi = -1

  for (const pc of pitchClasses) {
    const cleanPc = Note.pitchClass(pc)
    if (!cleanPc) continue
    let candidate = `${cleanPc}${currentOctave}`
    let midi = Note.midi(candidate) ?? 60
    if (prevMidi !== -1 && midi <= prevMidi) {
      currentOctave += 1
      candidate = `${cleanPc}${currentOctave}`
      midi = Note.midi(candidate) ?? midi + 12
    }
    prevMidi = midi
    notes.push(candidate)
  }

  return notes
}
