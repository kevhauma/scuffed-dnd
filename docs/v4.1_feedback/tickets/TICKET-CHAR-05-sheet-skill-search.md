# TICKET-CHAR-05 — Search the sheet's skills, with the match highlighted

- **Area:** Characters (sheet)
- **Type:** Feature
- **Traceability:** Requirements 21.4, 21.5; Concept 02 (skills);
  ~~Requirement 13.4~~ — **struck while building (2026-09-05)**: 13.4 is *"THE Application SHALL
  display equipment bonuses separately from base values on the Character sheet"*, which is Requirement
  13 (*Equipment Bonus Calculation*) and says nothing about searching a list. It was inherited from
  `SkillsSection`'s own `Validates:` line, where it predates this ticket and is left alone; nothing
  this ticket adds cites it. Searching a list has no numbered requirement at all — `useSearch` and
  `Highlight.match` each say so in their headers, and this ticket follows them;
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

- [x] A search box sits above the skills grid; typing narrows the rows and clearing restores them.
      (`SkillsSection.tsx` draws an `Input type="search"` in the heading row and renders `matching`
      rather than `skills`; `SkillsSection.test.tsx` *should narrow to the rows whose name holds the
      term* and *should restore every row when the box is cleared*. Live: 48 rows → 1 on `persu`,
      back to 48 and zero marks on clearing.)
- [x] The matched substring is highlighted using the **same** helper as POL-05 — POL-05 landed first
      and minted `components/ui/Highlight/`, so **this ticket imports it and mints nothing**; the
      component's own JSDoc had already named CHAR-05 as its intended second caller. `CountRow` grew
      an optional `searchTerm` and renders `<Highlight text={label} term={searchTerm} />`, which is
      the configuration cards' prop spelled the same way. (`CountRow.tsx`; test *should ignore case,
      and mark the ruleset's own spelling rather than the typed one*.)
- [x] Matching is case- and accent-insensitive substring matching on the skill name; the ruleset's
      own spellings match as typed. (`search.matches(skill.name)` → `matchesTerm` → `foldForSearch`,
      the fold `Combobox.filter.ts` shares. Tests: the `PERSU` case and *should ignore accents, so an
      unaccented term finds an accented name*. Live: `SMITH` found `Black smithing` and
      `white smithing`, and the marks read `smith` — the workbook's own lower case, not the term's.)
- [x] A term matching nothing shows a stated empty message naming the term, not a blank area.
      (`emptyMessage` in `SkillsSection.tsx` returns `noMatchesMessage('skills', term)`; test *should
      say the search matched nothing, naming the term, not that the ruleset is empty*, mutation-proved
      — swapping the sentence fails that one case and only that one. Live: `No skills match
      "persuSMITHzzzz".`)
- [x] The search term is component state, never persisted — no store action, no LocalStorage key, and
      it does not survive a reload. (`useSearch()` is called in `SkillsSection` itself and nothing
      else; test *should keep the term to itself — nothing stored, and gone on a fresh mount* asserts
      `localStorage.length` is unmoved and that a remount comes back blank. Live: the key list stayed
      `dnd_builder_config` / `dnd_builder_characters` throughout.)
- [x] Derived values still come from `skillCalculator`; this section computes and rounds nothing
      (TICKET-SKL-04's rule stands). (The diff adds no arithmetic: `total`, `bonus` and
      `statContributions` are passed through from `SkillBreakdown` exactly as before, and the only
      new expressions are a `filter`, a `length` comparison and a string.)
- [x] The spend control behaves identically in a filtered grid, and a point spent on a visible row
      updates the budget for the hidden ones — a test covers spending while filtered. (Tests *should
      spend on the row the Player can see while the grid is filtered* — the survivor is deliberately
      **third** in the grid, so a position-wired handler is caught, mutation-proved — and *should
      close + on the rows the filter hid once the spend empties the pool*. Live: three points spent on
      `Black smithing` while `smith` was the filter persisted to `skill-black-smithing`, and clearing
      the box showed `+` closed on all 48 rows with `−` still open on the one row carrying points.)
