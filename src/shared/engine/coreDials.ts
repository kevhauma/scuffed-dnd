/**
 * Core dials — the constants and curves the engine itself reads by name (TICKET-CORE-01)
 *
 * Eight numbers and tables are reached **from TypeScript**, by name, rather than by a User writing
 * `const.x` or `curve.x(n)` in a formula. Before this module each of them named itself privately
 * beside its own reader — `BONUS_DIVIDER_NAME` in `calculators/skillCalculator.ts`,
 * `RACE_COUNT_NAME` in `races.ts`, `XP_CURVE_NAME` in `characterSummary.ts` — so the *set* existed
 * only as a fact about the code, and `race_count` could be added by TICKET-RACE-04 with a fallback
 * and no seed without anything noticing. This is that set, written down once.
 *
 * ## What makes a dial core, and what does not
 *
 * [v4.2 D1](../../../docs/v4.2_core_dials/overview.md#d1--a-core-dial-is-one-a-calculator-reads-not-one-a-formula-reads-user)'s
 * rule is a **provenance** rule, which is why it is checkable rather than a matter of taste: a dial
 * is core when a calculator reaches it through `namedConstant` / `optionalConstant` (see
 * [formula/constants.ts](./formula/constants.ts)) or a `curve.name ===` lookup. It is *not* core
 * when the only thing that reaches it is a User's formula
 * — `apt_value` is the case that proves it. That constant is seeded, looks exactly like the others,
 * and no calculator reads it: it enters the engine only through the User's own stat formula
 * `max(1, round(stats.speed / const.apt_value))`. Deleting it costs the User a formula they wrote;
 * deleting `bonus_divider` makes a calculator fall back to a number nobody chose. So `apt_value`
 * stays an ordinary constant and this registry does not claim it.
 *
 * `coreDials.test.ts` walks every `namedConstant(` / `optionalConstant(` call site and every
 * curve-name lookup under `src/shared/engine/` and fails on one naming a dial that is not
 * registered here. Without that walk this module would be documentation, and the ninth dial would
 * arrive the way `race_count` did.
 *
 * ## How a dial is read decides whether it is seeded
 *
 * {@link DIAL_READER} is the discriminant, and the seeding rule falls out of it rather than being a
 * second field that can disagree:
 *
 * - `namedConstant` — the reader has a fallback, so an unstated dial is a calculator quietly using
 *   a number nobody chose. A fresh configuration therefore **states it**, at
 *   {@link SeededConstantDial.seed}.
 * - `optionalConstant` — *unset* is a real answer the reader can tell from *set*, so a fresh
 *   configuration **leaves it alone**
 *   ([D4](../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)).
 *   Seeding the two focus dials would switch focus skills on for every ruleset that has never
 *   mentioned them — a change to what characters compute, dressed as a UI change.
 * - `curveLookup` — a table, seeded as a shape by `freshConfiguration.ts`, which owns the rows.
 *
 * ## What this module exports, and what it deliberately does not
 *
 * {@link CoreDial}, {@link SeededConstantDial} and {@link CurveDial} are exported; the other two
 * shapes are not. `SeededConstantDial` has to be — it is {@link SEEDED_CONSTANT_DIALS}' element
 * type, so a caller annotating against that list names it. `CurveDial` joined them at
 * **TICKET-STAT-06**, which gave the two curve dials an embedded grid the way TICKET-RACE-06 gave
 * the constants a field: `CoreCurveSection` takes one and reads its words off it, so the shape now
 * has a caller outside this module and the paragraph that said otherwise stopped being true.
 * `UnseededConstantDial` and the `Acceptance` pair TICKET-RACE-06 added are annotations used only
 * in here and are reached from outside through the `CoreDial` union, so exporting them would be a
 * claim that something imports them.
 *
 * ## Why it lives in `shared/`
 *
 * The server re-derives what it needs through the same Kernel
 * ([v3 D5](../../../docs/v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative)),
 * so a dial the server cannot see is a dial the two sides disagree about. It is also what makes v3
 * Req 33.3 hold by construction: both homes create a ruleset through `createFreshConfiguration()`,
 * which seeds from this list.
 *
 * **Validates: Requirement 20.7 (as amended by TICKET-CORE-01); v3 Req 33.3; Concept 05, Concept 06**
 */

