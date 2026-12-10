/**
 * SPECIAL ITEMS — the long-horizon reward she is given and sites herself.
 *
 * Joe, 10 August 2026, specifying it: *"we set up a number of special items,
 * eg coloured 'magic' forests and trees, the castle, and houses, etc. she gets
 * them every say 15-20 rewards and can place them individually on the island,
 * overriding what is there already, but not on water/coast/mountain tiles."*
 * Then, answering the five questions this file's first draft raised:
 *
 *   1. *"we can collapse this to 'only on land'"* — and the coast collapses
 *      with it, because in this build the beach is drawn on the WATER cell and
 *      no land tile ever carries sand, so "water or coast" was one category all
 *      along (`docs/HANDOFF.md` §6, the nineteen drawable neighbourhoods).
 *   2. *"given the item, but we set the order in which they are available and
 *      we somehow need to hint at whats coming in the future."*
 *   3. A fixed ladder, not a draw — the same answer as 2.
 *   4. *"id say fixed, not movable."*
 *   5. *"home tile and unbuilt is offlimit."*
 *
 * ## THE WORD "ITEM" IS ALREADY TAKEN, AND NOT BY THESE
 *
 * `balance.pay.item` and `itemPay()` denominate the ECONOMY: one completed
 * reading page or one answered sum is an "item", worth two units, and every
 * price in the game is quoted in them. Joe's "special items" are a different
 * thing entirely and conflating the two would be a genuine, expensive
 * confusion — `specialsDue` reads rewards, and a reward costs sixty-odd items.
 * So the code calls them SPECIALS throughout and never `item`. The child-facing
 * words stay Joe's.
 *
 * ## WHY THERE IS ALMOST NO STATE HERE
 *
 * The obvious build gives `Flow` three fields — how many have been granted,
 * which one is waiting to be placed, and where the placed ones are — and then
 * has to keep the first two in step with the third on every transition. This
 * project has paid for that shape twice: `flow.tileOffer` used to restate
 * `tileTypeFor`'s conditions with a comment promising the two matched, and the
 * album read "13 of 13" while the unlocker read 81% because two functions
 * answered one question.
 *
 * So the ladder is DERIVED. `Flow` gains ONE field, `specials`, which is where
 * the placed ones are; how many she is owed is a function of how many rewards
 * she has taken, and WHICH one comes next is a function of how many she has
 * already sited. There is no counter to keep in step and no grant to remember,
 * which means:
 *
 *   - a special cannot be granted twice, or silently dropped between the grant
 *     and the placement, because there is no moment of granting;
 *   - brief §19 holds by construction rather than by care — `tilesEarned` only
 *     rises and pets are never lost, so `specialsDue` can only rise, so one she
 *     has been offered can never stop being offered;
 *   - a save carrying nothing but the placed list round-trips exactly, and a
 *     save from before this feature reads as "none placed, all owed", which is
 *     the correct and generous answer for a child who has been playing for a
 *     month already.
 *
 * The one thing derivation costs: she can accumulate several waiting at once if
 * she does not site them. That is a feature and not a leak — they are hers the
 * moment she earns them, and `waiting` says how many are stacked up.
 */
import { balance } from './balance'
import type { Flow } from './flow'
import type { Axial } from './world/hex'
import { key } from './world/hex'
import { tileAt } from './world/grid'

/**
 * What a special IS, at the point where the game deals with it.
 *
 * `model` is deliberately a bare basename rather than a path or a URL: the
 * renderer owns where the files live and this table is loaded by the pure
 * layer, by the hint page and (one day) by the asset viewer, none of which
 * agree about base paths.
 */
