/**
 * What a brand-new ruleset arrives holding (TICKET-RUL-01)
 *
 * **Moved here from `client/stores/configStore.ts` rather than copied**, and that is the whole
 * point of the module. v3 Req 33.3 asks that a Ruleset the *server* creates be seeded "exactly as
 * `createFreshConfiguration()` seeds one, so a server-created ruleset and a browser-created one are
 * the same ruleset" — and the only construction that cannot drift is the one where there is nothing
 * to drift from. A second seeder in `src/server/` would agree on the day it was written and disagree
 * the first time somebody retunes a constant.
 *
 * It belongs in the Kernel by
 * [D5](../../../docs/v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative)'s
 * test: a rule both sides need lives in `shared/`. Nothing here touches React, storage or the
 * network — it builds a `Configuration` and hands it back. `crypto.randomUUID()` and `Date` are the
 * two globals it reads, both present in the browser and in Node, and `importExport.ts` next door
 * already depends on the first.
 *
 * **Validates: Requirements 1.1, 23.1, 23.3; v3 Req 33.3; Concept 05 §1, Concept 06 §2,
 * Concepts 07-08**
 */

import type { ConstantDial } from '../engine/coreDials';
import { POINT_BUY_CURVE, SEEDED_CONSTANT_DIALS, XP_THRESHOLDS_CURVE } from '../engine/coreDials';
import { regenerateCurve as regenerateCurveTable } from '../engine/curveGenerator';
import type {
  Configuration,
  Constant,
  Curve,
  DiceLadder,
  RollCategory,
  RollDefinition,
} from '../types/config';
import { SUPPORTED_SCHEMA_VERSION } from '../types/config';

/**
 * The seeded core dials, as constants a document can hold (TICKET-CORE-01)
 *
 * **Derived rather than restated.** Their names, seeds and descriptions come from
 * [`engine/coreDials.ts`](../engine/coreDials.ts), which is what makes the seeded set and the
 * *read* set the same set — `race_count` was registered with a fallback and no seed entry for a
 * whole milestone, and nothing noticed. Registering a ninth `namedConstant` dial now seeds it, with
 * no edit here.
 *
 * Exported since TICKET-CORE-02, because a ruleset that arrives **missing** one gains it at exactly
 * these values on read ([`coreDialBackfill.ts`](./coreDialBackfill.ts)). A second builder there
 * would be a second set of seeds to keep in step, which is the drift CORE-01 exists to end.
 *
 * @returns One fresh `Constant` per seeded dial, with a new id each call
 */
export function createCoreDialConstants(): Constant[] {
  return SEEDED_CONSTANT_DIALS.map((dial) => coreDialConstant(dial, dial.seed));
}

/**
 * One core dial as a fresh entry in a ruleset's constants (TICKET-SKL-06)
 *
 * The seeded set above is *this* applied to each dial's own seed, and the store's
 * `setCoreDialValue` is the same thing applied to a number the User typed — which is what a ruleset
 * needs when it states a dial for the first time. **The two unseeded focus dials are the callers
 * that make it necessary**: a fresh ruleset states neither
 * ([v4.2 D4](../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)),
 * so the field on `/config/skills` has to create the entry rather than patch one — and `addConstant`
 * refuses a core dial's name outright (TICKET-CORE-02), because a dial the User could re-create by
 * hand is a dial they could re-create twice.
 *
 * The words come from the registry and nowhere else, so a dial stated late reads exactly like one
 * that was seeded. The User may rename it afterwards; that is CORE-02's boundary and not this
 * builder's business.
 *
 * @param dial The registered constant dial
 * @param value What the ruleset should state it at
 * @returns A fresh `Constant`, with a new id
 */
export function coreDialConstant(dial: ConstantDial, value: number): Constant {
  const constant: Constant = {
    id: crypto.randomUUID(),
    name: dial.name,
    displayName: dial.displayName,
    description: dial.description,
    value,
  };
  if (dial.unit !== undefined) constant.unit = dial.unit;
  return constant;
}

