# TICKET-STAT-05 — Stat groups stack, never sit side by side

- **Area:** Stats (character sheet)
- **Type:** Bug fix (layout)
- **Traceability:** Requirements 13.4, 21.4, 21.5;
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

## Acceptance criteria

- [ ] Stat groups render stacked at every viewport width — mobile, tablet and desktop — in both
      `StatsSection` and `ResourcesSection`.
- [ ] A ruleset with no named groups renders exactly as before: one flat list, no heading, no grid.
- [ ] The component is renamed to match what it does, with every import updated and no alias left
      behind; its JSDoc's column reasoning is **replaced**, not left contradicting the code.
- [ ] Group order still follows the ruleset's own order, and the unnamed group still sorts where it
      does today.
- [ ] Layout lives in the feature component; no base component gains a style (Req 21.4, 21.5).
      Theme tokens only.
- [ ] Unit tests cover: three named groups stacking, one unnamed group rendering flat, and both
      callers rendering their own row content inside the frame.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: the Ducklets sheet's three groups, at desktop and mobile widths
      (ask the User first).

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
