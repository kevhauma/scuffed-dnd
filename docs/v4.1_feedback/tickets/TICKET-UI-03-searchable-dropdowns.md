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

## Acceptance criteria

- [ ] `components/ui/Combobox/` exists with its own test file and carries no margin, flex, grid, or
      parent-imposed sizing (Req 21.3); the caller positions and sizes it via `className` (Req 21.6).
- [ ] Filtering is case- and accent-insensitive substring matching on the label, and an empty filter
      shows every option — the ruleset's own words are the corpus, and the workbook spells
      `humaniod` and `guargantian`, so no normalisation may drop a match.
- [ ] Keyboard complete: type to filter, arrows to move, `Enter` to choose, `Escape` to close and
      restore focus to the trigger, and the whole thing labelled through `FormField` / `Label`
      exactly as `Select` is today.
- [ ] Every `Select` call site is converted or explicitly exempted, and the exemption rule is stated
      once in the `Combobox` JSDoc rather than argued per site.
- [ ] The `error` treatment matches `Input`'s and `Select`'s, so an invalid field looks the same
      whichever control it is (CR-32's point).
- [ ] **No new runtime dependency** (CLAUDE.md; [v3 D11](../../v3.0_backend/overview.md#d11--new-dependencies-in-full)).
- [ ] Medieval theme tokens only.
- [ ] Unit tests cover: filtering to one match, filtering to none, choosing with the mouse, choosing
      with the keyboard, `Escape` restoring focus, and a 500-option list rendering without a
      measurable stall.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: the item form's skill picker and the wizard's race step, on the
      seeded v4 corpus (ask the User first).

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
