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

- [ ] `/config/stats` renders the `point_buy` table using the existing `CurveGrid`, below the stat
      list, in a titled section with a one-line explanation and a link to `/config/archetypes`.
- [ ] Cell edits, override clearing, row add/delete, generator edits and regeneration all work exactly
      as they do in the Curves panel, through the **same store actions** — no component touches
      `localStorage` or a persistence service, and no curve logic is duplicated.
- [ ] The three required columns cannot be deleted here either (TICKET-CORE-02's rule, enforced in the
      store rather than re-checked in this panel).
- [ ] `CurveGrid` gains **no prop named for this caller**; if it needs anything to sit in a second
      host, that is a general capability or it does not happen (CLAUDE.md's SOLID/KISS rule, and the
      *no abstraction before its third caller* line). If a change to `CurveGrid` proves unavoidable,
      record on this ticket what it was and why it is general.
- [ ] Layout lives in the feature component; `CurveGrid` and every `components/ui` primitive gain no
      layout styles (Req 21.4, 21.5, 21.7). Medieval theme tokens only. The table keeps its own
      `overflow-x: auto` container so the page body never scrolls sideways.
- [ ] Editing a cell re-derives an open character sheet's stat values through `statCalculator` /
      `pointBuy` on the next read; nothing is stored and no stat value is recomputed in the panel.
- [ ] Unit tests cover: the grid rendering with the ruleset's `point_buy`; a cell edit reaching the
      store; an override rendering distinctly from a generated value in this host; and a ruleset whose
      `point_buy` is missing rendering the section's empty state rather than throwing. (After
      CORE-02 that ruleset should not exist — the test is the belt to CORE-02's braces.)
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser (ask the User first): the grid on the Ducklets ruleset, an edit to
      the `main` column's generator re-pricing a main-tagged stat on an open sheet, and the table
      scrolling within its own container at 375 px.

## Notes

- **First of the two embedded grids**, so it sets the idiom TICKET-RES-06 follows for `xp_thresholds`.
  Record here what the second one should copy — a titled section, the shared `CurveGrid`, no new prop
  — the way [`configTable.style.ts`](../../../src/client/components/config/shared/configTable.style.ts)
  records the table idiom.
- **No numbered requirement covers point buy.** Req 2.4 (*"define point allocation rules"*) is the
  nearest and is worded against `Main_Skill`, an entity TICKET-STAT-01 deleted, so it reads across a
  rename. Concept 03, Concept 06 and v4 systems/05 are the real authorities.
- The Curves panel keeps drawing every *other* curve, so this is not a step toward dissolving it —
  a User's own curves still need a home, and `apt_value`'s analogue among curves would live there.
- Open question for the browser pass: whether 16 rows × 4 columns below the stat list is comfortable or
  wants collapsing by default. Report the observation; do not pre-build a disclosure for it.
