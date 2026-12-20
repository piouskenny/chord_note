export interface WritingTipCard {
  id: string
  category: 'structure' | 'rhyme' | 'prompt'
  title: string
  badge: string
  summary: string
  details: string[]
  example?: string
}

export const WRITING_TIPS: WritingTipCard[] = [
  {
    id: 'struct-pop-standard',
    category: 'structure',
    title: 'Modern Pop / R&B Blueprint',
    badge: 'V1 · PC · C · V2 · PC · C · B · C',
    summary: 'Classic momentum arc that builds tension in the Pre-Chorus and rewards the listener in the Chorus.',
    details: [
      'Verse 1 sets the scene with specific imagery (time, place, sensory details).',
      'Pre-Chorus shifts melody upward and narrows chord rhythm before the drop.',
      'Chorus delivers the central emotional thesis and song title hook.',
      'Bridge changes perspective, key area, or chord root to refresh the final Chorus.',
    ],
  },
  {
    id: 'struct-hook-first',
    category: 'structure',
    title: 'Hook-First Opener',
    badge: 'C · V1 · C · V2 · B · C',
    summary: 'Grabs attention in the first 10 seconds by opening with a stripped-down Chorus or motif.',
    details: [
      'Start with vocal + one instrument on the Chorus hook.',
      'Drop into Verse 1 to explain how we got to that emotional moment.',
      'Works especially well for catchy pop, indie, and short-form acoustic sketches.',
    ],
  },
  {
    id: 'struct-aaba',
    category: 'structure',
    title: 'Timeless AABA Form',
    badge: 'A · A · B · A',
    summary: 'Used by jazz standards, folk ballads, and singer-songwriters where the story unfolds across verses.',
    details: [
      'Each A section ends with the title refrain line.',
      'The B section ("middle eight") breaks the melody and moves to IV or vi.',
      'Keep A sections tight (8 or 16 bars) so the refrain lands clearly.',
    ],
  },
  {
    id: 'rhyme-schemes',
    category: 'rhyme',
    title: 'Core End-Rhyme Schemes',
    badge: 'AABB · ABAB · ABCB',
    summary: 'Different rhyme patterns create very different tension and resolution.',
    details: [
      'AABB (Couplets): Punchy, immediate resolution. Great for up-tempo hooks.',
      'ABAB (Alternating): Longer breath before resolution; natural for storytelling verses.',
      'ABCB (Ballad): Only lines 2 & 4 rhyme—keeps lyrics conversational and unforced.',
      'XAXA / Slant Rhyme: Uses matching vowel sounds (home / alone / cold) to sound modern.',
    ],
    example: '[Am7]Coffee cooling on the [F]dash (A)\n[C]Red light blinking in the [G]rain (B)\n[Am7]Counting every mile we [F]passed (A)\n[C]Trying not to say your [G]name (B)',
  },
  {
    id: 'rhyme-mosaic',
    category: 'rhyme',
    title: 'Internal & Mosaic Rhymes',
    badge: 'Craft Technique',
    summary: 'Place echoes inside a line—not just at the end—to make phrasing feel melodic even spoken aloud.',
    details: [
      'Assonance (vowel match): "late train fading grey" carries forward momentum.',
      'Multi-word / mosaic rhyme: matching "for real I" with "feel high" across two words.',
      'Use the syllable counter in ChordNote to keep line pairs within ±1 syllable of each other.',
    ],
  },
  {
    id: 'prompt-object-writing',
    category: 'prompt',
    title: '3-Minute Object Anchor',
    badge: 'Writer’s Block Buster',
    summary: 'Pick a physical object in your room and describe it using 5 senses before naming any emotion.',
    details: [
      'Touch, temperature, sound, smell, and light—avoid abstract words like "love" or "pain" at first.',
      'Let the final line connect the object to a memory or person.',
      'Record a 20-second hummed melody sketch right after writing 4 lines.',
    ],
  },
  {
    id: 'prompt-in-media-res',
    category: 'prompt',
    title: 'Start in the Middle of a Scene',
    badge: 'Lyric Prompt',
    summary: 'Open line 1 with dialogue or an action already underway.',
    details: [
      'Examples: "Leave the porch light on till two", "You still keep the spare key under rust".',
      'Skip explaining the backstory in Verse 1—let Verse 2 reveal the stakes.',
    ],
  },
  {
    id: 'prompt-melody-first',
    category: 'prompt',
    title: 'Vowel Sketching Over a Loop',
    badge: 'Melody Prompt',
    summary: 'Pick one 4-chord progression from the Chords tab, tap Record, and sing nonsense vowels for 60 seconds.',
    details: [
      'Do not worry about real words on take 1—just hunt for rhythmic pockets and high notes.',
      'Listen back to your voice sketch and replace vowel rhythms with phrases matching the syllable count.',
    ],
  },
]
