/**
 * @vitest-environment jsdom
 *
 * SPECIAL ITEMS ON THE GROUND — the half that touches Three.
 *
 * `special.test.ts` holds the rules; this holds the wiring, and the wiring is
 * where this project's bugs have actually lived. Four features have shipped
 * fully unit-tested and completely inert because the object connecting them to
 * the game was asserted by nothing, and three of the four faults in the growing
 * plot were invisible from either side of its seam. So everything below drives
 * the REAL prop field and the REAL special field against the real scene graph,
 * and the only thing stubbed is the loader, because it is I/O.
 *
 * The two questions that matter and that no unit test on either side can ask:
 *
 *   1. Does a special actually stand where she put it, at a size that fits?
 *   2. Does *"overriding what is there already"* really override — is the tree
 *      gone, is it gone from the pet's obstacle list too, and does the prop
 *      field stay stood down when the island is re-dressed on the next load?
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as THREE from 'three'

/**
 * Stand-ins at the MEASURED aspect ratios of the real pack, because a fit is
 * the whole subject of one block below. The castle really is 1.98 x 3.98 x 2.26
 * and the well really is 0.65 x 0.83 x 0.75 — read off their own glTF position
 * accessors — so `capInto` gets the same numbers here that it gets in the game.
 */
const SIZES: Record<string, [number, number, number]> = {
  building_castle_blue: [1.98, 3.98, 2.26],
  building_well_blue: [0.65, 0.83, 0.75],
  building_home_A_blue: [0.79, 0.93, 0.85],
}
const dead = vi.hoisted(() => new Set<string>())

vi.mock('three/examples/jsm/loaders/GLTFLoader.js', async () => {
  const T = await import('three')
  class GLTFLoader {
    async loadAsync(url: string): Promise<{ scene: THREE.Group }> {
      for (const bad of dead) {
        /* What a 404 from the dev server really does: it answers with
         * index.html and GLTFLoader throws on the leading `<`. */
        if (url.includes(bad)) throw new SyntaxError(`Unexpected token '<' — ${url}`)
      }
      const name = (url.split('/').pop() ?? '').replace(/\.(gltf|glb)$/, '')
      const [w, h, d] = ((): [number, number, number] => {
        const known = (SIZES as Record<string, [number, number, number] | undefined>)[name]
        if (known) return known
        return /^Tree_/.test(name) ? [0.5, 2.4, 0.5]
          : /^(Grass|Bush|Rock)_/.test(name) ? [0.9, 0.5, 0.9]
            : [1.4, 1.3, 1.4]
      })()
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial())
      mesh.position.y = h / 2
      const scene = new T.Group()
      /*
       * NAMED `Scene`, AS THE REAL LOADER DOES — and this line is the whole
       * reason the fix it guards exists.
       *
       * The stub used to set this to the file's basename, which the real
       * GLTFLoader never does: a glTF scene carries whatever the exporter
       * called it, and KayKit's is `Scene`. Every assertion below of the form
       * "find the child called `building_castle_blue`" therefore passed against
       * a fact the stub had invented, and the models did not appear at all the
       * first time a browser was pointed at them. `specials.ts` now names the
       * object itself; this stub is deliberately unhelpful so that if it ever
       * stops doing so, these tests go red instead of the workbench.
       */
      scene.name = 'Scene'
      scene.add(mesh)
      return { scene }
    }
  }
  return { GLTFLoader }
})

import { createPropField } from '../../src/island/world/props'
import {
  createSpecialField, capInto, SPECIAL_FIT,
} from '../../src/island/world/specials'
import { toWorld, hexOwning, key } from '../../src/island/world/hex'
import type { Axial } from '../../src/island/world/hex'
import type { Surface } from '../../src/island/world/tiles'
import type { Island, TileType } from '../../src/island/world/grid'
import { SPECIALS } from '../../src/island/special'
import { createLighting } from '../../src/island/lighting'
import meadowDay from '../../src/island/lighting/presets/meadow-day.json'
import type { LightingPreset } from '../../src/island/lighting'

