/**
 * REPAINTING A SPECIAL ITEM — how a castle becomes pink.
 *
 * Joe, 10 August: *"do we have the ability to change the colour via the texture
 * file? i would like to give the player the ability to change from a colour
 * range after winning the item, including pink and purple."*
 *
 * The answer turned out to be yes, and more cleanly than for the pets. What
 * follows is measured off the two atlases rather than reasoned about, because
 * the equivalent question for the pets took three wrong answers to settle and
 * every one of them looked right in prose.
 *
 * ## The buildings: the pack authored the colourable part as its own strip
 *
 * The medieval pack ships each building in blue, green, red and yellow. Those
 * four files are the SAME MESH with the SAME triangle count — they differ only
 * in where their UVs point. Measured on `building_home_A`, all four colourways
 * against each other:
 *
 *     382 of 470 texels are shared by all four   — stone, timber, thatch
 *      88 texels move, and only those 88
 *
 *     blue    u  31..96    v 831..992
 *     red     u 159..224   v 831..992
 *     yellow  u 287..352   v 831..992
 *     green   u 415..480   v 831..992
 *
 * Four identical 65 x 161 patches, 128 pixels apart, on one row. So "which
 * pixels are the colour" is not a heuristic here — it is a rectangle, and the
 * artist drew it. That is a far stronger position than the pet atlas, where the
 * same question needed a generated `species-base.json` and a saturation rule,
 * and where a hue rotation did nothing at all to a white animal.
 *
 * **Every building therefore ships as the BLUE colourway**, so all of them
 * sample the same rectangle and one repainted atlas serves the lot. Which
 * colourway is on disk is otherwise invisible: the strip is repainted before
 * anything is drawn.
 *
 * ## The trees: a hue rule, and the measurement that says it is safe
 *
 * `Tree_4_C_Color1` comes from the Forest pack and its own `forest_texture.png`,
 * which has no strips at all. But it does not need them:
 *
 *     Tree_4_C     212 texels — 94 green (foliage), the rest #c56632-ish trunk
 *     trees_A_large 26 texels — 16 green (foliage), the rest #ad6c4f-ish trunk
 *
 * Green-dominant (`g > r && g > b`) picks the foliage exactly and the trunk
 * browns are all red-dominant by a wide margin, so there is no borderline case
 * to get wrong. A tree keeps its trunk and changes its leaves.
 *
 * ## Lightness is preserved, and that is the whole quality of the result
 *
 * The naive version fills the region with the target colour and produces a
 * flat, dead shape — every fold and shadow the artist painted is gone. Both
 * atlases carry their form as a GRADIENT (the castle's blue runs #215297 to
 * #289ed7 across nine shades), so each texel's own lightness is kept and only
 * hue and saturation are replaced. This is the same lesson `CONTRAST_REFERENCE`
 * records for the pets from the other direction: there, normalising a narrow
 * coat onto a wide ramp AMPLIFIED the gradient into visible banding. Here the
 * ramp is left exactly as wide as it was.
 */

/** A repaintable region of an atlas: a rectangle, or "wherever green is". */
export type Region =
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'foliage' }

/**
 * The blue colourway's patch — measured across EVERY building on the ladder.
 *
 * THE FIRST VERSION WAS MEASURED FROM ONE MODEL AND WAS TOO SMALL. It came from
 * `building_home_A` alone (u 31..96, v 831..992), and every building whose
 * colour reaches outside that kept its original blue there. Joe, playing:
 * *"some bleed through from the orignal blue on the shrine, the mill and
 * particularly badly on the townhall."* Measured afterwards, that is exactly
 * what the files say:
 *
 *     well        u 35..92   v 831..992   (inside — and he did not report it)
 *     home_A/B    u 31..96   v 831..992   (inside — the one it was measured on)
 *     shrine      u 32..87   v 812..967   — 19 rows above the old top
 *     windmill    u 36..91   v 808..935   — 23 rows above
 *     church      u 17..89   v 787..992   — 44 rows above AND 14 columns left
 *     townhall    u 17..89   v 787..992   — the same, and the worst of them
 *     castle      u 44..84   v 816..993
 *
 * The lesson is the general one this project keeps paying for: a constant
 * derived from ONE sample is a guess wearing a measurement's clothes.
 *
 * ## Why this rectangle and not the union of everything
 *
 * Two things are deliberately outside it.
 *
 * **Anything at u >= 128 is another colourway's strip** — red at 159, yellow at
 * 287, green at 415 — and must never move. The watermill looks like it breaks
 * that (220 texels differ between its blue and red exports, sprawling to u 874)
 * but the far ones are `#a05f48` timber and `#9aa6ac` stone: its red export is a
 * slightly different MESH, not a different paint. Repainting those would strip
 * the colour off its walls.
 *
 * **Anything below v 768 is water.** Fifteen texels under u 128 are SHARED by
 * the blue and red exports — `#68a7d4`, `#6dafd8`, `#7bc1e2`, all at v 303..367
 * — which is the mill pond and the well's water: blue in life, and blue in
 * every colourway. A rectangle drawn round the full union would have caught
 * them and turned the well's water pink.
 *
 * Measured against all nine buildings, this rectangle covers 738 of the 743
 * team-colour texels and catches ZERO shared ones. The five it misses are the
 * watermill's, sitting among that water, and they are better left alone.
 */