/**
 * How TypeScript reaches a dial — the discriminant, and D1's entry criterion in runtime form
 *
 * The values are the spellings a reader actually uses, so the answer to *how is this one read?* and
 * the answer to *what does the source say?* are the same string.
 */
export const DIAL_READER = {
  /** `namedConstant(constants, dial.name, dial.seed, dial.accepts)` — a seeded fallback behind it */
  NAMED_CONSTANT: 'namedConstant',
  /** `optionalConstant(constants, dial.name, dial.accepts)` — unset is an answer, so it is unseeded */
  OPTIONAL_CONSTANT: 'optionalConstant',
  /** `(config.curves ?? []).find((curve) => curve.name === dial.name)` — a table found by name */
  CURVE_LOOKUP: 'curveLookup',
} as const;

/** What every dial states about itself, whatever kind it is */
interface DialIdentity {
  /** The name a formula would spell after `const.` or `curve.`, and the document's key */
  name: string;
  /** What a configuration panel calls it */
  displayName: string;
  /** What it does, in the sentence a field label can carry */
  description: string;
  /**
   * The unit a panel appends to the label, when the number has one
   *
   * Here rather than on the constant shapes alone (TICKET-RACE-06) so that
   * [`CoreDialField`](../../client/components/config/shared/CoreDialField.tsx) can read it off a
   * `ConstantDial` — a property only one arm of a union declares is one the union cannot be asked
   * for. `points_per_level` is the only dial that carries one today; a curve carries none, and the
   * field is optional for exactly that reason.
   */
  unit?: string;
}

/**
 * What counts as a usable value, and the sentence that says so (TICKET-RACE-06)
 *
 * One object rather than two fields declared apart, for {@link SeededConstantDial.seed}'s reason one
 * field over: a predicate and a description of that predicate which are edited separately are a pair
 * that drifts, and the drift is silent in the worst way — a field refusing `0` while telling the
 * User the rule is something else entirely. Every reader and `validator.ts` run `accepts`; the
 * panel fields of v4.2 D2 render `requires`, and neither can be changed without the other being
 * right there.
 */
interface Acceptance {
  /** What counts as usable, beyond being a finite number */
  accepts: (value: number) => boolean;
  /**
   * What the value has to be, completing the sentence *"&lt;display name&gt; must be …"*
   *
   * A fragment rather than a whole sentence because the dial's own name is the subject, and the
   * predicates are shared — `bonus_divider` and `race_blend_divisor` are the same rule and say the
   * same words about it.
   */
  requires: string;
}

/**
 * A constant with a seeded fallback — the four a fresh ruleset states outright
 *
 * `seed` is one number doing two jobs on purpose: it is what `createSeedConstants()` writes into a
 * fresh document *and* what the reader falls back to when a ruleset states nothing usable. Two
 * fields would be two numbers that can drift, and the drift would be silent — a ruleset seeded with
 * one value and computed with another.
 */
export interface SeededConstantDial extends DialIdentity, Acceptance {
  read: typeof DIAL_READER.NAMED_CONSTANT;
  seed: number;
}

/**
 * A constant a fresh ruleset deliberately leaves unstated (D4)
 *
 * No `seed`, and the absence is the point rather than an omission: its reader distinguishes *unset*
 * from *set to whatever the neutral value happens to be*, and only the reader knows what neutral
 * means for it. Giving this shape a `seed` field would invite somebody to fill it in.
 */
interface UnseededConstantDial extends DialIdentity, Acceptance {
  read: typeof DIAL_READER.OPTIONAL_CONSTANT;
}

/**
 * A curve the engine finds by name
 *
 * It carries no table: a curve's seed is columns, rows, a generator, an interpolation and an
 * out-of-range rule, and `freshConfiguration.ts` is where that shape is authored. What is registered
 * here is the **name**, which is the part a reader spells and the part that must not be spelled
 * twice.
 *
 * Exported since TICKET-STAT-06: `CoreCurveSection` embeds a dial's grid on the panel that governs
 * it (v4.2 D2) and takes one of these and nothing else, exactly as `CoreDialField` takes a
 * {@link ConstantDial}.
 */