const HEX = 1.1545
const flat: Surface = { heightAt: () => 0, groundAt: () => 'green' }
const sloped: Surface = { heightAt: () => 0.42, groundAt: () => 'green' }

const island = (...cells: Array<[string, TileType]>): Island =>
  ({ tiles: new Map<string, TileType>(cells) })

/** Everything the group holds, with its world centre. */
function centres(g: THREE.Object3D): Array<{ x: number; z: number }> {
  g.updateMatrixWorld(true)
  return g.children.map((c) => {
    const box = new THREE.Box3().setFromObject(c)
    const at = box.getCenter(new THREE.Vector3())
    return { x: at.x, z: at.z }
  })
}

function sizeOf(o: THREE.Object3D): { w: number; h: number } {
  o.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(o)
  return {
    w: Math.max(b.max.x - b.min.x, b.max.z - b.min.z),
    h: b.max.y - b.min.y,
  }
}

beforeEach(() => {
  dead.clear()
  createLighting(null, meadowDay as LightingPreset)
  /* The atlas fetch is I/O and never resolves under jsdom, so `props.sync`
   * hangs on its first await without this — the same spy `missing-model` and
   * `shadow` install, for the same reason. */
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockResolvedValue(new THREE.Texture())
})

describe('capInto shrinks but never enlarges', () => {
  const boxOf = (w: number, h: number, d: number): THREE.Object3D => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial())
    const g = new THREE.Group()
    g.add(m)
    return g
  }

  it('brings the castle inside the hex', () => {
    const o = boxOf(1.98, 3.98, 2.26)
    capInto(o, SPECIAL_FIT.width, SPECIAL_FIT.height)
    const { w, h } = sizeOf(o)
    expect(w).toBeLessThanOrEqual(SPECIAL_FIT.width + 1e-6)
    expect(h).toBeLessThanOrEqual(SPECIAL_FIT.height + 1e-6)
  })

  /*
   * THE WHOLE REASON THIS IS NOT `fitInto`. Run the well through the standard
   * fit and it is scaled UP 2.07x to fill the same box the castle fills, so the
   * first rung of the ladder is the same size as the last and the pack's own
   * sense of scale — a well is small because a well is small — is destroyed.
   */
  it('leaves the well exactly as the artist drew it', () => {
    const o = boxOf(0.65, 0.83, 0.75)
    const s = capInto(o, SPECIAL_FIT.width, SPECIAL_FIT.height)
    expect(s).toBe(1)
    expect(sizeOf(o).w).toBeCloseTo(0.75, 6)
  })

  it('keeps the castle taller than the well, by more than a little', () => {
    const castle = boxOf(1.98, 3.98, 2.26)
    const well = boxOf(0.65, 0.83, 0.75)
    capInto(castle, SPECIAL_FIT.width, SPECIAL_FIT.height)
    capInto(well, SPECIAL_FIT.width, SPECIAL_FIT.height)
    expect(sizeOf(castle).h).toBeGreaterThan(sizeOf(well).h * 2)
  })
})

describe('hexOwning decides by nearest centre', () => {
  const at = (a: Axial): { x: number; z: number } => toWorld(a, HEX)

  it('owns its own centre and not its neighbour\'s', () => {
    const home = at({ q: 0, r: 0 })
    expect(hexOwning(home.x, home.z, { q: 0, r: 0 }, HEX)).toBe(true)
    const next = at({ q: 1, r: 0 })
    expect(hexOwning(next.x, next.z, { q: 0, r: 0 }, HEX)).toBe(false)
  })

  /*
   * The case a radius test cannot get right. A pointy-top hex reaches `size`
   * (1.1545) at its corners and `size·√3/2` (1.0) at its flats, so a radius of
   * 1.0 loses this point and a radius of 1.1545 steals from next door.
   */
  it('owns a point out at its own corner, which a radius test would lose', () => {
    const corner = { x: 0, z: HEX * 0.98 }
    expect(Math.hypot(corner.x, corner.z)).toBeGreaterThan(1.0)
    expect(hexOwning(corner.x, corner.z, { q: 0, r: 0 }, HEX)).toBe(true)
  })

  it('does not steal a point sitting just over the flat', () => {
    const over = { x: 1.05, z: 0 }
    expect(hexOwning(over.x, over.z, { q: 0, r: 0 }, HEX)).toBe(false)
    expect(hexOwning(over.x, over.z, { q: 1, r: 0 }, HEX)).toBe(true)
  })
})

