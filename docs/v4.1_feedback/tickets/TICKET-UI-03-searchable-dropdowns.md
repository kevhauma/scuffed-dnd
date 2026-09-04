# TICKET-UI-03 — Every dropdown is searchable

- **Area:** Base component library
- **Type:** Feature (base component + adoption)
- **Traceability:** Requirements 21.1, 21.2, 21.3, 21.4, 21.6, 21.7, 22.1–22.4;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape).

## User story

As a User, I want to type into a dropdown to find the option I mean, so picking one of 830 item
templates or 48 skills is not a scroll.

## Description

Every picker in the app is a native `<select>`. That was fine when a ruleset had six skills; the v4
corpus has 48 skills, 240 material tiers, 418 spells and 830 item templates, and a native select
gives you first-letter jumping and nothing else. One new base component — a combobox with a filter
box — and every `Select` call site moves to it.

## Current situation (as-is)

- [`Select`](../../../src/client/components/ui/Select/Select.tsx) is a thin wrapper over a native
  `<select>`: `options: {value, label}[]`, an optional `placeholder`, an `error` flag, and the
  element's own attributes spread through. No filtering exists anywhere in it.
- It has **many call sites across configuration, creation and play** — the item category filter
  ([`ItemsConfigPanel.tsx:95`](../../../src/client/components/config/items/ItemsConfigPanel.tsx)),
  the slot and skill pickers in
  [`ItemFormDialog`](../../../src/client/components/config/items/ItemFormDialog.tsx), the stat picker
  in [`StatRowsField`](../../../src/client/components/config/shared/StatRowsField.tsx), the material
  and inlay pickers in [`PartPicker`](../../../src/client/components/play/inventory/PartPicker.tsx),
  the cast-from pool selector in
  [`SpellbookPanel`](../../../src/client/components/play/spells/SpellbookPanel.tsx), and the wizard's
  race and archetype steps.
- The panels that *did* feel the pain solved it individually and outside the dropdown:
  [`SpellsConfigPanel`](../../../src/client/components/config/spells/SpellsConfigPanel.tsx),
  [`SpellLearner`](../../../src/client/components/play/spells/SpellLearner.tsx) and
  [`PassiveGranter`](../../../src/client/components/play/passives/PassiveGranter.tsx) each grew their
  own search box over a list. Three hand-rolled searches beside a primitive that cannot search is
  the shape of the gap.

## Desired result (to-be)

- **A searchable `Combobox` in `components/ui/`** — a trigger showing the current selection, a filter
  box, and the filtered option list. It takes the same `{value, label}[]` `Select` takes, so
  adoption is a swap rather than a reshape at each site.
- **Every `Select` call site uses it**, and `Select` either retires or survives only where a native
  select genuinely wins (a two- or three-option enum). The ticket decides which, and **records the
  rule it applied** rather than judging site by site.
- **Typing is optional, not required**: opening and picking without touching the keyboard must work
  exactly as it does today, because most of these pickers still have four options.

## Implementation notes (2026-09-03)

Four decisions taken during the build, each recorded here rather than left to be re-derived.

- **It flips upward, which the plan said it would not.** The plan shipped `max-h-60` and
  downward-only, and named the measurement that would overturn that. The measurement overturned it:
  on the item form's **eighth** skill-bonus row, with the dialog body scrolled to the bottom, the
  sheet ran from y=1115 to y=1394 against a body ending at y=1203 — **191px of a 279px sheet below
  the fold**, two thirds of the list reachable only by scrolling the form. `Dialog`'s panel is
  `overflow-hidden` around an `overflow-y-auto` body, and an absolutely positioned sheet is clipped
  by both, where a native `<select>`'s popup escapes the document entirely. So
  [`Combobox.placement.ts`](../../../src/client/components/ui/Combobox/Combobox.placement.ts) decides
  the direction at open time against the nearest clipping ancestor. It is **not** portalled to
  `document.body`, which the go-ahead reserved as its own decision.
- **Escape needs `stopImmediatePropagation`, not `stopPropagation`** — and the difference is a
  data-loss bug. `Dialog` closes on Escape from a listener on `document`, so dismissing a dropdown
  inside a form dialog was throwing the half-filled form away with it. The obvious fix does nothing:
  **this app's React root container *is* `document`** (TanStack Start renders `<html>`; verified by
  finding `__reactContainer$…` on `document` itself), which makes React's delegated listener and
  `Dialog`'s two listeners on the *same node*, where stopping propagation to ancestors is a no-op.
  Worse, the unit test passed against the broken version, because Testing Library renders into a div
  under `<body>` and so puts React's container *below* `document`. The test now asserts the
  mechanism rather than the outcome, which is the only line the suite can hold here.
