/**
 * WHAT EARNS A SPECIAL — merit plus volume, in one meter.
 *
 * Joe, 4 December 2026: *"they should be rewards for progressing on reading and
 * maths, for quality/speed/consistency, not just grinding for it."* Then,
 * answering the five questions that raised:
 *
 *   1. *"mix of all with volume - but give her the first after 10. she has her
 *      island already, so we need to provision that she gets the first after
 *      the next reward. then on merit plus volume."*
 *   2. *"we can have a floor, but it needs to escalate if she is only grinding
 *      without quality advancement."*
 *   3. Speed is *"faster vs herself, not absolute."*
 *   4. *"one combined"* — reading and maths feed the same meter.
 *   5. *"there should still be a progress bar, we just need to translate
 *      quality into a measure."*
 *
 * ## THE MEASURE IS POINTS
 *
 * A special costs `balance.special.every` points and the first costs `first`.
 * Points come from two places and the bar does not care which:
 *
 * **MERIT.** The grown-ups report already says three things about every rung
 * she has worked — accuracy, speed, consistency — as one to three filled dots
 * each (`report.ts`). Each dot she fills FOR THE FIRST TIME is worth
 * `merit.dot` points. Speed there is a median against her own early baseline
 * on that rung, never a clock, which is answer 3 without a line of new code.
 * Every path goes in one pool, which is answer 4. And a new rung arrives with
 * nine empty dots, so climbing is rewarded by what it opens rather than by a
 * bonus a parent's tick could trigger.
 *
 * **VOLUME.** Each tile or animal is worth one point — while she is improving.
 * After `grind.grace` rewards with no new dot, each further reward is worth
 * less, sliding to `grind.floor` of a point. That is the escalating floor of
 * answer 2: pure grinding still gets there, at up to three times the price,
 * and the price comes straight back down the moment a dot fills.
 *
 * ## WHY THIS HAS STATE, WHEN `special.ts` WAS BUILT TO HAVE NONE
 *
 * That file derives everything from the reward count, because the count only
 * rises and so nothing she has been given can be un-given (brief §19). Quality
 * does not only rise: an accuracy tier falls after a bad afternoon. Deriving
 * her specials from today's tiers would take a castle back.
 *
 * So merit is recorded AT THE MOMENT IT IS EARNED. `highs` is the most dots
 * each rung has ever shown; only a rise above it pays, and it never comes
 * down. `points` therefore only rises, `specialsDue` reads `points`, and the
 * §19 argument in `special.ts` holds exactly as before with one word changed.
 * This is the "grant counter" that header warns against, taken deliberately:
 * its owner asked for something a derivation cannot give.
 *
 * ## ONE FUNCTION, CALLED EVERYWHERE, CREDITING DIFFERENCES
 *
 * `settleGift` does not need to be told that a reward was taken or an attempt
 * recorded. It compares the flow to what it last saw and credits what changed,
 * so it is idempotent and there is no call site to forget — the lesson of the
 * gift panel that did not appear after a hatch.
 */
import { balance } from './balance'
import type { Flow } from './flow'
import type { Attainment } from './harness'
import { LIVE_PATHS, STAGES } from './harness'
import { stageReport } from './report'
import { rewardsTaken } from './special'
import type { GiftState } from './special'

const rules = (): { dot: number; grace: number; slope: number; floor: number } => ({
  dot: balance.special.merit?.dot ?? 3,
  grace: balance.special.grind?.grace ?? 9,
  slope: balance.special.grind?.slope ?? 0.2,
  floor: balance.special.grind?.floor ?? 0.34,
})

/**
 * Filled dots per rung, keyed `path:stage`. Zero-dot rungs are left out.
 *
 * `stageReport` returns dashes (no tier, no dots) until there are enough
 * attempts to say something true, so four lucky answers on a new rung pay
 * nothing — the report's honesty rule is this meter's anti-fluke rule.
 */
export function meritScores(att: Attainment): Record<string, number> {
  const out: Record<string, number> = {}
  for (const path of LIVE_PATHS) {
    for (const id of STAGES[path]) {
      const stats = att[path]?.stages[id]
      if (!stats) continue
      const r = stageReport(stats)
      const dots = r.accuracy.filled + r.speed.filled + r.consistency.filled
      if (dots > 0) out[`${path}:${id}`] = dots
    }
  }
  return out
}

/**
 * What the NEXT reward is worth, given how many she has taken since a dot last
 * filled. One point through the grace, then sliding toward the floor.
 */
export function volumeWorth(sinceMerit: number): number {
  const { grace, slope, floor } = rules()
  if (sinceMerit < grace) return 1
  return Math.max(floor, 1 / (1 + slope * (sinceMerit - grace + 1)))
}

/**
 * Bring the meter up to date. Returns THE SAME OBJECT when nothing changed, so
 * a caller comparing flows by identity is not told something happened.
 */
export function settleGift(f: Flow, scores: Readonly<Record<string, number>>): Flow {
  const taken = rewardsTaken(f)
  const { first, every } = balance.special
  const g = f.gift

  if (!g) {
    /*
     * THE FIRST SETTLE — a new island, or one that predates the meter.
     *
     * Joe: *"she has her island already, so we need to provision that she gets
     * the first after the next reward."* So an island already past `first` is
     * stood ONE POINT SHORT of it: nothing appears on load, and the next tile
     * or animal brings the first special with it. A younger island keeps its
     * rewards as points, one for one.
     *
     * Anything already sited is honoured — the meter starts no lower than the
     * price of what is standing, or a placed special would read as unearned.
     *
     * `highs` starts at TODAY'S dots. What she had already mastered before the
     * meter existed is not paid out in a lump; merit counts from here.
     */
    const standing = f.specials.length > 0
      ? first + (f.specials.length - 1) * Math.max(1, every) : 0
    const start: GiftState = {
      points: Math.max(Math.min(taken, first - 1), standing),
      seenRewards: taken,
      sinceMerit: 0,
      highs: { ...scores },
    }
    return { ...f, gift: start }
  }

  let { points, sinceMerit } = g
  let highs: Record<string, number> | null = null
  let dots = 0
  for (const [k, now] of Object.entries(scores)) {
    const was = g.highs[k] ?? 0
    if (now > was) {
      dots += now - was
      highs ??= { ...g.highs }
      highs[k] = now
    }
  }
  /* Merit first, so a reward taken in the same breath as a filled dot is paid
   * at the full point rather than at the grind rate it has just ended. */
  if (dots > 0) { points += dots * rules().dot; sinceMerit = 0 }
  for (let i = g.seenRewards; i < taken; i++) {
    /*
     * THE FIRST ONE IS NEVER DISCOUNTED. Joe: *"give her the first after 10"*.
     * The grace is nine, so counting grind from the very first reward made the
     * tenth worth 0.83 and the first special arrive at eleven — caught by the
     * test that walks a new island, not by reading the numbers. Until the first
     * special is earned a reward is a point and the grind count stands still.
     */
    if (points < first) { points += 1; continue }
    points += volumeWorth(sinceMerit)
    sinceMerit++
  }
  if (dots === 0 && taken <= g.seenRewards) return f
  return {
    ...f,
    gift: { points, seenRewards: Math.max(taken, g.seenRewards), sinceMerit, highs: highs ?? g.highs },
  }
}