export const BUILDING_STRIP: Region =
  { kind: 'rect', x: 17, y: 768, w: 89, h: 256 }

export const FOLIAGE: Region = { kind: 'foliage' }

/**
 * A stable name for a region, for use in a cache key.
 *
 * EXISTS BECAUSE OF A REAL BUG, and the bug is worth stating because the same
 * trap is one line away in any cache. `specials.ts` caches a painted atlas by
 * `atlas:colour` — and `trees_A_large` is a lowercase basename, so it samples
 * the SAME `hexagons_medieval.png` the buildings do. Two different regions of
 * one atlas therefore collided on one key: a building painted red repainted the
 * STRIP, the Whispering Wood then asked for red, got the cache hit, and was
 * handed an atlas whose FOLIAGE had never been touched. Joe, playing:
 * *"the forest did not take all colours. red and yellow still looked green."*
 *
 * The Singing Tree escaped it only by accident of naming — `Tree_4_C_Color1`
 * starts with a capital, so it draws from `forest_texture.png` and never shares
 * a key with anything. That is why the fault looked arbitrary from the outside:
 * one tree worked, the other did not, and no building ever showed it.
 */
export const regionKey = (r: Region): string =>
  (r.kind === 'rect' ? `rect:${r.x},${r.y},${r.w},${r.h}` : 'foliage')

/** sRGB 0..255 to HSL with h in turns, s and l in 0..1. */
export function toHsl(r: number, g: number, b: number): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B)
  const l = (mx + mn) / 2
  const d = mx - mn
  if (d === 0) return [0, 0, l]
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === R ? ((G - B) / d + (G < B ? 6 : 0)) / 6
    : mx === G ? ((B - R) / d + 2) / 6
      : ((R - G) / d + 4) / 6
  return [h, s, l]
}

/** The inverse. */
export function toRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v] }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const ch = (t: number): number => {
    let x = t
    if (x < 0) x += 1
    if (x > 1) x -= 1
    if (x < 1 / 6) return p + (q - p) * 6 * x
    if (x < 1 / 2) return q
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6
    return p
  }
  return [
    Math.round(ch(h + 1 / 3) * 255),
    Math.round(ch(h) * 255),
    Math.round(ch(h - 1 / 3) * 255),
  ]
}

/** `#rrggbb` to a triple. Anything unparseable comes back mid-grey. */
export function parseHex(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return [128, 128, 128]
  const n = parseInt(m[1] as string, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const isFoliage = (r: number, g: number, b: number): boolean => g > r && g > b

/**
 * Repaint one region of RGBA pixel data, in place, keeping every texel's own
 * lightness and taking the target's hue and saturation.
 *
 * Pure and DOM-free on purpose: it takes and returns bytes, so the same code
 * that runs against a `CanvasRenderingContext2D` in the browser runs against a
 * plain `Uint8ClampedArray` in a test. The pet engine could not be tested this
 * way and its three wrong answers all had to be found by eye.
 *
 * The lightness is nudged toward the target's own, not replaced by it — a
 * target of pure `#ff00ff` should not flatten a gradient that runs from a dark
 * fold to a bright edge. `BLEND` is how much of the target's lightness is
 * taken; at 0 the shape keeps exactly the artist's modelling and only the hue
 * changes, which reads as the same building in a different paint.
 */
const BLEND = 0.35

export function repaint(
  px: Uint8ClampedArray | Uint8Array, width: number, height: number,
  region: Region, hex: string,
): number {
  const [tr, tg, tb] = parseHex(hex)
  const [th, ts, tl] = toHsl(tr, tg, tb)
  let touched = 0

  const x0 = region.kind === 'rect' ? Math.max(0, region.x) : 0
  const y0 = region.kind === 'rect' ? Math.max(0, region.y) : 0
  const x1 = region.kind === 'rect' ? Math.min(width, region.x + region.w) : width
  const y1 = region.kind === 'rect' ? Math.min(height, region.y + region.h) : height

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4
      const r = px[i] as number, g = px[i + 1] as number, b = px[i + 2] as number
      if (region.kind === 'foliage' && !isFoliage(r, g, b)) continue
      /* A fully transparent texel carries no colour worth keeping and would
       * come back as a coloured fringe once the sampler blends it. */
      if ((px[i + 3] as number) === 0) continue
      const [, , l] = toHsl(r, g, b)
      const [nr, ng, nb] = toRgb(th, ts, l * (1 - BLEND) + tl * BLEND)
      px[i] = nr; px[i + 1] = ng; px[i + 2] = nb
      touched++
    }
  }
  return touched
}