- **`ValueRowsField` took a prop reshape**, from `registerTarget: (index) => UseFormRegisterReturn`
  to a generic `control` + `targetName`. A `Combobox` reports a value rather than a change event, so
  its registration is spelled `Controller`; putting that at the four call sites would have meant four
  near-identical `Controller` blocks in the component that exists to prevent exactly that
  duplication. All four callers already held `control` for their `useFieldArray`, so each is a
  one-line change. This keeps CR-35 intact rather than reversing it: its warning is about
  `watch`/`setValue` bypassing registration, and a `Controller` field is registered.
- **`Select` does not retire**, and the *to-be* left that open. Nine call sites keep it under the
  rule below, and one of those nine is a named exception rather than an instance of the rule.

## Review note (2026-09-03) — what `conventions-reviewer` changed after the criteria were ticked

The reviewer confirmed the substantive claims against the code: Requirement 21.3 survives the flip
with nothing smuggled onto the root or the trigger, the provenance rule is applied with no
ruleset-sourced list left on `Select`, all four `ValueRowsField` callers are correct with CR-35
intact, and every changed file is clean LF. Six things were fixed afterwards, one of them a real
visual regression:

1. **A smaller control is now a `size`, not a `className` — and the board was visibly wrong until it
   was.** `Select` takes `className` on the `<select>` itself, so `EquipmentLayoutCell`'s `text-xs`
   reached the control; a `Combobox` takes it on a wrapper, and the trigger's own `text-base` beats
   inheritance, so that class was **dropped in the conversion because it silently did nothing**.
   Measured live at a narrow viewport: a board tile gives the trigger 77px, of which the default size
   reserves 40px for the chevron — 25px of text, every slot name wrapped to 90px tall and two of them
   overflowing. `Combobox` gained a `size` prop (`Button`'s `xs` had already made and documented this
   exact call), `EquipmentLayoutCell` passes `sm`, and the same measurement now reads 12px type, 58px
   tall, **zero overflow**. The `className` prop's JSDoc states the limitation so the next caller does
   not rediscover it.
2. **`Combobox.tsx` was the only file under `ui/` holding more than one component.** `ComboboxSheet`
   and `ComboboxOptions` moved to `Combobox.sheet.tsx`; the control is now 300 code lines against
   `Menu.tsx`'s 156, with the sheet at 101. `libraryConventions.test.ts` learned that
   `Name.<part>.tsx` is a part rather than a component — it owes no `.style.ts` and no barrel entry —
   with a case asserting a part exists and stays out of `ui/index.ts`, so the relaxation cannot
   quietly cover real components too.
3. **`useCombobox` returned 17 fields for `Combobox` to destructure and re-pass 14 of them.** It
   returns 8 now, one being the whole `ComboboxSheetState`, so the sheet is handed one object.
4. **`SheetControls` went from six fields to four verbs.** `visible` and `activeIndex` were data
   rather than controls, present only so the key handler could look up `visible[activeIndex]`;
   `commit()` owns that now. A pure command interface is what makes it a defensible parameter object
   rather than a bag — which was the open question when it was written.
5. **`shouldOpenUpward`'s `needed` parameter had one consumer: its own test.** Dropped, along with
   that case; `SHEET_HEIGHT_ESTIMATE` is exported and the remaining cases pin the rule against it.
6. **Four wrong `Validates:` citations, and one convention picked.** `Combobox.filter.ts` claimed
   21.1 (*provide a component library…*) — a substring matcher implements no v1.0 requirement, so the
   line is **gone** rather than swapped for another plausible number; `Combobox.placement.ts` dropped
   21.2 (intrinsic styling is enumerated as colours, borders, padding, typography and states —
   placement is none of them) and kept 21.3; `Combobox.tsx`'s `22.1-22.4` range quietly included 22.3
   (*avoid flat design, neon, sans-serif body type*), so it is enumerated now. `popover.style.ts`'s
   `Validates:` line was removed to match the 18 other `.style.ts` files under `ui/`, none of which
   carry one.

