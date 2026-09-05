# TICKET-MAT-04 — Material levels and inlay tiers as tables

- **Area:** Materials and inlays (configuration)
- **Type:** Feature (presentation)
- **Traceability:** Requirements 6.4, 6.5, 6.6, 10.4, 21.4, 21.5, 21.7;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape);
  v4 [systems/09](../../v4.0_sheet_parity/systems/09-materials.md),
  [systems/10](../../v4.0_sheet_parity/systems/10-inlays.md).

## User story

As a User, I want a material's levels laid out as a table — level, bonuses, value, actions — so I
can compare tier 3 against tier 7 by looking down a column instead of reading ten stacked boxes.

## Description

The lowest level of a material is a **grid of facts about ten near-identical rows**, and it is drawn
as ten bordered boxes each with its own internal layout. The v4 corpus makes that concrete: 24
material families × 10 tiers. Turn the level list into a table, and the inlay tier list with it —
they are the same shape and the feedback names both.

## Current situation (as-is)

- [`MaterialCard`](../../../src/client/components/config/materials/MaterialCard.tsx) draws each level
  (lines 108–160) as a `p-3 bg-parchment-50 border rounded` box holding, stacked: a *Level N: name*
  heading, an Edit/Delete pair, a *Bonuses:* label over
  [`StatModifierBadges`](../../../src/client/components/shared/StatModifierBadges.tsx), and a
  *Value:* line with the normalised currency plus the entered amount when they differ. Ten tiers is
  ten of those boxes behind an expand toggle.
- The facts are already uniform — `level`, `name`, `bonuses`, `value` — which is exactly the
  condition for a table, and exactly what the box layout hides.
- [`InlayCard`](../../../src/client/components/config/inlays/InlayCard.tsx) does the same job for
  inlay tiers, from the same shape (`Inlay.tiers`), with the same per-row Edit/Delete pair.
- The currency display rule is load-bearing and easy to lose in a reshape: the value is shown in the
  tier it reads most naturally in (`normalizeCurrency` → `formatCurrency`, Requirement 10.4) with the
  **entered** amount kept alongside when normalising moved it, and *the stored value is never
  rewritten*.
- Zircon's blank tenth tier is real data (TICKET-INL-01): a table must render a gap as a gap, not a
  zero.

## Desired result (to-be)

- **A material's levels render as a table** — one row per level, columns for **level**, **name**,
  **bonuses**, **value**, and a row action menu — with the header row naming the columns once
  instead of every box repeating the labels.
- **Inlay tiers get the identical treatment**, sharing whatever the two genuinely have in common
  rather than being a copy of it. `fallow` will call two near-identical tables a clone the moment
  they exist, which is the honest signal about whether to extract.
- **Row actions live in [TICKET-UI-02](./TICKET-UI-02-row-action-menu.md)'s ⋮ menu**, so a ten-tier
  material shows ten menu buttons instead of twenty loose ones.

## Acceptance criteria

> **Traceability corrected on implementation (2026-09-05).** Was `6.1, 6.2, 6.3, 6.4`; 6.1–6.3 are
> about *creating* materials and categories, which this ticket does not touch, while 6.5 (bonuses per
> level) and 6.6 (monetary values per level) are literally the Bonuses and Value columns. The `21.x`
> citations on the four modules touched are narrowed from `21.1-21.5` to `21.4, 21.5, 21.7` — 21.1,
> 21.2 and 21.3 are claims about the *base* library that a feature component cannot validate.

- [x] A material's levels render as a real `<table>` (or a grid with row/column semantics), with a
      header naming level, bonuses, value and actions; ordered by `level`.
      ([`MaterialLevelTable.tsx`](../../../src/client/components/config/materials/MaterialLevelTable.tsx)
      — read as satisfied by a **superset**: the header names *Level, Name, Bonuses, Value, Actions*,
      the fifth column being the level's own name, which the old box put in its heading and which the
      criterion simply did not enumerate. Order is `MaterialCard`'s new display sort, proven by
      *should draw one row per level, in level order however the ladder is stored* in
      `MaterialsConfigPanel.test.tsx`, which fails with `expected ['7','2','10',…]` when the sort is
      removed.)
