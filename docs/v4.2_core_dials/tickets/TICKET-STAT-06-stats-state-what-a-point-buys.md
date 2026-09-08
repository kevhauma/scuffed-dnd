# TICKET-STAT-06 — Stats state what a point buys

- **Area:** Stats configuration
- **Type:** Feature
- **Traceability:** Requirements 2.4, 21.4, 21.5, 21.7, 22.1-22.6;
  Concept [03 · Archetype](../../excel%20export%20summary/concepts/03-archetype.md);
  Concept [06 · Curve](../../excel%20export%20summary/concepts/06-curve.md);
  v4 [systems/05 · Archetypes and point buy](../../v4.0_sheet_parity/systems/05-archetypes-and-point-buy.md);
  [v4.2 D2](../overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)

## User story

As a User, I want the point-buy table on the Stats page, so that I can see and tune what a spent point
actually buys without hunting for a curve by name.

## Description

`point_buy` is the exchange rate between points spent and stat levels gained — the single most
consequential table in the ruleset after the XP curve — and it lives in a generic Curves list under a
name the User has to know. Embed its grid on the Stats page.

## Current situation (as-is)

- **`point_buy` is matched by string from the engine.**
  [`pointBuyCurve()`](../../../src/shared/engine/calculators/pointBuy.ts) finds it by
  `curve.name === POINT_BUY_CURVE_NAME`, and its three columns `main` / `sub` / `non` are **not a
  scale the app interprets** but literal column names selected by an archetype's affinity
  ([`config.ts:972`](../../../src/shared/types/config.ts)).
- **Its effect is enormous and its location is generic.** Against the seed table, 15 points buy `5` on
  a non-tagged stat and `12` on a main-tagged one — the 2.4× spread the source sheet shows — and the
  `main` column ships as the generator `0.75 * (key + 1)` precisely so that "flatten the archetype
  advantage" is a one-field edit ([`freshConfiguration.ts:132`](../../../src/shared/services/freshConfiguration.ts)).
  That one field is currently three navigations away from the stats it prices.
- **The grid already exists and is reusable.**
  [`CurveGrid`](../../../src/client/components/config/curves/CurveGrid.tsx) draws a curve's table with
  overrides rendered visibly differently from generated values, cells committing on blur, and a clear
  action that lets the generator refill a cell. It takes a `Curve` plus callbacks — it is not bound to
  the Curves panel.
- **The panel is [`StatsConfigPanel`](../../../src/client/components/config/stats/StatsConfigPanel.tsx)**,
  composing `ConfigPanelShell`.
- After TICKET-CORE-02, `point_buy` is hidden from the Curves tab, so until this lands it is editable
  only by import.

## Desired result (to-be)

- **The `point_buy` grid is embedded on `/config/stats`**, below the stat list, in a titled section
  saying what the table prices and that the three columns are the archetype affinities.
- **It is the same grid, not a second one** — `CurveGrid` and the store actions behind it are reused,
  including generators and preserved overrides. Nothing about curve editing is reimplemented.
- **The archetype connection is stated**, because the columns are meaningless without it: a stat's
  column is chosen by the character's archetype tagging, configured on `/config/archetypes`.

## Acceptance criteria

- [x] `/config/stats` renders the `point_buy` table using the existing `CurveGrid`, below the stat
      list, in a titled section with a one-line explanation and a link to `/config/archetypes`.
      (`config/curves/CoreCurveSection.tsx`, placed in `StatsConfigPanel`'s **children** after the
      stat grid — not `headerExtra`, which is where the scalar dial groups sit; the archetype
      sentence and `<Link to="/config/archetypes">` are the section's `children`. Test: *"should draw
      the ruleset's table below the stat list, saying what the columns are"* in
      `StatsConfigPanel.test.tsx`. Live: the `Point buy` heading, the sentence and both
      `/config/archetypes` links read off `/config/stats` on Ducklets.)
