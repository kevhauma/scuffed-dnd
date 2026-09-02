# TICKET-UI-02 — Card and row actions behind a ⋮ menu

- **Area:** Base component library
- **Type:** Feature (base component + adoption)
- **Traceability:** Requirements 21.1, 21.2, 21.3, 21.4, 21.6, 21.7, 22.1–22.4;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape).

## User story

As a User, I want a card's actions tucked behind one small menu button, so a page of forty cards
reads as forty names rather than eighty buttons.

## Description

Every configuration card carries its actions as loose buttons in its top-right corner — *Edit*,
*Delete*, and on some of them *Add Level* too. At the sheet's real scale (48 skills, 24 material
families, 830 item templates) the actions outweigh the content. One new base component — a menu on a
**⋮** icon button — and every card adopts it.

## Current situation (as-is)

- **Sixteen cards repeat the same corner.** `flex gap-2` holding a `secondary` *Edit* and a `danger`
  *Delete*, each with `className="text-xs px-2 py-1"` applied at the call site:
  [`StatCard`](../../../src/client/components/config/stats/StatCard.tsx),
  [`SkillCard`](../../../src/client/components/config/skills/skill/SkillCard.tsx),
  [`MaterialCard`](../../../src/client/components/config/materials/MaterialCard.tsx),
  [`MaterialCategoryCard`](../../../src/client/components/config/materials/MaterialCategoryCard.tsx),
  [`InlayCard`](../../../src/client/components/config/inlays/InlayCard.tsx),
  [`ItemCard`](../../../src/client/components/config/items/ItemCard.tsx),
  [`RaceCard`](../../../src/client/components/config/races/RaceCard.tsx),
  [`ArchetypeCard`](../../../src/client/components/config/archetypes/ArchetypeCard.tsx),
  [`ConstantCard`](../../../src/client/components/config/constants/ConstantCard.tsx),
  [`CurveCard`](../../../src/client/components/config/curves/CurveCard.tsx),
  [`CurrencyTierCard`](../../../src/client/components/config/currency/CurrencyTierCard.tsx),
  [`EquipmentSlotCard`](../../../src/client/components/config/equipment/EquipmentSlotCard.tsx),
  [`DiceLadderCard`](../../../src/client/components/config/rolls/DiceLadderCard.tsx),
  [`RollDefinitionCard`](../../../src/client/components/config/rolls/RollDefinitionCard.tsx),
  [`SpellCard`](../../../src/client/components/config/spells/SpellCard.tsx),
  [`PassiveCard`](../../../src/client/components/config/passives/PassiveCard.tsx).
- `MaterialCard` is the worst of them — **three** buttons in the header (*Add Level*, *Edit*,
  *Delete*) plus **two more per level row** (lines 119–134), so an expanded ten-tier material shows
  23 buttons.
- **There is no menu primitive.** `components/ui/` holds `Button`, `Card`, `Checkbox`, `Dialog`,
  `Divider`, `ErrorChip`, `FormField`, `FormulaEditor`, `Glyph`, `Input`, `Label`, `Ornament`,
  `Select`, `Text`, `Textarea`, `ValidationReport` — nothing that opens.
- [`Glyph`](../../../src/client/components/ui/Glyph/Glyph.tsx) already carries the app's icon set, so
  the ⋮ has a home rather than needing an inline `<svg>` or a literal `⋮` character.

## Desired result (to-be)

- **A `Menu` base component** in `components/ui/Menu/`: a trigger — the ⋮ icon button by default,
  caller-supplied where it is something else, because NAV-04's is an avatar — plus a list of items,
  each with a label, a handler and an optional `tone` so *Delete* still reads as destructive. Intrinsic
  styling only — the popover's own surface, border and shadow are its business; **no margin, no
  flex/grid on the trigger, and the caller positions it** (Req 21.3, 21.6).
- **Every configuration card's actions move into it**, and the loose `text-xs px-2 py-1` buttons go
  with them. A card whose only actions are Edit and Delete ends up with one control.
- **Keyboard and screen-reader complete**: the trigger is a real button with `aria-haspopup`, arrow
  keys move through items, `Escape` closes and returns focus, an outside click closes, and the
  menu is labelled by the row it belongs to (so forty *"More actions"* buttons are still
  distinguishable).

## Acceptance criteria

- [ ] `components/ui/Menu/` exists with its own test file, and carries **no** margin, flex, grid,
      `position` on the trigger, or parent-imposed sizing — the popover's own absolute positioning
      is intrinsic to what a popover is, and the JSDoc says so explicitly.
- [ ] All sixteen cards above use it, and no `Edit`/`Delete` pair survives as loose buttons on a
      configuration card. A grep for `variant="danger"` in `components/config/` returns only
      confirmation surfaces.
- [ ] `MaterialCard`'s per-level actions move into a per-row menu too — the row that motivated this.
- [ ] **No new runtime dependency.** Hand-rolled, not Radix or Headless UI (CLAUDE.md's rule, and
      [v3 D11](../../v3.0_backend/overview.md#d11--new-dependencies-in-full) is the list that would
      have to change first).
- [ ] Medieval theme tokens only — `parchment-*`, `ink-*`, `stone-*`, `crimson`, `shadow-parchment*`.
      No raw hex, no `bg-*-500`.
- [ ] The destructive item is visually distinct and still routes through the existing guarded-delete
      path ([`useGuardedDelete`](../../../src/client/components/config/shared/useGuardedDelete.ts) →
      `BlockedDeleteDialog`); this ticket changes where the action is clicked, never what it does.
- [ ] Unit tests cover: opening and closing, `Escape` restoring focus to the trigger, outside-click
      close, arrow-key traversal, an item's handler firing exactly once, and a `danger` item
      rendering distinctly.
- [ ] Feature components compose the primitive; no raw `<button>` or `<ul role="menu">` outside
      `components/ui/Menu/`.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: a config page's cards, and an expanded material's level rows
      (ask the User first).

## Notes

- **Lands before MAT-04, ITEM-03 and RACE-05**, all three of which want this menu as their row
  action rather than inventing per-table buttons — and before
  [TICKET-NAV-04](./TICKET-NAV-04-account-menu-and-play-rail.md), whose account menu on the beam is
  this same primitive rather than a second popover. That fourth caller is worth designing for: the
  trigger is an avatar there and a ⋮ everywhere else, so the trigger is the caller's to supply.
- **Sixteen call sites is well past the third-caller rule**, so the abstraction is earned on arrival
  — but resist a prop per caller: *Add Level* is just another item in the list, not an
  `onAddLevel` prop on the menu.
- The play-mode surfaces (`InventoryPanel`, `SpellbookPanel`, the DM quick actions) are **out of
  scope** — the feedback names configuration cards. They are the natural second adopter and can take
  the primitive when someone touches them.
- `Dialog` already solves the escape-and-restore-focus problem in this codebase; read it before
  writing the menu's version, and share whatever is genuinely the same rather than copying it.
