import * as Tone from 'tone'
import { getChordVoicingNotes } from './musicTheory'

let synthInstance: Tone.PolySynth<Tone.Synth> | null = null
let activeProgressionTimerIds: number[] = []

function getSynth(): Tone.PolySynth<Tone.Synth> {
  if (synthInstance) return synthInstance

  const filter = new Tone.Filter({
    frequency: 2100,
    type: 'lowpass',
    rolloff: -12,
  }).toDestination()

  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: {
      type: 'triangle',
    },
    envelope: {
      attack: 0.025,
      decay: 0.35,
      sustain: 0.45,
      release: 1.4,
    },
  }).connect(filter)

  synth.volume.value = -10
  synthInstance = synth
  return synth
}

export function stopAllPreviews(): void {
  for (const timerId of activeProgressionTimerIds) {
    window.clearTimeout(timerId)
  }
  activeProgressionTimerIds = []
  if (synthInstance) {
    synthInstance.releaseAll()
  }
}

export async function playChordPreview(chordSymbol: string, duration = '2n'): Promise<boolean> {
  const notes = getChordVoicingNotes(chordSymbol)
  if (notes.length === 0) return false

  await Tone.start()
  const synth = getSynth()
  const now = Tone.now()

  // Slight upward strum for warm electric-piano / guitar feel
  notes.forEach((note, index) => {
    synth.triggerAttackRelease(note, duration, now + index * 0.022)
  })
  return true
}

export async function playProgressionPreview(
  chords: string[],
  bpm: number | null | undefined,
  onStep?: (index: number | null) => void
): Promise<void> {
  stopAllPreviews()
  if (chords.length === 0) return

  await Tone.start()

  const safeBpm = bpm && bpm >= 40 && bpm <= 220 ? bpm : 92
  // Two beats per chord feels brisk and musical for songwriting previews
  const stepMs = Math.round((60000 / safeBpm) * 2)

  chords.forEach((chord, idx) => {
    const timerId = window.setTimeout(() => {
      onStep?.(idx)
      void playChordPreview(chord, '2n')
    }, idx * stepMs)
    activeProgressionTimerIds.push(timerId)
  })

  const endTimerId = window.setTimeout(() => {
    onStep?.(null)
    activeProgressionTimerIds = []
  }, chords.length * stepMs + 250)
  activeProgressionTimerIds.push(endTimerId)
}