/**
 * The constants a fresh ruleset starts with (Concept 05's seed table)
 *
 * Seeded rather than left empty because these are the levers the source sheet actually turns, and
 * a constant is data, not behaviour: `points_per_level` was here before anything read it
 * (TICKET-RES-02 does now), which is the point — the User can retune the ruleset before the feature
 * that consumes the number exists.
 *
 * **`apt_value` is not a core dial and is still seeded**, which is v4.2 D1's point rather than an
 * oversight: no calculator reads it — it enters the engine through the User's own stat formula
 * `max(1, round(stats.speed / const.apt_value))` — so it is an ordinary constant the ruleset ships
 * with, deletable like any other, and it is deliberately **not** backfilled onto a ruleset that
 * dropped it.
 */
function createSeedConstants(): Constant[] {
  const coreDials = createCoreDialConstants();

  const aptValue: Constant = {
    id: crypto.randomUUID(),
    name: 'apt_value',
    displayName: 'APT value',
    description:
      'Speed needed per attack per turn. Lower gives everyone more attacks at the same Speed.',
    value: 30,
  };

  return [...coreDials, aptValue];
}

/**
 * The `non` and `sub` point-buy columns, as the source sheet actually holds them
 *
 * Hand-authored, not generated: Concept 06 measured them as "near-linear with rounding" and no
 * clean formula was confirmed, so inventing one here would replace the User's ruleset with our
 * guess at it. The `4.642857142857` at 9 points comes across too. It is almost certainly an
 * accident — every neighbour is an integer — but the concept page is explicit that it needs a
 * decision rather than a silent rounding, and a number nobody can see cannot be decided about.
 */
const POINT_BUY_HAND_ROWS: readonly (readonly [key: number, non: number, sub: number])[] = [
  [0, 0, 0],
  [1, 1, 1],
  [2, 1, 1],
  [3, 1, 2],
  [4, 2, 2],
  [5, 2, 3],
  [6, 2, 3],
  [7, 3, 4],
  [8, 3, 4],
  [9, 3, 4.642857142857],
  [10, 4, 5],
  [11, 4, 5],
  [12, 4, 6],
  [13, 4, 6],
  [14, 5, 7],
  [15, 5, 7],
];

/**
 * What each level costs, as one formula (v4.2 D6, TICKET-RES-06)
 *
 * The User's instruction was *"seed it to a default generator function (eg: previous * 1.15)"*, and
 * this is that shape expressed in a form the engine can actually evaluate. Three findings sit behind
 * the translation, all recorded in
 * [D6](../../../docs/v4.2_core_dials/overview.md#d6--the-xp-curve-ships-a-real-default-and-it-is-the-users-shape-user):
 *
 * - **A recurrence cannot be written.** `curveGenerator.ts` binds exactly one variable, `KEY`, so a
 *   generator has no way to name the row before it.
 * - **`previous * 1.15` is inert on a *cumulative* threshold anyway.** Level 1 is `0`, and
 *   `0 × 1.15` stays `0` forever. The 15% belongs to the **increment**, not to the running total.
 * - **The closed form of "increments compounding at 15%, summed" is expressible today**: the partial
 *   sum of a geometric series, `100 × (1.15^(level−1) − 1) / 0.15`, rounded. It is mathematically
 *   the same progression the User described, with no engine change.
 *
 * `100` and `1.15` stay **literals in the generator** rather than becoming `const.xp_base` and
 * `const.xp_exponent` (Concept 06 sketched exactly that, and D6 declines it): the generator text is
 * already the one place the shape is edited, and splitting it across two constants on another tab is
 * the arrangement this milestone exists to undo. A User who wants them as constants can write the
 * generator that way — `const.*` resolves inside it.
 */
const XP_THRESHOLD_GENERATOR = 'round(100 * (1.15 ^ (key - 1) - 1) / 0.15)';

