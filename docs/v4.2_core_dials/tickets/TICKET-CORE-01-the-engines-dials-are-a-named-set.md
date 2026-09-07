# TICKET-CORE-01 — The engine's dials are a named, seeded set

- **Area:** Core dials (new area)
- **Type:** Refactor (with one behaviour change: three dials become seeded)
- **Traceability:** Requirement 18.5, 18.6; **Requirement 20.7 (amended by this ticket)**;
  v3 Requirement 33.3 (browser/server seed parity);
  Concept [05 · Constant](../../excel%20export%20summary/concepts/05-constant.md);
  Concept [06 · Curve](../../excel%20export%20summary/concepts/06-curve.md);
  [v4.2 D1](../overview.md#d1--a-core-dial-is-one-a-calculator-reads-not-one-a-formula-reads-user),
  [D5](../overview.md#d5--requirement-207-is-amended-and-a-new-requirement-23-is-minted)

## User story

As a User, I want the numbers the engine itself reads to be a named set the app knows about, so that
a dial cannot be missing, and so a dial added later cannot be missing quietly.

## Description

Eight constants and curves are read **by name from TypeScript** rather than by a User writing a
formula. Nothing in the codebase says which eight — each reader spells its own name as a private
`const` beside its own fallback — so the set exists only as a fact about the code. This ticket makes
it a module, derives the seeds from it, and adds the test that fails when a ninth appears without
being registered.

## Current situation (as-is)

- **Each dial names itself, privately, next to its reader.** `BONUS_DIVIDER_NAME` in
  [`skillCalculator.ts:97`](../../../src/shared/engine/calculators/skillCalculator.ts),
  `POINTS_PER_LEVEL_NAME` in [`skillAllocation.ts:128`](../../../src/shared/engine/skillAllocation.ts),
  `RACE_BLEND_DIVISOR_NAME` in [`statCalculator.ts:57`](../../../src/shared/engine/calculators/statCalculator.ts),
  `RACE_COUNT_NAME` in [`races.ts:26`](../../../src/shared/engine/races.ts),
  `FOCUS_CHOSEN_NAME` / `FOCUS_OTHER_NAME` in [`focusSkills.ts:73-74`](../../../src/shared/engine/focusSkills.ts).
  Curves are worse — `XP_CURVE_NAME` in
  [`characterSummary.ts:31`](../../../src/shared/engine/characterSummary.ts) is module-private, while
  `POINT_BUY_CURVE_NAME` in [`config.ts:1015`](../../../src/shared/types/config.ts) is shared **for
  exactly this reason**, its docblock arguing that the engine and the store spelling it separately
  "is how renaming the seed would silently disable the check". That argument generalises to all eight;
  it has been applied to one.
- **[`createSeedConstants()`](../../../src/shared/services/freshConfiguration.ts) seeds four**, and
  they are the wrong four: `bonus_divider`, `apt_value`, `points_per_level`, `race_blend_divisor`.
  `apt_value` is in it and is **not** a core dial under D1 — no calculator reads it; it reaches the
  engine only through the User's stat formula `max(1, round(stats.speed / const.apt_value))`. And
  `race_count`, `focus_chosen`, `focus_other` are **absent**, so three dials that change what
  characters compute are discoverable only by reading engine source.
- **The seed list and the readers can already drift, and nothing notices.** `race_count` was added by
  TICKET-RACE-04 with a `DEFAULT_RACE_COUNT` fallback and no seed entry; that is the drift this
  ticket makes impossible rather than a mistake to correct in isolation.
- **Requirement 20.7** — *"WHEN a new Configuration is created, THE Application SHALL start with
  empty systems requiring User input"* — is already stretched by the four existing seeds
  (TICKET-CST-02, TICKET-CRV-03) and stands unamended in
  [requirements.md](../../v1.0_foundation/requirements.md).

## Desired result (to-be)

- **One module names all eight**, each entry carrying the dial's name, its seed value, what counts as
  a usable value, and which reader consumes it. It is the single answer to *"is this dial core?"*,
  and D1's rule — a calculator reads it, not a formula — is written there as the entry criterion.
- **The seed functions derive from that module** rather than restating it, so `race_count` joins the
  seeded set and `apt_value` is seeded as what it is: an ordinary constant, outside the core set.
- **A test walks the corpus and fails on an unregistered dial** — every `namedConstant(` /
  `optionalConstant(` call site under `src/shared/engine/`, and every module-level curve-name lookup,
  must name a dial the module registers. This is the ticket's load-bearing half: without it the set
  is documentation, and the ninth dial is added the way `race_count` was.

## Acceptance criteria

- [ ] One module under `src/shared/` registers all eight dials — the six constants and the two curves
      — each with its name, seed value, usability predicate, and a docblock naming its reader. D1's
      provenance rule is stated there as the criterion for entry.
- [ ] Every existing reader takes its name from that module; no dial's name is spelled twice in
      `src/`. `POINT_BUY_CURVE_NAME` and `XP_CURVE_NAME` are re-homed there, and
      `grep -rn "'points_per_level'\|'race_count'\|'bonus_divider'\|'race_blend_divisor'\|'focus_chosen'\|'focus_other'\|'point_buy'\|'xp_thresholds'" src/` returns only the registry (and tests).
- [ ] `createSeedConstants()` and `createSeedCurves()` derive their core entries from the registry,
      and a fresh configuration seeds **`race_count`** where it previously did not. `apt_value`
      remains seeded as a non-core constant, and the registry does not claim it.
- [ ] The focus dials are registered as **exempt from seeding** ([D4](../overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)):
      the registry records that they are read through `optionalConstant`, a fresh configuration does
      **not** give them values, and a ruleset stating neither still computes every skill exactly as it
      does today. A test asserts a fresh configuration leaves both unset.
- [ ] A corpus test walks `src/shared/engine/` for `namedConstant(` and `optionalConstant(` call
      sites and for module-level curve-name lookups, and **fails** on one naming a dial the registry
      does not register — the idiom of
      [`routeGuards.test.ts`](../../../src/server/routes/routeGuards.test.ts) and
      [`libraryConventions.test.ts`](../../../src/client/components/ui/libraryConventions.test.ts).
      Mutation-proved: adding a fake ninth dial to a calculator fails it.
- [ ] **Browser and server still seed identically** (v3 Req 33.3): a server-created Ruleset and a
      browser-created one carry the same eight dials at the same values. The requirement is satisfied
      by construction — both call `createFreshConfiguration()` — and the existing parity test is
      extended to name `race_count` rather than left asserting the old set.
- [ ] Requirement 20.7 is **amended in place** in
      [requirements.md](../../v1.0_foundation/requirements.md) with the 20.1–20.6-are-content
      distinction from D5, in the same footnote style Requirement 19.4 uses — not deleted, and not
      left standing while the app fails it.
- [ ] Derived values still come from the engine calculators; no dial's value is recomputed inline and
      no fallback is duplicated into a caller.
- [ ] Unit tests cover: the registry naming exactly eight dials; a fresh configuration carrying every
      seeded one at its documented value; the two focus dials absent from a fresh configuration;
      `apt_value` present but not registered as core; and the corpus test's own failure case.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] No browser check is owed — this ticket ships no UI. (Stated rather than omitted, so the missing
      criterion is a decision rather than a gap.)

## Notes

- **Typed as a refactor** because seven of the eight dials keep their current values and every
  calculator keeps its current answer. The one behaviour change is that `race_count`,
  which previously existed only as `DEFAULT_RACE_COUNT`, becomes a value in the document — the same
  number, now visible and editable.
- **`namedConstant`'s fallbacks stay.** They look dead once a dial cannot be deleted, and they are
  not: TICKET-CORE-02 backfills **on read**, so a document that has not yet been backfilled is a real
  state, and rulesets exported before this milestone will keep arriving forever. Deleting the
  fallbacks is a separate decision with no ticket.
- **Why the registry lives in `src/shared/` and not `src/client/`**: the server re-derives what it
  needs through the same Kernel ([v3 D5](../../v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative)),
  so a dial the server cannot see is a dial two sides disagree about.
- The registry is a natural home for a ninth dial's *documentation* too — what each one does, in one
  place — which is what the four panel tickets below render into their field labels.