- [x] Inlay tiers render the same way, and the shared part is shared — one component with the
      columns supplied, or two with a documented reason they are not one.
      (**Two**, and the reason is written down in
      [`InlayTierTable.tsx`](../../../src/client/components/config/inlays/InlayTierTable.tsx)'s
      docblock: `MaterialLevel` is `{level, name, bonuses, value}` and `InlayTier` is
      `{tier, bonuses}`, so two of four columns differ and one component covering both would take its
      columns as *data* — the `Table` primitive D4 rules out. What they genuinely share is the shell,
      and that **is** shared:
      [`config/shared/configTable.style.ts`](../../../src/client/components/config/shared/configTable.style.ts),
      which `CurveGrid` and `FormulaPreview` were also migrated onto.)
- [x] **Requirement 10.4 survives the reshape**: the value column shows the normalised amount, the
      entered amount is still visible when normalising moved it, and no stored `value` is rewritten.
      A test pins a value entered in a small tier and displayed in a large one.
      (*should show a value in the tier it reads best in, keeping the entered amount beside it* —
      1000 Copper stored, `10 Gold` + `entered as 1000 Copper` shown, and the same test reads the
      store back and asserts `{tierId: 'copper', amount: 1000}` is untouched. Fails with
      `expected '1000 Copper' to contain '10 Gold'` when `normalizeCurrency` is dropped.)
