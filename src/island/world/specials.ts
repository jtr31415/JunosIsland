/**
 * THE SPECIAL ITEMS ON THE ISLAND — loading them, standing them up, and
 * telling the pets to walk round them.
 *
 * `src/island/special.ts` is the rules half of this feature: what the ladder
 * is, when one is owed, and where it may stand. This is the half that touches
 * Three. The two are kept apart for the reason the whole `world/` layer is —
 * `special.ts` is imported by `save.ts`, and dragging a renderer into the save
 * path is the mistake `unlock.ts` and `opened.ts` carry a warning about.
 *
 * ## Why this is not just another entry in `props.ts`
 *
 * The prop field DRESSES a hex: it decides what grows there from a hash of the
 * coordinate, plants it once, and marks the hex done for the session. A special
 * is the opposite in every respect that matters — the child decides, the choice
 * is saved, and it must survive a reload identically. Bolting that onto
 * `sync()` would mean the hash path and the save path both writing into the
 * same flat group and the same three footprint arrays, and the first bug would
 * be a tree and a castle in the same square metre.
 *
 * So specials get their own field and their own group, and `props.claim()` is
 * the one line of contact: the hex a special stands on is taken off the prop
 * field permanently, and anything already growing there is removed. That is
 * Joe's *"overriding what is there already"*, and `claim` is where it happens.
 *
 * ## What is measured rather than assumed
 *
 * The castle is 1.98 x 3.98 x 2.26 in its own units, against a hex that is 2.0
 * across the flats and 2.309 corner to corner. So it very nearly fits a hex at
 * NATIVE SIZE, which is exactly the finding that made mountains stop being
 * scaled: *"the pack already sized them to a hex"*. Every building in this pack
 * was drawn for the same hex these tiles came from, so their sizes relative to
 * each other and to the ground are already right and the only thing worth doing
 * is stopping the biggest from overhanging.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { toWorld, key } from './hex'
import type { Surface } from './tiles'
import { footprintBelow, WALKING_HEIGHT, shadowUnder } from './props'
import { flattenImported } from '../lighting'
import { specialById } from '../special'
import type { PlacedSpecial } from '../special'

/**
 * How much of a hex a special may take, and how tall it may stand.
 *
 * Width is capped inside the hex's 2.0 flats so a green rim always shows and
 * the tile still reads as her field with a thing on it — the same reading
 * `FITS.big` was chosen for, and the opposite of a mountain hex, which is
 * terrain and covers its own tile.
 *
 * Height is generous on purpose. The castle is nearly four units tall against a
 * pet's 0.24, and cutting it to the width cap would make the fairy-tale finale
 * a bungalow.
 */
export const SPECIAL_FIT = { width: 1.55, height: 2.4 } as const

/**
 * Shrink to fit, but NEVER ENLARGE — which is the whole reason this is not
 * `fitInto`.
 *
 * `fitInto` scales an object to fill the box it is given, in both directions,
 * and that is right for what it does: the forest pack varies ninefold within
 * one family, so a rock has no meaningful native size and the fit is the only
 * thing that decides it.
 *
 * These buildings are the opposite case. They come from the pack that drew
 * these tiles and they are already in scale WITH EACH OTHER — a well is small
 * because a well is small. Run them through `fitInto` and the well is blown up
 * 2.07x to fill the same box as the castle, so the ladder's whole sense of
 * scale is destroyed at the first rung and the reward for a hundred pages of
 * reading is a bungalow-sized bucket. So: cap the overhang, keep the pack's own
 * proportions, and let a small thing be small.
 */
export function capInto(o: THREE.Object3D, maxWidth: number, maxHeight: number): number {
  o.scale.setScalar(1)
  /* World matrices first, for the reason `fitInto` gives: several KayKit models
   * carry a transform on the node above the mesh and measure wrong when cold. */
  o.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(o)
  const width = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
  const height = box.max.y - box.min.y
  const fit = Math.min(
    1,
    width > 1e-4 ? maxWidth / width : Infinity,
    height > 1e-4 ? maxHeight / height : Infinity,
  )
  const s = Number.isFinite(fit) && fit > 0 ? fit : 1
  o.scale.setScalar(s)
  return s
}

export interface SpecialField {
  group: THREE.Group
  /**
   * Stand up everything in the list that is not standing yet.
   *
   * Additive and idempotent, like `props.sync`: called every time the flow
   * changes, does nothing for a special already up. Nothing is ever removed,
   * because Joe ruled them *"fixed, not movable"* — so this needs no teardown
   * path and deliberately does not have one.
   */
  sync(
    placed: readonly PlacedSpecial[], hexSize: number, surface: Surface,
  ): Promise<void>
  /** What a pet must walk round, measured at walking height. */
  obstacles(): Array<{ x: number; z: number; r: number }>
  /** What the egg must not be sited inside. The whole hex, for a building. */
  clutter(): Array<{ x: number; z: number; r: number }>
  /** The hexes that carry one, so the prop field can stand down. */
  standing(): readonly string[]
}

