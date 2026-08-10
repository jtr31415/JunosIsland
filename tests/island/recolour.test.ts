/**
 * REPAINTING A SPECIAL ITEM — the pixel rules, against the REAL atlases.
 *
 * The pet colour engine needed three attempts and every wrong answer was found
 * by Joe looking at a screenshot, because the rule lived inside a canvas that
 * no test could reach. `recolour.ts` takes and returns bytes for exactly that
 * reason, so the rules below are checked against the actual shipped PNGs rather
 * than against a fixture somebody wrote to agree with the code.
 *
 * The three properties that matter, and each of them is a way the pet engine
 * went wrong at least once:
 *
 *   1. It repaints the RIGHT pixels — the artist's colour strip, not the stone.
 *   2. It repaints ONLY those, so nothing else on a shared atlas moves.
 *   3. It keeps the artist's shading, because a flat fill kills the form.
 */
import { describe, it, expect } from 'vitest'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
/* The project's own PNG decoder, used by `npm run pets:atlas` for the same job:
 * reading real shipped pixels rather than a fixture. It is plain JS with no
 * types, and typing it for one test would be more code than the test. */
// @ts-expect-error - untyped .mjs helper, deliberately
import { decodePng } from '../../tools/pets/png.mjs'
import {
  repaint, BUILDING_STRIP, FOLIAGE, toHsl, toRgb, parseHex, regionKey,
} from '../../src/island/world/recolour'
import { SPECIAL_COLOURS, colourById, DEFAULT_COLOUR } from '../../src/island/special'

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '../../src/island/public')

/** The real shipped atlas, decoded, as a fresh mutable copy each time. */
function atlas(name: string): { px: Uint8ClampedArray; w: number; h: number } {
  const img = decodePng(resolve(PUBLIC, 'special', name)) as
    { w: number; h: number; px: Uint8Array }
  return { px: new Uint8ClampedArray(img.px), w: img.w, h: img.h }
}

const PINK = SPECIAL_COLOURS.find(c => c.id === 'pink')?.hex ?? '#ec4899'
const at = (a: { px: Uint8ClampedArray; w: number }, x: number, y: number): number[] => {
  const i = (y * a.w + x) * 4
  return [a.px[i] as number, a.px[i + 1] as number, a.px[i + 2] as number]
}

describe('the colour conversions round-trip', () => {
  it('survives a there-and-back for every palette colour', () => {
    for (const c of SPECIAL_COLOURS) {
      const [r, g, b] = parseHex(c.hex)
      const [h, s, l] = toHsl(r, g, b)
      const [r2, g2, b2] = toRgb(h, s, l)
      expect(Math.abs(r2 - r)).toBeLessThanOrEqual(1)
      expect(Math.abs(g2 - g)).toBeLessThanOrEqual(1)
      expect(Math.abs(b2 - b)).toBeLessThanOrEqual(1)
    }
  })

  it('reads a grey as having no hue and no saturation', () => {
    expect(toHsl(128, 128, 128)[1]).toBe(0)
  })

  it('does not throw on rubbish, it returns a grey', () => {
    expect(parseHex('not a colour')).toEqual([128, 128, 128])
  })
})

