/**
 * SPECIAL ITEMS — the ladder, the siting rules, and the §19 guarantees.
 *
 * Joe specified this on 10 August 2026 and answered five questions about it the
 * same evening; `src/island/special.ts` quotes both. What is tested here is the
 * part of it that is a RULE rather than a look: when one is owed, which one is
 * next, where it may stand, and what survives a reload.
 *
 * The load-bearing design choice is that almost nothing is stored — how many
 * she is owed is derived from her reward count and which comes next from how
 * many she has sited. Several tests below exist specifically to hold that
 * derivation honest, because the bug it exists to prevent (a counter drifting
 * out of step with the ladder) is one this project has already paid for twice.
 */
import { describe, it, expect } from 'vitest'
import {
  SPECIALS, specialById, rewardsTaken, specialsDue, specialsWaiting,
  nextSpecial, upcomingSpecials, canSiteSpecial, siteSpecial, siteableFor,
  specialProgress, rewardsToNext, nextSpecialAt,
  specialAt, ladderView, specialThreshold,
} from '../../src/island/special'
import { createFlow } from '../../src/island/flow'
import type { Flow, Pet } from '../../src/island/flow'
import { balance } from '../../src/island/balance'
import { key } from '../../src/island/world/hex'
import type { TileType } from '../../src/island/world/grid'
import { toSave, fromSave } from '../../src/island/save'

const { first, every } = balance.special
/** The points at which the kth special is owed — the gaps widen, so not `first + every * (k - 1)`. */
const T = specialThreshold

/** An island of the given tiles, plus Fred's home rock at the origin. */
function islandOf(tiles: Array<[string, TileType]>): Flow['island'] {
  return { tiles: new Map<string, TileType>([['0,0', 'grass'], ...tiles]) }
}

const pet = (n: number): Pet =>
  ({ id: 'p' + n, name: 'Bimo' + n, species: 'animal-frog', at: { q: 0, r: 0 } })

/** A flow with a given reward count, split however the caller likes. */
function withRewards(tiles: number, pets = 0, over: Partial<Flow> = {}): Flow {
  return {
    ...createFlow(),
    tilesEarned: tiles,
    pets: Array.from({ length: pets }, (_, i) => pet(i)),
    island: islandOf([['1,0', 'grass'], ['2,0', 'grass'], ['0,1', 'water'], ['1,1', 'rock']]),
    ...over,
  }
}

describe('the ladder is data, and the order is the feature', () => {
  it('has unique ids and every id resolves', () => {
    const ids = SPECIALS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(specialById(id)?.id).toBe(id)
  })

  it('does not resolve an id that is not on it', () => {
    expect(specialById('building_tower_cannon')).toBeNull()
    expect(specialById('')).toBeNull()
  })

  /*
   * Brief §17, and it is a law rather than taste: *"strictly non-military — no
   * weapons, cannon, catapults, fortification walls or soldier props from any
   * pack, ever"*. The medieval pack ships all five of these and any of them
   * could be added to the ladder by someone reading the pack rather than the
   * brief. This is the test that stops it happening quietly.
   */
  it('contains nothing military, per brief §17', () => {
    const barred = ['cannon', 'catapult', 'barracks', 'archeryrange', 'watchtower']
    for (const s of SPECIALS) {
      for (const bad of barred) expect(s.model.toLowerCase()).not.toContain(bad)
    }
  })

  /* §17 again: the castle is the finale and the venue the golden ceremonies
   * move to. If it stops being last, that is a product decision and it should
   * cost a deliberate edit here. */
  it('ends with the castle', () => {
    expect(SPECIALS[SPECIALS.length - 1]?.id).toBe('castle')
  })
})

describe('what a reward is', () => {
  /*
   * The whole point of the word. `item` in this codebase is a completed page or
   * sum and there are sixty-odd of them per reward at the middle of the curve;
   * if these two are ever conflated the cadence is out by two orders of
   * magnitude and a six-year-old gets a castle on Tuesday.
   */
  it('counts tiles and animals, and nothing else', () => {
    expect(rewardsTaken(withRewards(4, 3))).toBe(7)
  })

  it('is not moved by progress toward the next one', () => {
    const f = withRewards(4, 3, { readProgress: 40, sumProgress: 90 })
    expect(rewardsTaken(f)).toBe(7)
  })
})