export function createSpecialField(base = ''): SpecialField {
  const group = new THREE.Group()
  group.name = 'specials'
  const loader = new GLTFLoader()
  const cache = new Map<string, THREE.Object3D>()
  const up = new Set<string>()
  const blocks: Array<{ x: number; z: number; r: number }> = []
  const decor: Array<{ x: number; z: number; r: number }> = []

  /**
   * One texture for the whole pack, shared across every building.
   *
   * The gltf files declare `hexagons_medieval.png` beside themselves and that
   * file IS shipped in `public/special/`, so unlike `props/` there is nothing to
   * intercept and no blank stub needed — `resolvePropTextureUrl` matches only
   * the `props/` path and is deliberately left alone.
   *
   * NOT the `_Summer` atlas the tiles and scenery use, and that is a decision.
   * A building's roof colour is baked into WHERE it samples this atlas — the
   * pack ships the same castle in four colourways by pointing its UVs at four
   * regions — so swapping in a seasonal palette would repaint a red roof by the
   * calendar. Mountains make the same call for the same reason: `stoneAtlas`
   * binds the base palette so the rock is grey rather than tan.
   */
  async function modelFor(name: string): Promise<THREE.Object3D> {
    const hit = cache.get(name)
    if (hit) return hit.clone(true)
    const gltf = await loader.loadAsync(`${base}special/${name}.gltf`)
    flattenImported(gltf.scene)
    /*
     * NAMED HERE, because the file does not name itself usefully and NOTHING
     * MUST DEPEND ON WHAT THE EXPORTER WROTE. KayKit's scenes come through as
     * whatever Blender called them, so anything looking this object up by its
     * basename — `?debug`'s `__world.dump()`, the workbench's viewer, a future
     * teardown — finds nothing.
     *
     * This was a real bug and it is worth recording how it hid: the loader is
     * stubbed in the tests, the stub set `scene.name` to the basename, and so
     * every assertion of the form `children.find(c => c.name === model)` passed
     * against a fact the stub invented. The viewer put it on a turntable, said
     * "did not arrive", and that was the first time the real loader had ever
     * been asked. HANDOFF §5, fourth entry, almost verbatim.
     */
    gltf.scene.name = name
    cache.set(name, gltf.scene)
    return gltf.scene.clone(true)
  }

  return {
    group,

    async sync(placed, hexSize, surface) {
      for (const p of placed) {
        const k = key(p.at)
        if (up.has(k)) continue
        const spec = specialById(p.id)
        /* A save that names a special this build does not have. `readSpecials`
         * already drops these, so this is the cheap half of the belt: an
         * unknown id costs a skipped hex, never a rejected promise escaping a
         * loop over every special — the shape that once left an island bare. */
        if (!spec) { up.add(k); continue }
        if (spec.kind !== 'building') { up.add(k); continue }

        let obj: THREE.Object3D
        try {
          obj = await modelFor(spec.model)
        } catch {
          /*
           * Swallowed for the reason `props.sync` swallows: a rejection here
           * escapes a loop over every placed special, so ONE unfetchable model
           * would leave every special after it in the list missing. The hex is
           * marked done so a re-sync does not retry it every frame.
           */
          up.add(k)
          continue
        }

        capInto(obj, SPECIAL_FIT.width, SPECIAL_FIT.height)
        const w = toWorld(p.at, hexSize)
        /* Sit ON the ground, never at y = 0 — coast ramps slope. */
        obj.position.set(w.x, surface.heightAt(w.x, w.z) ?? 0, w.z)
        /* Centred and square to the world. A building is architecture, not
         * scenery: the hash-driven spin the prop field gives a tree would make
         * her castle face a different way on someone else's island for no
         * reason she could ever discover. */
        group.add(obj)
        shadowUnder(obj, group)
        up.add(k)

        blocks.push({
          x: obj.position.x, z: obj.position.z,
          r: footprintBelow(obj, WALKING_HEIGHT),
        })
        /* The whole hex is clutter: the egg must never be sited inside her
         * castle, and unlike a pet it has no radius of its own to clear. */
        decor.push({ x: w.x, z: w.z, r: hexSize * 0.55 })
      }
    },

    obstacles: () => blocks.map((b) => ({ ...b })),
    clutter: () => decor.map((d) => ({ ...d })),
    standing: () => [...up],
  }
}