export interface Special {
  /** Stable identity. SAVED, so it may never be renamed. */
  id: string
  /** What she is told it is. UK English, and no capital unless it is a name. */
  label: string
  kind: 'building' | 'tree'
  /**
   * For a building, the KayKit basename under `public/special/`.
   * For a tree, the same — the pack basename; its foliage is repainted.
   *
   * THE COLOUR IS PART OF THE BASENAME, and that is the pack's doing rather
   * than a decision: the twenty-seven buildings exist only in blue, green, red
   * and yellow (the `neutral` folder holds bridges, walls and fences, not
   * buildings), so there is no uncoloured castle to ship. Which colourway each
   * one wears is therefore a choice, it is made here, and re-making it is a
   * one-word edit plus an extraction — all four are in the pack. What is on
   * disk today is one file per entry, not four, so a re-pick means fetching the
   * other colour out of `Assets/` as well as editing this line.
   */
  model: string
}

/**
 * THE LADDER. The order IS the feature — Joe sets it, and it never shuffles.
 *
 * Two rules held while choosing it, both from the brief and neither mine to
 * relax:
 *
 * **Non-military, absolutely.** Brief §17: *"strictly non-military — no
 * weapons, cannon, catapults, fortification walls or soldier props from any
 * pack, ever"*. The medieval pack ships twenty-seven buildings and five of them
 * are barred by that sentence — `tower_cannon`, `tower_catapult`, `barracks`,
 * `archeryrange` and `watchtower`. They are not in this list and should not be
 * added to it without Joe striking the law that excludes them.
 *
 * **The castle is last.** Brief §17 again: *"The Castle — fairy-tale finale and
 * the venue golden ceremonies relocate to."* It is the only entry here whose
 * position is argued rather than chosen.
 *
 * **The tree is first, and the market is gone.** Joe, 10 August, looking at the
 * gallery: *"i'd also like to change the order of the rewards. tree first, then
 * well, drop the market."*
 *
 * **THE NAMES STAY CLEAR OF DOCTRINE, and Joe drew the line himself.** He asked
 * for the shrine to be renamed — *"Juno's school is Church of Wales, lets not
 * provoke weird conversations"* — and looking at the model rather than its
 * filename settled it easily: `building_shrine` is a stack of standing stones
 * with candles round it and a gem on top, so it is named for what it is, the
 * Candle Stones.
 *
 * The CHURCH was raised as the stronger case, because its model carries a plain
 * cross on the spire. Joe looked and ruled: *"you can also reintroduce the
 * church, give it a funky name. its not contentious."* So it is back, as the
 * Bellfry — named for the one thing in it a six-year-old cares about, which is
 * the bells. The line he is drawing is about NAMES, not about architecture, and
 * that is his to draw.
 *
 * **THE NAMES ARE NAMES, not descriptions.** Joe, same message: *"we also need
 * to find more interesting names for them all, not just house etc."* So a
 * building is not "a little house", it is the Toadstool Cottage. Two rules held
 * while choosing them. They are read INSIDE a sentence — *"You have the
 * Wishing Well! Tap where it should go."* — so each has to survive that frame.
 * And they are flavour rather than reading practice: Juno is not asked to
 * decode "Toadstool" to claim her reward, Fred says it and the panel shows it.
 * If any of them should come down to her actual reading level, that is a data
 * edit to this column and nothing else moves.
 *
 * >>> REORDERING THIS LIST CHANGES WHAT AN EXISTING CHILD IS OFFERED NEXT, and
 * >>> that is safe today only because nothing has shipped. `nextSpecial` indexes
 * >>> by how many she has SITED, so already-placed items keep their own ids and
 * >>> are never disturbed — but a child who had placed two would find the third
 * >>> rung had become a different object. Once this is live, treat the order the
 * >>> way `PIPELINE_ORDER` is treated: append freely, reorder only deliberately.
 *
 * >>> THE LIST IS PROVISIONAL AND THE RUNWAY IS LONG. Fifteen entries at
 * >>> `balance.special.every` is roughly two hundred and seventy rewards to the
 * >>> castle, which is a very long way. Shortening the ladder, or steepening it
 * >>> so the later entries come faster, is a data edit to this array and to the
 * >>> two numbers in `balance.json`. See `docs/BACKLOG.md` for the measured
 * >>> item counts behind that sentence.
 *
 * **THE TWO-STRUCTURE CAP IS GONE, and it was struck rather than outgrown.**
 * Brief §17 used to say *"at most two built structures in the entire line — this
 * is a dream, not a civilisation"*, and this ladder has nine. That conflict sat
 * flagged here, unresolved, for as long as it took to ask: rewording a brief to
 * match what is being built is named in `docs/HANDOFF.md` §2 as rationalising
 * rather than engineering, so the sentence was left standing and disagreeing
 * until its owner ruled. Joe, 10 August: *"override the earlier thing about at
 * most 2 buildings."* §17 now carries the amendment with his words in it.
 *
 * The NON-MILITARY law above is untouched by that ruling and still binds.
 */
