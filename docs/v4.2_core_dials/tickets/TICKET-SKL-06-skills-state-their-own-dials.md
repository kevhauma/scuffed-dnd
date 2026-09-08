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

## Implementation notes (2026-09-08)

**How an unstated dial gets created, and why it is a new store action.** `addConstant` refuses a core
dial's name outright (TICKET-CORE-02) and `deleteConstant` is the guarded path a core dial never
reaches, so neither existing action can state or un-state a focus dial. The store gained one action
instead — **`setCoreDialValue(dial, value | null)`** — which patches the stated entry, creates it from
the registry when the ruleset has never stated it, or drops it when the value is `null`. It holds no
rule of its own about which of those is allowed: it builds the ruleset the edit would leave behind and
asks `coreDialRefusals`, the same Kernel predicate the server asks about a `PUT`. `useCoreDial` now
writes through it alone and no longer calls `updateConstant`.

**TICKET-CORE-02's protection is amended, and the amendment is this ticket's.** `coreDialRefusals`
refused the *removal* of any stated dial, focus dials included — its test said so in as many words —
which would have meant a User who once typed a focus weight could never turn focus off again. A dial
read through `optionalConstant` may now be **deleted**, because absent is the state a fresh ruleset is
in and is a reading its reader can tell from any value; a **rename** of one is still refused, because
that leaves the value in the document under a name nothing reads while the User still believes it is
set. The rule is keyed on `DIAL_READER`, not on the two names. `coreDialProtection.ts`'s header and
both suites were amended rather than left disagreeing with the code.

**Requirement 23 is amended, and the amendment outranks this ticket.** 23.4 read *"WHEN a User
attempts to delete a Core_Dial, THE Application SHALL refuse"*, which could not both be true and let
23.3 mean anything: a dial 23.3 leaves unseeded starts absent, and refusing its removal makes the
absence unreachable once a User has typed a value. 23.4 now binds the **seeded** dials, new **23.4a**
states that an unseeded one may be un-stated and that the entry is *removed* rather than neutralised,
and 23.5's rename refusal is unchanged and still binds all eight. A new **23.12** states that one
action writes a dial, which is what keeps an ordinary Constant edit from being a second way in.

**One consequence of the delete, recorded rather than fixed.** Clearing a focus dial removes the
entry, so the ruleset's *own words* for it go with it — re-stating the dial rebuilds the entry from the
registry, and a corpus that called it *"Focus multiplier — chosen"* reads *"Focus weight (chosen)"*
afterwards. There is nowhere in the app to rename it back, because CORE-02 filtered the core dials off
`/config/constants` and `CoreDialField` edits only the value. That is a gap this ticket found and did
not widen its scope to close; see *Out of scope* below.

## Acceptance criteria