describe('when one is owed', () => {
  it('owes nothing before the first threshold', () => {
    expect(specialsDue(withRewards(first - 1))).toBe(0)
    expect(nextSpecial(withRewards(first - 1))).toBeNull()
  })

  it('owes the first exactly at the threshold', () => {
    expect(specialsDue(withRewards(first))).toBe(1)
    expect(nextSpecial(withRewards(first))?.id).toBe(SPECIALS[0]?.id)
  })

  it('owes one more every `every` rewards after that', () => {
    expect(specialsDue(withRewards(first + every - 1))).toBe(1)
    expect(specialsDue(withRewards(first + every))).toBe(2)
    expect(specialsDue(withRewards(T(5)))).toBe(5)
  })

  it('never owes more than the ladder holds', () => {
    const huge = withRewards(first + every * (SPECIALS.length + 20))
    expect(specialsDue(huge)).toBe(SPECIALS.length)
  })

  it('counts tiles and animals together toward the threshold', () => {
    expect(specialsDue(withRewards(first - 3, 3))).toBe(1)
  })
})

describe('which one comes next', () => {
  it('is indexed by how many she has SITED, not by how many she is owed', () => {
    /* Three owed, none sited: she is still on the first rung. Hoarding must not
     * let her skip up the ladder — the order is Joe's and it is fixed. */
    const f = withRewards(T(3))
    expect(specialsWaiting(f)).toBe(3)
    expect(nextSpecial(f)?.id).toBe(SPECIALS[0]?.id)
  })

  it('advances only when one is actually placed', () => {
    const f = withRewards(T(3))
    const after = siteSpecial(f, { q: 1, r: 0 })
    expect(after.specials).toHaveLength(1)
    expect(nextSpecial(after)?.id).toBe(SPECIALS[1]?.id)
    expect(specialsWaiting(after)).toBe(2)
  })

  it('stops offering when she has caught up', () => {
    let f = withRewards(first)
    f = siteSpecial(f, { q: 1, r: 0 })
    expect(specialsWaiting(f)).toBe(0)
    expect(nextSpecial(f)).toBeNull()
    expect(canSiteSpecial(f, { q: 2, r: 0 })).toBe(false)
  })

  it('hints at the whole run ahead, including the one in her hand', () => {
    const f = withRewards(first)
    expect(upcomingSpecials(f)).toHaveLength(SPECIALS.length)
    expect(upcomingSpecials(f)[0]?.id).toBe(SPECIALS[0]?.id)
    const after = siteSpecial(f, { q: 1, r: 0 })
    expect(upcomingSpecials(after)).toHaveLength(SPECIALS.length - 1)
  })
})

describe('where it may stand — Joe\'s five rules', () => {
  const f = () => withRewards(first)

  it('takes an ordinary grass tile', () => {
    expect(canSiteSpecial(f(), { q: 1, r: 0 })).toBe(true)
  })

  it('refuses water', () => {
    expect(canSiteSpecial(f(), { q: 0, r: 1 })).toBe(false)
  })

  /*
   * THE ONE CALL THAT WAS MADE RATHER THAN TAKEN, and it is the reason this
   * test carries a comment. Joe excluded "mountain tiles" when he specified the
   * feature and then collapsed the exclusions to "only on land" when he
   * answered; `isLand()` counts rock AS land, on purpose, because it answers
   * the coastline question. A rock hex grows a mountain at native size that
   * covers its own tile — reading `isLand` literally here would site the castle
   * inside the mountain. Flagged to him; if he rules the other way this test is
   * the one line that changes.
   */
  it('refuses rock, because a mountain covers its own hex', () => {
    expect(canSiteSpecial(f(), { q: 1, r: 1 })).toBe(false)
  })

  it('refuses a hex that is not there at all', () => {
    expect(canSiteSpecial(f(), { q: 9, r: 9 })).toBe(false)
  })

  it('refuses the home tile', () => {
    expect(canSiteSpecial(f(), { q: 0, r: 0 })).toBe(false)
  })

  it('refuses the half-built plot', () => {
    const g = withRewards(first, 0, { plot: { at: { q: 1, r: 0 }, type: 'grass' } })
    expect(canSiteSpecial(g, { q: 1, r: 0 })).toBe(false)
    expect(canSiteSpecial(g, { q: 2, r: 0 })).toBe(true)
  })

  it('refuses a hex that already carries one', () => {
    const g = siteSpecial(f(), { q: 1, r: 0 })
    /* Owe her another so the refusal is about the hex and not about the ladder. */
    const owed = { ...g, tilesEarned: first + every }
    expect(specialsWaiting(owed)).toBe(1)
    expect(canSiteSpecial(owed, { q: 1, r: 0 })).toBe(false)
    expect(canSiteSpecial(owed, { q: 2, r: 0 })).toBe(true)
  })

  it('offers exactly the hexes that pass, and never the home rock', () => {
    const hexes = siteableFor(f()).map(key)
    expect(hexes.sort()).toEqual(['1,0', '2,0'])
  })

  it('offers nothing at all when she is holding nothing', () => {
    expect(siteableFor(withRewards(first - 1))).toHaveLength(0)
  })
})