export const SPECIALS: readonly Special[] = [
  { id: 'magic-tree', label: 'the Singing Tree', kind: 'tree', model: 'Tree_4_C_Color1' },
  { id: 'well', label: 'the Wishing Well', kind: 'building', model: 'building_well_blue' },
  { id: 'home-a', label: 'the Toadstool Cottage', kind: 'building', model: 'building_home_A_blue' },
  { id: 'shrine', label: 'the Candle Stones', kind: 'building', model: 'building_shrine_blue' },
  { id: 'magic-forest', label: 'the Whispering Wood', kind: 'tree', model: 'trees_A_large' },
  { id: 'windmill', label: 'the Windsong Mill', kind: 'building', model: 'building_windmill_blue' },
  { id: 'home-b', label: 'the Honeycake House', kind: 'building', model: 'building_home_B_blue' },
  { id: 'watermill', label: "the Otter's Mill", kind: 'building', model: 'building_watermill_blue' },
  { id: 'church', label: 'the Bellfry', kind: 'building', model: 'building_church_blue' },
  { id: 'townhall', label: 'the Great Hall', kind: 'building', model: 'building_townhall_blue' },
  { id: 'castle', label: 'the Cloud Castle', kind: 'building', model: 'building_castle_blue' },
]

/**
 * THE COLOURS SHE MAY PAINT ONE, and the two Joe named are not decoration.
 *
 * *"i would like to give the player the ability to change from a colour range
 * after winning the item, including pink and purple."* Pink and purple are on
 * the list because he asked for them by name; the rest are chosen to span the
 * wheel so that two items side by side never read as the same colour badly
 * matched.
 *
 * These are TARGET HUES, not fills. `recolour.ts` keeps each texel's own
 * lightness and takes only hue and saturation from here, so the shading the
 * artist painted survives and a "pink" castle is a castle in pink paint rather
 * than a pink castle-shaped hole. That is why every entry is a mid-tone: a
 * near-black or near-white target has almost no hue to give.
 *
 * `default` is what an item wears before she chooses, and what a save written
 * without a colour reads as.
 */
export interface SpecialColour {
  id: string
  label: string
  hex: string
}

export const SPECIAL_COLOURS: readonly SpecialColour[] = [
  { id: 'pink', label: 'pink', hex: '#ec4899' },
  { id: 'purple', label: 'purple', hex: '#8b5cf6' },
  { id: 'blue', label: 'blue', hex: '#2580be' },
  { id: 'green', label: 'green', hex: '#3f923b' },
  { id: 'gold', label: 'gold', hex: '#f0a63c' },
  { id: 'red', label: 'red', hex: '#d22227' },
  { id: 'teal', label: 'teal', hex: '#14b8a6' },
  { id: 'white', label: 'snow', hex: '#dfe6ee' },
]

export const DEFAULT_COLOUR = 'blue'

/** By id, for the save's read path and the renderer. Null for an unknown id. */
export function colourById(id: string): SpecialColour | null {
  return SPECIAL_COLOURS.find((c) => c.id === id) ?? null
}

/** By id, for the save's read path and the renderer. Null for an unknown id. */
export function specialById(id: string): Special | null {
  return SPECIALS.find((s) => s.id === id) ?? null
}

