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

## Implementation notes (2026-09-02)

Three decisions taken during the build, each recorded here rather than left to be re-derived.

- **The ⋮ is the literal character `⋮` (U+22EE), not a `Glyph`.** The *Current situation* above says
  `Glyph` gives the ⋮ a home; that turned out to be wrong. `GLYPH_NAMES` lives in
  [`types/config.ts`](../../../src/shared/types/config.ts) because a glyph name is **persisted** — an
  `EquipmentSlotPlacement` stores one and `importExport.ts` validates against the set — so adding a
  menu icon would widen an import-validated vocabulary for a piece of decoration, and offer a ⋮ in
  the equipment-slot picker besides. `Dialog` draws its close control as a literal `×` and the cards
  draw their disclosures as `▶`/`▼`; this follows them. Verified in the browser that it renders as a
  glyph rather than as a missing-character box.
- **Three loose controls stay loose, and that is decided rather than missed** (User): the
  expand/collapse `▶`/`▼` on the material, category and inlay cards, `StatCard`'s `↑`/`↓` and
  `CurrencyTierCard`'s `▲`/`▼`. A menu closes on each activation, so burying the reorder arrows would
  turn "move this up three places" into three open-and-pick cycles — and they are the keyboard half
  of a drag handle (TICKET-STAT-02), i.e. the accessible path. All are `variant="ghost"`, so the
  danger-grep criterion below is unaffected.
- **`InlayCard`'s per-tier rows moved too**, though only `MaterialCard`'s are named below. They are
  the identical shape one entity over, and both the *no Edit/Delete pair survives* clause and the
  danger grep catch them. Eighteen menus over sixteen cards.

## Acceptance criteria

