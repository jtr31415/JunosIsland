/**
 * A build page leans to her top rungs — Joe, 4 December 2026: *"include more
 * difficult words"*, and asked which lever, *"lean to her top rungs"*.
 */
import { describe, it, expect } from 'vitest'
import {
  createHarness, readAttainment, leanToTop, STAGES,
} from '../../src/island/harness'
import { buildStageFor } from '../../src/island/deal'

/** Evenly spaced rolls across [0,1): the distribution, with no rng to trust. */
const sweep = (n: number): number[] => Array.from({ length: n }, (_, i) => (i + 0.5) / n)

describe('leanToTop', () => {
  it('spends nothing and deals nothing on an empty ladder', () => {
    let rolls = 0
    expect(leanToTop([], () => { rolls++; return 0.5 })).toBeNull()
    expect(rolls).toBe(0)
  })

  it('spends exactly one roll', () => {
    let rolls = 0
    leanToTop([5, 6, 7], () => { rolls++; return 0.5 })
    expect(rolls).toBe(1)
  })

  it('still reaches both ends, and survives a roll outside its contract', () => {
    const rungs = [1, 5, 6, 7, 8]
    expect(leanToTop(rungs, () => 0)).toBe(1)
    expect(leanToTop(rungs, () => 0.999999)).toBe(8)
    expect(leanToTop(rungs, () => 1)).toBe(8)
    expect(leanToTop(rungs, () => -3)).toBe(1)
  })

  it('deals the top rung most and the bottom rung least, and every rung sometimes', () => {
    const rungs = [1, 5, 6, 7, 8]
    const count = new Map<number, number>()
    for (const r of sweep(5500)) {
      const got = leanToTop(rungs, () => r) as number
      count.set(got, (count.get(got) ?? 0) + 1)
    }
    const seen = rungs.map(r => count.get(r) ?? 0)
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1] as number)
    expect(seen[0]).toBeGreaterThan(0)
    // 25 parts in 55: a little under half of all build pages are her top rung.
    expect((seen[4] as number) / 5500).toBeCloseTo(25 / 55, 2)
  })

  it('is the old behaviour when only one rung is ticked', () => {
    for (const r of sweep(20)) expect(leanToTop([1], () => r)).toBe(1)
  })
})

describe('the harness deals build pages through it, and find pages not', () => {
  const ticked = [1, 5, 6, 7, 8]
  const harness = () => {
    const stages: Record<number, { ticked: boolean }> = {}
    for (const id of STAGES.reading) stages[id] = { ticked: ticked.includes(id) }
    return createHarness(readAttainment({
      reading: { mode: 'manual', stages },
      building: { mode: 'manual', stages: { 1: { ticked: true } } },
    }))
  }
  const share = (page: number, stage: number): number => {
    const h = harness()
    const rolls = sweep(1100)
    return rolls.filter(r => h.dealReading(page, () => r)?.stage === stage).length / rolls.length
  }

  it('a build page spells from one rung under her top rung most often', () => {
    // Page 1 is a build in every mix that opens on a find.
    expect(harness().dealReading(1, () => 0.5)?.kind).toBe('build')
    // Rungs 7 and 8 both map onto ids at or under 7, so id 7 collects the top
    // rung's 25 parts; id 6 collects 16.
    expect(share(1, buildStageFor(8))).toBeCloseTo(25 / 55, 2)
    expect(share(1, buildStageFor(7))).toBeCloseTo(16 / 55, 2)
  })

  it('a find page is still drawn evenly', () => {
    expect(harness().dealReading(0, () => 0.5)?.kind).toBe('find')
    for (const id of ticked) expect(share(0, id)).toBeCloseTo(1 / 5, 2)
  })
})