/** Where one stands. Mirrors `Pet.at` — an axial, and the id it was sited as. */
export interface PlacedSpecial {
  at: Axial
  id: string
  /**
   * The colour she painted it. Absent on saves written before she could.
   *
   * Stored per PLACED item rather than per special, because two magic trees are
   * two different trees — she may want a pink one by the well and a purple one
   * at the far end, and the ladder gives her more than one of nothing.
   */
  colour?: string
}

/**
 * REWARDS, in Joe's sense of the word: the things the game gives her.
 *
 * A tile and an animal, and nothing else. Not completed pages or sums — those
 * are `item`s and there are sixty-odd of them per reward at the middle of the
 * curve, which is exactly why the two words must not be swapped.
 *
 * Monotonic, and that matters: `tilesEarned` only ever rises (`commitPlot`) and
 * a pet is never lost (§19), so this can only rise, so `specialsDue` can only
 * rise. Every §19 guarantee below rests on that one sentence.
 */
export const rewardsTaken = (f: Flow): number => f.tilesEarned + f.pets.length

/**
 * The meter a special is bought from, since 4 December 2026 — see `merit.ts`,
 * which owns how it fills and why it is recorded rather than derived.
 *
 * `points` only ever rises, which is the one property everything below needs.
 */
export interface GiftState {
  /** Merit and volume together. What every function below reads. */
  points: number
  /** The reward count the meter has already been paid for. */
  seenRewards: number
  /** Rewards taken since a quality dot last filled — what makes grinding dearer. */
  sinceMerit: number
  /** The most dots each rung has ever shown, keyed `path:stage`. Never falls. */
  highs: Readonly<Record<string, number>>
}

/**
 * Where she is on the meter.
 *
 * A flow that has never been settled reads as its reward count, one point a
 * reward — which is exactly what this file did before the meter existed, so an
 * unsettled flow behaves as the game always has rather than as an empty one.
 */
export const giftPoints = (f: Flow): number => f.gift ? f.gift.points : rewardsTaken(f)

/**
 * How many she has been OWED across the whole game so far.
 *
 * The first lands at `balance.special.first` rewards and they come every
 * `balance.special.every` after that, capped by the length of the ladder —
 * there is no such thing as being owed a sixteenth when fifteen exist.
 */
export function specialsDue(f: Flow): number {
  const points = giftPoints(f)
  let n = 0
  while (n < SPECIALS.length && points >= specialThreshold(n + 1)) n++
  return n
}

/**
 * The points at which the kth special is owed, counting from one.
 *
 * THE GAP WIDENS, since 10 December 2026. Joe, watching Juno earn three in a
 * week: *"start escalating the special requirement in terms of points as
 * well."* The first costs `first`; the second is `every` further on; and each
 * gap after that is `escalate` wider than the one before it. With 10, 18 and 4
 * that is 10, 28, 50, 76, 106 ... — eighteen points to the well, fifty-four
 * from the Great Hall to the castle.
 *
 * ONE FUNCTION, read by everything that asks where a rung stands — how many are
 * owed, where the next one is, where the bar starts, and what a standing
 * special was worth on the first settle (`merit.ts`). `escalate` absent or
 * zero is the flat ladder exactly as it was.
 *
 * >>> RETUNING ANY OF THE THREE NUMBERS MOVES EVERY THRESHOLD, including ones a
 * >>> child has already passed. Brief §19: one she has been offered must not
 * >>> stop being offered, so check a retune against the live save first. This
 * >>> one was: Juno stood at 62 points with three owed, and the third is at 50.
 */
export function specialThreshold(k: number): number {
  const { first, every } = balance.special
  const step = Math.max(0, balance.special.escalate ?? 0)
  const gaps = Math.max(0, k - 1)
  return first + gaps * Math.max(1, every) + step * (gaps * (gaps - 1)) / 2
}

/** How many she is holding, unsited. Zero or more; never negative. */
export const specialsWaiting = (f: Flow): number =>
  Math.max(0, specialsDue(f) - f.specials.length)

