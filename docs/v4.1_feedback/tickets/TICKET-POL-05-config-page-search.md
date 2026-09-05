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

## Implementation note (2026-09-04)

**The highlighter went to `components/ui/Highlight/`, not to `src/shared/`.** Criterion 4 asked for
"a `shared/` location"; the `src/shared/` reading of that is not available, and the reason is a
project rule rather than a preference. `.dependency-cruiser.mjs`'s `kernel-is-framework-free`
forbids React under `src/shared/`, so the *renderer* cannot live there — and a text matcher is not a
rule of the game, so putting one in the Kernel to get around the boundary would be the wrong fix.
`components/ui/` is the one folder that both `ui/Combobox` and every feature component may import
from, which is exactly why it is the right home: `ui/Highlight/Highlight.match.ts` now owns
`foldForSearch` (moved out of `Combobox.filter.ts`) as well as the offsets, so a page search, a
dropdown filter and the mark on a row cannot disagree about what matches. TICKET-CHAR-05 imports
`ui/Highlight/Highlight` by deep path, the way three equipment components already import
`ui/Glyph/Glyph.catalogue`. The criterion below is amended to say so; the substance it asked for —
**one** helper, imported by both tickets, no second highlighter — is met.

**Dice Ladders got a box too**, making fifteen rather than the fourteen the list names. It is a list
on `/config/rolls` and there was no argument for leaving it out.

## Acceptance criteria

