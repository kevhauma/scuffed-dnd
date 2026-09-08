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

> **Implementation note, 2026-09-08.** Two things below were written before CORE-01 landed and are
> amended in place rather than quietly outgrown.
>
> **`race_count`'s lower bound is 0, not 1.** The fourth criterion asked for *a whole number ≥ 1*.
> CORE-01's registry accepts **≥ 0**, and its `RACE_COUNT` docblock argues the case: *"Zero is usable
> and means what it says — a ruleset whose characters have no lineage… it reads as deliberately
> raceless rather than as a mistake."* `IdentityStep.tsx` already renders that ruleset. This ticket's
> own rule — *the predicate comes from CORE-01's registry, not a second copy* — decides it: a field
> refusing `0` while the calculator takes it would be the second copy, so the criterion is corrected
> to match the reader.
>
> **The labels and the explanations come from the registry, so the registry was edited rather than
> the panel.** `RACE_COUNT.displayName` was `Race count`, which says nothing beside *Race blend
> divisor*; it is now **`Races per character`**, and its `description` now states the rule Req 11.2
> enforces (*exactly this many, the same race allowed in more than one slot*). The seeded corpus moved
> with it — [`scripts/build-fragments.mjs`](../../../scripts/build-fragments.mjs) and the two
> regenerated `docs/imports/` files — so the fragment and the registry still spell the dial the same
> way.
>
> **One thing the registry gained: `requires`.** A predicate had no sentence to go with it, so
> *"naming the problem"* had nowhere to read the problem from. `accepts` and `requires` are now one
> object per rule in `coreDials.ts` (`POSITIVE`, `COUNT_OF_RACES`, …), spread into the dials that
> share it, so a field cannot refuse one thing and say another. TICKET-SKL-06 needs the same sentence.

- [x] `/config/races` shows a titled group holding **Races per character** (`race_count`) and **Race
      blend divisor** (`race_blend_divisor`), each with its explanation, placed above the race list.
      (A *Race rules* `<section>` in `RacesConfigPanel.tsx`'s `headerExtra`, first, above both the
      creature-term tables and the race list. `RacesConfigPanel.test.tsx` → *should state both dials
      above the race list, at the ruleset values* asserts both boxes at the ruleset's values and
      `compareDocumentPosition` puts the heading before the race card.)
- [x] Editing either persists through a **store action** — no component touches `localStorage` or a
      persistence service — and the value round-trips through export/import unchanged.
      (`useCoreDial.ts` is the only new module that reaches state, and it reaches it through
      `useConfigStore`'s `updateConstant`; `CoreDialField.tsx` calls nothing else.
      `CoreDialField.test.tsx` → *should write an accepted edit through the store action*,
      `RacesConfigPanel.test.tsx` → *should persist an edit through the store, with nothing written on
      a character*, and `importExport.constants.test.ts` → *carries a retuned race dial across export
      and import unchanged*.)
- [x] The fields compose `components/ui` primitives (`Input`, `Text`, and the shell's `headerExtra` or
      children); no raw `<input>`; no base component gains a layout style (Req 21.4, 21.5, 21.7).
      Medieval theme tokens only.
      (`CoreDialField.tsx` renders one `ui/FormField`, which is `Label` + `Input` + `Text`; every
      layout class in the change is in `RacesConfigPanel.tsx`'s own `<section>` and grid, and the only
      class the field forwards is the caller's `className`. No new colour: the section uses
      `border-stone-200` beside the existing divider. `libraryConventions.test.ts` still passes, and
      `yarn run lint` reports 0 diagnostics across 886 files.)