describe('a special stands where she put it', () => {
  it('arrives on the hex, on the ground, once', async () => {
    const f = createSpecialField()
    await f.sync([{ at: { q: 2, r: 0 }, id: 'castle' }], HEX, flat)
    const w = toWorld({ q: 2, r: 0 }, HEX)
    const model = f.group.children.find((c) => c.name === 'building_castle_blue')
    expect(model).toBeDefined()
    expect(model?.position.x).toBeCloseTo(w.x, 6)
    expect(model?.position.z).toBeCloseTo(w.z, 6)
    expect(f.standing()).toEqual(['2,0'])
  })

  it('sits ON a sloped surface rather than at zero', async () => {
    const f = createSpecialField()
    await f.sync([{ at: { q: 1, r: 0 }, id: 'well' }], HEX, sloped)
    const model = f.group.children.find((c) => c.name === 'building_well_blue')
    expect(model?.position.y).toBeCloseTo(0.42, 6)
  })

  /* Called on every flow change, so a second pass must not stack a second
   * castle on the same hex — the same contract `props.sync` keeps. */
  it('is idempotent across repeated syncs', async () => {
    const f = createSpecialField()
    const placed = [{ at: { q: 1, r: 0 }, id: 'well' }]
    await f.sync(placed, HEX, flat)
    const first = f.group.children.length
    await f.sync(placed, HEX, flat)
    await f.sync(placed, HEX, flat)
    expect(f.group.children.length).toBe(first)
    expect(f.obstacles()).toHaveLength(1)
  })

  it('gives pets something to walk round, and the egg something to avoid', async () => {
    const f = createSpecialField()
    await f.sync([{ at: { q: 1, r: 0 }, id: 'castle' }], HEX, flat)
    expect(f.obstacles()[0]?.r).toBeGreaterThan(0.4)
    expect(f.clutter()[0]?.r).toBeGreaterThan(0.5)
  })

  /*
   * The four-times-paid lesson, aimed at the await inside this loop: one model
   * that will not fetch costs that model and never the ones after it.
   */
  it('loses only the one that will not load', async () => {
    dead.add('building_well_blue')
    const f = createSpecialField()
    await f.sync([
      { at: { q: 1, r: 0 }, id: 'well' },
      { at: { q: 2, r: 0 }, id: 'castle' },
    ], HEX, flat)
    expect(f.group.children.some((c) => c.name === 'building_castle_blue')).toBe(true)
  })

  it('skips an id this build does not know without stopping', async () => {
    const f = createSpecialField()
    await f.sync([
      { at: { q: 1, r: 0 }, id: 'building_tower_cannon' },
      { at: { q: 2, r: 0 }, id: 'castle' },
    ], HEX, flat)
    expect(f.group.children.some((c) => c.name === 'building_castle_blue')).toBe(true)
  })

  /* A tree gets a halo of sparkles and a building does not — Joe asked for the
   * effect on the trees specifically. */
  it('gives a tree a halo of sparkles and a building none', async () => {
    const tree = SPECIALS.find(x => x.kind === 'tree')
    const f = createSpecialField()
    await f.sync([
      { at: { q: 1, r: 0 }, id: tree?.id ?? '', colour: 'pink' },
      { at: { q: 2, r: 0 }, id: 'castle', colour: 'pink' },
    ], HEX, flat)
    const haloes = f.group.children.filter(c => c.name === 'sparkles')
    expect(haloes).toHaveLength(1)
    expect(haloes[0]?.children.length).toBeGreaterThan(4)
  })
})