export interface CurveDial extends DialIdentity {
  read: typeof DIAL_READER.CURVE_LOOKUP;
}

export type CoreDial = SeededConstantDial | UnseededConstantDial | CurveDial;

/**
 * A dial that lives among a ruleset's **constants** — one number, with a rule for what counts
 *
 * Extracted on {@link DIAL_READER}, the union's discriminant, rather than on the `accepts` member
 * the two constant shapes happen to share: {@link isConstantDial} narrows on `read`, and a type and
 * its predicate keyed on different fields is a pair that can disagree without anything failing.
 * (Give a future `CurveDial` an `accepts` — `coreDialValueIssues` leaves that door open — and an
 * `accepts`-keyed `Extract` would silently take it in while the predicate still refused it.)
 */
export type ConstantDial = Extract<
  CoreDial,
  { read: typeof DIAL_READER.NAMED_CONSTANT | typeof DIAL_READER.OPTIONAL_CONSTANT }
>;

/** A divisor: zero or negative would make every value it produces `Infinity` or `NaN` */
const POSITIVE: Acceptance = {
  accepts: (value) => value > 0,
  requires: 'greater than zero',
};

/**
 * A per-level grant: zero is a legitimate ruleset
 *
 * "Levels grant no points" is a ruleset somebody may want, so only a negative or non-finite value
 * falls back to the seed.
 */
const GRANT_PER_LEVEL: Acceptance = {
  accepts: (value) => value >= 0,
  requires: 'zero or more',
};

/**
 * A count of races: whole, and not negative
 *
 * A fractional or negative count has no reading at all — half a parent is not a thing the blend can
 * divide by — so such a constant is unusable rather than clamped.
 *
 * **Zero is usable and means what it says**: a ruleset whose characters have no lineage. It is the
 * one value that makes the wizard's race step render nothing while the ruleset still defines races,
 * so it reads as *deliberately raceless* rather than as a mistake.
 */
const COUNT_OF_RACES: Acceptance = {
  accepts: (value) => {
    const whole = Number.isInteger(value);
    return whole && value >= 0;
  },
  requires: 'a whole number, zero or more',
};

/**
 * A focus factor: every finite number is one
 *
 * There is no unusable focus factor the way there is an unusable divisor — `0` turns a slot off, a
 * negative one makes a focus a penalty, and a ruleset is entitled to both. The predicate exists
 * because `optionalConstant` asks each caller to state its rule, and *no further rule* is a
 * statement worth making explicitly; the alternative reads as an omission.
 */
const FOCUS_FACTOR: Acceptance = {
  accepts: (value) => Number.isFinite(value),
  requires: 'a number',
};

/**
 * How many skill levels are worth one point of bonus
 *
 * Read by `calculators/skillCalculator.ts`'s `bonusDivider`.
 */
export const BONUS_DIVIDER: SeededConstantDial = {
  read: DIAL_READER.NAMED_CONSTANT,
  name: 'bonus_divider',
  displayName: 'Bonus divider',
  description:
    'How many skill levels are worth one point of bonus. Lower makes skills matter more.',
  seed: 5,
  ...POSITIVE,
};

/**
 * What one level adds to the shared stat-and-skill point budget
 *
 * Read by `skillAllocation.ts`'s `pointsPerLevel`. TICKET-RES-05 made the budget it funds a single
 * pool both kinds of investment spend from, so this dial belongs to progression rather than to
 * either panel — which is why v4.2 D2 puts its field on a new one.
 */
export const POINTS_PER_LEVEL: SeededConstantDial = {
  read: DIAL_READER.NAMED_CONSTANT,
  name: 'points_per_level',
  displayName: 'Points per level',
  description: 'Skill points a character receives for each level gained.',
  seed: 3,
  unit: 'points',
  ...GRANT_PER_LEVEL,
};