- [x] **An unusable value is refused at the field, naming the problem** — `race_count` must be a whole
      number ~~≥ 1~~ **≥ 0** and `race_blend_divisor` must be > 0, which is what
      [`races.ts`](../../../src/shared/engine/races.ts) and
      [`statCalculator.ts`](../../../src/shared/engine/calculators/statCalculator.ts) already accept
      through their predicates. The predicate comes from CORE-01's registry, not a second copy.
      (`useCoreDial.ts` composes the sentence from `dial.displayName` and `dial.requires` and calls
      `dial.accepts`; it spells no rule of its own. `CoreDialField.test.tsx` covers the fractional
      count, the zero divisor, the emptied box — and *should accept a race count of zero*, which is
      the amended bound. In the browser, `2.5` showed **"Races per character must be a whole number,
      zero or more."** with the ruleset still holding `2`.)
- [x] Raising `race_count` re-derives the creation wizard's slot count and lowering it applies
      TICKET-RACE-04's stored-character cap, both without a migration — asserted against an existing
      character holding more picks than the new count.
      (`races.test.ts` → the *turning the dial re-derives, and migrates nothing* describe: three
      cases, the third asserting the stored picks are untouched so raising the dial again gives the
      third lineage back. In the browser on Ducklets, setting the field to `3` made `/play/create`
      read *"A character in this ruleset has 3 races"* with RACE 1/2/3 pickers, and `2` put it back to
      two — no reload, no migration step.)
- [x] Derived values still come from the engine: the blend is `statCalculator`'s, and no blended base
      is recomputed in the panel.
      (`RacesConfigPanel.tsx` imports no calculator and the field writes one constant. Browser proof
      on an open sheet — *Blend Check*, human + elf — with the divisor moved 2 → 1: race HP 6 → 12,
      MANA 150 → 300, STR 10 → 19, DEX 11 → 22, CON 11 → 22. The odd `19` rather than `20` is
      `roundAwayFromZero`'s doing in `calculateRaceStatBases`, which is exactly the point: the number
      came from the engine.)
- [x] Unit tests cover: both fields rendering with the ruleset's values; an edit reaching the store;
      each predicate's refusal; and a fresh configuration showing `race_count` at its seeded default
      rather than empty.
      (`CoreDialField.test.tsx`, 8 cases; plus `RacesConfigPanel.test.tsx` → *should show a fresh
      ruleset its seeded race count rather than an empty box*, which builds a real
      `createFreshConfiguration()` and reads `RACE_COUNT.seed` out of the box.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (`verifier`: **4731 passing across 277 files, 0 failing, 0 skipped** — +19 tests, +1 file on the
      4712/276 baseline; `npx tsc --noEmit` at exactly the two documented errors; `yarn run lint` 0
      diagnostics; `yarn run arch` 0 violations across 913 modules. `fallow audit --base main`:
      *No issues in 25 changed files*, no introduced complexity, no introduced dead code —
      `fallow dead-code` reports only the two findings every ticket since ROLL-09 has inherited. Two
      hotspot rows recorded in TEST_STATUS.md, one of them a stated decline.
      **The `conventions-reviewer` subagent then ran on the diff and returned twelve findings.** One
      was a defect and two were bugs the tests had not reached:
      the field rendered **the registry's** `displayName` and `description` over the ruleset's, which
      contradicts CORE-02 — a dial's words are the User's, and `/config/constants` and every
      validation message already render the stored ones, so a dial renamed there read differently
      here; the **draft never expired**, so `draft ?? stored` preferred it forever and an import or a
      reconcile would leave the box showing a number nothing held; and `updateConstant`'s refusal was
      **discarded** rather than surfaced. All three are fixed and each has a case. The rest:
      `isUsableDialValue` extracted to the registry so the field and the validator ask one question;
      the validator's message now names `dial.requires`, which is what that field was added for;
      `CoreDialState.dial` deleted as an unread member; five nested calls in new test code;
      a `Validates:` line citing Req 11.2 on a module that names no race; a test title claiming an
      assertion it did not make; and `CreatureTermSection` extracted, which takes the panel from 188
      lines back under the threshold by removing a pair that was already duplicated before this
      ticket. **One finding was declined**: a guard pinning the corpus's dial wording to the
      registry's. The corpus is entitled to its own words — its fragments cite the cell each number
      came from — and now that the field reads the ruleset's, saying more than the registry is the
      corpus doing its job. What it may not do is *omit* a seeded dial, and that is the case
      `sheetImport.test.ts` gained instead.)
- [x] Verified live in the browser (ask the User first): both fields on the Ducklets ruleset, an edit
      to `race_count` changing the wizard's slot count, and an edit to `race_blend_divisor` moving a
      blended stat on an open sheet.
      (All three, on the imported `docs/imports/ducklets.json` corpus — 25 races, 10 stats. See the
      three criteria above for what each showed. The ruleset was left at its seeded `race_count` 2 /
      `race_blend_divisor` 2 and the throwaway character deleted.)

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
