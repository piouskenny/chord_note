import { describe, expect, it } from 'vitest'
import { createTapTempoState, registerTap } from '../tapTempo'

describe('tapTempo', () => {
  it('computes BPM from steady 500ms taps (120 BPM)', () => {
    let state = createTapTempoState()
    state = registerTap(state, 1000)
    expect(state.bpm).toBeNull()
    state = registerTap(state, 1500)
    expect(state.bpm).toBe(120)
    state = registerTap(state, 2000)
    expect(state.bpm).toBe(120)
  })

  it('resets tap window after 2.5s idle pause', () => {
    let state = createTapTempoState()
    state = registerTap(state, 1000)
    state = registerTap(state, 1500)
    expect(state.bpm).toBe(120)

    state = registerTap(state, 5000) // 3.5s gap -> reset window, keeps previous bpm until next tap
    expect(state.timestamps).toEqual([5000])

    state = registerTap(state, 5600) // 600ms -> 100 BPM
    expect(state.bpm).toBe(100)
  })
})