describe('siting, and what a mis-tap costs', () => {
  it('places it where she tapped', () => {
    const after = siteSpecial(withRewards(first), { q: 2, r: 0 })
    expect(specialAt(after, { q: 2, r: 0 })?.id).toBe(SPECIALS[0]?.id)
  })

  /*
   * The same contract `placeTile` keeps: *"a tap anywhere that is not a socket
   * does nothing and — importantly — keeps the choice. The child is never
   * punished for a mis-tap."* An illegal tap must not consume the special.
   */
  it('costs her nothing when it lands somewhere illegal', () => {
    const before = withRewards(first)
    const after = siteSpecial(before, { q: 0, r: 1 })
    expect(after).toBe(before)
    expect(nextSpecial(after)?.id).toBe(SPECIALS[0]?.id)
    expect(specialsWaiting(after)).toBe(1)
  })

  it('does nothing when she is not holding one', () => {
    const before = withRewards(first - 1)
    expect(siteSpecial(before, { q: 1, r: 0 })).toBe(before)
  })

  it('never mutates the flow it was given', () => {
    const before = withRewards(first)
    const after = siteSpecial(before, { q: 1, r: 0 })
    expect(before.specials).toHaveLength(0)
    expect(after.specials).toHaveLength(1)
  })
})

describe('brief §19 — what she has been given cannot be taken back', () => {
  /*
   * The guarantee rests on one sentence: the reward count only ever rises, so
   * `specialsDue` only ever rises. This walks it rather than asserting it, so a
   * future change that makes rewards fall (a "reset", a migration, a governor
   * that spends tiles) fails here rather than silently un-owing her a castle.
   */
  it('never owes fewer than it owed a moment ago', () => {
    /*
     * Walked along TRAJECTORIES, one per mix of tiles and animals, because the
     * claim is about a child's own history rather than about the cross product:
     * dropping from seven animals to none between two assertions is a falling
     * reward count, which is the thing §19 forbids happening rather than a case
     * this has to survive.
     */
    const top = T(SPECIALS.length) + 10
    for (const pets of [0, 3, 7]) {
      let owed = 0
      for (let tiles = 0; tiles <= top; tiles++) {
        const now = specialsDue(withRewards(tiles, pets))
        expect(now).toBeGreaterThanOrEqual(owed)
        owed = now
      }
      expect(owed).toBe(SPECIALS.length)
    }
  })

  it('keeps one she has not sited yet across a reload', () => {
    const f = withRewards(first + every, 0)
    expect(specialsWaiting(f)).toBe(2)
    const back = fromSave(toSave(f, true)).flow
    expect(specialsWaiting(back)).toBe(2)
    expect(nextSpecial(back)?.id).toBe(SPECIALS[0]?.id)
  })
})