- [x] Cell edits, override clearing, row add/delete, generator edits and regeneration all work exactly
      as they do in the Curves panel, through the **same store actions** — no component touches
      `localStorage` or a persistence service, and no curve logic is duplicated.
      (`useCoreCurve.ts` writes only through `useCurveTableActions()` — the same eight store actions
      `useCurveManager` calls, now subscribed in one shared hook rather than two copies — and the
      column dialog's rules are `curveEditing.ts`'s `reviewColumnSubmission` / `columnRenamePatch`,
      which `useCurveManager` was rewired onto in the same change. `fallow dupes` had fingerprinted
      both blocks as clones; both are gone. Tests: *"should persist a typed cell through the store and
      flag it as an override"*, *"should put the generated value back when an override is cleared"*,
      *"should add a row past the last key, delete one, and regenerate through the store"*, *"should
      let a fourth column be added and removed"*.)
- [x] The three required columns cannot be deleted here either (TICKET-CORE-02's rule, enforced in the
      store rather than re-checked in this panel).
      (`handleDeleteColumn` calls the **host panel's** `attemptDelete`, lent by `useStatManager`, so
      `deleteCurveColumn` → `protectedDelete` → `coreDialRefusals` refuses and the sentence lands in
      `ConfigPanelShell`'s one blocked slot. Test: *"should refuse to delete an affinity column, in
      the Kernel's own words"*, which also asserts there is **no** *Delete anyway*. Live: removing
      `main` on Ducklets showed *"point_buy needs its main column — it is what an archetype routes a
      spent point through…"* with only a Close button.)
- [x] `CurveGrid` gains **no prop named for this caller**; if it needs anything to sit in a second
      host, that is a general capability or it does not happen (CLAUDE.md's SOLID/KISS rule, and the
      *no abstraction before its third caller* line). If a change to `CurveGrid` proves unavoidable,
      record on this ticket what it was and why it is general.
      (`git diff` touches `CurveGrid.tsx` **not at all** — it took a `Curve` plus six callbacks before
      and takes exactly those after. The one change in `config/curves/` that was unavoidable is
      recorded below under *What moved, and why each move is general*.)
- [x] Layout lives in the feature component; `CurveGrid` and every `components/ui` primitive gain no
      layout styles (Req 21.4, 21.5, 21.7). Medieval theme tokens only. The table keeps its own
      `overflow-x: auto` container so the page body never scrolls sideways.
      (`CoreCurveSection.tsx` owns every class it draws and composes `Card` / `Button` / `Text`
      unchanged; the palette is `stone-200`, `parchment-100`, `royal`, `font-heading`, `font-mono` —
      no hex, no stock Tailwind colour. The scroll box is `CurveGrid`'s own
      `scrollContainerStyles` from `config/shared/configTable.style.ts`. Live at 375 px: the table
      measures 669 px inside a 245 px `overflow-x: auto` box whose right edge is 310 px, i.e. inside
      the viewport — it contributes nothing to page-level horizontal scroll. See the browser note
      below for the *pre-existing* header overflow it does not cause.)
- [x] Editing a cell re-derives an open character sheet's stat values through `statCalculator` /
      `pointBuy` on the next read; nothing is stored and no stat value is recomputed in the panel.
      (Test: *"should re-price an open sheet through the engine on the next read, storing nothing"* —
      types `9` into `main at points 1`, then asks `calculateStatValues` for a main-tagged spender and
      gets `9`, with the character's `investedStatPoints` unchanged. Live: with `main` re-generated as
      `1.5 * (key + 1)` the sheet read **STR 16, `invested 3 → +6`**; restoring `0.75 * (key + 1)` and
      regenerating made the same sheet read **STR 13, `invested 3 → +3`** with nothing written to the
      character.)
- [x] Unit tests cover: the grid rendering with the ruleset's `point_buy`; a cell edit reaching the
      store; an override rendering distinctly from a generated value in this host; and a ruleset whose
      `point_buy` is missing rendering the section's empty state rather than throwing. (After
      CORE-02 that ruleset should not exist — the test is the belt to CORE-02's braces.)
      (All four in `StatsConfigPanel.test.tsx`'s *"the embedded point-buy table"* block — ten cases,
      19 → 29 for the file. The override case asserts both halves Concept 06 asks for: the
      `(overridden)` accessible name **and** `bg-amber/20` on the field, with a generated neighbour
      asserted not to carry it. The missing-table case sets `curves: []` and expects the card's own
      sentence and no grid. Asserted through the real panel rather than a standalone suite, because
      the refusal needs `ConfigPanelShell`'s blocked slot — a stand-in host would be testing the
      stand-in; the reason is written into the test file's header.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (The four verification commands were run **directly**, not through the subagent: the
      `work-ticket` procedure makes this agent the leaf and forbids spawning. Results: `npx vitest run`
      **4763 passed / 277 files, 0 failed, 0 skipped** (4753 at `main`, +10); `npx tsc --noEmit` the
      documented 2-error baseline exactly; `yarn run lint --max-diagnostics=1000` clean;
      `yarn run arch` — no violations, 918 modules. `fallow audit --base main` went **fail → warn**:
      dead code introduced **0**, complexity introduced **0** after the split described below,
      duplication introduced 1 (judged and declined at the time — see below). Two Accelerating
      hotspots recorded there.
      **The `conventions-reviewer` subagent then ran on the diff and returned seven findings.** It
      confirmed the extraction is a genuine de-duplication rather than a premature split, that
      `/config/curves` is genuinely unaffected by the discarded-refusal bug (verified on three
      independent legs rather than taken on trust), that the `children`-below-the-list placement is
      the right idiom and is signposted in five places, and that the `CoreDialGroup` deferral is
      correct. Six findings applied:
      **1. Requirement 23.8a was false, and this ticket made it false** — it said a dial's rows and
      generators are editable only by import, which the embedded grid ends for the two curve dials.
      Split into **23.8a** (a curve dial's rows, generators and unprotected columns are editable from
      the grid) and **23.8b** (its words and the three lookup settings are still import-only, stated
      as unmet).
      **2. The discarded refusal is now closed in *both* hosts.** The first pass fixed it only in
      `useCoreCurve` and argued the old host unreachable; the argument was sound but rested on a
      `useMemo` a later ticket could relax, and two hooks disagreeing about whether an answer is
      worth reading is an inconsistency rather than a decision.
      **3. The declined 54-token clone is gone, because the fix removed the reason to decline it.**
      The decline rested on the two blocks diverging immediately after the shared lines — which was
      exactly the discarded refusal. With that closed they are one thing, so `saveColumn` now holds
      the review, the write and the refusal, and both hooks are a five-line call.
      **4. A ~30-line JSX clone fallow could not see**, copied from `CurveCard`: the Tailwind class
      order had been shuffled and the callbacks had lost an argument, which is enough to defeat a
      fingerprint. Its load-bearing half was the regeneration sentence — **copy the User reads**,
      pluralisation branches and all — so that is `regenerationSentence` now. The button row stays
      duplicated at two instances, which KISS permits.
      **5. Two pure `Curve` derivations spelled two ways** (`nextRowKey`, `hasGenerator`) — one with
      an `at(-1)` default and one with a `-1` sentinel — folded into `curveEditing.ts` beside the
      rules they belong with.
      **6. A fourth verbatim copy of one link class string** was about to ship; `shared/link.style.ts`
      now holds it and the other three import it.
      Plus two nested calls and a bare `'main'` where `STAT_AFFINITY.MAIN` belongs in new test code,
      and two `Validates:` lines citing a requirement their module does not hold.
      After all of it: `fallow audit --base main` **✓ no issues in 25 changed files**, `fallow
      dead-code` back to the two inherited findings, 4763 tests still green.)
- [x] Verified live in the browser (ask the User first): the grid on the Ducklets ruleset, an edit to
      the `main` column's generator re-pricing a main-tagged stat on an open sheet, and the table
      scrolling within its own container at 375 px.
      (All three done on the running dev server against the Ducklets corpus, plus the two protected
      acts. The ruleset and the character list were left exactly as found — see *What the browser pass
      found* below.)

## The idiom TICKET-RES-06 follows

Six rules, and they live in
[`CoreCurveSection`'s own docblock](../../../src/client/components/config/curves/CoreCurveSection.tsx)
so the next reader meets them beside the code rather than in a closed ticket — the way
[`configTable.style.ts`](../../../src/client/components/config/shared/configTable.style.ts) records
the table idiom. Restated here because this ticket is what settled them:

1. **The grid is `CurveGrid`, unchanged and un-propped.**
2. **Every write is an existing store action**, through the shared `useCurveTableActions()`; the
   column dialog's rules are the shared ones in `curveEditing.ts`.
3. **A titled section in a `Card`, in the panel's `children`, below its list** — *not* `headerExtra`.
   This is the one place the idiom and TICKET-RACE-06's deliberately part company, and the reason is
   size rather than taste: a `CoreDialField` is a number box that belongs beside the page's own
   heading, and a grid is a full-width table with three buttons and a dialog. The header card already
   carries a title, a description, a search box and an add button.
4. **The words are the ruleset's, falling back to the registry's** — `useCoreCurve` resolves both,
   the same rule `useCoreDial` follows for a constant.
5. **A protected act is refused by the store and *rendered*, never re-checked.** Column removal goes
   through the **host panel's** `attemptDelete` so it lands in `ConfigPanelShell`'s one blocked slot;
   a column rename comes back from `updateCurve` and lands on the dialog's name field.
6. **A missing table is the card's sentence, not an empty grid** (`configTable.style.ts` rule 8).

**So TICKET-RES-06 writes `<CoreCurveSection dial={XP_THRESHOLDS_CURVE} attemptDelete={…}>` and its
own sentence, and nothing else.** It will also place `points_per_level` as a `CoreDialField`, which is
the *scalar* idiom and a separate thing — see the `CoreDialGroup` decision below.

## What moved, and why each move is general

`CurveGrid` was untouched. Three modules in `config/curves/` did change, and none of them names Stats:

- **[`curveEditing.ts`](../../../src/client/components/config/curves/curveEditing.ts)** (new) — the
  identifier rule, `ColumnFormData`, `reviewColumnSubmission` and `columnRenamePatch`, lifted out of
  `useCurveManager` verbatim. Pure: no store, no React.
- **[`useCurveTableActions.ts`](../../../src/client/components/config/curves/useCurveTableActions.ts)**
  (new) — the eight store actions a curve grid writes through. Deliberately **excludes** `addCurve`
  and `deleteCurve`: a core dial can be neither added nor deleted, so a shared bundle offering either
  would be offering the embedded host something it must never do.
- **[`useCurveManager.ts`](../../../src/client/components/config/curves/useCurveManager.ts)** — rewired
  onto both, in the same change rather than left as the second copy.

Both extractions are **de-duplications of a real repeat that this ticket created**, not abstractions
reached for ahead of a caller: `fallow dupes` fingerprinted each block as a clone across the two hooks
before either module existed, and the CLAUDE.md rule bans an abstraction before its third *caller*,
not the removal of a second *copy*.

**`CoreCurveSection` lives in `config/curves/` rather than `config/shared/`**, which is where
`CoreDialField` went. The rule both follow is the same one `CoreDialField`'s docblock states — *a
module goes where its own vocabulary puts it*. `CoreDialField` names nothing about races and composes
only `ui/FormField`, so `shared/` was right for it; `CoreCurveSection` composes `CurveGrid` and
`CurveColumnDialog` and is about curves end to end, so `curves/` is right for this one. Stats imports
it as `../curves/CoreCurveSection`, which reads as what it is: the Stats page reusing the Curves
feature's grid.

## The `CoreDialGroup` decision — deferred to TICKET-RES-06, deliberately

[TEST_STATUS.md](../../../TEST_STATUS.md) predicted at TICKET-SKL-06 that *"if `/config/stats` and
`/config/progression` make it four, the group's `<section>` + heading + sentence + grid is a
`CoreDialGroup` waiting for its third caller"*. **The premise does not hold for this ticket, so the
count is still two.** Three reasons, recorded so RES-06 inherits the argument rather than the guess:

- **STAT-06 places a curve, not a scalar dial group.** Races and Skills open with a `<section>`
  wrapping a `sm:grid-cols-2` of `CoreDialField`s; this is a `Card` wrapping a table, three buttons, a
  regeneration report and a dialog. It is not a third instance of the markup that was predicted.
- **The three differ in *behaviour*, not merely in data** — which is the test the house rule sets.
  A component serving all three would need a slot for its content *and* a flag for whether it lands in
  `headerExtra` or in `children`, and a flag named after where one caller puts it is the prop-per-caller
  the `ConfigPanelShell` rule bans outright.
- **What is genuinely left over is a titled section** — a `<section>`, an `h5` and a paragraph — with
  nothing core-dial about it. Named `CoreDialGroup` it would be named after a thing it does not know.

**TICKET-RES-06 is the ticket that should pay it**: `points_per_level` on `/config/progression` is a
`CoreDialField` group and *is* the third instance of the predicted markup, and by then there are three
concrete callers to shape the API from rather than two and a forecast.

## What the browser pass found

Run against the Ducklets corpus on the dev server; **the ruleset and the character list were restored
to exactly what they were** (the `main` generator back to `0.75 * (key + 1)`, the probe character
deleted, `dnd_builder_characters` back to `[]`).

- **The grid draws Ducklets' real table** — 51 rows, `points` key, `non` / `sub` hand-entered and
  visibly tinted as overrides, `main` generated with `= 0.75 * (key + 1)` on its header. The sheet's
  `4.64285714285714` at 9 points is visible, which is the anomaly Concept 06 says a grid exists to
  surface.
- **Both protected acts refuse, in the Kernel's words.** Deleting `main` opened *Read By The Engine*
  with the full sentence and **no** *Delete anyway*. Renaming `main` to `primary` put the same
  sentence on the Column Name field and left `["non","sub","main"]` stored — **this is the case
  `useCurveManager` would have failed silently on**, since its column save drops `updateCurve`'s
  return value; harmless there because CORE-02 filters the dial off that page, and a real bug here.
- **Re-pricing works end to end.** `main` → `1.5 * (key + 1)` + *Regenerate* reported *"51 cells
  written, 0 kept as overrides"* and left `non`/`sub` untouched; the open sheet then read **STR 16,
  `invested 3 → +6`**, and reverting the generator put it back to **STR 13, `invested 3 → +3`**.
- **At 375 px the table scrolls in its own box** — 669 px of table in a 245 px `overflow-x: auto`
  container ending at x=310, inside the viewport. The page *does* report `body.scrollWidth` 412 against
  a 375 px viewport, and that is **not this section**: it is `ConfigPanelShell`'s
  `flex shrink-0 items-center gap-2` header group (search box + *Add Stat*), and `/config/skills`
  reproduces it identically with no grid on the page. Out of scope here; worth a ticket of its own.
- **The open question below, answered: it is 51 rows, not 16.** On Ducklets the section is a very long
  tail under the stat list. It is readable and it scrolls, but a reader who wants the stat cards has a
  lot of table to pass. **Reported, not pre-built** — the observation is that a disclosure would help
  *this* corpus, and that RES-06's `xp_thresholds` will have the same shape at 30 rows, so if one is
  built it belongs to `CoreCurveSection` rather than to either host.

## Notes

- **First of the two embedded grids**, so it sets the idiom TICKET-RES-06 follows for `xp_thresholds`
  — written up under *The idiom TICKET-RES-06 follows* above and in `CoreCurveSection`'s docblock.
- **Two things this ticket deliberately did not build.** `CurveCard`'s three **read-mode selects**
  (`interpolation`, `outOfRange`, `lookupDirection`) are not on the embedded section: no acceptance
  criterion asks for them, and adding them would have meant either duplicating `CurveCard`'s three
  option arrays or extracting a fourth module on the way past. The consequence is real and should be
  stated plainly — after CORE-02 those three settings are editable **only by import** for `point_buy`
  and `xp_thresholds`. It matters least for `point_buy`, whose `outOfRange: error` is now escapable by
  adding rows from this very section, and most for `xp_thresholds`, so **TICKET-RES-06 should decide
  it** rather than inherit it silently. The other is the row-count disclosure above.
- **No numbered requirement covers point buy.** Req 2.4 (*"define point allocation rules"*) is the
  nearest and is worded against `Main_Skill`, an entity TICKET-STAT-01 deleted, so it reads across a
  rename. Concept 03, Concept 06 and v4 systems/05 are the real authorities.
- The Curves panel keeps drawing every *other* curve, so this is not a step toward dissolving it —
  a User's own curves still need a home, and `apt_value`'s analogue among curves would live there.
- Open question for the browser pass: whether 16 rows × 4 columns below the stat list is comfortable or
  wants collapsing by default. Report the observation; do not pre-build a disclosure for it.