- [x] Every configuration section with a list has a search box: Skills, Stats, Materials, Inlays,
      Items, Equipment, Races, Archetypes, Rolls, Spells, Passives, Currency, Constants, Curves. A
      section that omits one says why in its own JSDoc.
      (All fourteen plus Dice Ladders, confirmed live on the seeded corpus by reading every
      `input[type="search"]`'s `aria-label` on each route: *Search skills*, *Search stats*,
      *Search materials*, *Search inlays*, *Search items*, *Search equipment slots*, *Search races*,
      *Search archetypes*, *Search rolls* **and** *Search dice ladders* on `/config/rolls`,
      *Search spells*, *Search passive abilities*, *Search currency tiers*, *Search constants*,
      *Search curves*. The one section that omits one is `EquipmentLayoutPanel`, whose own JSDoc
      says why — it draws a figure whose cells have positions, not a list, so hiding cells would
      leave holes in the body being arranged. `ConfigPanelShell.test.tsx`'s *"should render no search
      box for a section that passes none"* pins the absent case.)
- [x] `SpellsConfigPanel`'s private search is **deleted and replaced** by the shared one — no panel
      ends this ticket with two searches, and `fallow dead-code` is clean on what it left behind.
      (`useSpellManager.ts` lost its `search` state, its `handleSearchChange` and its private
      `matchesSearch`; `SpellsConfigPanel.tsx` lost the `FormField` in `headerExtra` and its
      `FormField` import. `fallow dead-code` reports **0 unused exports and 0 unused files** across
      the tree. The panel's twenty-one existing cases still pass, paging included —
      *"should send a narrowed list back to its first page"* now drives the shell's box.)
- [x] Search and the existing category filter compose on the Items page: filtering to a category and
      then typing narrows within it, and the empty state says which of the two emptied the list.
      (`useItemManager.ts` filters by category first and then by term; `itemsEmptyMessage` answers
      for all four branches and `useItemManager.test.ts` covers each. Verified live on the 830-row
      corpus: category *Bakery* alone → 5 templates; *Bakery* + `bread` → 1; *Bakery* + `battleaxe` →
      0 with **`No items in category "Bakery" match "battleaxe".`** — and Battleaxe really is in the
      ruleset, in *Arsenal*, so a search that replaced the category filter would have shown it.)
- [x] Matched substrings are highlighted using **one** helper, in a location both this ticket and
      CHAR-05 import; no second highlighter is written. ~~in a `shared/` location~~ — see the
      implementation note above for why the home is `components/ui/Highlight/` rather than
      `src/shared/`.
      (`ui/Highlight/Highlight.tsx` is the only `<mark>`-producing module in the tree; `grep -rn
      "<mark" src/` finds it and nothing else. `Combobox.filter.ts` imports its fold rather than
      keeping a second one. Its JSDoc states the contract CHAR-05 is to reuse, field-plus-term,
      and names the one surprise — a plain-string `getByText` stops finding a row once a mark
      splits it.)
- [x] Matching is case- and accent-insensitive substring matching, and the ruleset's own spellings
      are matchable as typed — `humaniod` finds `humaniod`.
      (`Highlight.match.ts`'s `foldForSearch` is UI-03's function, moved rather than copied.
      `Highlight.match.test.ts` covers the fold, `matchesTerm` and the offsets — including
      *"should find the workbook's own misspellings exactly as they are typed"* and its converse,
      that `humanoid` does **not** match `Humaniod`. Live: `smith` found *Black smithing* **and**
      *white smithing* among 48 skills, marking both.)
- [x] The search term is **component state, never persisted** — no store action, no LocalStorage key.
      It is a draft the way `ReferenceListEditor`'s half-typed word is.
      (`useSearch.ts` is one `useState` and imports no store and no service. Verified live: after
      typing `battleaxe` on Items and choosing a category, a reload came back with an empty box, the
      picker at *All Categories* and all 830 cards — and `localStorage` still held exactly one key,
      byte-identical to before the run.)
- [x] The box composes `Input` from `components/ui`; `ConfigPanelShell` stays a feature component and
      no base component gains a layout style for it (Req 21.4, 21.5).
      (`ConfigPanelShell.tsx` renders `<Input type="search" className="w-56">` and owns the flex row
      around it. `Input.style.ts` is untouched. `Highlight.style.ts` exports only `markStyles` —
      colour, radius and 2px of padding — and deliberately no `baseStyles`, because a fragment has no
      outermost element; `libraryConventions.test.ts` passes unchanged. Live, the mark computes to
      the `amber` token at 40% over `ink-900`, no raw hex.)
- [x] `ConfigPanelShell.test.tsx` covers the slot rendering and not rendering; at least two panels
      cover their own predicate, including one where the predicate reads more than the name.
      (Three shell cases: renders the box named for its section and reports typing, renders none
      when a section passes none, renders it beside the actions rather than in place of them.
      **Four** panels cover their own predicate — Items on name **and category**, Constants on name,
      formula identifier **and value**, Stats on name and abbreviation, Materials across **two
      levels**. The Stats pair is the one worth keeping: reordering under a filter acts on a stat's
      real position, not its position among the survivors.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      The `fallow` and `coding-conventions` halves were done during the build — `fallow audit
      --base main` reports `dead_code_introduced: 0` and `complexity_introduced: 0`, `fallow
      dead-code` finds nothing this ticket left behind, `fallow health --hotspots --since 6m` tags
      three touched files Accelerating (recorded in TEST_STATUS.md), and the `coding-conventions`
      skill was loaded and followed. The **`verifier` subagent** half stayed open until the caller
      ran it, because `work-ticket` is a leaf and may not spawn another agent — the box was left
      unticked rather than claiming a runner that never ran, which is the honest form of this
      criterion. **Closed 2026-09-04 by the caller running `verifier` on the tree** (after the
      review round below): 276 files / **4550 passing**, 0 failing, 0 skipped, both projects run;
      `npx tsc --noEmit` at the documented 2-error baseline, confirmed to be the *same two* —
      `Button.test.tsx(68,19)` TS2339 and `configFiles.test.ts(238,20)` TS2352 — rather than a
      coincidental count; `yarn run lint` 878 files with zero diagnostics; `yarn run arch` no
      violations over 904 modules with no new exemption; `npx biome format .` no drift.
- [x] Verified live in the browser: Skills and Items on the seeded v4 corpus (ask the User first).
      (The User's own **Ducklets (sheet import)** ruleset, 48 skills and 830 templates, on a
      restarted dev server with a clean console on a fresh tab. **Skills**: `smith` narrowed 48 → 2
      with the substring marked in both. **Items**: `battleaxe` narrowed 830 → 1; `bakery` narrowed
      to 5 by *category*, marking the category chip; the category picker and the page search sit
      147 px apart in different cards and are visibly different controls, which settles the
      TICKET-UI-03 note. The console errors seen mid-run were a **stale HMR buffer**, proven by
      `triggerClassNameFor` — an identifier that exists nowhere in the tree; a fresh tab against the
      restarted server reports no errors at all.)

## Notes

- **Before the three table tickets on purpose.** MAT-04, ITEM-03 and RACE-05 all render long lists;
  each should inherit a filtered list rather than grow a filter of its own.
- **A search slot is not a boolean.** `ConfigPanelShell`'s own JSDoc warns against a flag per panel —
  the slot takes the term and the setter (or the box itself), and a panel that wants none passes
  nothing.
- **The debounce question is open and belongs to the ticket**: 830 rows re-filtering per keystroke
  may or may not need one. Measure; don't add one reflexively.

  **Measured, and the answer is no** (2026-09-04, `/config/items` on the 830-template corpus). The
  **predicate** costs **0.25–0.32 ms** for all 830 templates across both searched fields — a
  debounce would save a third of a millisecond. What actually costs is React re-rendering the cards
  that *survive*, and that scales with the survivors rather than with the ruleset: 236 cards
  **286 ms**, 63 cards **210 ms**, 1 card **6–14 ms**. Typing therefore gets **faster with every
  letter**, so a debounce would help only the first keystroke or two of a broad term while adding
  latency to every keystroke after it. The worst number on the page — **896 ms** to clear back to all
  830 — is the cost `/config/items` already paid on every visit before this ticket existed.
  **The fix for that page is not to filter later but to stop drawing 830 cards**, which is
  [TICKET-ITEM-03](./TICKET-ITEM-03-item-table.md); POL-05 landing first is what lets that table be
  built against an already-filtered list. Re-open this if a section ever renders a long list that a
  table cannot shorten.
- Watch the interaction with [TICKET-UI-03](./TICKET-UI-03-searchable-dropdowns.md): a page search
  and a searchable dropdown are different controls with the same affordance, and a screen must not
  end up with two boxes that look identical and search different things.
