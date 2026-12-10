/**
 * What earns a special — Joe, 4 December 2026: *"rewards for progressing on
 * reading and maths, for quality/speed/consistency, not just grinding for it."*
 * His five answers are quoted at the top of `src/island/merit.ts`.
 */
import { describe, it, expect } from 'vitest'
import { settleGift, volumeWorth, meritScores } from '../../src/island/merit'
import {
  specialsDue, giftPoints, rewardsToNext, specialProgress, siteSpecial, SPECIALS,
} from '../../src/island/special'
import { specialThreshold } from '../../src/island/special'
import { createFlow } from '../../src/island/flow'
import type { Flow, Pet } from '../../src/island/flow'
import { balance } from '../../src/island/balance'
import { createAttainment } from '../../src/island/harness'
import { toSave, fromSave } from '../../src/island/save'
import type { TileType } from '../../src/island/world/grid'

const { first, every } = balance.special
const dot = balance.special.merit?.dot ?? 1
const grace = balance.special.grind?.grace ?? 9
const floor = balance.special.grind?.floor ?? 0.34

const pet = (n: number): Pet =>
  ({ id: 'p' + n, name: 'Bimo' + n, species: 'animal-frog', at: { q: 0, r: 0 } })
const island = (): Flow['island'] => ({
  tiles: new Map<string, TileType>([['0,0', 'grass'], ['1,0', 'grass'], ['2,0', 'grass']]),
})
const at = (tiles: number, pets = 0): Flow => ({
  ...createFlow(), island: island(), tilesEarned: tiles,
  pets: Array.from({ length: pets }, (_, i) => pet(i)),
})
/** One more tile, settled. */
const tile = (f: Flow, scores: Record<string, number> = {}): Flow =>
  settleGift({ ...f, tilesEarned: f.tilesEarned + 1 }, scores)

describe('the first settle', () => {
  it('a new island starts at nothing, and gets its first special at `first` rewards', () => {
    let f = settleGift(at(0), {})
    expect(giftPoints(f)).toBe(0)
    for (let i = 1; i < first; i++) { f = tile(f); expect(specialsDue(f)).toBe(0) }
    f = tile(f)
    expect(specialsDue(f)).toBe(1)
  })

  it('an island already past it gets nothing on load and the first on her NEXT reward', () => {
    // Joe: "she has her island already, so we need to provision that she gets
    // the first after the next reward."
    for (const had of [first, first + 7, 60, 300]) {
      const loaded = settleGift(at(had - 20 > 0 ? had - 20 : 0, Math.min(20, had)), {})
      expect(specialsDue(loaded), `${had} rewards, on load`).toBe(0)
      expect(rewardsToNext(loaded)).toBe(1)
      expect(specialsDue(tile(loaded)), `${had} rewards, one more`).toBe(1)
    }
  })

  it('does not pay out, in a lump, the dots she had before the meter existed', () => {
    const loaded = settleGift(at(40), { 'reading:1': 9, 'sums:1': 7 })
    expect(giftPoints(loaded)).toBe(first - 1)
    expect(settleGift(loaded, { 'reading:1': 9, 'sums:1': 7 })).toBe(loaded)
  })

  it('never starts below the price of what is already standing', () => {
    let f = at(first + every)
    f = siteSpecial(f, { q: 1, r: 0 })
    f = siteSpecial(f, { q: 2, r: 0 })
    const settled = settleGift(f, {})
    expect(specialsDue(settled)).toBeGreaterThanOrEqual(2)
  })
})

describe('merit', () => {
  it('pays for each dot the first time it fills, from any path, into one meter', () => {
    let f = settleGift(at(0), {})
    f = settleGift(f, { 'reading:5': 2 })
    expect(giftPoints(f)).toBe(2 * dot)
    f = settleGift(f, { 'reading:5': 2, 'sums:1': 1, 'takingAway:1': 3 })
    expect(giftPoints(f)).toBe(6 * dot)
  })

  it('never pays the same dot twice, and never takes one back when a tier falls', () => {
    let f = settleGift(at(0), {})
    f = settleGift(f, { 'sums:1': 6 })
    const high = giftPoints(f)
    const fell = settleGift(f, { 'sums:1': 2 })
    expect(fell).toBe(f)                       // nothing lost — brief §19
    const back = settleGift(fell, { 'sums:1': 6 })
    expect(giftPoints(back)).toBe(high)        // and climbing back is not paid again
    expect(giftPoints(settleGift(back, { 'sums:1': 7 }))).toBe(high + dot)
  })

  it('a gain on one rung is not swallowed by a fall on another', () => {
    let f = settleGift(at(0), {})
    f = settleGift(f, { 'sums:1': 6, 'reading:1': 3 })
    const before = giftPoints(f)
    f = settleGift(f, { 'sums:1': 2, 'reading:1': 5 })
    expect(giftPoints(f)).toBe(before + 2 * dot)
  })

  it('gets her a special sooner than volume alone would', () => {
    let grind = settleGift(at(first), {})
    let good = grind
    let n = 0
    while (specialsDue(good) < 2) { n++; good = tile(good, { 'reading:5': Math.min(9, n) }) }
    for (let i = 0; i < n; i++) grind = tile(grind)
    expect(specialsDue(grind)).toBeLessThan(2)
  })

  it('reads no dots off a child who has not played', () => {
    expect(meritScores(createAttainment())).toEqual({})
  })
})

