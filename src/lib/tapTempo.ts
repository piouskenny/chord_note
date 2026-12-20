const RESET_THRESHOLD_MS = 2500
const MAX_TAPS_WINDOW = 6

export interface TapTempoState {
  timestamps: number[]
  bpm: number | null
}

export function createTapTempoState(): TapTempoState {
  return { timestamps: [], bpm: null }
}

/**
 * Registers a tap timestamp (in ms) and returns updated state with rolling BPM.
 * Resets if the interval since the previous tap exceeds 2.5 seconds.
 */
export function registerTap(state: TapTempoState, nowMs: number): TapTempoState {
  const prev = state.timestamps
  const lastTap = prev[prev.length - 1]

  const base =
    lastTap !== undefined && nowMs - lastTap > RESET_THRESHOLD_MS ? [] : prev

  const nextTimestamps = [...base, nowMs].slice(-MAX_TAPS_WINDOW)
  if (nextTimestamps.length < 2) {
    return { timestamps: nextTimestamps, bpm: state.bpm }
  }

  let intervalSum = 0
  for (let i = 1; i < nextTimestamps.length; i++) {
    intervalSum += nextTimestamps[i] - nextTimestamps[i - 1]
  }
  const avgIntervalMs = intervalSum / (nextTimestamps.length - 1)
  if (avgIntervalMs <= 0) {
    return { timestamps: nextTimestamps, bpm: state.bpm }
  }

  const rawBpm = Math.round(60000 / avgIntervalMs)
  const clampedBpm = Math.min(300, Math.max(20, rawBpm))

  return {
    timestamps: nextTimestamps,
    bpm: clampedBpm,
  }
}