/**
 * The reward count at which the NEXT one is owed, or null at the top.
 *
 * Derived from `specialsDue` rather than counted alongside it, for the reason
 * the whole file is built this way: two functions answering "where is she on
 * the ladder" is how the album came to read 13 of 13 while the unlocker read
 * 81%.
 */
export function nextSpecialAt(f: Flow): number | null {
  const due = specialsDue(f)
  if (due >= SPECIALS.length) return null
  return specialThreshold(due + 1)
}

/**
 * How many more tiles-or-animals until the next one. Null at the top.
 *
 * Joe: *"it should also give you how many are left."* This is that number for
 * the special bar, and it is in REWARDS — the same unit the bar fills in — not
 * in questions, because a special is not bought with questions directly. The
 * egg and tile bars answer the same question in questions; see `leftForEgg`
 * and `leftForTile` in `balance/index.ts`.
 */
export function rewardsToNext(f: Flow): number | null {
  const at = nextSpecialAt(f)
  /* Rounded UP: points can be fractional once grinding has made a reward
   * worth less than one, and "0 left" with nothing arriving would be a lie. */
  return at === null ? null : Math.max(0, Math.ceil(at - giftPoints(f) - 1e-9))
}

/**
 * 0..1 toward the next special — what the third bar fills.
 *
 * Measured from the PREVIOUS threshold rather than from zero, so the bar
 * crosses the whole track between one special and the next instead of creeping
 * from an ever-higher floor. At the top of the ladder it reads full: there is
 * nothing further to work toward and an empty bar would be a promise the game
 * cannot keep.
 */
export function specialProgress(f: Flow): number {
  const at = nextSpecialAt(f)
  if (at === null) return 1
  const due = specialsDue(f)
  const from = due === 0 ? 0 : specialThreshold(due)
  const span = Math.max(1, at - from)
  return Math.min(1, Math.max(0, (giftPoints(f) - from) / span))
}

/**
 * The one she would site next, or null if she is not owed anything.
 *
 * Indexed by how many she has ALREADY SITED, which is what makes the order a
 * ladder rather than a queue: she cannot get ahead of it by hoarding.
 */
export function nextSpecial(f: Flow): Special | null {
  if (specialsWaiting(f) <= 0) return null
  return SPECIALS[f.specials.length] ?? null
}

/**
 * The ladder ahead of her, for the hint Joe asked for.
 *
 * *"we somehow need to hint at whats coming in the future."* This is the data
 * half of that: everything she has not yet sited, in the order it arrives, so a
 * page can draw the next one plainly and the ones after it as silhouettes. It
 * deliberately includes the one she is holding — a hint page that hid the thing
 * in her hand would be a strange page.
 */
export const upcomingSpecials = (f: Flow): readonly Special[] =>
  SPECIALS.slice(f.specials.length)

/**
 * THE WHOLE LADDER AS SHE WOULD SEE IT ON A PAGE — Joe: *"we somehow need to
 * hint at whats coming in the future."*
 *
 * Four states, and the split between the last two is the hint itself:
 *
 *   - `placed`  standing on her island, in the colour she painted it;
 *   - `yours`   owed and not yet sited — in her hand, or queued behind it;
 *   - `next`    the one she is working toward, shown plainly and NAMED, so the
 *               third bar is filling toward something she can see;
 *   - `later`   everything after that, a silhouette with no name. She can see
 *               there is a castle-shaped thing at the end and not what it is.
 *
 * Placed is read by ID rather than by position, so an item she has sited stays
 * sited on this page whatever happens to the order of the list above it.
 */
export type RungState = 'placed' | 'yours' | 'next' | 'later'
export interface LadderRung {
  special: Special
  state: RungState
  /** The paint to draw it in: hers if she has placed it, the default if not. */
  colour: string
}

