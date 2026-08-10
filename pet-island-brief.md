# Pet Island — Build Brief (consolidated, final)

The single founding document. Its only companion is **`junos-words.html`** — the
field-tested 2D game that is the **reference implementation for all learning
logic**. Where this brief and that file disagree on learning behaviour, **the
file wins**. No other document is required.

Audience: ages 5–10, UK English, Read Write Inc school context, multiple player
profiles. Platform: browser — Vite + Three.js, PWA (installable, offline-capable,
hosted URL). No server, no accounts, no telemetry, ever.

---

## 1. Vision & principles

1. **Diegetic learning.** Reading and maths are not chores that earn rewards;
   they are the mechanism of the world. Eggs hatch when read to; land exists
   because it was counted up.
2. **Bright, never scary.** Cosy diorama warmth. Spooky ceiling = Scooby-Doo.
3. **Ownership, never FOMO.** No timers, no streaks, no expiring content, no
   loss mechanics. Collection and visible growth are the engagement engine.
4. **Port, don't rewrite.** `junos-words.html` holds months of field-tested
   logic and the child's exact curriculum state. Extract it into modules (§7);
   never re-derive it from prose.
5. **Systems over content.** Longevity comes from the curriculum ladder, the
   mastery scheduler, the variant pet space, and player-built land — not from
   hand-authored levels. There is no level designer; there is a generator.
6. **One art director.** The Kenney/KayKit flat chunky language rules (§15).

## 2. The game in one paragraph

One orbitable diorama island built from hex tiles. Eggs arrive — from reading
rewards, the daily visitor, and rare tile events — and **reading challenges
hatch them** into cube pets that live on the island forever: wandering,
tappable, name-sayable, dressable. **Maths challenges earn hex tiles** which the
child places themselves, growing the island and forming biomes. Pets have home
biomes: a freshly hatched shark waits hopefully in the nursery until a water
hex exists for it. Pets ask for words in speech bubbles. The album records
everything. No levels, no doors, no navigation — the island *is* the
progression. There is no player avatar: **the finger is the player.**

## 3. The opening — Fred's Lonely Rock

Twenty seconds, tap-to-advance, fully TTS-voiced, plays once per profile,
skippable, replayable forever by tapping Fred ("tell me again?").

Scene: calm sea, one hex, Fred the frog sitting, gentle waves.

1. "Oh! Hello, [NAME]."
2. "I'm Fred. It's just me on this little rock."
3. "It's ever so quiet out here."
4. *(an egg bobs ashore — plink)* "Ooh! Look! An egg!"
5. "Eggs come from far across the sea… and they only hatch for someone who
   **reads to them**."
