/**
 * Dealing a card — generate a new one, or hand back the one they are holding.
 *
 * This is the island's version of v0's `forward()` (v0:1320-1331), which only
 * ever calls a generator when `idx` sits at the end of history and otherwise
 * re-renders `history[idx]` as it stands. The 2D game has had that behaviour
 * since the beginning; the island lost it by calling `generate*` on the way in
 * to every round.
 *
 * That was not merely a re-roll. `generateRead` ramps its set size off
 * `s.history.length` (read.ts:45), so a card dealt twice was a HARDER card the
 * second time; the sum generator's anti-repeat guard reads the last entry; and
 * every deal draws from finite word decks. So an X and a re-tap re-rolled the
 * question, permanently inflated the difficulty, and burned words — three
 * costs for a button whose whole promise is that leaving costs nothing.
 *
 * It lives here rather than in `main.ts` because main.ts is untested glue and
 * this is a decision. It lives here rather than in `flow.ts` because the state
 * machine must go on knowing nothing about `ReadPick`, `BuildItem` or
 * `SumItem` — `flow.ts` imports nothing from `core/` and this keeps it that
 * way. The flow carries one bit; the card stays where it already was.
 */
import { maxFindWords } from './balance'
import { generateRead } from '../core/generators/read'
import type { ReadDeps, ReadPick, ReadState } from '../core/generators/read'
import { generateBuild } from '../core/generators/build'
import type { BuildItem, BuildState } from '../core/generators/build'
import { generateAdd, generateSub } from '../core/generators/sums'
import type { SumItem, SumState } from '../core/generators/sums'
import type { Rng } from '../core/rng'
import type { PageKind } from './balance'
import { STAGES } from './harness'

/**
 * The build rung for a given reading rung: ONE BEHIND, and clamped at the floor.
 *
 * Spelling lags reading in every reader — she will read `night` months before
 * she can spell it. Level-pegged, the day she climbs to split digraphs she is
 * asked to SPELL `bike`, and the build page becomes the thing that stops her.
 * One behind means she spells what she read last week.
 *
 * A stage that is not on the ladder is returned untouched rather than clamped to
 * the bottom: an unknown stage is a caller bug, and silently dealing rung 1 for
 * it would hide that bug behind an easy page.
 */
export function buildStageFor(readingStage: number): number {
  const i = STAGES.reading.indexOf(readingStage)
  if (i < 0) return readingStage
  return STAGES.reading[Math.max(0, i - 1)] as number
}

/** The shape every generator state shares: a history, and a finger in it. */
interface Dealt<T> { history: T[]; idx: number }

/**
 * The one rule, in one place.
 *
 * `held` is the flow's bit: was the card at `history[idx]` dealt and left
 * unfinished? The bounds check is not decoration — it is what makes a held bit
 * safe when the store it refers to is empty, which is exactly the state a
 * restored save or a changed page mix can produce. Generate then, rather than
 * index into nothing.
 */
function deal<T>(s: Dealt<T>, held: boolean, generate: () => void): T {
  if (!held || s.idx < 0 || s.idx >= s.history.length) generate()
  return s.history[s.idx] as T
}

/** The two stores a reading page can draw from. */
export interface ReadingStores { read: ReadState; build: BuildState }

/** What was dealt, and therefore which renderer the overlay should mount. */
export type ReadingCard =
  | { kind: 'find'; picks: ReadPick[] }
  | { kind: 'build'; item: BuildItem }

/**
 * A reading page: find a heard word, or build one from graphemes.
 *
 * WHICH OF THE TWO IS NO LONGER DECIDED HERE (A3). It used to be `pageKind` of
 * the page index, read straight off this file; it is now the harness's, because
 * the choice has to answer to the tickboxes as well as to the mix — a parent
 * who says their child cannot build words yet outranks a data file that would
 * like them to. What is preserved is the property that made the index right in
 * the first place: the harness is asked with the same stable page number, so
 * leaving a page and coming back asks for the same kind of card and finds it in
 * the same store. The alternation still cannot be re-rolled by an X.
 */