/**
 * How many levels the seeded XP table prices
 *
 * A number rather than an unbounded rule, because a curve is rows. Thirty is far past where any
 * campaign of this ruleset has reached and short enough to read in one scroll; past it the lookup
 * still answers, because `outOfRange` is `extrapolate` and a character with more XP than level 30
 * costs still levels.
 */
const XP_THRESHOLD_LEVELS = 30;

/**
 * The curves a fresh ruleset starts with (Concept 06's seed tables)
 *
 * Two, for the same reason the constants are seeded: they are the tables the rest of the
 * milestone reads, and a table is easier to retune than to author.
 *
 * **Both ship as generators run through the formula engine**, never as arithmetic written a second
 * time here: one progression, one source of truth, and retuning the string cannot leave the shipped
 * table disagreeing with it.
 *
 * **`point_buy`**'s `main` column is `0.75 × (points + 1)` exactly, which is what makes Concept 06's
 * "flatten the archetype advantage" a one-field edit; its `non` and `sub` columns are the sheet's own
 * hand-entered numbers and have no pattern to restore.
 *
 * **`xp_thresholds`** is {@link XP_THRESHOLD_GENERATOR} over
 * {@link XP_THRESHOLD_LEVELS} rows. It shipped as a one-row placeholder until TICKET-RES-06 —
 * Concept 06's open question #8 was open, and a made-up progression would have been our guess
 * standing in for the User's ruleset. The User answered it (v4.2 D6), so the table is now real and
 * every level affordance in the app works out of the box.
 *
 * Both are registered core dials, so their **names and sentences** come from
 * [`engine/coreDials.ts`](../engine/coreDials.ts) (TICKET-CORE-01) and only their tables are
 * authored here — a curve's shape is columns, rows, a generator and two lookup rules, none of which
 * the registry is the place for.
 *
 * Exported since TICKET-CORE-02 for {@link createCoreDialConstants}' reason: a ruleset arriving
 * without one of them gains this exact table on read, rather than a second one authored beside the
 * backfill. **A ruleset that already states one is left exactly as it is** — this builder is only
 * ever consulted for a curve that is missing — so RES-06's new default reaches a fresh ruleset and
 * never overwrites a progression somebody tuned.
 *
 * @returns Both core curves, with fresh ids each call
 */
export function createCoreDialCurves(): Curve[] {
  const pointBuy: Curve = {
    id: crypto.randomUUID(),
    name: POINT_BUY_CURVE.name,
    displayName: POINT_BUY_CURVE.displayName,
    description: POINT_BUY_CURVE.description,
    keyName: 'points',
    columns: [
      { id: crypto.randomUUID(), name: 'non' },
      { id: crypto.randomUUID(), name: 'sub' },
      { id: crypto.randomUUID(), name: 'main', generator: '0.75 * (key + 1)' },
    ],
    // The generated column starts empty and is filled by its own generator, below
    rows: POINT_BUY_HAND_ROWS.map(([key, non, sub]) => ({ key, values: [non, sub, 0] })),
    interpolation: 'step',
    outOfRange: 'error',
    lookupDirection: 'forward',
  };

  const xpThresholds: Curve = {
    id: crypto.randomUUID(),
    name: XP_THRESHOLDS_CURVE.name,
    displayName: XP_THRESHOLDS_CURVE.displayName,
    description: XP_THRESHOLDS_CURVE.description,
    keyName: 'level',
    columns: [{ id: crypto.randomUUID(), name: 'xp_required', generator: XP_THRESHOLD_GENERATOR }],
    // Every cell starts at zero and is filled by the generator below, `point_buy`'s `main` column's
    // way: the shipped numbers are the formula's output rather than a second copy of it
    rows: Array.from({ length: XP_THRESHOLD_LEVELS }, (_, index) => ({
      key: index + 1,
      values: [0],
    })),
    interpolation: 'step',
    outOfRange: 'extrapolate',
    lookupDirection: 'reverse',
  };

  const generatedPointBuy = regenerateCurveTable(pointBuy);
  const generatedThresholds = regenerateCurveTable(xpThresholds);

  return [generatedPointBuy.curve, generatedThresholds.curve];
}