- [x] `components/ui/Menu/` exists with its own test file, and carries **no** margin, flex, grid,
      `position` on the trigger, or parent-imposed sizing — the popover's own absolute positioning
      is intrinsic to what a popover is, and the JSDoc says so explicitly.
      ([`Menu.tsx`](../../../src/client/components/ui/Menu/Menu.tsx),
      [`Menu.style.ts`](../../../src/client/components/ui/Menu/Menu.style.ts),
      [`Menu.test.tsx`](../../../src/client/components/ui/Menu/Menu.test.tsx). Resolved *inside*
      Requirement 21 rather than around it, following `FormulaEditor` literally: `baseStyles` is the
      empty string, an inner anchor carries `relative`, `triggerStyles` is typography only, and every
      `absolute`/`z-`/margin is on `popoverStyles`. The JSDoc in both modules says so, and
      `Menu.test.tsx`'s *"should keep every scrap of positioning on the popover (Requirement 21.3)"*
      asserts the split against the style module's own source.)
- [x] All sixteen cards above use it, and no `Edit`/`Delete` pair survives as loose buttons on a
      configuration card. ~~A grep for `variant="danger"` in `components/config/` returns only
      confirmation surfaces.~~ **Amended 2026-09-02 (User):** the grep returns the two confirmation
      surfaces — [`BlockedDeleteDialog`](../../../src/client/components/config/shared/BlockedDeleteDialog.tsx)
      and [`ConfigTransferPanel`](../../../src/client/components/config/dashboard/ConfigTransferPanel.tsx)
      — **plus [`ValueRowsField`](../../../src/client/components/config/shared/ValueRowsField.tsx)'s
      row-remove control**, which is a form field's own affordance rather than a card action and is a
      deliberate survivor. Re-toning it to make the grep pass would weaken a real destructive signal
      in a component this ticket has no business touching. (Verified: the grep was 21 matches across
      19 files and is now 3 across 3.)
- [x] `MaterialCard`'s per-level actions move into a per-row menu too — the row that motivated this.
      ([`MaterialCard.tsx`](../../../src/client/components/config/materials/MaterialCard.tsx); each
      level's menu is named for its own rung, `Actions for level 1 of Wood`. Observed in the browser:
      an expanded ten-tier Wood showed 23 buttons before and now shows one ⋮ on the header and one
      per level row. `InlayCard`'s per-tier rows moved with it.)
- [x] **No new runtime dependency.** Hand-rolled, not Radix or Headless UI (CLAUDE.md's rule, and
      [v3 D11](../../v3.0_backend/overview.md#d11--new-dependencies-in-full) is the list that would
      have to change first).
      (`package.json` is untouched; `Menu.tsx` imports only `react` and the local `Button`.)
- [x] Medieval theme tokens only — `parchment-*`, `ink-*`, `stone-*`, `crimson`, `shadow-parchment*`.
      No raw hex, no `bg-*-500`. (`Menu.style.ts` uses `parchment-50/200/300`, `ink-700/900`,
      `crimson`, `surface-vellum`, `shadow-parchment-lg`. `libraryConventions.test.ts`'s existing
      hex/`bg-white` scan covers the new folder automatically, since it walks `components/ui/`.)
- [x] The destructive item is visually distinct and still routes through the existing guarded-delete
      path ([`useGuardedDelete`](../../../src/client/components/config/shared/useGuardedDelete.ts) →
      `BlockedDeleteDialog`); this ticket changes where the action is clicked, never what it does.
      (`Delete` renders `text-crimson` against the default `text-ink-900` —
      `Menu.test.tsx` *"should draw a danger item differently from a default one"*. Verified live:
      ⋮ → Delete on Strength opened the *Still In Use* dialog listing every reference, and no card's
      `onDelete` prop changed.)
- [x] Unit tests cover: opening and closing, `Escape` restoring focus to the trigger, outside-click
      close, arrow-key traversal, an item's handler firing exactly once, and a `danger` item
      rendering distinctly. (All six in `Menu.test.tsx`, plus eight more — 14 tests. Two are
      mutation-verified rather than assumed: the outside-press case fails if the dismissal listener
      moves from `mousedown` to `click`, and the *"reach the items by arrow key after a mouse opened
      it"* case fails without the already-open branch. The file's header records which test guards
      which mistake, because the first draft of that attribution was wrong.)
- [x] Feature components compose the primitive; no raw `<button>` or `<ul role="menu">` outside
      `components/ui/Menu/`. (Asserted rather than grepped once:
      [`libraryConventions.test.ts`](../../../src/client/components/ui/libraryConventions.test.ts)
      gained *"feature components compose the library"*, three cases walking every non-test `.tsx`
      under `components/` outside `ui/` **and under `routes/`**, which is feature code the same
      requirement binds. Verified by mutation — a probe component carrying a raw `<button>` and a
      `role='menu'` failed both, named by path. The third case asserts the walk found the code it
      claims to scan, since a source scan over an empty list passes green; see the review note.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent, since this agent is the leaf: `npx vitest run`
      **4386 passing / 265 files, 0 failing, 0 skipped** against a 4369/264 baseline (4385 as first
      built; the review's non-emptiness guard is the extra one);
      `npx tsc --noEmit` at the documented 2-error baseline; `yarn run lint` and `yarn run check`
      clean; `yarn run arch` no violations. `fallow audit --base main` verdict **pass** with 0
      introduced dead code, 0 introduced complexity, 0 introduced duplication; `fallow dead-code`
      reports no unused export, file or type from this change. Five touched files came back
      **Accelerating** and are recorded in [TEST_STATUS.md](../../../TEST_STATUS.md)'s hotspot table.)
- [x] Verified live in the browser: a config page's cards, and an expanded material's level rows
      (ask the User first). (User approved. On `/config/stats`, `/config/materials`,
      `/config/constants` and `/config/skills`: the ⋮ renders as a glyph, not a box; the popover
      escapes its card with no clipping — zero clipping or containing-block ancestors between it and
      the document root, which is what `Card.style.ts`'s no-`transform` rule buys — and sits under
      `Dialog` at `z-20` against its `z-50`; ⋮ → Delete → *Still In Use* → Escape returns focus to
      the ⋮ itself; ten menus on one constants page are individually named; arrow keys walk and wrap
      and Escape closes. One harness gotcha worth knowing: `computer{action:"key", text:"Down"}`
      delivers an event whose `key` is the **empty string**, so arrow-key checks must send the full
      `"ArrowDown"` — a run using `"Down"` proves nothing.)

## Review note (2026-09-03) — what `conventions-reviewer` changed after the criteria were ticked

The reviewer confirmed all six substantive claims against the code rather than the JSDoc — the
Requirement 21.3 split, the `z-20`/`z-10`/`z-50` layering, `as const satisfies`, the deliberate
survivors, the accessibility contract, and that the new library guard was not vacuous. Six things
were fixed afterwards, none of them behavioural:

1. **A nested call in production code.** `Menu.tsx`'s `menuItemsOf` wrote
   `Array.from(popover.querySelectorAll(…))` — the one such site the change added outside tests.
   Bound to `drawn` first.
2. **An orphaned JSDoc block.** The paragraph describing `neighbour` — arrow-key wrapping, `@param
   items` — sat stacked above `focusEndOf`, whose signature it contradicts. Moved onto the function
   it documents.
3. **Two wrong `Validates:` citations**, which matter because `spec-navigator` quotes them as fact.
   `Menu.tsx` claimed Requirement 21.4 (*feature* components use the library) — but `Menu` is a base
   component and correctly renders raw `<button>`s, so it is the module 21.4 does not govern.
   `rowActionItems.ts` claimed 2.5, which is about deleting `Main_Skill`s and was merged into `Stat`
   at TICKET-STAT-01. Both dropped.
4. **The library guard hardened three ways** — see
   [TEST_STATUS.md](../../../TEST_STATUS.md): a non-emptiness assertion so the scan cannot pass over
   an empty list, `client/routes/` added to the walk, and the menu pattern loosened past
   `role='menu'` and `role="menubar"`.
5. **The duplicated test helper paid off.** Fourteen suites each owned a private copy of the same
   four-line arrangement; `config/shared/rowActions.fixtures.ts` is now the one copy. The reviewer's
   point was that this ticket applied the third-caller rule to production code
   (`rowActionItems.ts`) and waived it for the test half of the identical change.
6. **`Menu.tsx`'s component function is 159 LOC**, inside fallow's *large unit* band, and was
   **deliberately left alone**: `fallow audit` reports `complexity_introduced: 0` and the cyclomatic
   count is fine, so the finding is length rather than complexity. The offered split — hoisting the
   two key handlers to module scope — would trade a readable closure for a five-field parameter
   object. Recorded here rather than silently ignored; the next ticket to open the file inherits it.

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
