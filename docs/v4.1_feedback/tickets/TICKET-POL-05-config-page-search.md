# TICKET-POL-05 — A search box on every configuration page

- **Area:** Integration and polish (configuration panels)
- **Type:** Feature
- **Traceability:** Requirements 21.4, 21.5, 21.7;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape).

## User story

As a User, I want to search the section I am looking at, so finding one of 48 skills or 830 item
templates is typing rather than scrolling.

## Description

Three panels grew their own search when their list got long; the other twelve did not, and they are
just as long. The shared panel frame gains a search box, every section wires it to its own list, and
the matched text is highlighted so a filtered list still says *why* each row survived.

## Current situation (as-is)

- [`ConfigPanelShell`](../../../src/client/components/config/shared/ConfigPanelShell.tsx) is the
  frame all fifteen sections share (TICKET-DX-05). It owns the title, description, `actions`,
  `prerequisites`, `headerExtra` and the blocked-delete dialog — **and no search**.
- **Three panels solved it privately.** `SpellsConfigPanel`, and play mode's `SpellLearner` and
  `PassiveGranter`, each hold their own filter state over their own list. Three implementations of
  one idea, none reusable.
- **One panel filters, but by dropdown rather than by text**:
  [`ItemsConfigPanel`](../../../src/client/components/config/items/ItemsConfigPanel.tsx) has a
  category `Select` and a `categoryFilter` in
  [`useItemManager`](../../../src/client/components/config/items/useItemManager.ts) — narrowing to a
  category, which is not the same as finding *"battleaxe"*.
- **Eleven sections have nothing**: Skills (48 rows), Stats, Materials (24 families × 10 tiers),
  Inlays, Equipment, Races (25), Archetypes, Rolls, Passives, Currency, Constants and Curves.
- The empty state is already parameterised —
  [`ConfigEmptyState`](../../../src/client/components/config/shared/ConfigEmptyState.tsx) takes a
  `message`, and `ItemsConfigPanel` already varies it by whether a filter is on (CR-43). That is the
  pattern a search should extend rather than replace.

## Desired result (to-be)

- **`ConfigPanelShell` carries the search box**, in the header card beside the title, as a first-class
  slot rather than something each panel hangs off `headerExtra`. A section with nothing worth
  searching may omit it; a section with a list may not.
- **Each panel owns what "matches" means** — the shell owns the box and the term, the panel owns the
  predicate, because a skill matches on name, an item on name and category, and a constant on name
  and value. One `useSearch`-shaped helper for the term and the highlight, no shared predicate.
- **Matches are highlighted** in the rows that survive, through one shared helper — the same one
  [TICKET-CHAR-05](./TICKET-CHAR-05-sheet-skill-search.md) uses on the sheet, so there is exactly one
  highlighter in the tree.

## Acceptance criteria

- [ ] Every configuration section with a list has a search box: Skills, Stats, Materials, Inlays,
      Items, Equipment, Races, Archetypes, Rolls, Spells, Passives, Currency, Constants, Curves. A
      section that omits one says why in its own JSDoc.
- [ ] `SpellsConfigPanel`'s private search is **deleted and replaced** by the shared one — no panel
      ends this ticket with two searches, and `fallow dead-code` is clean on what it left behind.
- [ ] Search and the existing category filter compose on the Items page: filtering to a category and
      then typing narrows within it, and the empty state says which of the two emptied the list.
- [ ] Matched substrings are highlighted using **one** helper, in a `shared/` location both this
      ticket and CHAR-05 import; no second highlighter is written.
- [ ] Matching is case- and accent-insensitive substring matching, and the ruleset's own spellings
      are matchable as typed — `humaniod` finds `humaniod`.
- [ ] The search term is **component state, never persisted** — no store action, no LocalStorage key.
      It is a draft the way `ReferenceListEditor`'s half-typed word is.
- [ ] The box composes `Input` from `components/ui`; `ConfigPanelShell` stays a feature component and
      no base component gains a layout style for it (Req 21.4, 21.5).
- [ ] `ConfigPanelShell.test.tsx` covers the slot rendering and not rendering; at least two panels
      cover their own predicate, including one where the predicate reads more than the name.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: Skills and Items on the seeded v4 corpus (ask the User first).

## Notes

- **Before the three table tickets on purpose.** MAT-04, ITEM-03 and RACE-05 all render long lists;
  each should inherit a filtered list rather than grow a filter of its own.
- **A search slot is not a boolean.** `ConfigPanelShell`'s own JSDoc warns against a flag per panel —
  the slot takes the term and the setter (or the box itself), and a panel that wants none passes
  nothing.
- **The debounce question is open and belongs to the ticket**: 830 rows re-filtering per keystroke
  may or may not need one. Measure; don't add one reflexively.
- Watch the interaction with [TICKET-UI-03](./TICKET-UI-03-searchable-dropdowns.md): a page search
  and a searchable dropdown are different controls with the same affordance, and a screen must not
  end up with two boxes that look identical and search different things.