export function ladderView(f: Flow): LadderRung[] {
  let owed = specialsWaiting(f)
  let nextGiven = false
  return SPECIALS.map((special) => {
    const stood = f.specials.find((p) => p.id === special.id)
    if (stood) return { special, state: 'placed', colour: stood.colour ?? DEFAULT_COLOUR }
    let state: RungState = 'later'
    if (owed > 0) { owed--; state = 'yours' }
    else if (!nextGiven) { nextGiven = true; state = 'next' }
    return { special, state, colour: DEFAULT_COLOUR }
  })
}

/** Is a special standing on this hex already? */
export const specialAt = (f: Flow, a: Axial): PlacedSpecial | null =>
  f.specials.find((s) => key(s.at) === key(a)) ?? null

/**
 * May this hex take the special she is holding?
 *
 * Joe's five rules, in his order, and the reasoning for the one that is not
 * simply a transcription:
 *
 *   - **Only on land** (1), which after the collapse means a tile that exists
 *     and is not water.
 *   - **NOT ON ROCK**, which is the one call I made rather than took. He
 *     excluded "mountain tiles" in the sentence that specified the feature and
 *     then collapsed the exclusions to "only on land" in the sentence that
 *     answered it; `isLand()` counts rock AS land, deliberately and with a
 *     warning attached (`grid.ts`), because it answers the COASTLINE question
 *     and not the habitability one. A rock hex grows a mountain at native size
 *     that covers its own tile, so there is nowhere on it to stand a castle —
 *     the same reason the governors do not house pets there. Taking `isLand`
 *     literally here would put the castle inside the mountain, which is the
 *     precise trap that note was written to prevent. Flagged for him.
 *   - **Not the home tile** (5). Fred's rock, and the one hex the island cannot
 *     do without.
 *   - **Not the unbuilt plot** (5). "Unbuilt is offlimit" — the half-grown tile
 *     is not hers yet and the scaffolding is standing on it.
 *   - **Not a hex that already carries one** (4). They are fixed and not
 *     movable, so allowing a second here would either lose her the first or
 *     silently refuse; §19 says the first of those is not available, and the
 *     second is worse for being invisible.
 *
 * Nothing here consults what SCENERY is on the tile, and that is the whole
 * point of Joe's "overriding what is there already": a tree does not make a hex
 * ineligible, it makes it a hex with a tree that is about to be a hex with a
 * castle. The prop field is told to stand down in `props.ts`; see `claim`.
 */
export function canSiteSpecial(f: Flow, a: Axial): boolean {
  if (nextSpecial(f) === null) return false
  const t = tileAt(f.island, a)
  if (t !== 'grass') return false
  if (key(a) === key({ q: 0, r: 0 })) return false
  if (f.plot && key(f.plot.at) === key(a)) return false
  if (specialAt(f, a) !== null) return false
  return true
}

/** Every hex that would take it right now — what the renderer glows. */
export function siteableFor(f: Flow): readonly Axial[] {
  const out: Axial[] = []
  for (const k of f.island.tiles.keys()) {
    const [q, r] = k.split(',').map(Number) as [number, number]
    const a = { q, r }
    if (canSiteSpecial(f, a)) out.push(a)
  }
  return out
}

/**
 * Site the one she is holding. A no-op anywhere it is not allowed.
 *
 * A refusal costs her nothing and says nothing: she is still holding it, the
 * ladder has not moved, and the next tap can land anywhere legal. That is the
 * same contract `placeTile` keeps — *"a tap anywhere that is not a socket does
 * nothing and, importantly, keeps the choice. The child is never punished for a
 * mis-tap."*
 */
export function siteSpecial(f: Flow, a: Axial, colour = DEFAULT_COLOUR): Flow {
  const next = nextSpecial(f)
  if (!next || !canSiteSpecial(f, a)) return f
  /* An unknown colour falls back rather than being stored — a save is data and
   * a renderer asked for '#undefined' draws nothing at all. */
  const paint = colourById(colour) ? colour : DEFAULT_COLOUR
  return {
    ...f,
    specials: [...f.specials, { at: { q: a.q, r: a.r }, id: next.id, colour: paint }],
  }
}