Two smaller fixes went with them: nested calls bound out in the new test code and at one production
site, and the Requirement 21.3 assertion — in **both** `Combobox.test.tsx` and `Menu.test.tsx` —
widened to catch `top-full`/`bottom-full`, which a flip constant misplaced onto a trigger would
otherwise have sailed straight through. It also now proves each style constant it reads was actually
found, since `not.toMatch` over an empty string passes.

## Acceptance criteria

- [x] `components/ui/Combobox/` exists with its own test file and carries no margin, flex, grid, or
      parent-imposed sizing (Req 21.3); the caller positions and sizes it via `className` (Req 21.6).
      ([`Combobox.tsx`](../../../src/client/components/ui/Combobox/Combobox.tsx),
      [`Combobox.style.ts`](../../../src/client/components/ui/Combobox/Combobox.style.ts),
      [`Combobox.test.tsx`](../../../src/client/components/ui/Combobox/Combobox.test.tsx). Resolved
      *inside* Requirement 21 the way UI-02 established: `baseStyles` is the empty string, an inner
      anchor carries `relative`, `triggerStyles` is intrinsic styling with no placement, and every
      `absolute`/`z-`/margin is on `popoverStyles` and the two placement constants.
      `Combobox.test.tsx`'s *"should keep every scrap of positioning on the popover (Requirement
      21.3)"* asserts the split against the style module's own source, including that both flip
      placements live on the sheet.)