/**
 * What a blended racial base is divided by
 *
 * Read by `calculators/statCalculator.ts`'s `raceBlendDivisor` — which is the one reader that does
 * **not** fall back to the seed below. TICKET-RACE-04 tied the unstated divisor to the ruleset's
 * `race_count`, so a three-race ruleset averages by three; the seed is what a fresh document
 * *states*, and stating it is what keeps the two numbers from being a coincidence.
 */
export const RACE_BLEND_DIVISOR: SeededConstantDial = {
  read: DIAL_READER.NAMED_CONSTANT,
  name: 'race_blend_divisor',
  displayName: 'Race blend divisor',
  description: 'What a blended base is divided by when a character has more than one race.',
  seed: 2,
  ...POSITIVE,
};

/**
 * How many races a character is built from
 *
 * Read by `races.ts`'s `raceCount`. The seed is **the sheet's two** — `Setup` A7:B9 has a Mothers
 * row and a Fathers row, and the blend chain reads exactly those — and it is a default rather than
 * a rule (the User's ruling of 2026-08-29). Seeded here for the first time by TICKET-CORE-01; it
 * previously existed only as a fallback in engine source, which is the drift this module ends.
 */
export const RACE_COUNT: SeededConstantDial = {
  read: DIAL_READER.NAMED_CONSTANT,
  name: 'race_count',
  displayName: 'Races per character',
  description:
    'How many races a character is built from — exactly this many, the same race allowed in more ' +
    'than one slot. Zero means this ruleset gives them no lineage at all.',
  seed: 2,
  ...COUNT_OF_RACES,
};

/**
 * What a focus slot naming *this* skill contributes
 *
 * Read by `focusSkills.ts`'s `focusDials`, through `optionalConstant`, and therefore unseeded (D4).
 * A ruleset stating neither focus dial computes every skill exactly as it did before focus existed
 * and is not asked to pick any.
 */
export const FOCUS_CHOSEN: UnseededConstantDial = {
  read: DIAL_READER.OPTIONAL_CONSTANT,
  name: 'focus_chosen',
  displayName: 'Focus weight (chosen)',
  description:
    'What a focus slot naming this skill contributes. Leave empty and focus does nothing at all.',
  ...FOCUS_FACTOR,
};

/**
 * What a focus slot naming *some other* skill contributes
 *
 * Read by `focusSkills.ts`'s `focusDials`, through `optionalConstant`, and therefore unseeded (D4).
 * See {@link FOCUS_CHOSEN} — the two are stated together or not at all.
 */
export const FOCUS_OTHER: UnseededConstantDial = {
  read: DIAL_READER.OPTIONAL_CONSTANT,
  name: 'focus_other',
  displayName: 'Focus weight (other)',
  description:
    'What a focus slot naming some other skill contributes. Leave empty and focus does nothing at all.',
  ...FOCUS_FACTOR,
};

/**
 * What a point spent on a stat is worth, by how much the archetype favours it
 *
 * Read by `calculators/pointBuy.ts`'s `pointBuyCurve` and checked by `validator.ts`'s
 * `pointBuyCurveIssues`. Its name moved here from `types/config.ts`, which had held it since
 * TICKET-ARC-02 for exactly this module's reason: two readers spelling it separately is how
 * renaming the seed would silently disable the check.
 */
export const POINT_BUY_CURVE: CurveDial = {
  read: DIAL_READER.CURVE_LOOKUP,
  name: 'point_buy',
  displayName: 'Point buy',
  description:
    'What a point spent on a stat is worth, by how much the archetype favours that stat.',
};

/**
 * Total experience needed for each level
 *
 * Read by `characterSummary.ts`'s `experienceCurve`, in both directions: backwards for the level a
 * character's XP has reached, forwards for what a DM's "set level to N" costs.
 *
 * **It shipped as a one-row placeholder until TICKET-RES-06**, because Concept 06's open question #8
 * — *what are the XP thresholds?* — had no answer and inventing a progression would have replaced
 * the User's ruleset with a guess at it. The User answered it
 * ([D6](../../../docs/v4.2_core_dials/overview.md#d6--the-xp-curve-ships-a-real-default-and-it-is-the-users-shape-user)),
 * so the seed is now thirty generated levels and the sentence below says what shape they are rather
 * than apologising for having none. The generator itself lives with the rest of the table's shape,
 * in `freshConfiguration.ts`.
 */
