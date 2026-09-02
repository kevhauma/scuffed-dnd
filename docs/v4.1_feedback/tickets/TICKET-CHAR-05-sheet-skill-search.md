# TICKET-CHAR-05 — Search the sheet's skills, with the match highlighted

- **Area:** Characters (sheet)
- **Type:** Feature
- **Traceability:** Requirements 13.4, 21.4, 21.5; Concept 02 (skills);
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape);
  v4 [systems/06](../../v4.0_sheet_parity/systems/06-skills-and-focus.md).

## User story

As a Player, I want to search my skills on my sheet and see the matched text highlighted, so finding
*Persuasion* among forty-eight rows mid-scene is one word rather than a scan.

## Description

The sheet's skills grid is the longest list on the page and the one most often consulted under time
pressure. It has no search. Add one, with the matched substring highlighted in the surviving rows —
using the same highlighter [TICKET-POL-05](./TICKET-POL-05-config-page-search.md) puts on the
configuration pages, so there is exactly one in the tree.

## Current situation (as-is)

- [`SkillsSection`](../../../src/client/components/play/sheet/SkillsSection.tsx) renders every skill
  into a `grid gap-x-8 md:grid-cols-2 xl:grid-cols-3` of
  [`CountRow`](../../../src/client/components/play/shared/CountRow.tsx)s, with no filter of any kind.
  Its own comment names the problem: *"the Ducklets sheet has 48, which as one column is most of a
  page of scrolling to find one row"* — the three columns were the answer, and they are not enough.
- Each row carries a level, a bonus and a contributions breakdown, all derived by
  [`skillCalculator`](../../../src/shared/engine/calculators/skillCalculator.ts) — none of which this
  ticket touches.
- The spend control is optional (`onChangeInvestedPoints`, TICKET-DM-05): a DM reads the grid and may
  not spend in it. Filtering must not disturb that, and must not make an invested-but-hidden skill
  unreachable while a budget is being spent.
- The nearest precedent in play mode is
  [`SpellLearner`](../../../src/client/components/play/spells/SpellLearner.tsx) and
  [`PassiveGranter`](../../../src/client/components/play/passives/PassiveGranter.tsx), each of which
  hand-rolled a search over a long list. This should not be a fourth.

## Desired result (to-be)

- **A search box above the skills grid**, filtering rows by name as the Player types, with an empty
  term showing all of them.
- **The matched substring is highlighted** in each surviving row's name, through the shared helper
  POL-05 introduces — one highlighter, two callers.
- **Nothing else about a row moves**: level, bonus, contributions and the spend control render
  exactly as they do now, filtered or not.

## Acceptance criteria

- [ ] A search box sits above the skills grid; typing narrows the rows and clearing restores them.
- [ ] The matched substring is highlighted using the **same** helper as POL-05 — if this ticket lands
      first, it puts the helper in a shared location and POL-05 imports it, and the ticket says which
      way round it happened.
- [ ] Matching is case- and accent-insensitive substring matching on the skill name; the ruleset's
      own spellings match as typed.
- [ ] A term matching nothing shows a stated empty message naming the term, not a blank area.
- [ ] The search term is component state, never persisted — no store action, no LocalStorage key, and
      it does not survive a reload.
- [ ] Derived values still come from `skillCalculator`; this section computes and rounds nothing
      (TICKET-SKL-04's rule stands).
- [ ] The spend control behaves identically in a filtered grid, and a point spent on a visible row
      updates the budget for the hidden ones — a test covers spending while filtered.
- [ ] The DM's read-only view keeps its `NoControlsNotice` and gains the search like everyone else.
- [ ] The box composes `Input` from `components/ui`; `SkillsSection` owns the layout and no base
      component gains a style for it (Req 21.4, 21.5). Theme tokens only.
- [ ] Unit tests cover: filtering to one row, filtering to none, clearing, a case-mismatched term,
      highlighting the matched span, and spending while filtered.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: the 48-skill Ducklets sheet (ask the User first).

## Notes

- **Only the skills grid, deliberately.** The feedback names skills, and skills are the one section
  long enough to need it. The Spellbook and the item builder already have their own searches; the
  stats, resources and rolls sections are short.
- **`FocusSkillsSection` is a separate, short list** and is out of scope — but check that a filtered
  skills grid does not make the two sections disagree about what is visible.
- If POL-05 has landed, this ticket writes no filtering machinery of its own beyond the predicate:
  the box, the term and the highlight are already solved.
- Sits after POL-05 in the build order for exactly one reason — the shared highlighter. There is no
  other dependency between them.