export function dealReading(
  s: ReadingStores, d: ReadDeps, kind: PageKind, held: boolean,
): ReadingCard {
  if (kind === 'build') {
    /*
     * THE BUILD PAGE FOLLOWS ITS RUNG (PB-088). Until 6 August this passed
     * `{ rng, drawGreen, level }` and nothing else, so `buildStageFor` computed
     * a stage no one consumed: she spelt a `GREEN` word whatever she had climbed
     * to, and `FINGER_SPACE` and the letters-only tray had no caller at all.
     *
     * `d.level` is already the BUILD stage here — the harness maps it one rung
     * down from reading before this is called, because spelling lags reading and
     * a child asked to spell `bike` the day she first reads it stops playing.
     *
     * GRANULARITY IS THE LAST RUNG'S JOB. Joe: *"eventually drop buttons with
     * digraphs in favour of just letters and she builds the digraphs herself,
     * but not until we are a much higher rung."* Position 9 (0-based) is the top
     * of the ladder, two-syllable words; the spec records that as a default
     * chosen for want of a measurement, to be moved once he has watched a real
     * page. Moving it is this one number and it moves no child.
     */
    const atTop = STAGES.reading.indexOf(d.level) >= STAGES.reading.length - 1
    const item = deal(s.build, held, () => generateBuild(s.build, {
      rng: d.rng,
      drawGreen: d.drawGreen,
      level: d.level,
      drawRung: d.drawRung,
      granularity: atTop ? 'letters' : 'graphemes',
    }))
    return { kind: 'build', item }
  }
  /*
   * CAPPED AFTER GENERATION, and the order of those two words is the whole
   * point — see `maxFindWords` for why the generator itself may not be changed.
   *
   * `generateRead` runs in full and its page goes into `s.read.history` in full,
   * so the rng stream, the anti-repeat guard and the `MIN + history.length` ramp
   * all behave exactly as they did and `golden.json` still anchors. What the
   * child is handed is a COPY, cut to the cap.
   *
   * `slice` rather than a mutation for the same reason: shortening the stored
   * page would shrink the history the ramp is measured from, and the next page
   * would be as long as this one instead of one longer.
   */
  const page = deal(s.read, held, () => generateRead(s.read, d))
  return { kind: 'find', picks: page.slice(0, maxFindWords()) }
}

/**
 * A sum. Same rule, one store, and now either operation.
 *
 * ONE STORE FOR BOTH, deliberately. `SumItem` carries its own `op`, the
 * anti-repeat guard reads the last entry whatever it was, and `held` +
 * `history[idx]` therefore hand back the very take-away they walked away from
 * with no further machinery. Two stores would need two held bits and would let
 * an X flip a subtraction they did not fancy into an addition — which is the
 * exact skip this file exists to prevent.
 */
/**
 * Does this rung answer on the keypad rather than the number track?
 *
 * Joe, 10 December 2026: with all of 0-20 laid out to tap, Juno *"just counts
 * along rather than doing the maths"*. Asked where a real keypad should take
 * over, he chose the rungs that reach past ten. So the track stays where a
 * number is still a quantity to be counted — adding within five (4) and within
 * ten (1), taking away within ten (1) — and every other rung keys its answer.
 *
 * By RUNG and not by answer, so a rung never switches pad between one sum and
 * the next: "anything to twenty" deals 9 - 4 as well as 17 - 8.
 */
export const keypadRung = (op: 'add' | 'sub', level: number): boolean =>
  op === 'sub' ? level !== 1 : level !== 1 && level !== 4

export function dealSum(
  s: SumState, rng: Rng, level: number, op: 'add' | 'sub', held: boolean,
): SumItem {
  return deal(s, held, () =>
    op === 'sub' ? generateSub(s, rng, level) : generateAdd(s, rng, level))
}
