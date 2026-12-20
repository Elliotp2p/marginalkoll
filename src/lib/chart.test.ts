import { describe, expect, it } from 'vitest'
import { niceTicks } from './chart'

describe('niceTicks', () => {
  it('täcker hela intervallet med jämna steg', () => {
    expect(niceTicks(-27_700, 358_750)).toEqual([-100_000, 0, 100_000, 200_000, 300_000, 400_000])
    expect(niceTicks(0, 12_463_600)).toEqual([0, 2_500_000, 5_000_000, 7_500_000, 10_000_000, 12_500_000])
    expect(niceTicks(0, 0.313)).toEqual([0, 0.1, 0.2, 0.3, 0.4])
  })
  it('inkluderar alltid noll när intervallet korsar noll', () => {
    expect(niceTicks(-50, 120)).toContain(0)
  })
  it('hanterar lika min och max', () => {
    expect(niceTicks(0, 0)).toEqual([0, 1])
  })
})
