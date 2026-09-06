# TICKET-STAT-05 — Stat groups stack, never sit side by side

- **Area:** Stats (character sheet)
- **Type:** Bug fix (layout)
- **Traceability:** ~~Requirements 13.4~~, 21.4, 21.5;
  v4 [systems/03](../../v4.0_sheet_parity/systems/03-stats-and-vitals.md);
  amends [TICKET-STAT-04](../../v4.0_sheet_parity/tickets/TICKET-STAT-04-stat-groups-and-flavour.md).

## User story

As a Player, I want my stat groups laid out one under another, so a group's rows line up as one
column and I read my sheet down the page instead of across it.

## Description

TICKET-STAT-04 gave the sheet's stats their group headings and laid the groups out as **columns**,
one per group, side by side above `md`. In use that is the wrong axis: the groups have unequal row
counts, so the columns end ragged, and a stat's value column no longer lines up with the one above
it. Stack them.

## Current situation (as-is)

- [`StatGroupColumns`](../../../src/client/components/play/sheet/StatGroupColumns.tsx) wraps the
  groups in `grid gap-x-8 md:grid-flow-col md:auto-cols-fr` — *"three groups are three equal columns
  and a fourth would be a fourth, with no breakpoint naming a number"*. Below `md` the flow already
  falls back to rows, which is the layout this ticket wants at every width.
- It has **two callers** and both get the same treatment:
  [`StatsSection`](../../../src/client/components/play/sheet/StatsSection.tsx), which draws a
  `CountRow` per stat, and
  [`ResourcesSection`](../../../src/client/components/play/sheet/ResourcesSection.tsx), which draws a
  `CountRow` plus a `StatEditor` per pool. The component exists precisely because the two need one
  frame (`fallow` measured them as a clone).
- The unnamed-group case is load-bearing: a ruleset naming no groups comes back from `groupByLabel`
  as one unlabelled column, which draws neither grid nor heading — *the flat list the sheet has
  always shown*. That behaviour must survive unchanged.

## Desired result (to-be)

- **Groups stack vertically at every width** — one group under the next, heading then rows, with the
  rows inside a group free to keep whatever internal columns they already have.
