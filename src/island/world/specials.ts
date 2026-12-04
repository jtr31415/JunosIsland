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
import { makeSparkle } from './increments'
import { BUILDING_STRIP, FOLIAGE, repaint, regionKey } from './recolour'
import type { Region } from './recolour'
import { flattenImported } from '../lighting'
import { specialById, colourById, DEFAULT_COLOUR } from '../special'
import type { Special } from '../special'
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
 * How many lights orbit a magic tree.
 *
 * Twelve is the hatch burst's sixteen minus a few, because this one is
 * PERMANENT: a burst is over in a second and can afford to be lavish, while
 * something that twinkles on her island all day has to sit under the eye rather
 * than pull at it. It is also twelve sprites per tree on a mid-range tablet,
 * and she may own several.
 */
const SPARKS_PER_TREE = 12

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
  /**
   * Show one where she is pointing, WITHOUT placing it.
   *
   * Joe: *"once achieved, user can select colour then places on the map, then
   * is asked to confirm or given the option to recolour and/or replace one
   * last time."* That last step needs the thing standing on her island while
   * she decides, which is what this is. Pass null to take it away.
   *
   * Built by the same `raise` that `sync` uses, so what she confirms is what
   * she gets. Registers nothing — no obstacle, no clutter, no claim — because
   * a preview must leave no trace when she says no.
   */
  preview(
    p: PlacedSpecial | null, hexSize: number, surface: Surface,
  ): Promise<void>
  /** Turns the sparkle haloes. Driven by the frame loop, like the clouds. */
  update(dt: number, t: number): void
  /**
   * A small picture of one, for the page that shows what is coming.
   *
   * Drawn with the game's OWN renderer into an off-screen target and read back
   * as a PNG data URL, so the picture is the real model in the real paint and
   * there is no baked thumbnail to drift from it. A second WebGL context would
   * have been simpler and is what a mid-range tablet can least afford.
   *
   * Cached per id and colour. Null when the model will not load, or where
   * there is no canvas to read back into.
   */
  portrait(
    renderer: THREE.WebGLRenderer, id: string, colour: string, px?: number,
  ): Promise<string | null>
}

