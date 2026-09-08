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

- [x] The store actions that delete or rename a constant or a curve refuse when the target is a core
      dial, returning a refusal that names the dial; the refusal reaches the User as a message, not a
      silent no-op. Persistence and refusal both live in the store action — no component calls
      `localStorage` or a persistence service (CLAUDE.md's store-owned-persistence rule).
      (`configStore.ts`'s `protectedDelete` runs the Kernel predicate before `guardedDelete` and
      before any write; `updateConstant` / `updateCurve` build the renamed candidate and refuse it,
      returning a `WriteRefusal` the manager hooks render through `form.setError('name', …)`.
      `configStore.test.ts` → *Core dials cannot be deleted or renamed (TICKET-CORE-02)*, 20 cases,
      the delete and rename ones asserting `storage.saveConfiguration` was **not** called.)
- [x] Deleting `point_buy`'s `main`, `sub` or `non` column is refused on the same footing, naming the
      column. Adding a *further* column, and editing any column's generator, stay allowed.
      (`coreDialProtection.ts`'s `lostPointBuyColumns`, keyed on `STAT_AFFINITIES` rather than three
      literals. `configStore.test.ts` → *refuses to delete point_buy's %s column* (`it.each` over
      main/sub/non), *lets a further point_buy column be added and then deleted again*, and *leaves a
      core dial's value, description and generator fully editable*.)
- [x] **No *Delete anyway* is offered for a core dial.** The referenced-entity override from
      TICKET-REF-02 is untouched for every other entity, and a test asserts the two paths are
      distinct — a core dial's refusal carries no override affordance.
      (`BlockedDelete` is a discriminated union and `ProtectedDelete` has **no `force` field at
      all**. `useGuardedDelete.test.ts` → *holds a core-dial refusal apart from a reference list, with
      no way to insist* and *does not re-run a protected delete*; `BlockedDeleteDialog.test.tsx` →
      *offers no override at all for a core dial*, beside the four unchanged referenced-entity cases.)
- [x] A core dial's **value, generator, rows, columns beyond the required three, description and
      display name remain editable**. A test changes `points_per_level` and `point_buy`'s `main`
      generator and asserts both persist.
      (`configStore.test.ts` → *leaves a core dial's value, description and generator fully editable*
      — `points_per_level` to 7 with a new description, `main`'s generator to `1.5 * (key + 1)`, both
      refusals `null` and both read back. `coreDialProtection.test.ts` → *allows every edit that is
      not an identity change* covers unit, display name, rows and `outOfRange` too.)
- [x] A configuration loaded without one or more core dials gains them at their seed values, on every
      read path — JSON import, LocalStorage, and a server-held ruleset — with the User's own values
      untouched where present. Tests cover a document missing one constant, one missing the
      `xp_thresholds` curve, and one missing all eight.
      (`services/coreDialBackfill.ts`, called from `client/services/storage.ts:loadConfiguration`,
      `importExport.importParsedConfiguration` and `rulesetPayloads.displayDocumentOf`.
      `storage.test.ts` → *core dials are completed on read*, 5 cases; `coreDialBackfill.test.ts`, 10
      cases including *adds the one constant a ruleset is missing and nothing else* and *adds a
      missing curve without disturbing the one that is there*; `rulesetEditing.test.ts` →
      *completes a stored ruleset that is missing a dial, on the way out*.)
- [x] Backfill **adds only**: an existing dial keeps the User's value even when it equals the seed,
      and a dial the User set to an unusable value is reported by `validateConfiguration` rather than
      silently overwritten. The focus dials are **not** backfilled ([D4](../overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer))
      — absent stays absent, and focus stays off.
      (`coreDialBackfill.test.ts` → *adds only, keeping a stated dial exactly as it is*, *keeps a
      stated dial whose value happens to equal the seed*, *never repairs an unusable value*, *does not
      seed the two focus dials* and *does not seed apt_value*. The report is `validator.ts`'s new
      `coreDialValueIssues`, covered by `validator.test.ts` → *core dials set to a value their reader
      cannot use*, 6 cases.)
- [x] Whether the backfill needs a `SUPPORTED_SCHEMA_VERSION` bump is decided **against the
      `data-model` skill** and the decision recorded on this ticket. (Expected: no bump — the change is
      additive-optional and old documents stay readable — but the skill is the authority, not this
      expectation.)
      (**Decision: no bump.** The skill's rule is *bump **or** migrate; a change cannot do both*, and
      this is the second branch — see the implementation note below for the reasoning in full.
      `SUPPORTED_SCHEMA_VERSION` is unchanged at 11 and no fixture's `schemaVersion` moved.)
- [x] The Constants and Curves panels no longer list the core set, and their empty states still read
      correctly for a ruleset whose only entries were core. Their search still matches what remains.
      (`useConstantManager` / `useCurveManager` filter at the source with `isCoreDialName`, so the
      search, the empty state, the usage index and the shell's search box all count what is drawn.
      `ConstantsConfigPanel.test.tsx` → *the core set is not listed here*, 3 cases including *should
      read as empty, not as a short list, when every constant is core*; `CurvesConfigPanel.test.tsx`
      → the same 3; `useConstantManager.test.ts` → *should search only what it lists*.)
- [x] The entries stay in `config.constants` / `config.curves`: a formula spelling
      `const.points_per_level` still resolves, autocomplete still offers it, and export still round-trips
      every dial (Req 1.4-1.6). A test asserts export → import → export is byte-identical for a
      ruleset holding all eight.
      (`ConstantsConfigPanel.test.tsx` → *should leave the entry in the document, so a formula still
      resolves it*, and the curves counterpart. Byte-identity is asserted on the **text**:
      `importExport.test.ts` → *round-trips a ruleset holding every core dial byte for byte
      (TICKET-CORE-02)* compares `serializeConfiguration(importConfiguration(exported))` against
      `exported` with `toBe`, on a fixture that states all eight through `withCoreDials`. The object
      form is covered besides by *should import valid JSON configuration*, *exports the version it
      imports*, and the constants and curves round-trip suites. Verified live:
      `const.points_per_level` previewed **3** in a stat formula against a browser ruleset whose
      stored document had no such constant.)
- [x] **Requirement 23 is added** to [requirements.md](../../v1.0_foundation/requirements.md) in the
      free slot before v3's block at 30, with EARS criteria covering: which entity kinds may be
      seeded; that Requirement 20.1-20.6's content kinds still may not; that a core dial is
      undeletable and unrenamable; that its value stays editable; and that the refusal offers no
      override. The four tickets whose notes document the opposite behaviour (RACE-02, RES-02, SKL-02,
      ARC-02) each gain a one-line pointer to it.
      ([Requirement 23 — Core Dials](../../v1.0_foundation/requirements.md#requirement-23-core-dials--the-numbers-the-engine-reads-by-name),
      11 EARS criteria. Pointers landed on TICKET-RACE-02 note 3, TICKET-RES-02 note 4, TICKET-SKL-02's
      implementation-notes header and TICKET-ARC-02's *No `point_buy` curve means 1:1* bullet — the
      last of which also records the behaviour change the backfill makes to that fallback.)
- [x] The server refuses the same edits (v3 Req 35.2, and the Kernel rule that a rule lives once in
      `shared/`): the protection is a `shared/` predicate both homes call, not a client-side check the
      API would accept around.
      (`rulesetPayloads.assertCoreDialsIntact(row, submitted)` calls the **same**
      `coreDialRefusals`, from `saveRuleset` after the shape check and before the write.
      `rulesetEditing.test.ts` → *the core dials at the server boundary*, 6 cases: a delete, a curve
      rename, a dropped `main` column, an accepted retune, and *does not hold a save against a dial
      the stored row never had*.)
- [x] Unit tests cover: refusing each of the eight deletes; refusing each rename; refusing the three
      column deletes; allowing a value edit; the three backfill paths; and the panels' filtered lists.
      (`configStore.test.ts` covers all eight deletes — six seeded/curve dials by `it.each` plus the
      two focus dials once a ruleset states them — all six renames, the three columns, the value edit
      and a forced delete. The predicate itself has `coreDialProtection.test.ts`, 12 cases. Backfill:
      the three paths above. Panels: the two `*ConfigPanel.test.tsx` blocks.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (`npx vitest run` → **4712 passing across 276 files, 0 failing, 0 skipped** (4632 → 4712);
      `npx tsc --noEmit` → the documented 2-error baseline, unchanged; `yarn run lint` and
      `yarn run check` clean, `yarn run arch` reports no dependency violations across 909 modules.
      `fallow audit --base main` → **pass**, `introduced complexity: []`, after the two exports it
      *did* flag as introduced dead code — `POINT_BUY_REQUIRED_COLUMNS` and `DeleteBlock` — were made
      module-private in this same change. Three Accelerating hotspot rows recorded in
      [TEST_STATUS.md](../../../TEST_STATUS.md).
      The `conventions-reviewer` subagent then ran on the diff and returned ten findings, all
      applied. The one that was a defect: **`addConstant` had no core-dial awareness**, so typing
      `focus_chosen` into the Add dialog succeeded — nothing collides with an unseeded dial — and the
      row then vanished, because the panel filters the core set out of its list. `coreDialNameClaim`
      refuses it on the name field, and `addCurve` answers the same way; three cases cover them, and
      the focus-delete case is now arranged by writing state rather than through the action that
      refuses it. The rest were hardening: `ConstantDial` re-keyed onto the union's discriminant so
      it and `isConstantDial` cannot disagree, a redundant `as CoreDialRefusal`, four nested calls in
      new source, ~20 in new test code, `pointBuy.ts`'s and `coreDialBackfill.ts`'s docblocks made to
      say what this ticket did to the 1:1 fallback, and a note that `assertCoreDialsIntact` puts the
      schema-version gate on the write path.)
- [x] Verified live in the browser (ask the User first): the ⋮ menu on a core constant and on
      `point_buy` offers no delete, both are absent from the Constants and Curves lists, a
      pre-milestone export imports with its dials backfilled, and a formula typing
      `const.points_per_level` still autocompletes.
      (`yarn dev` on :3000, fresh profile, *Start one in this browser*. **Constants** listed
      `APT value` alone — the four dials absent — and its own ⋮ still offered Edit + Delete, so the
      ordinary path is intact. **Curves** showed *No curves configured yet* with both seeded curves
      filtered out, which is the empty-state half of criterion 8 on a real ruleset. A **pre-milestone
      export** (a hand-built v11 document holding `apt_value` and nothing else) imported through the
      real file input and the confirmation dialog, and LocalStorage came back holding all four seeded
      constants at 5 / 3 / 2 / 2 plus `point_buy` (16 rows, non/sub/main) and `xp_thresholds` — with
      the two focus dials correctly still absent. A stat formula reading `const.points_per_level`
      previewed **3** against a ruleset whose *stored* document had no such constant. No console
      errors. **One half of this criterion is vacuous rather than passing, and says so honestly:** a
      core constant and `point_buy` have no ⋮ *at all* now, because criterion 8 takes them out of
      both lists — there is no menu on which to check that delete is absent until the four panel
      tickets give each dial a home. What was checked instead is the store refusal, which is where
      the rule actually lives.
      **Re-checked after the conventions review**, on the same ruleset: *Add Constant* → formula name
      `focus_chosen` → submit renders *"focus_chosen is a dial the engine reads by name, so it is not
      an ordinary constant. It has a field of its own in the section it governs."* under FORMULA
      NAME, the dialog stays open, and LocalStorage still holds the same five constants. That was the
      one path by which a User could otherwise reach an unseeded dial — before the fix the write
      succeeded and the row was then filtered out of sight. `APT value`'s own ⋮ still offers Edit and
      Delete, so the ordinary path is still intact after the change.)

## Implementation notes (2026-09-08)

1. **The `SUPPORTED_SCHEMA_VERSION` decision: no bump**, taken against the `data-model` skill rather
   than against this ticket's expectation. The skill's rule is *bump **or** migrate; a change cannot
   do both* — a bump makes `loadConfiguration` **refuse** the document, which here is precisely the
   data the backfill exists to keep readable, and CUR-02 is the worked example of answering *no* for
   that reason. The second half of the skill's test also says no: a bump is for a build that would
   otherwise *crash on a field that moved*, and nothing moved — `Constant`, `Curve` and
   `Configuration` are untouched, an older build reads a completed ruleset as one that simply states a
   constant it already tolerated, and this build reads an un-completed one by appending the entry. The
   version stays **11** and no fixture's `schemaVersion` changed.
2. **The protection is a rule about a *loss*, not about presence**, and that shape was forced by D4.
   *"A valid ruleset states all eight"* cannot be written while `focus_chosen` and `focus_other` are
   legitimately unstated, so `coreDialRefusals(before, after)` compares two documents instead: a dial
   the ruleset **has** may not stop being there. That turned out to be the better shape anyway — it is
   the one predicate the store (state vs. candidate) and the server (stored row vs. submitted body)
   can both ask, which is how v3 Req 35.2 is satisfied by one implementation rather than by two that
   agree today.
3. **A rename is detected by name and classified by id.** The comparison is on `name`, because the
   name is what the engine looks a dial up by — an entry that kept its id and changed its name is
   exactly as lost as a deleted one. Which of the two happened is then read off the id, so the User
   is told *renamed* or *deleted* rather than a single sentence covering both.
4. **The delete channel carries two refusals and they are told apart by shape.** `DeleteResult` is
   `EntityReference[] | CoreDialRefusal`; an empty array still means *deleted*, so every one of the
   other seventeen delete call sites is unchanged. Only the three actions whose target can be a dial
   were widened — folding the check into `guardedDelete` itself would have made twenty panels able to
   receive an outcome they can never produce. `ProtectedDelete` deliberately has **no `force` field at
   all** rather than an unused one: a shape that cannot express an override is one no later edit
   quietly grows one on.
5. **Divergence, recorded rather than smoothed over: backfilling `point_buy` changes what a spent
   point buys.** The four constant dials seed to exactly the values their readers fall back to, so
   completing a document changes no number. The `point_buy` **curve** does not: `pointBuy.ts`'s
   documented fallback for a missing curve is **1:1** (TICKET-ARC-02), and the seed is Concept 06's
   table, where 15 points buy 12 / 7 / 5. So a pre-v4.2 ruleset that never had the curve computes
   different stat gains after this ticket. It is the right answer under D1 — a 1:1 fallback is exactly
   *a number nobody chose* — and it is the same class of consequence as CORE-01 seeding `race_count`,
   but it is a behaviour change and not a repair. Found by `integration.test.ts`'s rename round-trip
   going red; ARC-02's own note now carries the correction.
6. **Eight round-trip fixtures had to be completed, and one helper does it.** A suite that compares a
   ruleset against itself across export → import (or LocalStorage in and out) now compares against a
   *completed* copy unless the fixture states all eight. `shared/services/coreDialBackfill.fixtures.ts`'s
   `withCoreDials` fills one at **stable, dial-named ids** — stable because the seed builders mint a
   fresh `crypto.randomUUID()` per call, so a fixture completed twice would be two documents and a
   `toEqual` would fail on ids alone.
7. **Four fixtures were renamed rather than adapted**, and the reason is worth stating: they used a
   *core dial's* name (`bonus_divider`, `point_buy`) for what was really a User's own entry, so they
   were about to test the protection while claiming to test the reference guard. They became
   `crit_divider` and `stat_gain`, and the real dial names were re-introduced in new cases that assert
   the filter and the refusal.
8. **`fallow` found two introduced dead exports and both were deleted here** —
   `POINT_BUY_REQUIRED_COLUMNS` and `DeleteBlock`, each exported out of habit and read by nothing
   outside its own module. The re-run verdict is *pass* with no introduced complexity.
9. **Nothing is owed to `docs/imports/`.** The corpus already states all ten constants and both curves,
   so `backfillCoreDials` is a no-op over it; no persisted shape changed and `sheetImport.test.ts` is
   unmoved.
10. **One half of the browser criterion is vacuous and is recorded as such.** *"The ⋮ menu on a core
    constant offers no delete"* cannot be checked after this ticket, because criterion 8 removes those
    entries from both lists and with them their menus. The four panel tickets are what will put a
    labelled control back; until then the refusal is reachable only through the store, which is where
    it is tested.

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
