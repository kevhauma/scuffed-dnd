# TICKET-RACE-06 — Races state their own rules

- **Area:** Races configuration
- **Type:** Feature
- **Traceability:** Requirements 8.1, **11.2**, 21.4, 21.5, 21.7, 22.1-22.6;
  Concept [04 · Creature](../../excel%20export%20summary/concepts/04-creature.md);
  Concept [05 · Constant](../../excel%20export%20summary/concepts/05-constant.md);
  v4 [systems/04 · Races](../../v4.0_sheet_parity/systems/04-races.md);
  [v4.2 D1](../overview.md#d1--a-core-dial-is-one-a-calculator-reads-not-one-a-formula-reads-user),
  [D2](../overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)

## User story

As a User, I want how many races a character has and how their bases blend stated on the Races page,
so that I can tune the two rules that govern races without knowing they are constants.

## Description

`race_count` and `race_blend_divisor` are the two numbers that decide what a race *does*, and neither
is visible from the Races page. One of them isn't visible anywhere — it has never been seeded. Give
both a labelled field on the panel they govern.

## Current situation (as-is)

- **`race_count` has a numbered requirement and no interface.** Requirement 11.2 was amended in place
  by TICKET-RACE-04 to read *"THE Application SHALL require Players to select exactly
  `const.race_count` Races for their Character… The count is per-Configuration and defaults to 2"*.
  It is read by [`races.ts:68`](../../../src/shared/engine/races.ts) through `namedConstant` with
  `DEFAULT_RACE_COUNT`, and TICKET-RACE-04's own closing note names the gap: a User who wants three
  races "has to know the string `race_count` and hand-create a constant".
- **`race_blend_divisor` is seeded but exiled.** It sits in the Constants list among the User's own
  numbers, read by [`statCalculator.ts:136`](../../../src/shared/engine/calculators/statCalculator.ts),
  with a description that only makes sense if you already know what blending is.
- **The panel itself has room.** [`RacesConfigPanel`](../../../src/client/components/config/races/RacesConfigPanel.tsx)
  composes `ConfigPanelShell`, whose `headerExtra` slot exists for exactly this kind of
  section-specific control, and TICKET-RACE-05 already added a second surface to this page (the
  creature-term tables) without straining it.
- After TICKET-CORE-02 both constants are **hidden from the Constants tab**, so until this ticket
  lands they are editable only by import.

## Desired result (to-be)

- **Both dials appear as labelled fields on `/config/races`**, in a small titled group above the race
  list, each with a one-line explanation of what it does drawn from the registry rather than restated
  here.
- **`race_count` states the rule it enforces** — that a character picks exactly this many races, the
  same race allowed in more than one slot (Req 11.2) — because the number alone does not say that.
- **Changing either re-derives immediately**: an open sheet's blended bases and the creation wizard's
  slot count follow on the next read, with nothing stored.

## Acceptance criteria

- [ ] `/config/races` shows a titled group holding **Races per character** (`race_count`) and **Race
      blend divisor** (`race_blend_divisor`), each with its explanation, placed above the race list.
- [ ] Editing either persists through a **store action** — no component touches `localStorage` or a
      persistence service — and the value round-trips through export/import unchanged.
- [ ] The fields compose `components/ui` primitives (`Input`, `Text`, and the shell's `headerExtra` or
      children); no raw `<input>`; no base component gains a layout style (Req 21.4, 21.5, 21.7).
      Medieval theme tokens only.
- [ ] **An unusable value is refused at the field, naming the problem** — `race_count` must be a whole
      number ≥ 1 and `race_blend_divisor` must be > 0, which is what
      [`races.ts`](../../../src/shared/engine/races.ts) and
      [`statCalculator.ts`](../../../src/shared/engine/calculators/statCalculator.ts) already accept
      through their predicates. The predicate comes from CORE-01's registry, not a second copy.
- [ ] Raising `race_count` re-derives the creation wizard's slot count and lowering it applies
      TICKET-RACE-04's stored-character cap, both without a migration — asserted against an existing
      character holding more picks than the new count.
- [ ] Derived values still come from the engine: the blend is `statCalculator`'s, and no blended base
      is recomputed in the panel.
- [ ] Unit tests cover: both fields rendering with the ruleset's values; an edit reaching the store;
      each predicate's refusal; and a fresh configuration showing `race_count` at its seeded default
      rather than empty.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser (ask the User first): both fields on the Ducklets ruleset, an edit
      to `race_count` changing the wizard's slot count, and an edit to `race_blend_divisor` moving a
      blended stat on an open sheet.

## Notes

- **The only panel ticket in this milestone whose dial has a numbered requirement behind it** (11.2).
  The other three rest on concept pages, which is a fact about the spec corpus rather than about their
  importance.
- Req 8.2, 8.3 and 8.4 are **not** cited: TICKET-RACE-05 struck them, 8.2 naming the deleted
  `Main_Skill` entity and 8.3/8.4 superseded by blending. 8.1 and 11.2 are the live citations.
- The group is a *panel-owned* control, not a new `ConfigPanelShell` prop named after this caller —
  CLAUDE.md's *never add a prop per panel* rule stands; `headerExtra` and children are the sanctioned
  routes.
- If the two fields read awkwardly above a long race list, moving them below is a presentation call
  for the browser pass, not a reason to gather them onto a separate page — D2 settled that.