- [x] ~~A tier with no bonuses **and a tier with no value** both render as an empty cell, never as
      `0` and never as a missing row — Zircon's blank tenth tier is the fixture.~~
      **Amended on implementation (2026-09-05): "a tier with no value" is unreachable.**
      `MaterialLevel.value` is a required `CurrencyValue` and `InlayTier` has no value at all, so
      there is no absent-value state to render. The three states that do exist are covered instead:
      - an **empty `bonuses`** array renders an empty cell — not `0`, not an omitted cell
        (*should leave a level that grants nothing an empty cell, never a zero*, asserting `''`
        exactly; fails with `expected '0' to be ''` when the cell renders `bonuses.length`. Its inlay
        twin is *should leave a rung that grants nothing an empty cell, never a zero*);
      - a **gap in the ladder** still draws no row, inventing nothing — INL-01 survives the reshape
        (*should render the rungs the family has, inventing no tier for the gap*: rung headers
        `['1','9']` and no `rowheader` named `10`);
      - a value the User entered **as zero** still reads as an amount, because zero is something they
        said (*should still show a price the User entered as zero* → `0 Copper`; and live, every one
        of Iron Ore's ten rows reads `0 Copper piece`, which is what the sheet holds).
- [x] Row actions are UI-02's menu; no loose Edit/Delete pair survives in either card.
      (One `<td>` per row holding one `ui/Menu` from `editAndDelete`; live, `read_page` on the
      expanded Iron Ore lists exactly *Actions for level 1 of Iron Ore* … *level 10*, one ⋮ each and
      no loose button. And it addresses the right row: *should fire a row action against the level
      the row names, not the position it is drawn at* fails with
      `expected [7,2,5,1,9,3,8,4,6] to not include 3` when the drawn position is passed instead of
      the stored index.)
- [x] Derived display values still come from `engine/currency`
      (`normalizeCurrency` / `formatCurrency`) — the table formats nothing itself.
      (`MaterialLevelTable.tsx` imports both from `#shared/engine/currency` and does no arithmetic
      and no string building of its own; `InlayTierTable` has no numbers to format.)
- [x] The table is **feature layout**: it lives in `components/config/`, composes `Text` and the
      menu, and adds no layout style to any base component (Req 21.4, 21.5). Theme tokens only.
      (Both tables are under `components/config/`; `components/ui` was not touched, so
      `libraryConventions.test.ts` — which fails on a raw `<button>`/`<select>` or a hand-rolled
      `role="menu"` in feature code — passes unchanged. Every class string comes from
      `configTable.style.ts` and uses `stone-*`/`ink-*` tokens plus Tailwind's own `sr-only`,
      `overflow-x-auto`, `p-2`, `text-right`; no hex, no stock palette colour.)
- [x] The table scrolls horizontally inside its own container on a narrow screen rather than
      widening the page.
      (*should scroll inside its own container rather than widening the page* pins
      `overflow-x-auto` on the table's parent. Measured live at a 375px emulated viewport with the
      box squeezed under the table's natural width: `boxOverflows: true`, `scrollLeft` moves, and
      `document.documentElement.scrollWidth` **did not grow**.)
- [x] Unit tests cover: ten tiers rendering ten rows in level order, a blank tier, a
      normalised-value row, and a row action firing for the right level index.
      (Seven cases in `MaterialsConfigPanel.test.tsx`'s *the level ladder as a table (TICKET-MAT-04)*
      block plus two in `InlaysConfigPanel.test.tsx`. **Four of them were checked by mutation** — the
      sort, the stored index, `normalizeCurrency` and the empty cell each broken in turn, each
      failing exactly one test and no other. The failures are quoted against their criteria above.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (The four commands were run **directly** rather than through the subagent — the `work-ticket`
      agent is the leaf and spawns none — with the same result: `npx vitest run` **4558 passed, 0
      failed, 0 skipped** across 276 files (4550 at POL-05, so **+8**); `npx tsc --noEmit` at the
      documented 2-error baseline and no more; `yarn run lint --max-diagnostics=1000` and
      `yarn run check` clean; `yarn run arch` clean at 907 modules / 4746 dependencies. `fallow`:
      `dead_code_introduced` **0** and `complexity_introduced` **0**, after paying three *introduced*
      `duplicate-export` findings the first run reported — see Notes.)
- [x] Verified live in the browser: Iron Ore's ten tiers and Diamond's, on the seeded v4 corpus
      (ask the User first).
      (User said yes. `yarn dev` on :3000 with `docs/imports/ducklets.json` seeded — **the preview
      profile's `localStorage` was empty before the run (`Object.keys(localStorage)` → `[]`), so
      nothing of the User's was overwritten, and it was cleared back to empty afterwards.** Iron Ore
      draws ten rows `1 … 10` under `Level | Name | Bonuses | Value | Actions` with the caption
      *Levels of Iron Ore*; Diamond draws ten under `Tier | Grants | Actions`; **Zircon in the shipped
      corpus draws ten rows whose tenth has an empty Grants cell** — the same *absent fact reads as
      empty* rule the unit test checks with an absent row. Requirement 10.4's *normalisation* half
      could **not** be shown live: every material value in the corpus is 0, so there is no non-zero
      price to move a tier, which is why the unit test carries that one.)

## Notes

- **No persisted shape moves.** `Material.levels` and `Inlay.tiers` are unchanged; this is entirely
  how they are drawn, so no fragment and no `SUPPORTED_SCHEMA_VERSION` bump
  ([D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions) is not engaged).
- **Needs UI-02 and POL-05**: the menu for row actions, and the page search so the table is fed an
  already-filtered list.
- **This sets the column idiom** that ITEM-03 and RACE-05 follow — where the header sits, how an
  empty cell reads, how the action column is aligned. Get it right here and the other two are cheap.
- The expand/collapse toggle on `MaterialCard` stays: 24 families each showing a ten-row table at
  once is the problem the toggle already solves.

### What the build actually cost, beyond the plan (2026-09-05)

- **`MaterialCard` gained a display sort it never had.** `InlayCard` has sorted its ladder by rung
  since INL-01; the material card drew `Material.levels` in stored order, and `handleAddLevel` offers
  `levels.length + 1`, so a family that has had a rung deleted and another added drew out of
  sequence. The table made that visible, and the sort is the same three-line `.map(…).sort(…)`
  carrying the stored index.
- **`fallow` reported three *introduced* `duplicate-export` findings and they were paid, not
  suppressed.** The new shared module exported `headerCellStyles`, `cellStyles` and `captionStyles`,
  which `CurveGrid.style.ts` and `FormulaPreview.style.ts` already spelled — the baseline was **zero**
  duplicate exports, measured by stashing the change and re-running. `CurveGrid`'s two were
  byte-identical to the shared ones, so it now imports them and its own copies are gone; the
  `FormulaPreview` pair genuinely deviate (`p-1` for a dense in-card ladder, and a caption that is
  *visible* where the shared one is `sr-only`), so they were renamed `ladderHeaderCellStyles` /
  `ladderCaptionStyles`. Duplicate exports are back to zero.
- **`fallow dupes` calls the two `<thead>` blocks a clone, and it is right.**
  `<th className={headerCellStyles} scope="col"><Text …>Label</Text></th>` is spelled eight times
  across the pair, differing only in the label. **Deliberately not extracted here**: it is two tables,
  the abstraction is earned on the third, and the thing the copies differ in is the one thing the
  idiom says must stay literal. The question is recorded in `configTable.style.ts` so ITEM-03 —
  which makes it four tables — inherits it rather than the silence.
- **Not done, and named rather than left silent**: the scroll container is not focusable
  (`tabIndex={0}` plus a name). Five columns do not overflow at desktop width and a tab stop on each
  of 24 expanded materials is a real cost for a scroll that will not happen; ITEM-03's 48-column
  table guarantees the overflow and is where the question belongs. Also recorded in
  `configTable.style.ts`.