export function createSpecialField(base = ''): SpecialField {
  const group = new THREE.Group()
  group.name = 'specials'
  const loader = new GLTFLoader()
  const cache = new Map<string, THREE.Object3D>()
  const up = new Set<string>()
  const textures = new Map<string, THREE.Texture>()
  const haloes: THREE.Group[] = []
  /* The uncommitted one she is looking at, in its own group so nothing that
   * walks the placed items can ever mistake it for one. */
  const ghost = new THREE.Group()
  ghost.name = 'special-preview'
  group.add(ghost)
  let ghostHalo: THREE.Group | null = null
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
  /**
   * The repainted atlas for one (atlas, colour) pair, built once and shared.
   *
   * TWO THINGS HERE ARE THE PET ENGINE'S SCARS, and both are load-bearing.
   *
   * A texture is CACHED AND NEVER DISPOSED. Every item of a colour shares one,
   * so disposing it when a single item goes would break every other item
   * wearing that colour, including ones she has had for weeks — brief §19, and
   * exactly what `stage.showTemp` avoids by detaching rather than disposing.
   *
   * And the MATERIAL IS REPLACED PER ITEM, below, not mutated here. A three.js
   * `clone()` shares materials with its original, so assigning `.map` on a
   * clone repaints every item already standing. That is the album-preview trap
   * and it has a test of its own; this is the same trap wearing a hat.
   */
  /**
   * Takes a HEX, never a colour id, and the distinction is not pedantry.
   *
   * `repaint` parses what it is given and falls back to mid-grey on anything it
   * cannot read — which is right for a hand-edited save and catastrophic for a
   * caller that passes `'pink'`. That is precisely what shipped for an hour:
   * every unit test fed `repaint` a hex directly and passed, while the one
   * caller in the game handed it the id, so every special rendered in
   * saturationless grey. The seam had tests on both sides of it and none across
   * it. `paint` below is now the only place that converts, and it converts once.
   */
  async function paintedAtlas(atlas: string, region: Region, hex: string):
  Promise<THREE.Texture | null> {
    /* THE REGION IS PART OF THE KEY. Without it, two regions of one atlas
     * collide and the second caller is handed the first one's paint — the
     * Whispering Wood staying green because a building had already cached that
     * colour. `regionKey` in `recolour.ts` carries the full story. */
    const ck = `${atlas}:${regionKey(region)}:${hex}`
    const hit = textures.get(ck)
    if (hit) return hit
    /*
     * THE CANVAS IS ASKED FOR BEFORE THE IMAGE IS FETCHED, and the order is
     * deliberate rather than tidy. Without a 2D context there is nothing this
     * function can do with an atlas once it has it — so fetching first means a
     * headless run pays for the download and then throws it away, and under
     * jsdom (where `getContext` is unimplemented) it means awaiting a fetch
     * that never settles inside a loop over every special. That is the shape
     * that hangs a test suite rather than failing it.
     *
     * Bailing here is also the honest headless behaviour: the item keeps the
     * material the loader gave it, which is the pack's own colourway, so a
     * test asserting geometry sees a real object and only the PAINT is absent.
     */
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const img = await new THREE.ImageLoader().loadAsync(`${base}special/${atlas}`)
    canvas.width = img.width
    canvas.height = img.height
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    repaint(data.data, canvas.width, canvas.height, region, hex)
    ctx.putImageData(data, 0, 0)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.flipY = false          // glTF UVs, as GLTFLoader would have set it
    /* No mipmaps, for the reason the tile atlas has none: each model samples a
     * tiny swatch and mips average across neighbouring swatches. */
    tex.generateMipmaps = false
    tex.minFilter = THREE.LinearFilter
    textures.set(ck, tex)
    return tex
  }

  /**
   * Which atlas a model samples.
   *
   * The game s own rule, the one PropField.load uses: a leading capital means
   * the Forest Nature pack and its own texture, anything else is the hexagon
   * pack and the medieval atlas. Both are shipped into public/special/ so this
   * folder is self-contained — trees_A_large lives in props/ too, but props/
   * ships only the _Summer atlas and would render it in the wrong palette.
   */
  const atlasFor = (model: string): string =>
    (/^[A-Z]/.test(model) ? 'forest_texture.png' : 'hexagons_medieval.png')
  /** Paint one loaded object, giving it materials of its own first. */
  async function paint(obj: THREE.Object3D, spec: Special, colour: string): Promise<void> {
    const building = spec.kind === 'building'
    /* ID to HEX, here and nowhere else. */
    const hex = colourById(colour)?.hex ?? colourById(DEFAULT_COLOUR)?.hex ?? '#2580be'
    const tex = await paintedAtlas(
      building ? 'hexagons_medieval.png' : atlasFor(spec.model),
      building ? BUILDING_STRIP : FOLIAGE,
      hex,
    )
    if (!tex) return
    obj.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      /* CLONED, so this item's paint is this item's alone. */
      const mat = (m.material as THREE.MeshStandardMaterial).clone()
      mat.map = tex
      mat.needsUpdate = true
      m.material = mat
    })
  }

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

  /**
   * Load, paint, size and site one special. Adds it to `into` and no lists.
   *
   * Shared by `sync` and `preview` so the thing she is asked to confirm is
   * built by the same code as the thing she gets. A preview assembled
   * separately would be a second opinion about her castle, and the first time
   * the two disagreed she would tap yes on one object and receive another.
   */
  async function raise(
    p: PlacedSpecial, hexSize: number, surface: Surface, into: THREE.Object3D,
  ): Promise<{ obj: THREE.Object3D; halo: THREE.Group | null } | null> {
    const spec = specialById(p.id)
    /* A save that names a special this build does not have. `readSpecials`
     * already drops these, so this is the cheap half of the belt. */
    if (!spec) return null
    let obj: THREE.Object3D
    try {
      obj = await modelFor(spec.model)
      await paint(obj, spec, p.colour ?? DEFAULT_COLOUR)
    } catch {
      /*
       * Swallowed for the reason `props.sync` swallows: a rejection escapes a
       * loop over every placed special, so ONE unfetchable model would leave
       * every special after it in the list missing.
       */
      return null
    }
    capInto(obj, SPECIAL_FIT.width, SPECIAL_FIT.height)
    const w = toWorld(p.at, hexSize)
    /* Sit ON the ground, never at y = 0 — coast ramps slope. */
    obj.position.set(w.x, surface.heightAt(w.x, w.z) ?? 0, w.z)
    /* Centred and square to the world. A building is architecture, not
     * scenery: the hash-driven spin the prop field gives a tree would make her
     * castle face a different way on someone else's island for no reason she
     * could ever discover. */
    into.add(obj)
    const halo = haloFor(obj, spec, p.colour ?? DEFAULT_COLOUR)
    if (halo) into.add(halo)
    return { obj, halo }
  }

  /** The ring of lights round a magic tree, or null for a building. */
  function haloFor(
    obj: THREE.Object3D, spec: Special, colour: string,
  ): THREE.Group | null {
    /*
     * SPARKLES, on the trees only. Joe: *"these should have a sparkle
     * effect around them as well."*
     *
     * `makeSparkle` is the island's own — the soft additive glow the tile
     * flourish and the hatch both use — so a magic tree twinkles in the
     * same visual language as everything else that is special here, rather
     * than inventing a second kind of light.
     *
     * TINTED TO HER COLOUR, which is the one deliberate departure from
     * `makeSparkle`'s warm golds: a pink tree throwing gold sparks reads as
     * two unrelated effects, and the point of the sparkle is to say THIS
     * ONE IS HERS. The sprite is recoloured after construction rather than
     * by adding a parameter, so nothing that already calls it moves.
     *
     * They orbit rather than burst — a burst is a moment and this is a
     * standing property of the object. `update` below turns them.
     */
    if (spec.kind !== 'tree') return null
      const paint = colourById(colour)?.hex ?? '#ffffff'
      const halo = new THREE.Group()
      halo.name = 'sparkles'
      const box = new THREE.Box3().setFromObject(obj)
      const top = box.max.y - box.min.y
      const across = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
      for (let i = 0; i < SPARKS_PER_TREE; i++) {
        const s = makeSparkle(i)
        s.material.color.set(paint)
        /*
         * SIZED AGAINST THE TREE, not left at `makeSparkle`'s own scale,
         * and the difference is not subtle. That function sizes for the
         * HATCH BURST — sprites of 0.18 to 0.46 units, thrown wide around a
         * ceremony that fills the screen. `trees_A_large` is about 1.3
         * units across in total, so the same sprites came out roughly a
         * third the size of the whole model and buried it in a blue haze.
         * Seen in the viewer; it read as fog, not as sparkle.
         *
         * Proportional, so the same rule suits a small clump and a tall
         * single tree without a second constant.
         */
        s.scale.multiplyScalar((top * 0.075) / (s.userData.size as number))
        /* Spread over the canopy, not the trunk: the top two thirds. */
        s.userData.turn = (i / SPARKS_PER_TREE) * Math.PI * 2
        s.userData.ring = across * (0.36 + (i % 3) * 0.09)
        s.userData.lift = top * (0.42 + ((i % 5) / 5) * 0.5)
        s.userData.bob = top * (0.02 + (i % 4) * 0.008)
        halo.add(s)
      }
  halo.position.copy(obj.position)
  return halo
  }

  const portraits = new Map<string, string>()

  return {
    group,

    async portrait(renderer, id, colour, px = 192) {
      const ck = `${id}:${colour}:${px}`
      const hit = portraits.get(ck)
      if (hit) return hit
      const spec = specialById(id)
      if (!spec || typeof document === 'undefined') return null
      let obj: THREE.Object3D
      try {
        obj = await modelFor(spec.model)
        await paint(obj, spec, colour)
      } catch {
        return null
      }
      obj.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(obj)
      const centre = box.getCenter(new THREE.Vector3())
      const reach = box.getSize(new THREE.Vector3()).length() * 0.5 || 1

      const scene = new THREE.Scene()
      scene.add(obj, new THREE.HemisphereLight(0xffffff, 0x8fa3ad, 2.4))
      const sun = new THREE.DirectionalLight(0xffffff, 2.2)
      sun.position.set(2, 4, 3)
      scene.add(sun)
      /* Orthographic and from the game's own three-quarter side, so a well and
       * a castle are each framed to fill the card and read as the same things
       * she will see standing on the island. */
      const cam = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0.01, reach * 8)
      cam.position.copy(centre).add(new THREE.Vector3(1, 0.8, 1).normalize().multiplyScalar(reach * 3))
      cam.lookAt(centre)

      const target = new THREE.WebGLRenderTarget(px, px)
      target.texture.colorSpace = THREE.SRGBColorSpace
      const buf = new Uint8Array(px * px * 4)
      /* Every piece of renderer state touched here is put back: this runs
       * between two frames of a live game. */
      const was = {
        target: renderer.getRenderTarget(),
        colour: renderer.getClearColor(new THREE.Color()),
        alpha: renderer.getClearAlpha(),
        scissor: renderer.getScissorTest(),
      }
      try {
        renderer.setScissorTest(false)
        renderer.setRenderTarget(target)
        renderer.setClearColor(0x000000, 0)
        renderer.clear()
        renderer.render(scene, cam)
        renderer.readRenderTargetPixels(target, 0, 0, px, px, buf)
      } finally {
        renderer.setRenderTarget(was.target)
        renderer.setClearColor(was.colour, was.alpha)
        renderer.setScissorTest(was.scissor)
        target.dispose()
      }

      const canvas = document.createElement('canvas')
      canvas.width = px
      canvas.height = px
      const ctx = canvas.getContext('2d')
      if (!ctx) return null
      const img = ctx.createImageData(px, px)
      /* A render target's rows run bottom-up; a canvas's run top-down. */
      for (let y = 0; y < px; y++) {
        img.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4)
      }
      ctx.putImageData(img, 0, 0)
      const url = canvas.toDataURL('image/png')
      portraits.set(ck, url)
      return url
    },

    async sync(placed, hexSize, surface) {
      for (const p of placed) {
        const k = key(p.at)
        if (up.has(k)) continue
        const raised = await raise(p, hexSize, surface, group)
        /* Unknown id, or a model that would not fetch. `raise` says why; the
         * hex is marked done either way so a re-sync does not retry it every
         * frame. */
        if (!raised) { up.add(k); continue }
        const { obj, halo } = raised
        if (halo) haloes.push(halo)
        shadowUnder(obj, group)
        up.add(k)

        blocks.push({
          x: obj.position.x, z: obj.position.z,
          r: footprintBelow(obj, WALKING_HEIGHT),
        })
        /* The whole hex is clutter: the egg must never be sited inside her
         * castle, and unlike a pet it has no radius of its own to clear. */
        decor.push({ x: obj.position.x, z: obj.position.z, r: hexSize * 0.55 })
      }
    },

    async preview(p, hexSize, surface) {
      /*
       * Whatever was being previewed goes first, ALWAYS — including when the
       * new one fails to load. A preview that lingered because its replacement
       * 404'd would show her the last colour she tried while the panel talked
       * about the new one.
       *
       * DETACHED, NEVER DISPOSED, which is `stage.showTemp`'s rule and it is
       * load-bearing here for the same reason: the painted atlas is cached and
       * shared with every placed item of that colour, so disposing a preview's
       * texture would strip the paint off a castle she has owned for a week
       * (brief §19). The geometry is shared with the cache too.
       */
      for (const child of [...ghost.children]) ghost.remove(child)
      ghostHalo = null
      if (!p) return

      const raised = await raise(p, hexSize, surface, ghost)
      if (!raised) return
      ghostHalo = raised.halo
      /*
       * NO SHADOW, NO OBSTACLE, NO CLAIM. A preview is a question, not a
       * placement: nothing may be told about it that would outlive her saying
       * no. In particular `props.claim` is NOT called — it removes the scenery
       * on that hex permanently and for the session, so claiming for something
       * she then moves would cost her a tree for a tap she took back.
       *
       * The visible cost is that her tree is still standing inside the preview
       * while she decides. That is the honest trade and it is the right way
       * round: a moment of overlap she can see, rather than a silent loss she
       * cannot undo.
       */
    },

    obstacles: () => blocks.map((b) => ({ ...b })),
    clutter: () => decor.map((d) => ({ ...d })),
    standing: () => [...up],

    update(_dt, t) {
      /*
       * Orbit and bob. The scene clock drives it, so every halo on the island
       * turns in step and none of them needs its own accumulator to drift.
       * Each sprite keeps its own phase, ring and lift, so a halo reads as a
       * scatter of lights rather than a rotating necklace.
       */
      for (const halo of ghostHalo ? [...haloes, ghostHalo] : haloes) {
        for (const s of halo.children) {
          const turn = (s.userData.turn as number) + t * 0.55
          const ring = s.userData.ring as number
          s.position.set(
            Math.cos(turn) * ring,
            (s.userData.lift as number) + Math.sin(t * 1.7 + turn) * (s.userData.bob as number),
            Math.sin(turn) * ring,
          )
          /* Twinkle: never fully out, or they read as flickering rather than
           * as light. */
          const sprite = s as THREE.Sprite
          sprite.material.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.1 + turn * 2))
        }
      }
    },
  }
}
