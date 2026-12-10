/**
 * WATER BESIDE A MOUNTAIN, where nothing else fits — Joe, 10 December 2026.
 *
 * The island below is Juno's own, tile for tile, from her save of that day. It
 * had two holes, at 1,4 and 3,3, that showed no socket and could take no tile:
 * grass would give the pond at 2,3 a fourth field, and water was refused only
 * because each hole touches a mountain.
 */
import { describe, it, expect } from 'vitest'
import {
  allows, canBeWater, lastResortWater, buildableSockets, landOffer, landedType,
  looksFor,
} from '../../src/island/world/coast'
import { createIsland, place, sockets } from '../../src/island/world/grid'
import type { Island, TileType } from '../../src/island/world/grid'
import { key } from '../../src/island/world/hex'
import { keypadRung } from '../../src/island/deal'

const JUNO: Array<[string, TileType]> = [
  ['0,0', 'grass'], ['1,0', 'grass'], ['1,-1', 'grass'], ['2,-1', 'water'],
  ['2,-2', 'water'], ['1,-2', 'water'], ['0,-1', 'water'], ['2,-3', 'water'],
  ['3,-1', 'water'], ['2,0', 'grass'], ['1,1', 'grass'], ['3,-2', 'water'],
  ['3,-3', 'water'], ['4,-2', 'water'], ['0,1', 'grass'], ['-1,0', 'water'],
  ['0,2', 'rock'], ['-1,1', 'water'], ['0,3', 'rock'], ['2,1', 'rock'],
  ['0,4', 'rock'], ['1,3', 'grass'], ['-1,3', 'rock'], ['-1,2', 'grass'],
  ['-1,4', 'rock'], ['1,2', 'rock'], ['-2,2', 'water'], ['-2,1', 'water'],
  ['3,0', 'grass'], ['2,2', 'grass'], ['4,-1', 'water'], ['4,0', 'water'],
  ['4,1', 'water'], ['4,2', 'grass'], ['3,2', 'grass'], ['-2,3', 'grass'],
  ['3,1', 'grass'], ['0,5', 'grass'], ['2,3', 'water'], ['1,5', 'water'],
  ['4,3', 'rock'],
]

function junosIsland(): Island {
  let i = createIsland()
  for (const [k, t] of JUNO) {
    const [q, r] = k.split(',').map(Number) as [number, number]
    i = place(i, { q, r }, t)
  }
  return i
}

const HOLES = [{ q: 1, r: 4 }, { q: 3, r: 3 }]

describe('a hex that nothing fits takes water beside a mountain', () => {
  const island = junosIsland()

  it('her two holes admit nothing under the full rules', () => {
    for (const a of HOLES) {
      expect(allows(island, a, 'grass')).toBe(false)
      expect(allows(island, a, 'water')).toBe(false)
      expect(allows(island, a, 'rock')).toBe(false)
    }
  })

  it('so both are last-resort water, glow as sockets, and offer exactly water', () => {
    const open = buildableSockets(island, sockets(island)).map(key)
    for (const a of HOLES) {
      expect(lastResortWater(island, a)).toBe(true)
      expect(canBeWater(island, a)).toBe(true)
      expect(open).toContain(key(a))
      expect(landOffer(island, a)).toEqual(['water'])
      expect(landedType(island, a, 'grass')).toBe('water')
    }
  })

  it('and filling both leaves every water tile with a clean coastline', () => {
    let filled = island
    for (const a of HOLES) filled = place(filled, a, landedType(filled, a, 'water'))
    for (const a of HOLES) expect(filled.tiles.get(key(a))).toBe('water')
    /* `looksFor` falls back to plain water where no orientation is clean; a
     * coast model on each filled hole means one was found. */
    const looks = looksFor(filled)
    for (const a of HOLES) expect(looks.get(key(a))?.kind).not.toBe('water')
  })

  it('the mountain rule still binds wherever something else fits', () => {
    /* -1,5 touches the mountain at -1,4 and the field at 0,5 and no pond:
     * grass fits, so water beside the mountain stays refused. */
    const a = { q: -1, r: 5 }
    expect(allows(island, a, 'grass')).toBe(true)
    expect(lastResortWater(island, a)).toBe(false)
    expect(canBeWater(island, a)).toBe(false)
  })
})

describe('which rungs answer on the keypad', () => {
  it('keeps the number track within five and within ten', () => {
    expect(keypadRung('add', 4)).toBe(false)
    expect(keypadRung('add', 1)).toBe(false)
    expect(keypadRung('sub', 1)).toBe(false)
  })
  it('uses the keypad on every rung that reaches past ten', () => {
    for (const level of [2, 3, 5, 6, 7]) expect(keypadRung('add', level)).toBe(true)
    for (const level of [2, 3]) expect(keypadRung('sub', level)).toBe(true)
  })
})