describe('the buildings — the strip the artist drew', () => {
  /*
   * The measurement this whole feature rests on. All four colourways of
   * `building_home_A` share 382 of their 470 texels; the 88 that differ sit in
   * four identical 65x161 patches at u 31, 159, 287 and 415, all at v 831..992.
   * `BUILDING_STRIP` is the blue one, and every building ships as blue so one
   * repaint serves them all.
   */
  it('repaints the blue strip and nothing outside it', () => {
    const a = atlas('hexagons_medieval.png')
    const before = { stone: at(a, 600, 400), strip: at(a, 60, 900) }
    const touched = repaint(a.px, a.w, a.h, BUILDING_STRIP, PINK)

    expect(touched).toBeGreaterThan(1000)
    /* Stone, timber and thatch live far to the right and must not move. */
    expect(at(a, 600, 400)).toEqual(before.stone)
    expect(at(a, 60, 900)).not.toEqual(before.strip)
  })

  it('leaves the other three colourways' + ' strips alone', () => {
    const a = atlas('hexagons_medieval.png')
    /* Red at u 159, yellow at 287, green at 415 — all at the same v. */
    const before = [159, 287, 415].map(u => at(a, u + 20, 900))
    repaint(a.px, a.w, a.h, BUILDING_STRIP, PINK)
    expect([159, 287, 415].map(u => at(a, u + 20, 900))).toEqual(before)
  })

  /*
   * A flat fill is the obvious implementation and it is the one that looks
   * dead: the castle's blue runs #215297 to #289ed7 across nine shades, and
   * that gradient IS the modelling — the folds, the shadowed side, the lit
   * edge. Losing it turns a castle into a castle-shaped sticker.
   */
  it('keeps the artist\'s shading rather than flooding one colour', () => {
    /*
     * Asserted as a COMPARISON against the original, not as an absolute count,
     * and that is the point of this test rather than a detail of it. The first
     * version demanded "more than four distinct lightnesses" and failed at
     * three — because three is the truth: the pack's blue runs #215297 to
     * #289ed7, a lightness span of about 0.14, so the gradient this has to
     * preserve is genuinely narrow. A test that had been "fixed" by lowering
     * the number to three would have passed just as happily against a flat
     * fill of a colour that happened to dither.
     *
     * So: measure the spread before, measure it after, and require that almost
     * all of it survives. That is the property — and it is the one the pet
     * engine got wrong in the other direction, where normalising a narrow coat
     * onto a wide ramp amplified the gradient into visible banding.
     */
    const spread = (a: { px: Uint8ClampedArray; w: number }): number => {
      let lo = 1, hi = 0
      for (let y = 840; y < 980; y += 3) {
        for (let x = 35; x < 92; x += 3) {
          const [r, g, b] = at(a, x, y) as [number, number, number]
          const l = toHsl(r, g, b)[2]
          if (l < lo) lo = l
          if (l > hi) hi = l
        }
      }
      return hi - lo
    }
    const a = atlas('hexagons_medieval.png')
    const before = spread(a)
    repaint(a.px, a.w, a.h, BUILDING_STRIP, PINK)
    const after = spread(a)

    expect(before).toBeGreaterThan(0.05)
    expect(after).toBeGreaterThan(before * 0.6)
  })

  it('actually lands on the colour asked for', () => {
    const a = atlas('hexagons_medieval.png')
    repaint(a.px, a.w, a.h, BUILDING_STRIP, PINK)
    const [wantH] = toHsl(...(parseHex(PINK) as [number, number, number]))
    const [r, g, b] = at(a, 60, 900) as [number, number, number]
    const [gotH, gotS] = toHsl(r, g, b)
    expect(gotS).toBeGreaterThan(0.2)
    /* Hue is a circle: compare the short way round. */
    const d = Math.min(Math.abs(gotH - wantH), 1 - Math.abs(gotH - wantH))
    expect(d).toBeLessThan(0.02)
  })

  it('can paint every colour on the palette without touching the stone', () => {
    for (const c of SPECIAL_COLOURS) {
      const a = atlas('hexagons_medieval.png')
      const stone = at(a, 600, 400)
      expect(repaint(a.px, a.w, a.h, BUILDING_STRIP, c.hex)).toBeGreaterThan(0)
      expect(at(a, 600, 400)).toEqual(stone)
    }
  })
})

describe('the trees — foliage by hue, trunk untouched', () => {
  /*
   * Measured: `Tree_4_C_Color1` samples 212 texels of `forest_texture.png`, 94
   * of them green foliage and the rest #c56632-ish trunk. Green-dominant picks
   * the foliage exactly and every trunk brown is red-dominant by a margin, so
   * there is no borderline texel to get wrong.
   */
  it('repaints green and leaves brown alone', () => {
    const a = atlas('forest_texture.png')

    /* Find a real green and a real brown in the shipped atlas. */
    let green: [number, number] | null = null
    let brown: [number, number] | null = null
    for (let y = 0; y < a.h && (!green || !brown); y += 3) {
      for (let x = 0; x < a.w && (!green || !brown); x += 3) {
        const [r, g, b] = at(a, x, y) as [number, number, number]
        if (!green && g > r + 20 && g > b + 20) green = [x, y]
        if (!brown && r > g + 40 && r > b + 40) brown = [x, y]
      }
    }
    expect(green).not.toBeNull()
    expect(brown).not.toBeNull()

    const brownBefore = at(a, ...(brown as [number, number]))
    const greenBefore = at(a, ...(green as [number, number]))
    const touched = repaint(a.px, a.w, a.h, FOLIAGE, PINK)

    expect(touched).toBeGreaterThan(0)
    expect(at(a, ...(green as [number, number]))).not.toEqual(greenBefore)
    expect(at(a, ...(brown as [number, number]))).toEqual(brownBefore)
  })

  /* Idempotent in the sense that matters: repainting a repainted atlas with the
   * same colour must not creep. Pink is not green, so the second pass finds
   * nothing left to do — which is the honest behaviour and worth pinning,
   * because it means a re-sync cannot slowly wash an item out. */
  it('does not keep eating the tree on a second pass', () => {
    const a = atlas('forest_texture.png')
    const first = repaint(a.px, a.w, a.h, FOLIAGE, PINK)
    const second = repaint(a.px, a.w, a.h, FOLIAGE, PINK)
    expect(first).toBeGreaterThan(0)
    expect(second).toBeLessThan(first)
  })
})