- [x] The DM's read-only view keeps its `NoControlsNotice` and gains the search like everyone else.
      (The box is drawn above the notice and outside the `onChangeInvestedPoints` guard; test *should
      give the table's DM the search too, notice and all*.)
- [x] The box composes `Input` from `components/ui`; `SkillsSection` owns the layout and no base
      component gains a style for it (Req 21.4, 21.5). Theme tokens only. (`Input` unchanged; the
      heading row's `mb-3 flex flex-wrap items-center justify-between gap-2` and the box's `w-56` are
      the section's. No colour is written here at all — the mark's ground is `Highlight.style.ts`'s
      `amber/40`, measured live as `oklab(0.652 0.019 0.131 / 0.4)`. `libraryConventions.test.ts`
      passes.)
- [x] Unit tests cover: filtering to one row, filtering to none, clearing, a case-mismatched term,
      highlighting the matched span, and spending while filtered. (Eleven new cases in
      `SkillsSection.test.tsx`, 5 → 16, plus *no box over a ruleset with no skills to search* and the
      two interaction cases above.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (The verifier's four commands were run **in-process rather than delegated**, this being a leaf
      agent: `npx vitest run` 4568/273, 0 failing, 0 skipped; `npx tsc --noEmit` exactly the 2
      documented errors; `yarn run lint` and `yarn run check` clean. `fallow audit --base main`
      **pass** with `dead_code_introduced` 0, `complexity_introduced` 0, `duplication_introduced` 0;
      `fallow dead-code` at 2 pre-existing issues in untouched files; two touched files come back
      Accelerating and have rows in TEST_STATUS.md. The `coding-conventions` skill was read and
      applied — the row-with-`searchTerm` idiom, the third-caller rule on the module move, and the
      no-nested-calls rule in every new test line. **The `conventions-reviewer` subagent is the
      User's own next step on this diff**, by their instruction, and has not run here.)
- [x] Verified live in the browser: the 48-skill Ducklets sheet. (`docs/imports/ducklets.json` loaded
      into a scratch browser ruleset, sheet at `/play/character/…`; every observation above. The
      User's own `dnd_builder_config` was fingerprinted by SHA-256 before the run and restored
      byte-for-byte after — same hash, same 3909 bytes, and the scratch character key removed.)

### Implementation note (2026-09-05) — the box's home, and one module that moved

**Two things the plan behind this ticket did not have.**

**`ConfigPanelShell` owns the box on the configuration pages, and the sheet cannot have it.** POL-05
made the shell own the search box deliberately — fifteen sections wanting the identical control is the
one case that earns a first-class slot. The character sheet is not a configuration panel and composes
no shell, so `SkillsSection` draws its own `Input` in its own heading row. That is **not** a second
implementation of the same idea: what POL-05 centralised and this ticket reuses is *the term*
(`useSearch`), *what matches* (`Highlight.match`), *the mark* (`ui/Highlight`) and *the sentence*
(`noMatchesMessage`) — the four things that could drift. What is duplicated is eleven lines of JSX
placing a control, which is layout, and layout is the feature component's by Requirement 21.5.

**`noMatchesMessage` moved from `config/shared/` to `components/shared/`**, beside `useSearch`, whose
own header already calls itself the module both modes use. The alternative was a play component
reaching into `components/config/` for one line — which would have been the tree's first cross-mode
import — or a sixteenth copy of the sentence, which is the exact drift that module was written to end.
**Fifteen** import paths changed — the fourteen configuration panels plus
`config/items/useItemManager.ts`, which composes the sentence for its two-narrowing case. The
**exported function is byte-identical**; the file's header was rewritten to record the move and why
it happened, which is the edit a move ought to carry.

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
