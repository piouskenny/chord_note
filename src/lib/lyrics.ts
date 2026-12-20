export interface LyricSegment {
  chord?: string
  text: string
}

export interface ParsedLyricLine {
  raw: string
  lineIndex: number
  kind: 'empty' | 'section' | 'chords_only' | 'lyric'
  sectionTitle?: string
  segments: LyricSegment[]
  syllables: number | null
}

const SECTION_KEYWORDS = new Set([
  'intro',
  'verse',
  'pre-chorus',
  'pre chorus',
  'prechorus',
  'chorus',
  'post-chorus',
  'post chorus',
  'postchorus',
  'bridge',
  'outro',
  'hook',
  'refrain',
  'solo',
  'interlude',
  'instrumental',
  'tag',
  'break',
  'coda',
  'vamp',
  'turnaround',
  'rap',
  'spoken',
  'part',
  'section',
])

const SECTION_PREFIX_PATTERN = new RegExp(
  `^(?:${Array.from(SECTION_KEYWORDS)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})(?:\\s+[a-z0-9#]+|\\s*[:\\-]\\s*.*)?$`,
  'i'
)

/**
 * Checks if an entire trimmed line is a standalone section header like [Verse 1], [Chorus], or [Bridge].
 */
export function isSectionHeaderLine(line: string): string | null {
  const trimmed = line.trim()
  const match = /^\[([^\[\]]+)\]$/.exec(trimmed)
  if (!match) return null

  const inner = match[1].trim()
  if (!inner) return null

  if (SECTION_PREFIX_PATTERN.test(inner)) {
    return inner
  }

  return null
}

const SILENT_ED_EXCEPTIONS = new Set([
  'naked',
  'wicked',
  'crooked',
  'ragged',
  'jagged',
  'rugged',
  'dogged',
  'learned',
  'blessed',
  'beloved',
  'sacred',
  'aged',
])

const WORD_OVERRIDES: Record<string, number> = {
  fire: 2,
  hour: 2,
  our: 1,
  your: 1,
  youre: 1,
  there: 1,
  their: 1,
  theyre: 1,
  where: 1,
  here: 1,
  every: 2,
  everyone: 3,
  everything: 3,
  everywhere: 3,
  different: 2,
  favorite: 2,
  evening: 2,
  business: 2,
  camera: 3,
  chocolate: 2,
  comfortable: 3,
  interesting: 3,
  memory: 3,
  poem: 2,
  poems: 2,
  quiet: 2,
  quietly: 3,
  create: 2,
  created: 3,
  creates: 2,
  area: 3,
  idea: 3,
  ideas: 3,
  real: 1,
  really: 2,
  rhythm: 2,
  rhythms: 2,
  smile: 1,
  smiles: 1,
  smiled: 1,
  while: 1,
  wild: 1,
  child: 1,
  world: 1,
  people: 2,
  little: 2,
  maybe: 2,
  always: 2,
  someone: 2,
  something: 2,
  somewhere: 2,
  nothing: 2,
  tonight: 2,
  forever: 3,
  together: 3,
  never: 2,
  ever: 2,
  baby: 2,
  crazy: 2,
  only: 2,
  lonely: 2,
  beautiful: 3,
  beautifully: 4,
  choir: 2,
  ocean: 2,
  heaven: 2,
  seven: 2,
  eleven: 3,
  love: 1,
  loves: 1,
  loved: 1,
  heart: 1,
  hearts: 1,
  eyes: 1,
  breathe: 1,
  breath: 1,
  change: 1,
  changes: 2,
  changed: 1,
  night: 1,
  nights: 1,
  light: 1,
  lights: 1,
  dream: 1,
  dreams: 1,
  dreamed: 1,
  through: 1,
  though: 1,
  thought: 1,
  thoughts: 1,
  time: 1,
  times: 1,
  life: 1,
  live: 1,
  lives: 1,
  lived: 1,
  gone: 1,
  done: 1,
  come: 1,
  home: 1,
  some: 1,
  hope: 1,
  give: 1,
  have: 1,
  make: 1,
  take: 1,
  wake: 1,
  stay: 1,
  away: 2,
  again: 2,
  around: 2,
  about: 2,
  without: 2,
  inside: 2,
  outside: 2,
  because: 2,
  before: 2,
  behind: 2,
  between: 2,
  beyond: 2,
  oh: 1,
  ooh: 1,
  yeah: 1,
  hey: 1,
  whoa: 1,
  woah: 1,
  la: 1,
  da: 1,
  na: 1,
  mm: 1,
  hmm: 1,
}

