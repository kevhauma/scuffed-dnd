# TICKET-ITEM-03 — The item catalog as a table, one column per skill

- **Area:** Items (configuration)
- **Type:** Feature (presentation)
- **Traceability:** Requirements 7.1, 7.2, 7.3, 7.4, 21.4, 21.5, 21.7;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape);
  v4 [systems/11](../../v4.0_sheet_parity/systems/11-items-and-shops.md).

## User story

As a User, I want the item catalog as a table with a column per skill bonus, so I can see what
830 templates do to the same skill by reading down one column instead of opening 830 cards.

## Description

The items panel draws a two-column grid of cards. The v4 catalog is **830 templates across 40
categories**, and the fact a User actually wants from it is comparative — *which of these gives
Athletics?* — which a card grid cannot answer. The panel becomes a table, one row per template, with
a column for every skill the ruleset defines.

## Current situation (as-is)

- [`ItemsConfigPanel`](../../../src/client/components/config/items/ItemsConfigPanel.tsx) renders
  `shop.members` into a `grid grid-cols-1 md:grid-cols-2 gap-4` of
  [`ItemCard`](../../../src/client/components/config/items/ItemCard.tsx)s, grouped under shop
  headings, narrowed by a category `Select`.
- Each card shows the template's name, description, slot, and its skill bonuses as badges. Comparing
  two templates means finding both cards.
- [`Item.skillBonuses?: SkillModifier[]`](../../../src/shared/types/config.ts) is **deliberately
  sparse** — only the skills a template actually moves — because *"a zero contributes nothing, so
  storing one would be 48 rows of noise per template"*. That is a storage decision, and this ticket
  must not turn a display column into a stored zero.
- `equipmentSlotType` is *absent on all 830 imported templates* — the sheet's item matrix has no slot
  column ([v4.0 overview](../../v4.0_sheet_parity/overview.md#the-data-pass-d7--complete-2026-09-01)),
  and a User assigns them before a build can be worn. Finding the unassigned ones is exactly the job
  a table is good at.
- The category filter lives in
  [`useItemManager`](../../../src/client/components/config/items/useItemManager.ts) as
  `categoryFilter`; the shop grouping is `shopGroups`.

## Desired result (to-be)

- **One row per template**, with fixed columns for name, category, shop and equipment slot, then
  **one column per skill the ruleset defines** — every skill, always, empty cells included (User's
  choice: predictable and comparable across filters beats narrow).
- **The row's actions are [TICKET-UI-02](./TICKET-UI-02-row-action-menu.md)'s ⋮ menu**, and the shop
  grouping survives as table sections rather than being flattened away — a ruleset that names no
  shops still gets one flat table, exactly as it gets one flat grid today.
- **The table is scrollable, not the page.** 48 skill columns is wider than any screen: the table
  scrolls horizontally inside its own container, with the name column pinned so a row stays
  identifiable at the right-hand end of it.

## Acceptance criteria

- [ ] The items panel renders a table: one row per template, ordered as it is grouped today, under
      the same shop headings.
- [ ] A column exists for every skill in `config.skills`, in the ruleset's own order, whether or not
      any template moves it. A template that moves none shows an empty row of cells.
- [ ] **Sparse storage is unchanged**: no `skillBonuses` entry is written for an empty cell, and a
      round-trip through the panel leaves a template's stored array byte-identical. A test pins that.
- [ ] Two skills sharing a spelling get two columns (TICKET-SKL-02's first-one-wins is a *formula
      reference* rule, not a uniqueness guarantee) — columns key on skill **id**, never on name.
- [ ] The table scrolls horizontally inside its own `overflow-x` container; the page body never
      scrolls sideways. The name column stays visible while scrolling.
- [ ] The category filter and [TICKET-POL-05](./TICKET-POL-05-config-page-search.md)'s search both
      narrow the table, and compose: a filter plus a term is an intersection, and the empty state
      says which emptied it.
- [ ] Templates with no `equipmentSlotType` are visibly identifiable in the slot column — the 830
      imported rows are all in that state, so "unassigned" must read as a state rather than a blank.
- [ ] Rendering the full v4 catalog (830 rows × 48 columns) is measured and stated in the ticket. If
      it needs windowing, that is a decision recorded here, not a library added quietly
      ([v3 D11](../../v3.0_backend/overview.md#d11--new-dependencies-in-full)).
- [ ] Feature layout only: `components/config/items/` owns the table, composes `Text` and the menu,
      and adds no layout style to a base component (Req 21.4, 21.5). Theme tokens only.
- [ ] Unit tests cover: a template with two bonuses landing in the right two columns, a template with
      none, a ruleset with no skills at all (fixed columns only), shop sectioning, and the sparse
      round-trip.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: the full seeded catalog, scrolled to the right-hand columns
      (ask the User first).

## Notes

- **Follows [TICKET-MAT-04](./TICKET-MAT-04-level-tables.md)'s column idiom** — same header
  treatment, same empty cell, same action column. This is the third table in the milestone and the
  widest; it should look like the other two.
- **`ItemCard` may not survive**, and that is fine — if the table absorbs it, delete it in the same
  change (CLAUDE.md's dead-code rule; there are no external consumers). If a card view is still
  wanted for one template, say so and keep it deliberately.
- **The stat-modifier badge treatment does not scale to a cell.** A column cell is a number, and the
  badge component stays where it is used — do not stretch `StatModifierBadges` into a table cell.
- No persisted shape moves and no fragment is owed: `Item` is untouched.