describe('what it refuses to do', () => {
  it('leaves fully transparent texels alone, so no coloured fringe appears', () => {
    const px = new Uint8ClampedArray([0, 0, 0, 0, 10, 200, 10, 255])
    repaint(px, 2, 1, FOLIAGE, PINK)
    expect([...px.slice(0, 4)]).toEqual([0, 0, 0, 0])
    expect([...px.slice(4, 7)]).not.toEqual([10, 200, 10])
  })

  it('clips a rectangle that runs off the atlas rather than wrapping', () => {
    const px = new Uint8ClampedArray(4 * 4)
    px.fill(200)
    expect(() => repaint(px, 2, 2, { kind: 'rect', x: 1, y: 1, w: 99, h: 99 }, PINK))
      .not.toThrow()
  })
})

/**
 * THE SEAM, which is where this actually broke.
 *
 * `repaint` takes a HEX. `PlacedSpecial.colour` holds an ID. Every test above
 * feeds `repaint` a hex and passes; the game's only caller handed it the id, so
 * `parseHex('pink')` fell to its mid-grey default and every special rendered
 * colourless. Two well-tested sides, nothing across the middle — the same shape
 * as `main.ts` hardcoding `stage: 1` past a correct stage machine.
 *
 * So this asserts the CONVERSION exists and is total: every id on the palette
 * resolves to a hex that `parseHex` genuinely understands, and no id is ever
 * mistakable for one.
 */
describe('a colour id is not a hex, and something must convert', () => {
  it('resolves every palette id to a hex parseHex can read', () => {
    for (const c of SPECIAL_COLOURS) {
      expect(colourById(c.id)?.hex).toBe(c.hex)
      expect(parseHex(c.hex)).not.toEqual([128, 128, 128])
    }
  })

  /* The failure itself, pinned. If someone "simplifies" by passing the id
   * straight through again, this is what says so. */
  it('turns an id passed as a colour into grey, which is why nothing may', () => {
    for (const c of SPECIAL_COLOURS) {
      expect(parseHex(c.id)).toEqual([128, 128, 128])
    }
    const px = new Uint8ClampedArray([40, 160, 60, 255])
    repaint(px, 1, 1, FOLIAGE, 'pink')
    const [r, g, b] = [px[0] as number, px[1] as number, px[2] as number]
    expect(r).toBe(g)
    expect(g).toBe(b)
  })

  /* And the shape that must hold: the DEFAULT must resolve too, or an item
   * placed before she ever picked a colour renders grey on every load. */
  it('resolves the default', () => {
    expect(colourById(DEFAULT_COLOUR)).not.toBeNull()
  })
})

/**
 * THE CACHE KEY — the bug Joe found by playing.
 *
 * *"the forest did not take all colours. red and yellow still looked green.
 * have not seen that on other special items."*
 *
 * `trees_A_large` is a lowercase basename, so it samples the SAME
 * `hexagons_medieval.png` the buildings do. The painted-atlas cache was keyed
 * `atlas:colour`, so the strip repaint and the foliage repaint collided: a
 * building painted red cached an atlas whose foliage was untouched, and the
 * Whispering Wood asking for red got that one back and stayed green.
 *
 * The Singing Tree escaped only by accident of naming — `Tree_4_C_Color1`
 * starts with a capital, so it draws from `forest_texture.png` and shares a key
 * with nothing. That is why the fault looked arbitrary: one tree wrong, one
 * tree right, no building affected.
 */
describe('two regions of one atlas are cached apart', () => {
  it('gives the strip and the foliage different keys', () => {
    expect(regionKey(BUILDING_STRIP)).not.toBe(regionKey(FOLIAGE))
  })

  it('is stable for the same region, so nothing is repainted twice', () => {
    expect(regionKey(BUILDING_STRIP)).toBe(regionKey({ ...BUILDING_STRIP }))
    expect(regionKey(FOLIAGE)).toBe(regionKey({ kind: 'foliage' }))
  })

  it('separates two rectangles that differ anywhere', () => {
    const a = { kind: 'rect', x: 31, y: 831, w: 66, h: 162 } as const
    expect(regionKey(a)).not.toBe(regionKey({ ...a, x: 159 }))
    expect(regionKey(a)).not.toBe(regionKey({ ...a, h: 1 }))
  })

  /*
   * The property the key exists to protect, asserted on the pixels rather than
   * on the string: painting one atlas two ways with the SAME colour must give
   * two different results, or one of the two callers is being lied to.
   */
  it('really does produce two different atlases for one colour', () => {
    const strip = atlas('hexagons_medieval.png')
    const leaves = atlas('hexagons_medieval.png')
    repaint(strip.px, strip.w, strip.h, BUILDING_STRIP, PINK)
    repaint(leaves.px, leaves.w, leaves.h, FOLIAGE, PINK)
    expect(Array.from(strip.px)).not.toEqual(Array.from(leaves.px))
  })
})