describe('the save round-trip', () => {
  it('carries the placed ones back exactly', () => {
    let f = withRewards(first + every)
    f = siteSpecial(f, { q: 1, r: 0 })
    f = siteSpecial(f, { q: 2, r: 0 })
    const back = fromSave(toSave(f, true)).flow
    expect(back.specials).toEqual([
      { at: { q: 1, r: 0 }, id: SPECIALS[0]?.id, colour: 'blue' },
      { at: { q: 2, r: 0 }, id: SPECIALS[1]?.id, colour: 'blue' },
    ])
  })

  it('carries the colour she painted it — a pink tree does not come back blue', () => {
    /*
     * The bug this pins, found by reloading a real page on 4 December 2026: the
     * save wrote where and which and never the colour, so every special reverted
     * to the default on the next visit. The assertion above used to expect
     * exactly that loss, because it was written before the colour picker was.
     */
    let f = withRewards(first + every)
    f = siteSpecial(f, { q: 1, r: 0 }, 'pink')
    f = siteSpecial(f, { q: 2, r: 0 }, 'purple')
    const back = fromSave(JSON.parse(JSON.stringify(toSave(f, true)))).flow
    expect(back.specials.map((p) => p.colour)).toEqual(['pink', 'purple'])
  })

  it('drops a colour this build does not know, and keeps the item', () => {
    const f = siteSpecial(withRewards(first), { q: 1, r: 0 }, 'pink')
    const raw = JSON.parse(JSON.stringify(toSave(f, true)))
    raw.specials[0].colour = 'octarine'
    const back = fromSave(raw).flow
    expect(back.specials).toEqual([{ at: { q: 1, r: 0 }, id: SPECIALS[0]?.id }])
  })

  /*
   * The generous reading, and it is the one §19 asks for. A child who has
   * played for a month before this shipped has already earned several of these;
   * she is handed the ladder from the bottom with all of them waiting, rather
   * than being treated as having forfeited them.
   */
  it('reads a save written before this existed as owed, not as forfeited', () => {
    const old = toSave(withRewards(T(4)), true) as unknown as Record<string, unknown>
    delete old['specials']
    const back = fromSave(old as never).flow
    expect(back.specials).toEqual([])
    expect(specialsWaiting(back)).toBe(4)
  })

  it('drops a row naming a special this build does not know', () => {
    const s = toSave(withRewards(first), true) as unknown as Record<string, unknown>
    s['specials'] = [{ at: { q: 1, r: 0 }, id: 'building_tower_cannon' }]
    expect(fromSave(s as never).flow.specials).toEqual([])
  })

  it('drops a malformed row rather than handing it to the renderer', () => {
    const s = toSave(withRewards(first), true) as unknown as Record<string, unknown>
    s['specials'] = [
      { at: { q: 'over there' }, id: 'well' },
      null,
      { id: 'well' },
      { at: { q: 1, r: 0 }, id: 'well' },
    ]
    expect(fromSave(s as never).flow.specials).toEqual([{ at: { q: 1, r: 0 }, id: 'well' }])
  })

  it('keeps only the first of two hand-edited onto one hex', () => {
    const s = toSave(withRewards(first), true) as unknown as Record<string, unknown>
    s['specials'] = [
      { at: { q: 1, r: 0 }, id: 'well' },
      { at: { q: 1, r: 0 }, id: 'castle' },
    ]
    expect(fromSave(s as never).flow.specials).toEqual([{ at: { q: 1, r: 0 }, id: 'well' }])
  })
})

/**
 * THE THIRD BAR — progress toward the next special, and how many are left.
 *
 * Joe: *"we need a 3rd bar at the top left that shows progress towards a new
 * special reward. it should also give you how many are left."*
 */
describe('progress toward the next one', () => {
  /*
   * THE BAR RESETS THE MOMENT ONE IS OWED, and that is right rather than a
   * rounding accident. At exactly `first` rewards she HAS the special — it is
   * sitting in the gift panel waiting to be placed — so a bar still reading
   * full would be describing something she has already been given. It counts
   * toward the NEXT one from that instant.
   */
  it('is empty at the start and fills as she approaches the first', () => {
    expect(specialProgress(withRewards(0))).toBe(0)
    expect(specialProgress(withRewards(first - 1))).toBeGreaterThan(0.8)
    expect(specialProgress(withRewards(first - 1))).toBeLessThan(1)
  })

  it('resets toward the next one the moment she is owed one', () => {
    expect(specialsDue(withRewards(first))).toBe(1)
    expect(specialProgress(withRewards(first))).toBe(0)
    expect(nextSpecialAt(withRewards(first))).toBe(first + every)
  })

  it('crosses the whole track between one special and the next', () => {
    const justAfter = withRewards(first + 1)
    expect(specialProgress(justAfter)).toBeGreaterThan(0)
    expect(specialProgress(justAfter)).toBeLessThan(0.3)
    expect(specialProgress(withRewards(first + every - 1))).toBeGreaterThan(0.8)
  })

  it('counts down the rewards left, reaching one just before it lands', () => {
    expect(rewardsToNext(withRewards(first - 3))).toBe(3)
    expect(rewardsToNext(withRewards(first - 1))).toBe(1)
    /* Zero is never shown for long: taking the reward that makes it zero is the
     * same act that moves the target on. */
    expect(rewardsToNext(withRewards(first))).toBe(every)
  })

  it('never counts down past zero', () => {
    for (let n = 0; n <= first + every * 3; n++) {
      const left = rewardsToNext(withRewards(n))
      if (left !== null) expect(left).toBeGreaterThanOrEqual(0)
    }
  })

  /*
   * At the top of the ladder there is nothing further to work toward. A zero
   * would read as "one more and it arrives" and nothing would ever arrive
   * again; `main.ts` shows a dash for null, the same honesty rule the grown-ups
   * panel follows when its sample is too small to report a tier.
   */
  it('says NOTHING rather than zero once the ladder is finished', () => {
    const top = withRewards(T(SPECIALS.length) + 5)
    expect(nextSpecialAt(top)).toBeNull()
    expect(rewardsToNext(top)).toBeNull()
    expect(specialProgress(top)).toBe(1)
  })

  it('keeps the bar and the ladder telling the same story', () => {
    /* Whenever the count says none left, one must actually be owed. */
    for (let n = 0; n <= first + every * 4; n++) {
      const f = withRewards(n)
      const left = rewardsToNext(f)
      if (left === 0) expect(specialsDue(f)).toBeGreaterThan(0)
    }
  })
})