- [x] Filtering is case- and accent-insensitive substring matching on the label, and an empty filter
      shows every option — the ruleset's own words are the corpus, and the workbook spells
      `humaniod` and `guargantian`, so no normalisation may drop a match.
      ([`Combobox.filter.ts`](../../../src/client/components/ui/Combobox/Combobox.filter.ts): `NFD`,
      drop `\p{Diacritic}`, lower-case, plain `includes`. 14 cases in `Combobox.filter.test.ts`,
      including *"should find the workbook's own misspellings exactly as they are typed"* and its
      mirror *"should not fuzzy-match a correctly spelled term onto a misspelled label"* — `humanoid`
      finds nothing, which is the property that keeps a User's own vocabulary findable.)
- [x] Keyboard complete: type to filter, arrows to move, `Enter` to choose, `Escape` to close and
      restore focus to the trigger, and the whole thing labelled through `FormField` / `Label`
      exactly as `Select` is today. (Labelled by the caller's `id` through `Label htmlFor`, or by
      `aria-label` where there is no visible label — the same two ways `Select` is labelled at its
      call sites. Observed live on the item form: typing `lock` narrowed 48 skills to one,
      `ArrowDown` moved `aria-activedescendant` onto *Lock picking* **with focus still in the filter
      box**, `Enter` committed it and returned focus to the trigger, and `Escape` closed the sheet
      and left the dialog open. Note the harness delivers `"Return"` with an **empty** `key`, exactly
      as it does `"Down"` — a probe confirmed it, and `"Enter"` in full works.)
- [x] Every `Select` call site is converted or explicitly exempted, and the exemption rule is stated
      once in the `Combobox` JSDoc rather than argued per site. (**18 of 27 converted**, across 16
      files; **9 keep `Select`**. The rule, in `Combobox.tsx`'s header: *a picker whose options come
      from the ruleset is a `Combobox`; a picker whose options come from the code is a `Select`* —
      provenance, which is checkable by reading the `options` expression rather than by counting
      entries. Kept: `ArchetypeFormDialog` (`AFFINITY_OPTIONS`), `CurveCard` ×3, `RollDefinitionFormDialog`
      (`CATEGORY_OPTIONS`), `StatFormDialog` (`ROUNDING_OPTIONS`), `EquipmentLayoutPanel` ×2 (1..N grid
      sizes), plus the **one named exception**: `EquipmentSlotTile`, whose control is an `opacity-0`
      overlay across a 110px tile relying on the browser's own popup, which a rule about provenance
      cannot see.)
- [x] The `error` treatment matches `Input`'s and `Select`'s, so an invalid field looks the same
      whichever control it is (CR-32's point). (`Combobox.style.ts`'s `errorStyles` is
      `Select.style.ts`'s, character for character; `Combobox.test.tsx` *"should draw the invalid
      field the way Input and Select do"*. The trigger also reproduces `Select`'s whole treatment
      including its `ink-700` chevron data URI, so a converted and an unconverted field in one form
      are indistinguishable.)
- [x] **No new runtime dependency** (CLAUDE.md; [v3 D11](../../v3.0_backend/overview.md#d11--new-dependencies-in-full)).
      (`package.json` untouched. `Combobox.tsx` imports only `react` and its own siblings — no
      Radix, no Headless UI, and no windowing library, since the 830-template list was measured
      rather than assumed.)
- [x] Medieval theme tokens only. (`Combobox.style.ts` and the new `popover.style.ts` use
      `parchment-50/100/200/300`, `ink-600/700/900`, `crimson`, `amber`, `surface-vellum`,
      `shadow-carved`/`shadow-quill`/`shadow-parchment-lg`. No raw hex, no `bg-*-500`;
      `libraryConventions.test.ts`'s hex scan covers the new folder automatically, and its CR-36 case
      pins the chevron's `%234a3826` to `--color-ink-700`.)
- [x] Unit tests cover: filtering to one match, filtering to none, choosing with the mouse, choosing
      with the keyboard, `Escape` restoring focus, and a 500-option list rendering without a
      measurable stall. (All six in `Combobox.test.tsx`, plus 21 more — **48 tests across the three
      new files**. The 500-option case is written as a *stall detector, not a benchmark*: a
      deliberately generous ceiling with a comment saying why, because a tight bound on shared CI
      hardware is a flake rather than a guard. Two cases guard a specific mistake: *"should keep
      focus in the filter box while the arrows move the highlight"*, which roving DOM focus would
      fail while passing everything else, and *"should stop Escape immediately"*, which asserts the
      mechanism because the outcome assertion passed against the broken version — see the
      implementation note.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent, since this agent is the leaf: `npx vitest run`
      **4481 passing / 272 files, 0 failing, 0 skipped** against a 4433/269 baseline (+48 tests, +3
      files, all of them new — the converted panel suites changed shape without changing count);
      `npx tsc --noEmit` at the documented 2-error baseline; `yarn run lint` and `yarn run check`
      clean; `yarn run arch` no violations. `fallow audit --base main` reports
      `dead_code_introduced: 0`, `complexity_introduced: 0`, `duplication_introduced: 0` — the first
      two only after acting on real findings: a 41-line clone against `Menu.tsx` and a HIGH-complexity
      `Combobox` at 12 cyclomatic / 25 cognitive, now 5 / 19 behind `useCombobox`, `ComboboxSheet`,
      `ComboboxOptions` and `useOpenSheet`. `fallow health --hotspots --since 6m` reports **0 churn
      hotspots**, so TEST_STATUS.md's hotspot table gains no row.)
- [x] Verified live in the browser: the item form's skill picker and the wizard's race step, on the
      seeded v4 corpus (ask the User first). (User approved. The real corpus in LocalStorage — 48
      skills, 830 item templates, 25 races, 24 materials. **Item form**: eight skill-bonus rows, the
      picker on the last one opens *upward* and sits fully inside the dialog body (0px clipped either
      side) where it was 191px clipped before the flip; the picker on row 1 still opens downward; all
      48 options render; filter, arrows, `Enter`, `Escape` all as described above. **Wizard race
      step**: `role="combobox"` with `aria-expanded`, `aria-controls` pointing at the real listbox and
      dropped again when closed; 25 races; typing `rac` → `ArrowDown` → `Enter` chose *Raccoon*.
      **Scale**: the 830-template builder renders every option in **47ms** and filters to three in
      **12ms** — no stall, so no virtualisation and no new dependency, which is the measurement the
      ticket's note asked for. A whole character was created through five converted pickers, and its
      sheet renders ten more.)

## Notes

- **The three hand-rolled searches are the evidence, not the target.** Whether `SpellsConfigPanel`,
  `SpellLearner` and `PassiveGranter` can now delete their own filter state depends on
  [TICKET-POL-05](./TICKET-POL-05-config-page-search.md), which gives a *page* a search box —
  a different thing from a dropdown that filters itself. Neither ticket should leave two searches on
  one screen; whichever lands second reconciles them.
- **Virtualisation is out of scope** unless the 830-template list actually stalls. Measure before
  reaching for it — a filtered list is usually short, and a windowing library would be a new
  dependency.
- A ruleset can legitimately hold two skills spelled the same (TICKET-SKL-02's first-one-wins rule),
  so the option list must key on `value`, never on `label`.