6. "Will you read to it, friend?" → first word-find (one word) → the egg cracks.
7. Fred: "You found its name!" → the **teacher voice** announces it
   ("**Bimo!**" — names are always the teacher's) → Fred: "**Home at last!**
   It was coming home all along."
8. "Every friend you read home needs somewhere to live… can you **count us up
   some land**?" → first sum → first pick-of-three tile → placement → move-in
   celebration → free play begins.

*(Splice law: no character ever says a dynamic name mid-sentence; spoken
address uses "friend"; the child's name is print-only.)*

**Standing world-law vocabulary** (all first-use lines, hatch lines,
want-bubbles): eggs *hatch when read to*; pets *come home* when their name is
read; land is *counted up*. Hatch variants: "[PETNAME]! Home at last!",
"Another friend, home safe!"

**Fred: the asset.** Built in code from primitives in the Cube Pets design
language (CC0 derivative): green body cube, two protruding eye-cubes on top
(the frog silhouette), painted wide-smile face decal, stubby feet, Kenney
palette greens. Slightly larger than collectible pets + a small leaf hat so he
reads as *character, not catchable*. Procedural animation for free: hop =
squash-stretch, talk = jaw-flap while TTS speaks, blink = eye scale, point =
lean. Fallback: 30-minute Blender kitbash from a cube-pet template. Fred is
unique and never appears in the album; a hatchable frog *species* may arrive
later as a special event.

## 4. Core loop & economy

- **Reading / word-building → eggs hatch.** The 2D game's egg-progress mechanic
  becomes literal: find/build words to crack the current egg (~10–15 correct
  answers per hatch, tunable).
- **Maths → hex tiles.** Each solved sum banks a tile. Spending it: the child is
  offered **three tile types, picks one**, then taps any pulsing empty socket
  adjacent to the island. Tile drops in with bounce + particles.
- **Habitat coupling.** Every pet has a home biome. No suitable tile yet → the
  pet waits visibly and cheerfully in the nursery with a want-bubble ("Sharky
  needs water!"). A want, never a punishment. Placing the right tile → move-in
  celebration. *(This coupling replaces the 2D game's lantern/battery economy —
  the battery is retired; do not port it.)*
- **Pet quests.** Resident pets periodically raise speech bubbles requesting a
  word ("find me *jump*!"), a built word, or a sum ("I'm hungry for **7 + 5**
  berries!"). Completing = affection hearts, occasional gifts (hats,
  decorations, rare eggs).
- **Biomes.** Three or more same-type adjacent tiles form a biome with an
  upgraded look (water cluster → cove with waves, blossom cluster → unicorn
  glade). Biomes map to the seven established themes; halloween/christmas tile
  types and visitors ride the real calendar.

## 5. The pet system

- **Variants organised as SETS.** Base = Kenney Cube Pets (24 species).
  Variants are grouped into **named sets of 24** (one per species): the
  natural set first, then colour sets, pattern sets (stripy, polkadot,
  starry…) and combined sets — ~40 sets, **≈1,000 creatures**. Set palettes
  are **CC's design** (funky, distinct, judged in the Pet-o-matic; no
  palettes specified here). Palette + pattern are shader/texture parameters;
  the face decal (the soul) stays constant per species.
- **Progressive disclosure.** The album shows ONLY unlocked sets — one page
  per set, per-set counts (never a global 1,000). At **85% of the current
  set**, the next set unlock fires as a surprise: a new page flutters into
  the book and its first egg arrives. Hatches draw from unlocked, incomplete
  sets; the daily visitor and pet quests can gift specific stragglers, so
  100% of every set stays reachable. Completing a set (24/24) is a golden
  ceremony and a stardust payout.
- **Find-my-pet.** Tapping an owned pet in the album speaks its name, then
  offers "Find [name] on the island?" — accept and the book closes, the
  camera glides (~1.2s) to the creature and **follows it** with a damped,
  gentle chase until any tap returns to orbit. Pets waiting in the nursery
  are found there.
- **Decodable names, fixed per variant** *(ruling, 27 Jul)*. Every pet is a
  Bimo, a Sheptun, a Corbell — and **the same variant is always the same
  name, on every island, forever**. The name is a property of
  `{setId, speciesId}`, not a draw at hatch: the polar bear is Bimo for
  every child who ever hatches one, so collections can be compared and
  talked about. The alien-word generator therefore runs at **build time**,
  authoring a committed one-to-one table of ~1,000 names, rather than at
  hatch. Names are graded **by set** — set 1's twenty-four are decodable at
  band 1 and each later set climbs — so the names a child meets track their
  reading as sets unlock, without the name ever depending on who they are.
  Consequence: set order is a reading ladder as well as an aesthetic one,
  and cannot be reshuffled later without reshuffling difficulty with it.
  The name is shown large at hatch, spoken by the teacher voice, tappable
  forever after. See `docs/pet-island-voice.md` §2.
- **Album** = the sticker book grown up: silhouettes for undiscovered species,
  variant galleries, counts. Pets are never lost or taken.
- **Behaviour:** simple wander on owned hexes constrained to home biome, idle
  bobs, tap → bounce + name speech + affection. No needs decay, no hunger
  timers, no death — wants only ever add, never subtract.

## 6. Architecture

```
┌─────────────────────────────────────────────┐
│  World layer (Three.js canvas)              │  hex island, pets, eggs,
│  orbit camera, tap raycast, celebrations    │  seasons, Fred
├─────────────────────────────────────────────┤
│  Learning layer (DOM overlay)               │  ported 2D engine: word-find,
│  opens over the canvas at challenge points  │  tiles, number pad, Fred talk
├─────────────────────────────────────────────┤
│  Data layer                                 │  curriculum packs, mastery
│  content packs (JSON), saves, scheduler     │  store, island state, profiles
└─────────────────────────────────────────────┘
```

Stack: Vite + Three.js + vanilla TS/JS, GLTF assets, no physics engine, no
shadow maps, no post-processing. The learning overlay stays ordinary DOM
(accessibility, infant font, existing components). Saves: per-profile JSON in
localStorage, versioned keys, plus export/import blob behind the grown-up gear.

## 7. Port map from `junos-words.html`

Extract these as tested modules, preserving behaviour exactly:

| Module | Source in the 2D file | Notes |
|---|---|---|
| `wordlists` | `GREEN`, `RED` (bracket markup), `CONFUSABLE` | Bracket = tricky bit. Keep the editor-JSON round trip. |
| `segmentation` | `parseMark`, `plainWord`, `GRAPHS`, `markDigraphs` | Powers underlines AND grapheme tiles. |
| `decks` | `makeDeck` + draw functions | No-repeat-until-exhausted dealing. |
| `neighbours` | `lev1`, `NEIGH` builder | Near-twin distractors (sat/sit). |
| `alien` | `AL_*` pools, `alienWord`, `REAL_BLOCK` | Screening-check pseudo-words — now ALSO the pet-name generator. |
| `speech` | `pickVoice` (en-GB ranking), `speak(txt, rate, onend)` | Keep onend chaining + the 2.5s stuck-engine fallback. |
| `fred` | `FRED_SOUNDS`, `fredTalk` | Sequential grapheme sounding with paced highlights. |
| `challenges` | word-find round, `renderBuild` tiles, `renderSum` + number pad + dot hints | Become overlay screens. Keep: neighbour injection, mash detection (3 wrongs → mode-specific rescue + input lock), dead-zone philosophy, auto-advance with reward-hold sequencing. |
| `profiles` | `PROF_KEY`, per-player save keys, picker, avatar chip, gear delete | Each player owns an island. |
| `collection` | `STICKERS` machinery, hatch/visitor/befriend/day-latch, album | Retheme: stickers → pets; visitor waits in its home biome. |
| `celebration` | particle engine, spectacles, praise banner, spoken names | Particles port to a screen-space canvas above the 3D view. |
| `economy` | battery functions, PIN gear (daily DDMM) | Battery **retired** (§4); the PIN gear pattern ports for the dashboard. |

## 8. The curriculum ladder ("quest level")

Bands gate which generators and pools the scheduler may use. Bands are **data,
not code** — each is a JSON content pack (word pools with tricky-bit markup,
grapheme inventory, fact families, sentence templates).

| Band | Reading | Maths |
|---|---|---|
| 1 | Phase 2–3 decodables + first tricky words (current lists) | Add/sub within 10 |
| 2 | Phase 3–4, digraph-heavy, alien CVC | Bridging 10, add/sub to 20 |
| 3 | Phase 5 alternatives (ai/ay/a-e…), Y1 exception words, alien CCVC | Bond fluency, missing-number sums (3 + ▢ = 8) |
| 4 | Two-syllable words, suffix basics (-s, -ing, -ed) | Doubles/halves, counting in 2/5/10 |
| 5 | Y2 common exception words, simple sentences ("read and do") | 2, 5, 10 times tables; simple money |
| 6 | Y2 spelling rules, sentence comprehension | 3, 4, 8 tables; division as sharing |
| 7 | Polysyllabic decoding, homophone choice (their/there) | All tables to 12; fractions ½ ⅓ ¼ |
| 8 | Short passage + question | Time, mixed word problems |

**School-list import:** the word-list-editor JSON pattern extends to packs —
paste the week's spelling list from school and it becomes a featured quest
strand that week. Headline feature; build the import UI early.

## 9. The mastery scheduler

Per-item record: `{id, seen, correct, streak, avgMs, lastSeen}` for every word,
grapheme and number fact. Selection weighted: due-for-review items
(Leitner-style boxes, intervals ~1/3/7/21 sessions) mixed ~70/30 with new items
from the active band. Mastered items (streak ≥ 4, fast) retire to rare review;
struggling items resurface in gentler contexts first (a struggled word appears
as a *tile-build* before it reappears as a *find*). Never show the child
failure statistics — the world simply keeps offering the right practice.

## 10. Learning engine screens (ported, unchanged)

All challenges open as the DOM overlay: word-find with neighbour distractors,
alien words, grapheme-tile building with Fred talk, number pad with fives
colour-blocking and dot hints, tricky-bit wavy underlines, digraph solid
underlines, frustration-mash rescues, input dead zones, TTS throughout.
Curriculum bands, scheduler and school-list import (§8–9) govern content;
automatic escalation (§12) governs progression.

## 11. Learning tricks & the Owl's Book

A friendly owl on the island keeps the reference book — diegetic, tappable,
spoken.

- **Maths fact families:** *ten pairs* (number-bond rainbow, 0–10), *five
  pairs*, *doubles* (1+1…10+10), *near-doubles* (double ± 1, Band 3+),
  *make-ten bridging* (8 + 5 → 8 + 2 + 3, short animation). **Reading walls:**
  the sound wall (taught graphemes, tap to hear) and the tricky-word wall.
- **Reference = progress artefact.** Family pages colour in as the scheduler
  confirms each fact; completing a family triggers a **golden egg ceremony**
  ("You know ALL the ten pairs!").
- **Solution pings.** When a correct answer instantiates a family fact:
  "7 + 3 — a ten pair! ⭐" with jingle, rainbow flash, TTS. Rules: correct
  answers only; max ~1 ping per 2–3 sums; auto-dismiss ~2s; never blocks flow;
  tone = *naming a superpower*, never instruction. Bridging sums may ghost the
  make-ten decomposition for 1.5s. Wrong answers never ping.
- **Scheduler hook:** families are tags; an in-progress family gets a gentle
  generation bias so its rainbow visibly advances.

## 12. Parent dashboard & automatic escalation

- **Escalation is automatic by default.** The scheduler promotes sub-skills and
  bands on mastery thresholds (≥90% of a family at speed → next strategy;
  phonics phases graduate by grapheme coverage). Every promotion is date-logged.
- **Parent modes behind the PIN** (daily DDMM, ported): *Auto* (default) ·
  *Hold* (consolidate) · *Manual* (pin a band). School-list import runs as a
  parallel strand in every mode.
- **The dashboard** (PIN-gated, strictly local): band position + promotion
  timeline, per-family coverage rainbows, wobbliest-items list,
  challenges-per-session trend, reading/maths balance, per profile; JSON/CSV
  export via download. **No server, no accounts, no telemetry** — a feature.
- **Child-facing escalation** is quiet and positive only ("new kinds of sums
  have appeared on the island!") plus golden-egg ceremonies. The child never
  sees levels, percentages, or failure statistics.

## 13. Attention economy — no idle faucets

- **Time on the island produces nothing.** No passive income, no background
  eggs, no offline progress, no breeding. Watching is lovely and economically
  sterile; the island cannot grow without a completed challenge.
- **Watch-mode is the invitation surface:** pets raise quest bubbles, the
  nursery want is visible, the current egg wobbles when workable, visitor
  offers are challenge-gated. The island continuously, gently *asks*.
- **The richest moments are post-challenge afterglow** — happy dances, gifts,
  move-ins.
- Tuning knobs (bubble frequency, egg cadence) and the challenges-per-session
  metric live in the gear/dashboard.

## 14. World tech

Hex grid on axial coordinates; tiles as instanced meshes. Camera: orbit +
pinch-zoom with gentle limits; tap-raycast for tiles/pets/eggs/sockets. The
**juice pass is mandatory art direction**: gradient sky per season, soft fog,
blob shadows, warm key light, vignette. Perf: mid-range Android tablet at
60fps; instancing keeps hundreds of tiles and dozens of pets cheap (batch per
biome, or one mega-atlas with per-instance palette offset). Week-one dev
tooling: debug free-cam, inspector panel, and the **Pet-o-matic** (a dev page
cycling every species × palette × pattern for human veto).

## 15. Art direction & assets (procurement decided)

**Style bible** — every asset, sourced or generated, must pass all of: chunky
low-poly with rounded silhouettes, readable at arm's length on a 10" tablet;
flat colour / simple gradient-atlas texturing (no photo textures, no PBR); 
friendly by default (faces smile; strip or ignore weapon content in packs);
saturated-but-soft per-theme palettes inherited from the 2D game; one warm key
light; one foundation style — anything off-style is retinted to match or
rejected.

**Purchased/downloaded (final list):**
- Kenney **Cube Pets** (core pet species, free, CC0)
- KayKit **Medieval Hexagon Pack — Source tier ($15)** (world tiles; .blend
  sources for shoreline splits and seasonal variants)
- KayKit free tiers: **Forest Nature, Holiday Bits, Halloween Bits, Space Base
  Bits** (biome props)
- Kenney: **UI Pack, Game Icons, Particle Pack, UI Audio, Music Jingles**
- **Andika** font (OFL; single-storey *a*) for all learning text
- **Fred is code-built, not purchased** (§3)

**Recolour pipeline (P0 tooling):** KayKit's gradient-atlas convention means
recolouring = repainting swatch rectangles — map swatch regions once, define
per-biome palettes in JSON, script mints atlas variants (grass→sand/snow/pink).
Cube-pet variants = per-pet {base colour, pattern mask, pattern colour}
composited in-shader or onto a canvas texture at spawn. gltf-transform
optimisation pass on all imports.

## 16. Perpetuity summary

Curriculum ladder (years of material) × mastery scheduler (self-tuning) ×
~1,000-creature space in ~40 progressive sets × player-authored island growth
× seasonal calendar ×
verb unlocks over time (new tile types, decorations, pet interactions,
**archipelago**: new islands at band milestones). No content treadmill.

## 17. Wonders & rare content (the long-horizon layer)

Rare rewards on weekly-to-multi-week horizons. **Laws of the strand:** strictly
non-military — no weapons, cannon, catapults, fortification walls or soldier
props from any pack, ever; ~95% of wonders are mystic
props, living nature and creatures. **Colours are CC's call**: funky,
saturated, mystical, chosen under the lighting presets via the retint
pipeline and vetoed from the preview page — this brief deliberately specifies
no palettes.

> **AMENDED 10 August 2026 — the two-structure cap is lifted.** This law used to
> read *"at most two built structures in the entire line (below) — this is a
> dream, not a civilisation"*. Joe struck it: *"override the earlier thing about
> at most 2 buildings."*
>
> It was raised with him rather than quietly outgrown, because the special-items
> ladder he specified on the same day contains nine buildings and the rule said
> two. Amending a brief to match what is being built is named in
> `docs/HANDOFF.md` §2 as rationalising rather than engineering — so the change
> is recorded here as a ruling with his words attached, on the precedent of §3's
> shadow-map amendment.
>
> **The non-military law is UNTOUCHED and is not part of this ruling.** It still
> bars every weapon, cannon, catapult, fortification wall and soldier prop from
> any pack, and `tests/island/special.test.ts` holds five of them out of the
> ladder by name. What Joe lifted is a limit on how many ordinary buildings the
> island may accumulate, not the character of them.
>
> The sentiment the cap protected is worth keeping in mind even without the
> number: this is a dream rather than a civilisation, so a windmill and a
> wishing well belong here in a way a high street does not.

### The mystic wonders (props, particles, retints)
- **Ancient Stone Ring** — weathered spire circle, faintly glowing carvings;
  pets nap inside. First wonder; Fred wonders who built it.
- **Star Pool** — a pond that reflects stars even at noon. **It IS the wonder
  meter, diegetically**: star-motes gather in the water as stardust is
  earned; shooting stars land here. Progress is a place you visit, never a
  HUD (no-nag law satisfied by architecture).
- **Rainbow Spring** — a small falls; each completed fact family adds one
  real colour band to its rainbow. The Owl's Book made landscape.
- **Fairy Mushroom Ring** — oversized funky toadstools; pets bounce on them
  (squash-stretch trampolines).
- **Singing Stones** — tap a stone, get a pentatonic note; tunes possible,
  wrong notes impossible.
- **Crystal Garden** — jewel spire clusters in three growth stages; glows in
  the dusk drift.
- **Sleeping Giant** — mountain pieces arranged as a mossy dozing figure;
  occasionally sighs a puff of leaves.
- **Cloud Herd** — low, slow cloud props; the island grows its own weather.
- **Moon-Cheese Meadow** — the Extra pack's cheese terrain, honoured as
  fallen moon-cheese. Silly is a wonder category.
- **Enchantment ladders** as previously specced (blossom grove I–III,
  glowing cove), plus crystal/aurora ladders when ice arrives.

### The structures of the wonder line
*Titled "the two permitted structures" until 10 August 2026; the cap above was
lifted that day and these two remain the ones the WONDER line itself owns. The
special-items ladder (`src/island/special.ts`) is a separate strand and carries
its own buildings.*

- **Little Harbour** — pier + sail ship (de-flagged, neutral); the daily
  visitor thereafter visibly arrives by boat.
- **The Castle** — fairy-tale finale and the venue golden ceremonies relocate
  to. The arc's answer to the Stone Ring's question.

### The Legends (code-built creatures, the Fred precedent)
Unique, one each, built from primitives in the cube-pet language, arriving
WITH their wonder — the wonder is a habitat that summons a being:
- **Unicorn** — drawn to the fully-enchanted grove (tier III).
- **Narwhal** — surfaces in the glowing cove; the unicorn build plus water.
- **Dragon** — small, round, mostly asleep on a warm rock; yawns when
  tapped; bubble-breath, never fire.
Legends live on their own album page of silhouettes ("Legends"), are named
by species (real aspirational reading words), and have bespoke micro-
behaviours. More may join later; three at v1.

### Stardust, events, pacing
As previously specced: stardust from effort quality only (review clears,
streaks, family completions, quest chains — never from re-grinding mastered
facts); thresholds on the shared asymptotic curve; a fill guarantees a
wonder — randomness decides which and where, never whether; reveal = a
shooting star landing at the Star Pool. Every reveal and enchantment tier is
playable on demand in the **Wonder Gallery** dev page; pacing distributions
are asserted by the persona simulator.

## 18. Milestones

- **M0 — Extraction.** The §7 module list out of the 2D file into a tested
  `core/` package; **the 2D game keeps shipping from these modules** — that is
  the proof the port is faithful. Unit tests: deck dealing, segmentation,
  alien/name generation, neighbour map, scheduler.
- **M1 — Island grey-box.** Hex place loop (earn → pick-of-three → socket →
  bounce), one cube pet wandering, one egg hatching via a word challenge,
  code-built Fred v0, the opening script wired (text + TTS), orbit camera,
  juice pass v0, debug tooling. *The pivot lives or dies on how M1 feels.*
- **M2 — Pets & wants.** Variant system + Pet-o-matic + name generator +
  album, habitat coupling, nursery, pet quests v1, daily visitor egg,
  celebrations ported.
- **M3 — The ladder.** Bands + automatic escalation, mastery scheduler, the
  Owl's Book with fact families and solution pings, parent dashboard,
  school-list import, profiles/islands, save export.
- **M4 — Dress & seasons.** Biome art pass, seasonal tiles/visitors, audio
  pass, tablet perf pass, archipelago hook, Wonders v1 (ruins + blossom
  enchantment I).
- Ship M1 to the QA department immediately; her verdict outranks this document.

## 19. Guardrails (non-negotiable)

- No time-limited content, no streak loss, no dark patterns of any kind; §13
  applies in full.
- Wants never decay into needs; no timers on eggs, tiles or quests; nothing a
  child owns can be lost, stolen or expired; sibling profiles cannot affect
  each other's islands.
- Wrong answers cost nothing but a wobble; three stumbles summon help, never
  shame. The child never sees failure statistics.
- No darkness-as-threat; no peril in story or art.
- All child-facing text UK English, reading-age appropriate; name
  personalisation per profile.
- localStorage saves + manual export; no accounts, no network calls beyond
  static hosting, no analytics.
- **The 2D game stays installed and working until the QA department voluntarily
  migrates.** Do not Osborne the incumbent product.