- **The ungrouped case is untouched**: no heading, no grid, the same flat list.
- **The component stops being named for a layout it no longer does** — `StatGroupColumns` making no
  columns is a name that will mislead the next reader. Rename it (and its callers' imports) in the
  same change.

## Implementation notes (2026-09-05)

- **Req 13.4 is struck from the traceability line above, and from the component's `Validates:`
  header.** Req 13.4 is *"THE Application SHALL display equipment bonuses separately from base values
  on the Character sheet"* — that is `CountRow`'s contributions panel, not a group frame, and the
  frame displays no bonus at all. TICKET-CHAR-05 struck the same citation for the same reason one
  ticket earlier. The renamed module cites **Requirements 21.1-21.5**, the codebase's standing
  spelling for the component-library rules (137 files use it); `StatsSection` and `ResourcesSection`
  keep their own 13.4, which they earn by drawing the `equipment` contribution.
- **The name chosen is `StatGroupStack`.** `StatGroup` (the exported `LabelledGroup<StatBreakdown>`
  alias TICKET-ITEM-01 promised would survive) is unchanged; `StatGroupColumnsProps` became
  `StatGroupStackProps`.

## Acceptance criteria

- [x] Stat groups render stacked at every viewport width — mobile, tablet and desktop — in both
      `StatsSection` and `ResourcesSection`. (`StatGroupStack.tsx:51` is `flex flex-col gap-4`, with
      no breakpoint of any kind. Measured live on the Ducklets sheet at 1440, 768 — the old `md`
      boundary — and 375: the Stats card's four blocks all report the same `x` and `width`
      (1440: x=178 w=646; 768: x=81 w=591; 375: x=57 w=261) with each `y` below the previous
      `bottom`, and `getComputedStyle(frame).flexDirection` is `column` at all three. The Resources
      card's *Vitals* block measures the same way. `document.body.scrollWidth === clientWidth` at
      every width.)
- [x] A ruleset with no named groups renders exactly as before: one flat list, no heading, no grid.
      (`hasNamedGroups` still gates the class, so the frame's `className` is the empty string —
      asserted in `StatsSection.test.tsx`'s *"should leave the ungrouped list's frame bare"*, beside
      the two pre-existing *"exactly as before"* cases in both section suites.)
- [x] The component is renamed to match what it does, with every import updated and no alias left
      behind; its JSDoc's column reasoning is **replaced**, not left contradicting the code.
      (`git mv` to `StatGroupStack.tsx`; the three importers are `StatsSection.tsx`,
      `ResourcesSection.tsx` and `play/index.ts`. `grep -r StatGroupColumns src/` returns nothing.
      The docblock's *"column count follows the data"* paragraph is replaced by one that says why the
      columns were wrong, and both callers' prose is corrected too.)
- [x] Group order still follows the ruleset's own order, and the unnamed group still sorts where it
      does today. (`groupByLabel` is untouched, and the frame still maps `groups` in arrival order —
      `StatsSection.test.tsx`'s *"should give each group its own block, in the ruleset's order"*
      reads the frame's DOM children and gets `['Physical', 'Mental', 'Vitals']`; live, the Ducklets
      sheet draws `Physical → Mental → Vitals → (unnamed)`, the unnamed one last exactly as before.)
- [x] Layout lives in the feature component; no base component gains a style (Req 21.4, 21.5).
      Theme tokens only. (The only change under `components/` is the one `className` on
      `StatGroupStack`, a feature component; nothing under `components/ui/` is touched — `git diff
      --stat` names six files under `src/`, none of them base components. `flex flex-col gap-4`
      carries no
      colour, so no token question arises.)
- [x] Unit tests cover: three named groups stacking, one unnamed group rendering flat, and both
      callers rendering their own row content inside the frame. (Four new cases, 4569 → 4573.
      `StatsSection.test.tsx` → *"should give each group its own block, in the ruleset's order"*,
      *"should flow the frame down the page and never across it"*, *"should leave the ungrouped
      list's frame bare"*; `ResourcesSection.test.tsx` → *"should stack its groups too, each block
      holding this section's own controls"*, which finds *Restore Health to full* inside the
      *Vitals* block and so proves this caller's `StatEditor` — the row content `StatsSection` does
      not draw — lands inside the frame. **Mutation-proved**: restoring `md:grid-flow-col
      md:auto-cols-fr` on the frame fails *exactly one* of the 234 tests under `play/sheet/`, the
      *"never across it"* guard — the block-order case passes against the bug, because a grid keeps
      the same DOM order, which is why the guard reads the declaration and the browser pass above
      measures the pixels.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run inline rather than through the subagent, per the caller's one-pass instruction: `npx
      vitest run` 4573/4573 in 273 files, 0 failing and 0 skipped; `npx tsc --noEmit` the documented
      2-error baseline exactly; `yarn run lint` clean; `yarn run arch` no violations over 902
      modules; `npx biome check .` clean. `fallow audit --base main` verdict **pass** with
      `dead_code_introduced`, `complexity_introduced` and `duplication_introduced` all 0; scoped
      `fallow dead-code` over the three changed source files reports 0 issues.)
- [x] Verified live in the browser: the Ducklets sheet's three groups, at desktop and mobile widths
      (ask the User first). (Approved for the milestone. Ducklets corpus loaded into a scratch
      LocalStorage, a character built through the wizard, measurements as recorded in criterion 1.
      **The motivating symptom is measurably gone**: all eight stat rows across the four blocks now
      report the same value-column left edge, `x = 178`, where the columns layout gave each group its
      own. LocalStorage was fingerprinted before the run and restored to the identical single key —
      `dnd_builder_config`, 3909 bytes, hash `1144910359` — with the scratch character removed.)

## Notes

- **Typed as a bug fix rather than a feature**, because the root cause is nameable: `md:grid-flow-col`
  on [`StatGroupColumns.tsx:45`](../../../src/client/components/play/sheet/StatGroupColumns.tsx)
  assumed the groups were comparable columns, and they are not — they have unequal row counts and
  unrelated units.
- **The smallest ticket in the milestone** and dependent on nothing, which is why it is last rather
  than because it matters least.
- STAT-04's other half — the group *names* coming from the ruleset, and the flavour lines — is
  untouched and stays right.
- If the stacked layout leaves the sheet's stats card very tall, that is a real observation and worth
  reporting back; it is not a licence to reintroduce columns behind a breakpoint.
  **It does, and here is the number** (measured live at 1440 on the Ducklets sheet, by swapping the
  two class strings on the live frame and reading the card back): the Stats card is **624 px stacked
  against 384 px as columns**, 240 px taller, +63%. The four groups on *this* card hold **eight**
  stat rows — the corpus has ten stats, and Health and Mana are resources, so they are drawn on the
  Resources card instead — so
  this is close to the worst case a ruleset of this size can produce. Reported, not acted on — the
  ticket's whole finding is that the 384 px was bought with a ragged value column, and the 1440-wide
  card uses 646 px of a 1425 px body, so the height is spent in a page that has room for it.