- [x] `/config/skills` shows a titled group holding **Bonus divider** (`bonus_divider`) and a **Focus
      skills** pair (`focus_chosen`, `focus_other`), each with its explanation from CORE-01's registry.
      (`SkillsPanel.tsx`'s `headerExtra` — a *Skill rules* section holding `<CoreDialField dial={BONUS_DIVIDER} />`
      and a *Focus skills* sub-group holding the pair; `SkillsPanel.test.tsx` *"should show the three
      dials with the registry's own words"* asserts all three by their registry `displayName` and the
      registry's sentence beneath the divider. Seen live on the Ducklets corpus at `/config/skills`.)
- [x] The two focus fields are **optional and start empty on a fresh configuration**; a ruleset with
      neither set computes every skill exactly as it does today, and the panel says so rather than
      showing two blanks with no explanation.
      (`SkillsPanel.test.tsx` *"should leave both focus boxes empty on a fresh configuration"* renders
      against a real `createFreshConfiguration()`; the sentence is `FOCUS_GUIDANCE` and the case above
      asserts it. Live: with both cleared, every sheet slot read `× 1` and the `focus ×` breakdown row
      disappeared — Alchemy went back to level 4 = `ceil(3.5)`, the pre-focus number.)
- [x] **Clearing a focus field deletes the constant**, and a test asserts `optionalConstant` then reads
      `undefined` — not `0`, and not a constant with an unusable value.
      (`CoreDialField.test.tsx` *"should delete the constant when an optional dial is cleared, not write
      a zero"* asserts `optionalConstant(...)` is `undefined`; its sibling *"should accept a focus weight
      of zero"* pins the value it must not be confused with. `configStore.test.ts` *"un-states an optional
      dial"* asserts the same at the action.)
- [x] Setting **one** focus dial and not the other behaves as TICKET-SKL-05 defined; whatever that
      behaviour is, this ticket surfaces it in the field's help text rather than inventing a new rule.
      (SKL-05 defines it and `focusSkills.ts`'s header states it: the unstated dial defaults to
      `1 / FOCUS_SLOT_COUNT` and `stated` is true if **either** is set, so focus is on and creation asks
      for picks. `SkillsPanel.tsx`'s `FOCUS_GUIDANCE` says exactly that — *"State either one and focus is
      on … the dial you left empty counts as a neutral share of a slot"* — and reads the slot count from
      `FOCUS_SLOT_COUNT` rather than writing `3`. No new rule.)
- [x] Editing any of the three persists through a **store action**; no component touches
      `localStorage` or a persistence service; values round-trip through export/import.
      (`useCoreDial` calls `useConfigStore.setCoreDialValue` and nothing else; the panel and the field
      import no storage module. `configStore.test.ts`'s *"states a dial the ruleset has never stated"*
      asserts `storage.saveConfiguration` was called and *"writes nothing at all when a dial nothing
      states is cleared"* asserts it was not. Round-trip: `importExport.constants.test.ts` *"carries the
      focus dials both ways — stated, and deliberately not"*.)
- [x] Fields compose `components/ui` primitives; no raw `<input>`; no base component gains a layout
      style (Req 21.4, 21.5, 21.7). Medieval theme tokens only.
      (`CoreDialField` composes `ui/FormField` unchanged from RACE-06; the panel adds only `Text` plus
      its own `section`/`div` layout. Every class in the new JSX is `stone-200`, `mt-6`, `pt-6`,
      `space-y-*`, `grid`, `gap-4` — no raw hex, no stock palette; `yarn run lint` and
      `libraryConventions.test.ts` clean.)
- [x] `bonus_divider`'s usability predicate comes from CORE-01's registry, and an unusable value is
      refused at the field naming the problem.
      (`useCoreDial` runs `isUsableDialValue(dial, parsed)` and words the refusal `${name} must be
      ${dial.requires}`; `SkillsPanel.test.tsx` *"should refuse a bonus divider of zero at the field,
      naming what the reader needs"* asserts the sentence is built from `BONUS_DIVIDER.requires` and that
      the ruleset still holds the seed.)
- [x] Skill levels and bonuses are still computed by `skillCalculator`; nothing is recomputed in the
      panel.
      (`SkillsPanel.tsx` imports `BONUS_DIVIDER`/`FOCUS_*` and `FOCUS_SLOT_COUNT` and no calculator; the
      only arithmetic added anywhere is the tests', which call `calculateSkills` to check the panel moved
      the engine's answer. `SkillsPanel.test.tsx` *"should move every skill bonus when the bonus divider
      changes"* reads that answer through `calculateSkills`.)
- [x] Unit tests cover: the three fields rendering; an edit reaching the store; clearing a focus field
      removing the constant; a fresh configuration leaving both focus fields empty; and a ruleset with
      both empty computing identical skill bonuses to one where the constants are absent entirely.
      (All five, in order: `SkillsPanel.test.tsx` *"show the three dials"*, *"create the constant when a
      focus weight is first typed"*, *"delete the constant … not write a zero"*, *"leave both focus boxes
      empty on a fresh configuration"*, and *"leave the skill computing exactly as before once both focus
      dials are cleared"* — the last comparing `calculateSkills` before the dials were set and after they
      were cleared, and asserting the middle state differs so the case cannot pass by doing nothing.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (verifier: 4753 passing / 0 failing / 0 skipped across 277 files, `+22` on the 4731 baseline;
      `tsc --noEmit` at its documented 2-error baseline; lint 887 files zero diagnostics; `arch` no
      violations. fallow: `audit --base main` **✓ no issues in 21 changed files**, 0 introduced dead
      code, 0 introduced complexity, 0 duplication; three touched files tagged Accelerating are
      recorded in TEST_STATUS.md.
      **The `conventions-reviewer` subagent then ran on the diff and returned seven findings.** It
      confirmed the Kernel amendment itself is sound on every axis asked about — the reasoning, the
      `DIAL_READER` keying, the argued rename asymmetry, and that the server genuinely accepts the
      same removal. Two findings were defects this ticket opened, and both are fixed:
      **1. Un-stating a dial went round TICKET-REF-02's reference guard.** Before this ticket the
      Kernel refused every core-dial removal, so `deleteConstant` and this action agreed by accident;
      making two of the eight removable left one store answering a single act two ways, and a Formula
      spelling `const.focus_chosen` would have been orphaned silently. `unstateDial` now goes down
      `guardedDelete` — the same path — and refuses with the count of formulas that name it.
      Requirement 23.4a and 23.11 say so.
      **2. The removal fired on the keystroke, so an ordinary retype destroyed the entry.**
      `<input type="number">` reports `''` for anything that is not yet a valid float, so backspacing
      `1.5` to retype it — and typing the leading `-` of a negative weight — both arrived as an empty
      box and deleted the constant, taking the ruleset's own words with it. The removal is now
      committed on **blur**: passing through empty is nothing, being left empty is the answer. It is
      the only write this field defers, and it defers because it is the only lossy one.
      The rest: **Requirement 23.8 was false as written** — it claims display name, description, rows
      and generators are fully editable, and CORE-02 took the entries off the panels that edited them
      — so it is split, with **23.8b** stating the gap as unmet rather than leaving the spec claiming
      a surface nothing builds; a server case pinning the *permitted* removal (the three that existed
      were all refusals, and Req 23.11's one-implementation claim is what rots silently without it);
      nine nested calls in new test code; `4a.` rewritten as an indented sub-item, since it was
      rendering as literal text inside item 4; and `setCoreDialValue` split, because the reference
      guard pushed it to 11 cyclomatic and fallow reported it as introduced complexity.)
- [x] Verified live in the browser (ask the User first): the three fields on the 48-skill Ducklets
      corpus, `bonus_divider` moving every skill bonus on an open sheet, and setting then clearing a
      focus dial leaving the sheet's skill numbers where they started.
      (All three, on `http://localhost:3000` against the Ducklets corpus, with a character built through
      the wizard — which offered the **Focus** step, because the corpus states the dials. `bonus_divider`
      5 → 2 moved every bonus (Alchemy 2 → 4, Assassination 1 → 2); clearing both focus dials removed both
      constants from the stored ruleset and every slot read `× 1`; re-stating 1.5 / 0.3 returned the sheet
      to the exact opening snapshot — Alchemy level 8, focus ×2.1, bonus 2. The test character was deleted
      and the corpus restored afterwards.
      **Re-checked after the conventions review**, on the same corpus: emptying *Focus multiplier —
      chosen* and typing `2` back into it left the constant at `2` **with the corpus's own display
      name intact** — before the fix that sequence deleted the entry and re-created it under the
      registry's *Focus weight (chosen)*. Leaving the box empty and blurring it still removes the
      constant, which is the answer the field is for; the label then correctly falls back to the
      registry's, which is Req 23.8b’s stated gap rather than a surprise.)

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
  presentation call for the browser pass. **Answered: its own sub-group**, and the reason is the
  boxes rather than the taste — the pair may be empty and `bonus_divider` may not, so the sentence
  explaining an empty box belongs to the two fields it is true of.

## Out of scope, noticed and not done

- **A core dial's display name and description are now editable nowhere.** CORE-02 filtered the dials
  off `/config/constants` (D3) and `CoreDialField` edits only the value, so the words a ruleset carries
  for a dial can only arrive by import — and clearing a focus dial discards them (see the
  implementation note). Nothing is *broken*: the registry's words are the fallback and every dial reads
  correctly. But *"a dial's display name and description stay the User's to change"* is CORE-02's stated
  boundary, and there is currently no surface honouring it. A ticket that gives `CoreDialField` an
  optional rename affordance — or gives the constants page a read-only core-dial section — would close
  it; it is not this ticket's, because it is true of all six scalar dials rather than of these three.