export const XP_THRESHOLDS_CURVE: CurveDial = {
  read: DIAL_READER.CURVE_LOOKUP,
  name: 'xp_thresholds',
  displayName: 'XP thresholds',
  description:
    'Total experience needed for each level. Read backwards: given the XP, which level. ' +
    'Each level costs 15% more than the one before, accumulated — and both numbers are in the ' +
    'generator, so retuning the whole progression is one edit.',
};

/**
 * Every dial the engine reads by name — the answer to *is this one core?*
 *
 * Ordered as a reader meets them: the seeded constants, the two exempt ones, then the curves.
 */
export const CORE_DIALS: readonly CoreDial[] = [
  BONUS_DIVIDER,
  POINTS_PER_LEVEL,
  RACE_BLEND_DIVISOR,
  RACE_COUNT,
  FOCUS_CHOSEN,
  FOCUS_OTHER,
  POINT_BUY_CURVE,
  XP_THRESHOLDS_CURVE,
];

/**
 * Whether a dial is one of a ruleset's constants rather than one of its curves (TICKET-CORE-02)
 *
 * The discriminant read the other way round: `curveLookup` is the only reader that finds a table,
 * so everything else is a constant. Written here rather than at the two call sites — the protection
 * predicate, which picks which collection to look in, and the validator, which asks each stated
 * dial whether its value is usable — because both would otherwise reach for a cast.
 *
 * @param dial A registered dial
 * @returns Whether it is a constant, narrowed to {@link ConstantDial}
 */
export function isConstantDial(dial: CoreDial): dial is ConstantDial {
  return dial.read !== DIAL_READER.CURVE_LOOKUP;
}

/**
 * Whether a dial's reader would take this number (TICKET-RACE-06)
 *
 * The whole usability rule, next to the `accepts`/`requires` pair that is half of it: finite, and
 * then whatever the dial itself says. Two callers rather than three, and it is here for the reason
 * {@link Acceptance} gives — the panel field that **refuses** a value and the validator that
 * **reports** one must be asking the same question, and two copies of `Number.isFinite(v) &&
 * dial.accepts(v)` are two places for that to stop being true.
 *
 * `optionalConstant` is the caller that is deliberately *not* this one. It is handed a bare
 * predicate rather than a dial, because it is the primitive every reader goes through — including
 * for `apt_value`, which is not a dial at all — and giving it a dial-shaped parameter would make the
 * registry a dependency of the formula engine.
 *
 * @param dial A registered constant dial
 * @param value The number to judge
 * @returns Whether the dial's reader would use it rather than fall back
 */
export function isUsableDialValue(dial: ConstantDial, value: number): boolean {
  const finite = Number.isFinite(value);

  return finite && dial.accepts(value);
}

/**
 * Whether a constant or curve name is one the engine reads by name (TICKET-CORE-02)
 *
 * The registry's own answer to *is this one of ours?*, which is what the Constants and Curves
 * panels filter their lists with (v4.2 D3) and what a future surface should ask rather than
 * comparing against a list of its own. Names are unique across the registry and a constant and a
 * curve cannot share one, so one predicate serves both collections.
 *
 * @param name The `name` a constant or curve carries — the spelling a formula would use
 * @returns Whether the registry claims it
 */
export function isCoreDialName(name: string): boolean {
  return CORE_DIALS.some((dial) => dial.name === name);
}

/** Whether a dial is one a fresh configuration states outright */
function isSeededConstantDial(dial: CoreDial): dial is SeededConstantDial {
  return dial.read === DIAL_READER.NAMED_CONSTANT;
}

/**
 * The dials `createSeedConstants()` writes into a fresh document
 *
 * Derived rather than listed, so a ninth `namedConstant` dial registered above is seeded by the act
 * of registering it — which is the whole of what TICKET-CORE-01 makes impossible to forget.
 */
export const SEEDED_CONSTANT_DIALS: readonly SeededConstantDial[] =
  CORE_DIALS.filter(isSeededConstantDial);
