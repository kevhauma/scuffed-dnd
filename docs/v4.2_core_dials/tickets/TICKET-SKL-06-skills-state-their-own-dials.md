# TICKET-SKL-06 — Skills state their own dials

- **Area:** Skills configuration
- **Type:** Feature
- **Traceability:** Requirements 21.4, 21.5, 21.7, 22.1-22.6;
  Concept [02 · Skill](../../excel%20export%20summary/concepts/02-skill.md);
  Concept [05 · Constant](../../excel%20export%20summary/concepts/05-constant.md);
  v4 [systems/06 · Skills and focus](../../v4.0_sheet_parity/systems/06-skills-and-focus.md);
  [v4.2 D2](../overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user),
  [D4](../overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)

## User story

As a User, I want the numbers that turn skill levels into bonuses — and the two focus factors — stated
on the Skills page, so that the levers that decide how much skills matter sit beside the skills.

## Description

Three dials govern skills and none is visible from the Skills page. `bonus_divider` is exiled in the
Constants list; `focus_chosen` and `focus_other` are not seeded at all, so a User cannot discover
focus skills exist without reading engine source. This ticket gives all three a field — and the two
focus fields are the milestone's one place where **empty is a legitimate, meaningful answer**.

## Current situation (as-is)

- **`bonus_divider` decides how much a skill is worth** — read by
  [`skillCalculator.ts:138`](../../../src/shared/engine/calculators/skillCalculator.ts), seeded at
  `5`, described as *"How many skill levels are worth one point of bonus. Lower makes skills matter
  more."* That sentence is the best explanation of the dial anywhere in the app, and it is visible
  only in the Constants tab, next to unrelated numbers.
- **The focus dials are invisible.** [`focusDials()`](../../../src/shared/engine/focusSkills.ts) reads
  `focus_chosen` and `focus_other` through **`optionalConstant`**, not `namedConstant`, and
  [the helper's docblock](../../../src/shared/engine/formula/constants.ts) states why: TICKET-SKL-05
  needed to distinguish *unset* from *set*, so that a ruleset stating neither dial "computes every
  skill exactly as it did before focus existed **and is not asked to pick any**". Neither is seeded,
  so the entire focus feature is reachable only by a User who knows the two strings.
- **The panel is [`SkillsPanel`](../../../src/client/components/config/skills/skill/SkillsPanel.tsx)**,
  composing `ConfigPanelShell`.
- After TICKET-CORE-02, `bonus_divider` is hidden from the Constants tab, so until this lands it is
  editable only by import.

## Desired result (to-be)

- **`bonus_divider` gets a labelled field** on `/config/skills` with its existing explanation.
- **The two focus dials get fields that may be left empty**, presented as a pair with one sentence
  saying what setting them turns on — and **leaving them empty keeps focus skills off, exactly as
  today**. This is the point of the ticket, not a caveat to it.
- **Clearing a previously-set focus dial removes the constant** rather than writing a zero, because
  `optionalConstant` reads *absent* and *unusable* differently from *set to 0*.

## Acceptance criteria

- [ ] `/config/skills` shows a titled group holding **Bonus divider** (`bonus_divider`) and a **Focus
      skills** pair (`focus_chosen`, `focus_other`), each with its explanation from CORE-01's registry.
- [ ] The two focus fields are **optional and start empty on a fresh configuration**; a ruleset with
      neither set computes every skill exactly as it does today, and the panel says so rather than
      showing two blanks with no explanation.
- [ ] **Clearing a focus field deletes the constant**, and a test asserts `optionalConstant` then reads
      `undefined` — not `0`, and not a constant with an unusable value.
- [ ] Setting **one** focus dial and not the other behaves as TICKET-SKL-05 defined; whatever that
      behaviour is, this ticket surfaces it in the field's help text rather than inventing a new rule.
      (Read SKL-05 before building — if it is undefined there, say so on this ticket instead of
      choosing.)
- [ ] Editing any of the three persists through a **store action**; no component touches
      `localStorage` or a persistence service; values round-trip through export/import.
- [ ] Fields compose `components/ui` primitives; no raw `<input>`; no base component gains a layout
      style (Req 21.4, 21.5, 21.7). Medieval theme tokens only.
- [ ] `bonus_divider`'s usability predicate comes from CORE-01's registry, and an unusable value is
      refused at the field naming the problem.
- [ ] Skill levels and bonuses are still computed by `skillCalculator`; nothing is recomputed in the
      panel.
- [ ] Unit tests cover: the three fields rendering; an edit reaching the store; clearing a focus field
      removing the constant; a fresh configuration leaving both focus fields empty; and a ruleset with
      both empty computing identical skill bonuses to one where the constants are absent entirely.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser (ask the User first): the three fields on the 48-skill Ducklets
      corpus, `bonus_divider` moving every skill bonus on an open sheet, and setting then clearing a
      focus dial leaving the sheet's skill numbers where they started.

## Notes

- **This is the ticket that carries [D4](../overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)**,
  and the one to read before assuming every core dial is seeded. Two of the eight are deliberately
  not, and the reason is behavioural rather than cosmetic: seeding them would switch focus skills on
  for every existing ruleset.
- **There is no numbered requirement for focus skills or for `bonus_divider`.** Requirement 11.4 is
  explicitly *not* it — it is retired, and its retirement note says the word *focus* is shared and
  "nothing else is". Requirement 9 is retired and marked *do not re-implement*. Cite Concept 02,
  Concept 05, v4 systems/06 and TICKET-SKL-05.
- **A field that may be empty is not a field with a placeholder value.** Rendering `1` greyed out
  would be a lie — the engine does not read `1`, it reads nothing and takes a different path.
- Whether the focus pair reads better as its own titled sub-group or inline with `bonus_divider` is a
  presentation call for the browser pass.
