# TICKET-MAT-04 — Material levels and inlay tiers as tables

- **Area:** Materials and inlays (configuration)
- **Type:** Feature (presentation)
- **Traceability:** Requirements 6.1, 6.2, 6.3, 6.4, 10.4, 21.4, 21.5, 21.7;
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

- [ ] A material's levels render as a real `<table>` (or a grid with row/column semantics), with a
      header naming level, bonuses, value and actions; ordered by `level`.
- [ ] Inlay tiers render the same way, and the shared part is shared — one component with the
      columns supplied, or two with a documented reason they are not one.
- [ ] **Requirement 10.4 survives the reshape**: the value column shows the normalised amount, the
      entered amount is still visible when normalising moved it, and no stored `value` is rewritten.
      A test pins a value entered in a small tier and displayed in a large one.
- [ ] A tier with no bonuses and a tier with no value both render as an empty cell, never as `0` and
      never as a missing row — Zircon's blank tenth tier is the fixture.
- [ ] Row actions are UI-02's menu; no loose Edit/Delete pair survives in either card.
- [ ] Derived display values still come from `engine/currency`
      (`normalizeCurrency` / `formatCurrency`) — the table formats nothing itself.
- [ ] The table is **feature layout**: it lives in `components/config/`, composes `Text` and the
      menu, and adds no layout style to any base component (Req 21.4, 21.5). Theme tokens only.
- [ ] The table scrolls horizontally inside its own container on a narrow screen rather than
      widening the page.
- [ ] Unit tests cover: ten tiers rendering ten rows in level order, a blank tier, a
      normalised-value row, and a row action firing for the right level index.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: Iron Ore's ten tiers and Diamond's, on the seeded v4 corpus
      (ask the User first).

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
