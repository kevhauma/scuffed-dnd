# TICKET-CORE-02 — A core dial cannot be deleted or renamed

- **Area:** Core dials
- **Type:** Feature
- **Traceability:** **Requirement 23 (minted by this ticket)**; Requirements 1.4, 1.5, 1.6
  (import round-trip), 2.6 (guarded deletes — the rule this one is *not*), 18.5;
  v3 Requirements 33.3, 35.2;
  Concept [00 · Field model §6](../../excel%20export%20summary/concepts/00-field-model.md);
  [v4.2 D1](../overview.md#d1--a-core-dial-is-one-a-calculator-reads-not-one-a-formula-reads-user),
  [D3](../overview.md#d3--hiding-a-dial-from-the-constants-and-curves-tabs-is-a-display-filter-not-a-data-move),
  [D5](../overview.md#d5--requirement-207-is-amended-and-a-new-requirement-23-is-minted)

## User story

As a User, I want the dials the engine reads to be impossible to delete or rename by accident, so
that my ruleset cannot quietly start computing with numbers I never chose.

## Description

TICKET-CORE-01 names the eight dials. This ticket makes them **load-bearing**: the store refuses to
delete or rename one, a ruleset arriving without one gains it at its seed value, and the Constants and
Curves panels stop listing them because the four panel tickets give each one a home of its own.

## Current situation (as-is)

- **Every dial is deletable today, and the fallback hides it.** Delete `bonus_divider` and
  [`skillCalculator.ts`](../../../src/shared/engine/calculators/skillCalculator.ts) silently reads
  `5` again; delete the `point_buy` curve and
  [`pointBuy.ts`](../../../src/shared/engine/calculators/pointBuy.ts) reprices every stat 1:1. Nothing
  in the UI says the number changed. This is not an oversight — it is **documented as intended** in
  four tickets (TICKET-RACE-02, TICKET-RES-02, TICKET-SKL-02, TICKET-ARC-02), each stating that
  removing its dial makes the engine fall back. D1 overturns that stance for the eight; the
  *fallbacks themselves* stay (see Notes).
- **The existing delete guard is the wrong guard.** [`useGuardedDelete`](../../../src/client/components/config/shared/useGuardedDelete.ts)
  and [TICKET-REF-02](../../v2.0_sheet_core/tickets/TICKET-REF-02-guarded-deletes.md) block deleting a
  **referenced** entity and show the reference list — and REF-02's implementation note records a
  deliberate ***"Delete anyway"*** override, calling Req 2.6 "satisfied as the default and knowingly
  overridable". A core dial is unreferenced by any formula and must still be undeletable, and it must
  **not** offer that override. Two different rules that happen to end at the same dialog.
- **Renaming is the same hole by another route.** [`useCurveManager`](../../../src/client/components/config/curves/useCurveManager.ts)
  routes a rename through `updateCurve`, "the one curve action that re-spells formulas" — which is
  right for a User's curve and wrong for `point_buy`, whose name is matched by string in
  `pointBuy.ts`. Re-spelling the formulas that call it does not re-spell the calculator.
  `validateConfiguration` catches the result ([`validator.ts:719`](../../../src/shared/engine/validator.ts))
  but only after the fact, as a report.
- **`point_buy`'s columns are part of its identity.** The affinities `main`, `sub` and `non` are
  column names, not a scale ([`config.ts:972`](../../../src/shared/types/config.ts)), so deleting the
  `main` column disconnects every main-tagged stat. `pointBuyCurveIssues` reports it; nothing prevents
  it.
- **A ruleset can legitimately arrive without a dial.** Every export written before this milestone,
  every hand-edited JSON, and every server-held ruleset predating it. `importExport.ts` validates the
  shape but has no concept of a required constant.

## Desired result (to-be)

- **The store refuses to delete or rename a core dial**, and refuses to delete `point_buy`'s `main`,
  `sub` or `non` columns. The refusal says which dial and why, and — unlike the referenced-entity
  guard — offers no *Delete anyway*. Its **value** stays fully editable; it is the entry that is
  protected, not the number.
- **Any ruleset missing a core dial gains it at its seed value on read**, whichever home it came from
  — JSON import, LocalStorage, or the server — so a document written before this milestone opens with
  every dial present and the User sees the number the engine was already using.
- **The Constants and Curves panels stop listing the core set** ([D3](../overview.md#d3--hiding-a-dial-from-the-constants-and-curves-tabs-is-a-display-filter-not-a-data-move)),
  because the four panel tickets give each one a labelled home. This is a **filter over the list**;
  the entries stay in `config.constants` / `config.curves`, so `const.points_per_level` keeps
  resolving in a formula and keeps appearing in autocomplete.
- **Requirement 23 exists**, stating the rule rather than leaving it as code nobody can trace.

## Acceptance criteria

- [ ] The store actions that delete or rename a constant or a curve refuse when the target is a core
      dial, returning a refusal that names the dial; the refusal reaches the User as a message, not a
      silent no-op. Persistence and refusal both live in the store action — no component calls
      `localStorage` or a persistence service (CLAUDE.md's store-owned-persistence rule).
- [ ] Deleting `point_buy`'s `main`, `sub` or `non` column is refused on the same footing, naming the
      column. Adding a *further* column, and editing any column's generator, stay allowed.
- [ ] **No *Delete anyway* is offered for a core dial.** The referenced-entity override from
      TICKET-REF-02 is untouched for every other entity, and a test asserts the two paths are
      distinct — a core dial's refusal carries no override affordance.
- [ ] A core dial's **value, generator, rows, columns beyond the required three, description and
      display name remain editable**. A test changes `points_per_level` and `point_buy`'s `main`
      generator and asserts both persist.
- [ ] A configuration loaded without one or more core dials gains them at their seed values, on every
      read path — JSON import, LocalStorage, and a server-held ruleset — with the User's own values
      untouched where present. Tests cover a document missing one constant, one missing the
      `xp_thresholds` curve, and one missing all eight.
- [ ] Backfill **adds only**: an existing dial keeps the User's value even when it equals the seed,
      and a dial the User set to an unusable value is reported by `validateConfiguration` rather than
      silently overwritten. The focus dials are **not** backfilled ([D4](../overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer))
      — absent stays absent, and focus stays off.
- [ ] Whether the backfill needs a `SUPPORTED_SCHEMA_VERSION` bump is decided **against the
      `data-model` skill** and the decision recorded on this ticket. (Expected: no bump — the change is
      additive-optional and old documents stay readable — but the skill is the authority, not this
      expectation.)
- [ ] The Constants and Curves panels no longer list the core set, and their empty states still read
      correctly for a ruleset whose only entries were core. Their search still matches what remains.
- [ ] The entries stay in `config.constants` / `config.curves`: a formula spelling
      `const.points_per_level` still resolves, autocomplete still offers it, and export still round-trips
      every dial (Req 1.4-1.6). A test asserts export → import → export is byte-identical for a
      ruleset holding all eight.
- [ ] **Requirement 23 is added** to [requirements.md](../../v1.0_foundation/requirements.md) in the
      free slot before v3's block at 30, with EARS criteria covering: which entity kinds may be
      seeded; that Requirement 20.1-20.6's content kinds still may not; that a core dial is
      undeletable and unrenamable; that its value stays editable; and that the refusal offers no
      override. The four tickets whose notes document the opposite behaviour (RACE-02, RES-02, SKL-02,
      ARC-02) each gain a one-line pointer to it.
- [ ] The server refuses the same edits (v3 Req 35.2, and the Kernel rule that a rule lives once in
      `shared/`): the protection is a `shared/` predicate both homes call, not a client-side check the
      API would accept around.
- [ ] Unit tests cover: refusing each of the eight deletes; refusing each rename; refusing the three
      column deletes; allowing a value edit; the three backfill paths; and the panels' filtered lists.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser (ask the User first): the ⋮ menu on a core constant and on
      `point_buy` offers no delete, both are absent from the Constants and Curves lists, a
      pre-milestone export imports with its dials backfilled, and a formula typing
      `const.points_per_level` still autocompletes.

## Notes

- **The `namedConstant` fallbacks stay** and are not dead code. Backfill happens on read, so a
  document that has not been read yet is a real state; rulesets exported before this milestone will
  keep arriving indefinitely; and the server re-derives through the same Kernel. `fallow` may flag
  them as unreachable — that is a false positive here, and this note is the answer.
- **Why refusal rather than the referenced-entity dialog**: they answer different questions.
  REF-02 asks *"is anything pointing at this?"* and lets the User proceed anyway because the User can
  see the damage. Nothing points at `bonus_divider` — a calculator reads it, and there is no reference
  list to show. An override would just be a button labelled *break my ruleset silently*.
- **Renaming is refused rather than followed.** Following it would mean re-spelling the dial's name in
  the registry, which makes the registry the User's data rather than the code's contract, and leaves
  `validateConfiguration`'s check with nothing fixed to check against.
- Scope caveat: this ticket **hides** the core set from two panels but builds no replacement field.
  Between it and the four panel tickets, the dials are editable only by import. The four are
  independent of each other but all four are needed before the milestone is coherent — which is why
  they sit immediately below it in the build order rather than being spread out.