/**
 * The dice ladder and rolls a fresh ruleset starts with (Concepts 07 and 08)
 *
 * The **ladder** is the best-confirmed thing in the source sheet — `[20, 12, 6]`, read from the
 * Calculator's own literal row and confirmed again by six decompositions — so it is seeded flatly.
 *
 * The **rolls** are the sheet's four names, each with a **placeholder input of `0`** and a
 * description saying what the sheet reads there. The to-be asked for `stats.str` and friends, and
 * that is not seedable: a fresh ruleset has no stats, so those four expressions would name members
 * that do not exist and a brand-new configuration would open reporting four errors. `0` always
 * computes, so the seed states the ruleset's *shape* — four named rolls down one ladder — without
 * claiming an expression the User has not written yet.
 *
 * The descriptions carry what the export actually proves: melee and ranged are the raw stat;
 * evasion and endure carry an extra term the sheet does not explain, which is Concept 08's open
 * question and is named as unknown rather than invented.
 *
 * Returned as a pair because the rolls point at the ladder by id, so the two cannot be minted
 * independently without one re-deriving the other's identity.
 */
function createSeedRolls(): { ladders: DiceLadder[]; rolls: RollDefinition[] } {
  const ladder: DiceLadder = {
    id: crypto.randomUUID(),
    name: 'Standard',
    description:
      "The sheet's ladder: a value becomes D20s, then D12s, then D6s, with the leftover as a flat bonus.",
    dieSizes: [20, 12, 6],
    showZeroTerms: true,
    remainder: 'flat',
  };

  // The second sentence states what the *source sheet* reads, which stays true whatever the User
  // writes; only the "Placeholder input" label goes stale, and it has to be there — four rolls that
  // silently produce 0 with nothing saying why is worse than a label somebody edits away.
  const seeds: Array<[name: string, category: RollCategory, reads: string]> = [
    ['Melee', 'offence', 'The source sheet reads the raw Strength stat.'],
    ['Ranged', 'offence', 'The source sheet reads the raw Dexterity stat.'],
    [
      'Evasion',
      'defence',
      'The source sheet reads Dexterity plus a term its export does not explain.',
    ],
    [
      'Endure',
      'defence',
      'The source sheet reads Constitution plus a term its export does not explain.',
    ],
  ];

  return {
    ladders: [ladder],
    rolls: seeds.map(([name, category, reads], index) => ({
      id: crypto.randomUUID(),
      name,
      description: `Placeholder input. ${reads}`,
      input: '0',
      ladderId: ladder.id,
      category,
      order: index,
    })),
  };
}

/**
 * Create a fresh configuration
 *
 * Not "empty": a new ruleset arrives with Concept 05's seed constants, Concept 06's seed curves and
 * Concept 07/08's ladder and four rolls already in it.
 *
 * **Every call produces fresh ids and fresh timestamps**, which is what makes it safe for two
 * callers — `useConfigStore.initializeConfig` and `POST /api/rulesets` — to share one function.
 * A test comparing two of its results has to exclude those, and `freshConfiguration.test.ts` says
 * how.
 *
 * @param name What the User called it
 * @returns A complete, seeded `Configuration`
 */
export function createFreshConfiguration(name: string): Configuration {
  const now = new Date().toISOString();
  const { ladders, rolls } = createSeedRolls();
  return {
    id: crypto.randomUUID(),
    name,
    version: '1.0.0',
    schemaVersion: SUPPORTED_SCHEMA_VERSION,
    stats: [],
    skills: [],
    materials: [],
    materialCategories: [],
    items: [],
    equipmentSlots: [],
    races: [],
    currencyTiers: [],
    constants: createSeedConstants(),
    curves: createCoreDialCurves(),
    diceLadders: ladders,
    rollDefinitions: rolls,
    createdAt: now,
    updatedAt: now,
  };
}