/**
 * Estimates English syllable count for a single cleaned alphabetic token.
 */
export function countSingleTokenSyllables(rawToken: string): number {
  const cleaned = rawToken.toLowerCase().replace(/[^a-z']/g, '')
  if (!cleaned) return 0

  const noApostrophe = cleaned.replace(/'/g, '')
  if (!noApostrophe) return 0

  if (WORD_OVERRIDES[noApostrophe] !== undefined) {
    return WORD_OVERRIDES[noApostrophe]
  }

  // Handle common contractions like don't, I'm, you're, we'll, it's, didn't
  if (cleaned.includes("'")) {
    if (cleaned.endsWith("n't")) {
      const stem = cleaned.slice(0, -3)
      if (stem === 'ca' || stem === 'wo' || stem === 'sha' || stem === 'ai' || stem === 'do') {
        return 1
      }
      return Math.max(1, countSingleTokenSyllables(stem) + (/[td]$/.test(stem) ? 1 : 0))
    }
    const base = cleaned.split("'")[0]
    if (base) {
      return countSingleTokenSyllables(base)
    }
  }

  let word = noApostrophe
  if (word.length <= 3) {
    return 1
  }

  let count = 0

  // Strip common silent endings carefully before counting vowel clusters
  if (word.endsWith('es') && !/(?:ses|zes|xes|ches|shes|ces|ges)$/.test(word)) {
    word = word.slice(0, -2)
  } else if (
    word.endsWith('ed') &&
    !SILENT_ED_EXCEPTIONS.has(word) &&
    !/[td]ed$/.test(word)
  ) {
    word = word.slice(0, -2)
  } else if (word.endsWith('e') && !word.endsWith('le') && !/[aeiouy]e$/.test(word)) {
    word = word.slice(0, -1)
  }

  // Count vowel groups (including y as vowel when not leading)
  const vowelGroups = word.match(/[aeiouy]+/g)
  count = vowelGroups ? vowelGroups.length : 0

  // Diphthong/hiatus splits like 'ia', 'io', 'ua', 'uo', 'eo', 'ii' often add a syllable
  const hiatusMatches = word.match(/(?:ia|io|iu|eo|ua|uo|ii|ao)/g)
  if (hiatusMatches) {
    for (const h of hiatusMatches) {
      // Ignore 'tion', 'sion', 'cion', 'gion', 'xious', 'cious', 'tious'
      if (
        (h === 'io' && /(?:tion|sion|cion|gion|cious|tious|xious)/.test(word)) ||
        (h === 'ia' && /(?:cial|tial|gian|cian|sian)/.test(word))
      ) {
        continue
      }
      count += 1
    }
  }

  // Syllabic -le after consonant (e.g., table, little, candle)
  if (/[^aeiouy]le$/.test(noApostrophe) && !word.endsWith('le')) {
    count += 1
  }

  return Math.max(1, count)
}

/**
 * Strips inline [Chord] tags from a lyric line while preserving lyric text spacing.
 */
export function stripChordTags(line: string): string {
  return line.replace(/\[[^\[\]]+\]/g, ' ')
}

/**
 * Counts total spoken syllables in a lyric line, ignoring inline [Chord] markers.
 * Returns null for blank lines or standalone [Section] headers.
 */
export function countLineSyllables(line: string): number | null {
  if (!line.trim()) return null
  if (isSectionHeaderLine(line)) return null

  const lyricOnly = stripChordTags(line).trim()
  if (!lyricOnly) return null

  // Split hyphenated words and spaces cleanly
  const tokens = lyricOnly
    .replace(/[\u2018\u2019]/g, "'")
    .split(/[\s\-—–/]+/)
    .filter(Boolean)

  let total = 0
  for (const token of tokens) {
    // Handle numbers if any
    if (/^\d+$/.test(token)) {
      total += token.length === 1 ? 1 : 2
      continue
    }
    total += countSingleTokenSyllables(token)
  }

  return total > 0 ? total : null
}

/**
 * Parses a single line into chord+lyric segments for Preview Mode rendering.
 */
export function parseLyricLine(raw: string, lineIndex: number): ParsedLyricLine {
  const trimmed = raw.trim()
  if (!trimmed) {
    return {
      raw,
      lineIndex,
      kind: 'empty',
      segments: [],
      syllables: null,
    }
  }

  const sectionTitle = isSectionHeaderLine(raw)
  if (sectionTitle) {
    return {
      raw,
      lineIndex,
      kind: 'section',
      sectionTitle,
      segments: [],
      syllables: null,
    }
  }

  const tagRegex = /\[([^\[\]]+)\]/g
  const segments: LyricSegment[] = []
  let lastIndex = 0
  let pendingChord: string | undefined
  let hasAnyLyrics = false
  let match: RegExpExecArray | null

  while ((match = tagRegex.exec(raw)) !== null) {
    const textBetween = raw.slice(lastIndex, match.index)
    if (textBetween.length > 0 || pendingChord !== undefined) {
      if (textBetween.trim().length > 0) {
        hasAnyLyrics = true
      }
      segments.push({
        chord: pendingChord,
        text: textBetween,
      })
    }
    pendingChord = match[1].trim()
    lastIndex = match.index + match[0].length
  }

  const trailingText = raw.slice(lastIndex)
  if (trailingText.length > 0 || pendingChord !== undefined) {
    if (trailingText.trim().length > 0) {
      hasAnyLyrics = true
    }
    segments.push({
      chord: pendingChord,
      text: trailingText,
    })
  }

  const hasChords = segments.some((s) => Boolean(s.chord))
  const kind = hasChords && !hasAnyLyrics ? 'chords_only' : 'lyric'

  return {
    raw,
    lineIndex,
    kind,
    segments,
    syllables: countLineSyllables(raw),
  }
}

export function parseLyricsDocument(lyrics: string): ParsedLyricLine[] {
  const lines = lyrics.split('\n')
  return lines.map((line, index) => parseLyricLine(line, index))
}

/**
 * Extracts the active or selected word around the textarea cursor for rhyme suggestions.
 */
export function getWordAtCursor(
  text: string,
  selectionStart: number,
  selectionEnd: number
): string {
  if (!text) return ''

  if (selectionEnd > selectionStart) {
    const selected = text.slice(selectionStart, selectionEnd)
    const stripped = stripChordTags(selected).trim()
    const match = /[a-zA-Z][a-zA-Z'-]*/.exec(stripped)
    return match ? match[0].toLowerCase() : ''
  }

  // Avoid extracting words inside [brackets]
  const before = text.slice(0, selectionStart)
  const lastOpen = before.lastIndexOf('[')
  const lastClose = before.lastIndexOf(']')
  if (lastOpen > lastClose) {
    return ''
  }

  let start = selectionStart
  let end = selectionStart
  const wordChar = /[a-zA-Z'-]/

  while (start > 0 && wordChar.test(text[start - 1])) {
    start -= 1
  }
  while (end < text.length && wordChar.test(text[end])) {
    end += 1
  }

  const candidate = text.slice(start, end).replace(/^['-]+|['-]+$/g, '')
  return /^[a-zA-Z]/.test(candidate) ? candidate.toLowerCase() : ''
}

export const SECTION_PRESETS = [
  'Verse 1',
  'Pre-Chorus',
  'Chorus',
  'Verse 2',
  'Bridge',
  'Outro',
] as const
