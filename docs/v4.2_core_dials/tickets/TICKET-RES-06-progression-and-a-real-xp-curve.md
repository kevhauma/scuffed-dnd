# TICKET-RES-06 — Progression, and an XP curve that ships a real default

- **Area:** Progression configuration (new section)
- **Type:** Feature
- **Traceability:** Requirements 19.4, 21.4, 21.5, 21.7, 22.1-22.6;
  Concept [06 · Curve](../../excel%20export%20summary/concepts/06-curve.md) — **open question #8,
  answered by this ticket**;
  Concept [20 · Resource and action](../../excel%20export%20summary/concepts/20-resource-and-action.md);
  v3 Requirement 42.2 (no writable level field);
  [TICKET-RES-01](../../v2.0_sheet_core/tickets/TICKET-RES-01-xp-and-derived-level.md),
  [TICKET-RES-02](../../v2.0_sheet_core/tickets/TICKET-RES-02-level-derived-point-budget.md),
  [TICKET-RES-05](../../v4.0_sheet_parity/tickets/TICKET-RES-05-shared-point-pool-and-readout.md);
  [v4.2 D2](../overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user),
  [D6](../overview.md#d6--the-xp-curve-ships-a-real-default-and-it-is-the-users-shape-user)

## User story

As a User, I want a Progression page holding what a level is worth and what a level costs, so that the
two numbers that drive every character's growth sit together and the XP curve arrives usable instead
of empty.

## Description

`points_per_level` and `xp_thresholds` are the two ends of the progression loop — XP buys levels,
levels buy points — and neither has a panel. `xp_thresholds` additionally ships as a **placeholder
with one row**, so a fresh ruleset can price no level but 1 and every level-setting affordance in the
app refuses. This ticket mints the section and seeds the curve with the User's own shape.

## Current situation (as-is)

- **`points_per_level` funds both spends.** TICKET-RES-05 made one derived budget pay for stat points
  and skill points together — `level × const.points_per_level + grants` — read by
  [`skillAllocation.ts:141`](../../../src/shared/engine/skillAllocation.ts). It belongs to neither the
  Stats page nor the Skills page, which is why it has never had a home.
- **`xp_thresholds` is the input to the whole loop.**
  [`characterSummary.ts:40`](../../../src/shared/engine/characterSummary.ts) derives level from
  experience through it; there is **no stored level** ([v3 D9](../../v3.0_backend/overview.md#d9--level-stays-derived-points-to-spend-becomes-a-grant),
  v3 Req 42.2).
- **It ships unusable.** [`freshConfiguration.ts:143`](../../../src/shared/services/freshConfiguration.ts)
  seeds it with `rows: [{ key: 1, values: [0] }]` and a description reading *"Placeholder — set your
  own thresholds before anyone levels."* The reason is on the record: Concept 06's **open question
  #8** — *"What are the XP thresholds?"* — and TICKET-CRV-03 declined to invent a progression rather
  than replace the User's ruleset with a guess.
- **Concept 06 sketched a different generator** —
  `xp_required = round(const.xp_base * level ^ const.xp_exponent)`, a power law with two new constants
  — beside a placeholder table (`0, 300, 900, 2700, 6500, 14000`, the familiar 5e curve).
- **Generators bind exactly one variable.**
  [`curveGenerator.ts:91-102`](../../../src/shared/engine/curveGenerator.ts) binds `KEY` and nothing
  else, so no generator can reference the previous row.
- **`/config/progression` does not exist**; `RULESET_NAV` in
  [`appNav.ts`](../../../src/client/components/shared/appNav.ts) lists sixteen sections and none is
  progression.

## Desired result (to-be)

- **A `/config/progression` section exists**, listed in `RULESET_NAV`, holding `points_per_level` as a
  labelled field and `xp_thresholds` as an embedded `CurveGrid` following TICKET-STAT-06's idiom.
- **`xp_thresholds` is seeded with a real, generated default**: the generator
  `round(100 * (1.15 ^ (key - 1) - 1) / 0.15)` over levels **1–30**, replacing the one-row
  placeholder. A fresh ruleset can price thirty levels, and every level affordance works out of the
  box.
- **The curve's description stops calling itself a placeholder** and says what the shape is: each
  level costs 15% more than the last, cumulative, and both numbers are in the generator.

## Acceptance criteria

- [x] `/config/progression` exists as a route and a `RULESET_NAV` entry, behaving like every other
      ruleset section when no Configuration is open (the no-configuration notice, Req 19.4).
      [`routeTree.gen.ts` is generated — never hand-edited.](../../../src/client/routeTree.gen.ts)
      `protectedRoutes.test.ts` and `configRoutes.test.tsx` still pass with the new route enumerated.
      (`src/client/routes/config/progression.tsx`, a new file the router plugin picked up —
      `routeTree.gen.ts` regenerated itself and was not touched by hand. `appNav.ts`'s `RULESET_NAV`
      gains `{ to: '/config/progression', label: 'Progression' }` after Stats; `appNav.test.ts`'s
      *should reveal every configuration section* now lists it. The notice is
      `ProgressionConfigPanel.test.tsx` → *shows the no-configuration notice rather than two dead
      controls*; `configRoutes.test.tsx` → */config/progression renders the progression panel*;
      `protectedRoutes.test.ts` lists it in `LOCAL_MODE_ROUTES`, so *leaves every local-mode route open
      to a signed-out visitor* now asserts the new route is open.)
- [x] The page shows **Points per level** (`points_per_level`) as a labelled field with its
      explanation, persisted through a store action, with CORE-01's predicate refusing an unusable
      value. (Zero is legitimate — `skillAllocation`'s predicate already allows it.)
      (`ProgressionConfigPanel.tsx`'s `<CoreDialGroup … dials={[POINTS_PER_LEVEL]} />`, which writes
      through `useCoreDial` → `useConfigStore.setCoreDialValue`; the component touches no storage.
      Four cases in `ProgressionConfigPanel.test.tsx`: the field showing the ruleset's value, an edit
      reaching the store, **zero accepted**, and `-2` refused with *"must be zero or more"* while the
      ruleset keeps `3`.)
- [x] The page embeds the `xp_thresholds` `CurveGrid`, reusing `CurveGrid` and the existing curve store
      actions, following TICKET-STAT-06's recorded idiom and adding **no prop named for this caller**.
      (`<CoreCurveSection dial={XP_THRESHOLDS_CURVE} attemptDelete={…}>` in the panel's `children`,
      below the header — idiom rule 3. `CoreCurveSection` gained **no prop**; its one addition is the
      read-mode sentence, read off the curve and shown by both hosts.
      `ProgressionConfigPanel.test.tsx` → *edits a threshold through the existing curve store action*
      (the value lands **and** the cell is flagged overridden), *adds a level through the grid rather
      than through a second code path*, and *regenerates the seeded table back to the numbers it
      shipped with*.)
- [x] `createSeedCurves()` seeds `xp_thresholds` with the generator
      `round(100 * (1.15 ^ (key - 1) - 1) / 0.15)` over rows 1–30, generated **through the formula
      engine** rather than by arithmetic written a second time — the pattern `point_buy` already uses
      via `regenerateCurveTable`.
      (`freshConfiguration.ts`: `XP_THRESHOLD_GENERATOR` + `XP_THRESHOLD_LEVELS`, thirty rows built at
      `values: [0]` and filled by `regenerateCurveTable(xpThresholds)` — the same call `point_buy`
      already went through. `freshConfiguration.test.ts` → *seeds xp_thresholds with the User's own
      progression, thirty levels deep* asserts the generator string and the row count.)
- [x] The seeded values are asserted exactly at level **1 → 0, 2 → 100, 3 → 215, 4 → 347, 5 → 499,
      10 → 1679, 20 → 8821, 30 → 37717**, and asserted **monotonically increasing** across all thirty
      rows, since `lookupDirection` is `reverse` and a non-monotonic threshold table cannot be read
      backwards coherently.
      (`freshConfiguration.test.ts` → *prices the levels D6 tabulates, exactly* — all eight, and they
      match D6's table with nothing rounded to fit — and *rises on every one of the thirty rows,
      because the table is read backwards*. `configStore.test.ts` re-asserts the first five through the
      store's own seeding path.)
- [x] `keyName`, `interpolation: 'step'`, `lookupDirection: 'reverse'` and `outOfRange: 'extrapolate'`
      are **unchanged** — only rows, the generator and the description move. A character with XP past
      level 30 still levels, by extrapolation.
      (`configStore.test.ts` → *seeds xp_thresholds with the User's progression, and keeps its three
      read modes* asserts `keyName`, the column name and all three modes beside the new rows.
      `freshConfiguration.test.ts` → *keeps levelling a character past the last seeded row, by
      extrapolation*: 60,000 XP reads back above 30.)
- [x] A character's derived level is computed by `characterSummary`, not recomputed in the panel, and
      **no level is stored anywhere** (v3 Req 42.2).
      (The panel imports nothing from `characterSummary` and computes no level — grep for
      `calculateCharacterLevel` finds no hit under `components/config/`. `freshConfiguration.test.ts`
      → *lets a character on a brand-new ruleset actually level* reads 215 XP as level 3 through
      `calculateCharacterLevel` and nothing else. Confirmed live: the sheet header reads
      *Level 3 · 215 XP* while the stored character holds only `experience`.)
- [x] Concept 06's **open question #8 is marked answered** on its page, citing the User's instruction
      of 2026-09-06, and its `xp_base` / `xp_exponent` sketch is recorded as **not taken** with D6's
      reason — the generator text is already the single place the shape is edited, and splitting it
      across two constants in another tab is the arrangement this milestone undoes.
      (`docs/excel export summary/concepts/06-curve.md`: the open-questions list marks #8 ✅ with the
      answer (level 2 = 100, the shape, and *no level cap* because `outOfRange` stays `extrapolate`);
      the *Seed curve: XP → level* section carries a block quote with the shipped generator, why
      `previous * 1.15` is neither expressible nor meaningful on a cumulative total, and why the two
      constants were not minted. The *Make levelling slower* editing scenario, which named those two
      constants, now names the generator field on `/config/progression`.)
- [x] Fields and grid compose `components/ui` primitives; no base component gains a layout style
      (Req 21.4, 21.5, 21.7); medieval theme tokens only; the grid scrolls in its own container.
      (`ProgressionConfigPanel.tsx` and `CoreDialGroup.tsx` compose `Text`, `FormField`, `Card`,
      `Button` and own every layout class; no file under `components/ui/` is touched by this ticket's
      diff. The only colours named are `stone-200`, `parchment-*` and `ink-*` through the existing
      primitives — no hex, no stock palette. The grid's own `overflow-x` container is `CurveGrid`'s,
      unchanged; checked live at 1710px, `document.body.scrollWidth === clientWidth`, no horizontal
      page scroll.)
- [x] Unit tests cover: the route rendering with and without a Configuration; the `points_per_level`
      field editing through the store; the seeded curve's exact values and monotonicity; a fresh
      ruleset deriving level 3 from 215 XP; and a **pre-existing** ruleset's own `xp_thresholds` being
      left untouched by the new seed.
      (New `ProgressionConfigPanel.test.tsx` — 15 cases, including a whole `describe` for *a ruleset
      that tuned its own thresholds*, which draws two hand-entered rows and offers no Regenerate.
      `coreDialBackfill.test.ts` → *leaves a ruleset's own xp_thresholds alone, seed or no seed* is the
      Kernel-level half of that claim. The seeded values, monotonicity and the level-3 read are the
      four `freshConfiguration.test.ts` cases named above.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent — this agent is the leaf. `npx vitest run`
      **4785 passing across 278 files, 0 skipped, 0 failing** against a 4763/277 baseline;
      `npx tsc --noEmit` **exactly the 2 documented errors**; `yarn run lint --max-diagnostics=1000`
      clean; `yarn run check` clean (biome + dependency-cruiser, 922 modules, no violations).
      `fallow audit --base main`: **✓ no issues in 34 changed files**, 0 dead code introduced, all 11
      complexity findings and the 1 unused dependency inherited. `fallow health --hotspots --since 6m`:
      four touched files Accelerating, all four given rows in TEST_STATUS.md naming this ticket.)
- [x] Verified live in the browser (ask the User first): a fresh ruleset showing thirty generated rows,
      an edit to `points_per_level` moving the sheet's point budget, and a character at 215 XP reading
      as level 3.
      (Done on `yarn dev`, port 3000, with the User's Ducklets ruleset backed up in LocalStorage first
      and restored byte-identically afterwards — verified by string equality, and the two backup keys
      removed. **The nav entry** renders as *Progression*, between Stats and Materials, and routes.
      **A fresh ruleset** built through the dashboard's own *Initialize New Configuration* draws
      **30 grid rows** with all eight D6 spot values on screen — 0 / 100 / 215 / 347 / 499 / 1679 /
      8821 / 37717 — plus Add Row, Add Column and Regenerate. **The read modes** render as a sentence
      and no select. **A character at 215 XP** reads *Level 3 · 215 XP* with a budget of **9**
      (3 × 3); typing `5` into *Points per level* moved the same sheet to **15**, 12 to use, with
      nothing written to the character.)

## Implementation notes (2026-09-08)

Three things this ticket did that its criteria do not say, each a decision it was handed or found.

- **`CoreDialGroup` was extracted** — `config/shared/CoreDialGroup.tsx`, the third-scalar-caller debt
  TICKET-SKL-06 forecast and TICKET-STAT-06 deferred here. `points_per_level` on a new panel is that
  third caller. Races and Skills were rewired in the same change and both **shrank**; nothing about
  what either page shows changed. Recorded in v4.2 D2's block.
- **The three curve read modes are shown, not offered** — the decision STAT-06 handed over, now
  [v4.2 D8](../overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered),
  with Requirement 23.8b split and **23.8c** minted. `xp_thresholds` is why: `reverse` and
  `extrapolate` are what make a level derivable, so a select offering `forward` would have two
  outcomes — the working one and a silently broken ruleset — and nothing protects those fields the way
  CORE-02 protects a name. `readModeSentence` states them instead.
- **The corpus took the new default too**, which the criteria do not mention.
  `docs/imports/curves.json` carried the one-row placeholder because *neither workbook has an XP
  table* — still true — but `ducklets.json` is a ruleset somebody plays, and one where nobody can
  level while a blank new ruleset prices thirty is worse than empty. The fragment's `notes` label the
  rows as the app's default rather than the sheet's, and `sheetImport.test.ts` asserts the corpus
  table **equals** `createFreshConfiguration`'s so the build script's second copy of the arithmetic
  cannot drift. One existing case broke on it and deserved to: `dm.test.ts`'s *cannot price that
  level* leaned on the corpus being incomplete, and now pins its own one-row ladder.

## Notes

- **The seed replaces a placeholder; it never overwrites a User's curve.** Seeding applies to
  configurations being *created*; TICKET-CORE-02's backfill adds a missing curve but leaves an existing
  one alone. A ruleset that already tuned `xp_thresholds` must see no change — that is a criterion
  above, and it is the one most likely to be got wrong.
- **`100` and `1.15` stay literals in the generator text** rather than becoming `const.xp_base` and
  `const.xp_exponent` (D6). If a User wants them as constants they can write the generator that way —
  the generator is a formula and `const.*` resolves in it.
- **Why `round`, and why the numbers are integers**: the engine's `round` is half-away-from-zero and
  every value here is positive, so the seeded table is exactly what `Math.round` gives. Fractional XP
  thresholds would be legal but unreadable.
- **Assumption open for review**: that a new `/config/progression` section is the right home at all,
  rather than these two joining an existing page. D2 chose distribution and no existing panel owns
  either dial, but the User may prefer them on Stats. Overturning it costs this ticket its route and
  nothing else.
- The section is a natural future home for anything else progression-shaped — the XP-award history, a
  level cap — but neither exists and neither is in scope.