describe('volume, and the floor that escalates', () => {
  it('is a full point a reward through the grace, then worth less, never nothing', () => {
    for (let n = 0; n < grace; n++) expect(volumeWorth(n)).toBe(1)
    let last = 1
    for (let n = grace; n < grace + 60; n++) {
      const w = volumeWorth(n)
      expect(w).toBeLessThanOrEqual(last)
      expect(w).toBeGreaterThanOrEqual(floor)
      last = w
    }
    expect(volumeWorth(grace)).toBeLessThan(1)
    expect(volumeWorth(grace + 60)).toBe(floor)
  })

  it('pure grinding still earns every special, each dearer than the last until the cap', () => {
    let f = settleGift(at(0), {})
    const cost: number[] = []
    let since = 0
    while (specialsDue(f) < 5) {
      const due = specialsDue(f)
      f = tile(f); since++
      if (specialsDue(f) > due) { cost.push(since); since = 0 }
    }
    expect(cost[0]).toBe(first)
    expect(cost[1]).toBeGreaterThan(every)
    expect(cost[2]).toBeGreaterThan(cost[1] as number)
    // Capped: at the floor a special costs its gap / floor rewards and no more.
    const gap = specialThreshold(5) - specialThreshold(4)
    expect(cost[4]).toBeLessThanOrEqual(Math.ceil(gap / floor))
  })

  it('one filled dot brings a reward straight back to a full point', () => {
    let f = settleGift(at(0), {})
    for (let i = 0; i < grace + 30; i++) f = tile(f)
    const slow = giftPoints(tile(f)) - giftPoints(f)
    expect(slow).toBeCloseTo(floor, 5)
    const improved = settleGift(f, { 'reading:7': 1 })
    expect(giftPoints(tile(improved, { 'reading:7': 1 })) - giftPoints(improved)).toBe(1)
  })
})

describe('the laws it must keep', () => {
  it('is idempotent: settling twice is settling once, and returns the same object', () => {
    const f = tile(settleGift(at(3), { 'sums:1': 2 }), { 'sums:1': 4 })
    expect(settleGift(f, { 'sums:1': 4 })).toBe(f)
  })

  it('points, and so specials owed, never fall — whatever happens to her tiers', () => {
    let f = settleGift(at(0), {})
    let points = 0, due = 0
    const wobble = [0, 3, 9, 4, 1, 6, 9, 2]
    for (let i = 0; i < 400; i++) {
      f = i % 3 === 0
        ? tile(f, { 'reading:1': wobble[i % wobble.length] as number })
        : settleGift(f, { 'reading:1': wobble[(i * 5) % wobble.length] as number, 'sums:2': i % 10 })
      expect(giftPoints(f)).toBeGreaterThanOrEqual(points)
      expect(specialsDue(f)).toBeGreaterThanOrEqual(due)
      points = giftPoints(f); due = specialsDue(f)
    }
    expect(due).toBeLessThanOrEqual(SPECIALS.length)
  })

  it('the bar and its count stay honest with fractional points', () => {
    let f = settleGift(at(0), {})
    for (let i = 0; i < 200; i++) {
      f = tile(f)
      const left = rewardsToNext(f)
      const p = specialProgress(f)
      expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1)
      if (left !== null) { expect(Number.isInteger(left)).toBe(true); expect(left).toBeGreaterThan(0) }
    }
  })

  it('survives a save, and a save without it reads as never settled', () => {
    const f = tile(settleGift(at(4), { 'sums:1': 2 }), { 'sums:1': 5 })
    const back = fromSave(JSON.parse(JSON.stringify(toSave(f, true)))).flow
    expect(back.gift).toEqual(f.gift)
    const old = JSON.parse(JSON.stringify(toSave(f, true)))
    delete old.gift
    expect(fromSave(old).flow.gift).toBeNull()
    old.gift = { points: 'lots', seenRewards: 3, sinceMerit: 0, highs: {} }
    expect(fromSave(old).flow.gift).toBeNull()
  })
})