describe('claim — Joe\'s "overriding what is there already"', () => {
  const four = island(
    ['0,0', 'grass'], ['1,0', 'grass'], ['2,0', 'grass'], ['0,1', 'grass'],
  )

  it('takes away what is growing on the hex, and leaves the neighbours alone', async () => {
    const p = createPropField()
    await p.sync(four, HEX, flat)
    const before = centres(p.group).length
    expect(before).toBeGreaterThan(0)

    const target: Axial = { q: 1, r: 0 }
    const onTarget = centres(p.group).filter((c) => hexOwning(c.x, c.z, target, HEX)).length
    expect(onTarget).toBeGreaterThan(0)

    p.claim(target, HEX)

    expect(centres(p.group).filter((c) => hexOwning(c.x, c.z, target, HEX))).toHaveLength(0)
    expect(centres(p.group).length).toBe(before - onTarget)
  })

  /*
   * The half that is invisible from the scene graph and would have been the
   * real bug: a pet still walking round a tree that is not there any more, and
   * the next tile along refusing to plant anything near a ghost.
   */
  it('takes it out of the obstacle list too', async () => {
    const p = createPropField()
    await p.sync(four, HEX, flat)
    const target: Axial = { q: 1, r: 0 }
    const mine = (e: { x: number; z: number }): boolean => hexOwning(e.x, e.z, target, HEX)
    expect(p.obstacles().some(mine) || p.clutter().some(mine)).toBe(true)

    p.claim(target, HEX)

    expect(p.obstacles().some(mine)).toBe(false)
    expect(p.clutter().some(mine)).toBe(false)
  })

  /*
   * The reload case, and the one that would have shipped broken. `props.sync`
   * is a loop over every tile that runs on every load; if a claimed hex were
   * not closed to it, the next load would plant a tree back inside her castle
   * and she would have to watch it happen. `placed` being permanent for the
   * session is a bug in PB-053's context and the requirement here.
   */
  it('stays claimed when the island is dressed again', async () => {
    const p = createPropField()
    await p.sync(four, HEX, flat)
    const target: Axial = { q: 1, r: 0 }
    p.claim(target, HEX)

    await p.sync(four, HEX, flat)
    await p.sync(four, HEX, flat)

    expect(centres(p.group).filter((c) => hexOwning(c.x, c.z, target, HEX))).toHaveLength(0)
  })

  it('claims an undressed hex before anything grows on it', async () => {
    const p = createPropField()
    const target: Axial = { q: 2, r: 0 }
    p.claim(target, HEX)
    await p.sync(four, HEX, flat)
    expect(centres(p.group).filter((c) => hexOwning(c.x, c.z, target, HEX))).toHaveLength(0)
  })

  it('is safe to call twice, which the load path will do', async () => {
    const p = createPropField()
    await p.sync(four, HEX, flat)
    const target: Axial = { q: 1, r: 0 }
    p.claim(target, HEX)
    const after = centres(p.group).length
    p.claim(target, HEX)
    expect(centres(p.group).length).toBe(after)
  })
})

describe('the two fields together — a castle on a dressed hex', () => {
  /*
   * The whole feature, end to end, through both real ports: her island is
   * dressed, she sites a castle on a hex that already has a tree on it, and the
   * result has to be a castle and no tree — with the pets told about the castle
   * and not about the tree.
   */
  it('replaces the scenery and hands the obstacle over', async () => {
    const p = createPropField()
    const s = createSpecialField()
    const four = island(['0,0', 'grass'], ['1,0', 'grass'], ['2,0', 'grass'], ['0,1', 'grass'])
    await p.sync(four, HEX, flat)

    const target: Axial = { q: 1, r: 0 }
    const mine = (e: { x: number; z: number }): boolean => hexOwning(e.x, e.z, target, HEX)

    p.claim(target, HEX)
    await s.sync([{ at: target, id: 'castle' }], HEX, flat)

    expect(centres(p.group).some(mine)).toBe(false)
    expect(p.obstacles().some(mine)).toBe(false)
    expect(centres(s.group).some(mine)).toBe(true)
    expect(s.obstacles().some(mine)).toBe(true)
    expect(s.standing()).toContain(key(target))
  })
})