describe('the page of what is coming — ladderView', () => {
  /*
   * Joe: *"we somehow need to hint at whats coming in the future."* The page
   * shows the next one plainly and the rest as silhouettes; these pin which
   * card is which, because that split IS the hint.
   */
  const states = (f: Flow): string[] => ladderView(f).map((r) => r.state)

  it('lists every special, in ladder order, exactly once', () => {
    expect(ladderView(withRewards(0)).map((r) => r.special.id))
      .toEqual(SPECIALS.map((s) => s.id))
  })

  it('before anything is owed: one next, the rest silhouettes', () => {
    const s = states(withRewards(0))
    expect(s[0]).toBe('next')
    expect(s.slice(1).every((x) => x === 'later')).toBe(true)
  })

  it('the one in her hand is hers, and the one after it is next', () => {
    const s = states(withRewards(first))
    expect(s.slice(0, 3)).toEqual(['yours', 'next', 'later'])
  })

  it('shows several as hers when she has let them stack up', () => {
    const s = states(withRewards(T(3)))
    expect(s.slice(0, 5)).toEqual(['yours', 'yours', 'yours', 'next', 'later'])
  })

  it('a placed one stays placed, in the colour she painted it', () => {
    const f = siteSpecial(withRewards(first + every), { q: 1, r: 0 }, 'pink')
    const view = ladderView(f)
    expect(view[0]).toMatchObject({ state: 'placed', colour: 'pink' })
    expect(view.slice(1, 4).map((r) => r.state)).toEqual(['yours', 'next', 'later'])
  })

  it('names exactly one next until the top, and none once all are owed', () => {
    for (let taken = 0; taken < first + every * (SPECIALS.length + 2); taken++) {
      const s = states(withRewards(taken))
      const due = specialsDue(withRewards(taken))
      expect(s.filter((x) => x === 'next')).toHaveLength(due >= SPECIALS.length ? 0 : 1)
      expect(s.filter((x) => x === 'yours')).toHaveLength(due)
    }
  })
})

describe('the gap between specials widens', () => {
  const step = balance.special.escalate ?? 0

  it('each gap is `escalate` wider than the one before it', () => {
    expect(T(1)).toBe(first)
    expect(T(2) - T(1)).toBe(every)
    for (let k = 2; k < SPECIALS.length; k++) {
      expect((T(k + 1) - T(k)) - (T(k) - T(k - 1))).toBe(step)
    }
  })

  it('owes the kth exactly at its threshold and not a point before', () => {
    for (let k = 1; k <= SPECIALS.length; k++) {
      expect(specialsDue(withRewards(T(k) - 1))).toBe(k - 1)
      expect(specialsDue(withRewards(T(k)))).toBe(k)
    }
  })

  it('leaves Juno, at 62 points on 10 December 2026, still owed her third', () => {
    const juno = { ...withRewards(57), gift: { points: 62, seenRewards: 57, sinceMerit: 1, highs: {} } }
    expect(specialsDue(juno)).toBe(3)
    expect(nextSpecialAt(juno)).toBe(T(4))
  })
})