/**
 * THE PREVIEW — what she is asked to confirm.
 *
 * Joe: *"once achieved, user can select colour then places on the map, then is
 * asked to confirm or given the option to recolour and/or replace one last
 * time."* That last step is only honest if the thing standing on her island IS
 * the thing she gets, and only safe if saying no costs her nothing.
 */
describe('a preview stands there without being placed', () => {
  it('shows up on the hex, in its own group', async () => {
    const f = createSpecialField()
    await f.preview({ at: { q: 1, r: 0 }, id: 'castle', colour: 'pink' }, HEX, flat)
    const ghost = f.group.children.find(c => c.name === 'special-preview')
    expect(ghost?.children.some(c => c.name === 'building_castle_blue')).toBe(true)
  })

  /*
   * THE HALF THAT MATTERS. A preview is a question. Registering an obstacle
   * would send the pets walking around a castle that may never exist; marking
   * the hex `standing` would make `sync` skip it after she confirms, so the
   * real one would never arrive.
   */
  it('tells the pets nothing and claims nothing', async () => {
    const f = createSpecialField()
    await f.preview({ at: { q: 1, r: 0 }, id: 'castle', colour: 'pink' }, HEX, flat)
    expect(f.obstacles()).toHaveLength(0)
    expect(f.clutter()).toHaveLength(0)
    expect(f.standing()).toHaveLength(0)
  })

  it('goes away completely when she says no', async () => {
    const f = createSpecialField()
    await f.preview({ at: { q: 1, r: 0 }, id: 'castle', colour: 'pink' }, HEX, flat)
    await f.preview(null, HEX, flat)
    const ghost = f.group.children.find(c => c.name === 'special-preview')
    expect(ghost?.children ?? []).toHaveLength(0)
  })

  /* Recolouring re-previews in place rather than stacking a second castle on
   * the first — she may try all eight paints before saying yes. */
  it('replaces rather than stacks when she tries another colour', async () => {
    const f = createSpecialField()
    for (const colour of ['pink', 'purple', 'gold', 'teal']) {
      await f.preview({ at: { q: 1, r: 0 }, id: 'castle', colour }, HEX, flat)
    }
    const ghost = f.group.children.find(c => c.name === 'special-preview')
    expect(ghost?.children.filter(c => c.name === 'building_castle_blue')).toHaveLength(1)
  })

  it('moves cleanly when she picks a different hex', async () => {
    const f = createSpecialField()
    await f.preview({ at: { q: 1, r: 0 }, id: 'castle', colour: 'pink' }, HEX, flat)
    await f.preview({ at: { q: 2, r: 0 }, id: 'castle', colour: 'pink' }, HEX, flat)
    const ghost = f.group.children.find(c => c.name === 'special-preview')
    const models = ghost?.children.filter(c => c.name === 'building_castle_blue') ?? []
    expect(models).toHaveLength(1)
    expect(models[0]?.position.x).toBeCloseTo(toWorld({ q: 2, r: 0 }, HEX).x, 6)
  })

  /*
   * And the seam: confirming must still stand the REAL one up. If a preview had
   * marked the hex done, `sync` would skip it and she would tap yes on a castle
   * that then vanished — the preview being the only thing she ever saw.
   */
  it('does not stop the real one arriving once she confirms', async () => {
    const f = createSpecialField()
    await f.preview({ at: { q: 1, r: 0 }, id: 'castle', colour: 'pink' }, HEX, flat)
    await f.preview(null, HEX, flat)
    await f.sync([{ at: { q: 1, r: 0 }, id: 'castle', colour: 'pink' }], HEX, flat)
    expect(f.standing()).toContain('1,0')
    expect(f.obstacles()).toHaveLength(1)
  })

  it('gives a previewed tree its sparkles, so the effect is judged too', async () => {
    const tree = SPECIALS.find(x => x.kind === 'tree')
    const f = createSpecialField()
    await f.preview({ at: { q: 1, r: 0 }, id: tree?.id ?? '', colour: 'pink' }, HEX, flat)
    const ghost = f.group.children.find(c => c.name === 'special-preview')
    expect(ghost?.children.some(c => c.name === 'sparkles')).toBe(true)
  })
})
