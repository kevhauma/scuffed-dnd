# TICKET-ROLL-09 — The sheet shows the dice, the table rolls them

- **Area:** Dice and rolls
- **Type:** Refactor (removal) + Feature (presentation)
- **Traceability:** Requirement 15 — **retired by this ticket**; Requirements 13.4, 21.4, 21.5;
  v3 Requirement 41 (its roll clause retires; 41.1–41.5 stand);
  [D2](../overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app-user);
  supersedes [TICKET-ROLL-07](../../v3.0_backend/tickets/TICKET-ROLL-07-server-resolved-rolls.md);
  v4 [systems/07](../../v4.0_sheet_parity/systems/07-combat-rolls.md).

## User story

As a Player, I want my sheet to tell me which dice to pick up and how many, so I roll my own dice on
the table like everyone else and the app stops pretending to be a dice cup.

## Description

*"Don't have the ability to roll in game, that's a physical action."* The app resolves rolls — on the
server, with a history, an animated breakdown and a simulator underneath. All of it goes. What stays
is the thing that was actually hard: **deriving the pool from the character**, so `Melee 1D20 + 1D12
+ 1D6 + 1` still re-derives when a stat moves. The sheet shows those dice with an icon and a count,
and stops there.

## Current situation (as-is)

**The sheet's surface**

- [`RollsSection`](../../../src/client/components/play/sheet/RollsSection.tsx) draws a
  `Roll {notation}` button per roll definition, disabled when the pool fails to evaluate, plus the
  last result via [`RollBreakdown`](../../../src/client/components/play/rolls/RollBreakdown.tsx),
  keyed on the result's timestamp *"so a repeat roll replays the settle animation"*.
- It already has the shape this ticket wants, as its DM branch: TICKET-DM-05 removed the button for a
  DM and rendered the notation as text instead, because *"a live-looking roll button on a DM's view is
  the most misleading control on the page"*. **That branch becomes the only branch.**
- [`useRoller`](../../../src/client/components/play/rolls/useRoller.ts) holds the request, results
  and errors; [`RollHistoryPanel`](../../../src/client/components/play/rolls/RollHistoryPanel.tsx)
  lists the session's rolls.

**The resolution path**

- Server: [`routes/rolls/rollDice.ts`](../../../src/server/routes/rolls/rollDice.ts),
  [`listRolls.ts`](../../../src/server/routes/rolls/listRolls.ts),
  [`rollPayloads.ts`](../../../src/server/routes/rolls/rollPayloads.ts) and their barrel, wired in
  [`apiRouter.ts`](../../../src/server/http/apiRouter.ts). `rollDice` is behind
  `requireCharacterPlayer` and is named in
  [`routeGuards.test.ts`](../../../src/server/routes/routeGuards.test.ts)'s corpus.
- Events: `ROLL_EVENT` in [`types/api.ts`](../../../src/shared/types/api.ts), appended through
  `recordEvent`, and answered in [`liveEvents.ts:231`](../../../src/client/services/liveEvents.ts)
  with *"a roll stores nothing"* → `elsewhere`.
- Engine: [`diceSimulator.ts`](../../../src/shared/engine/dice/diceSimulator.ts) rolls the dice;
  `RollOutcome` in [`types/formula.ts`](../../../src/shared/types/formula.ts) is its result.

**What must survive, and is the reason this ticket is not simply a delete**

- [`rollDefinition.ts`](../../../src/shared/engine/dice/rollDefinition.ts) and
  [`diceLadder.ts`](../../../src/shared/engine/dice/diceLadder.ts) — the ladder that turns an input
  number into a pool of dice, including TICKET-ROLL-08's fractional remainder.
- [`rollCalculator.ts`](../../../src/shared/engine/calculators/rollCalculator.ts) — the character's
  input value and its notation.
- The whole `/config/rolls` section: roll definitions and dice ladders are still ruleset data.
- CLAUDE.md's line *"Dice are rolled on the server"* and v3
  [D5](../../v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative),
  which state a rule this ticket removes the subject of.

## Desired result (to-be)

- **A roll row shows its dice, not a button**: the derived pool as a die icon plus a count per die
  size — `2 ⚄ d20 · 1 d12 · 1 d6 · +1` in whatever form reads best — with the same `ErrorChip` when
  the pool cannot be derived. Every reader sees the same row; there is no longer a Player branch and
  a DM branch, because nobody rolls in the app.
- **The resolution path is deleted**, not disabled: the route, the payload, the `ROLL_EVENT` kind,
  the history panel, `useRoller`, `RollBreakdown`, `RollOutcome` and `diceSimulator` all go, along
  with their tests. Dead code introduced by a change is deleted in the same change.
- **The documents that mandated server rolls are amended in the same commit** — Requirement 15
  marked retired the way Requirement 9 is, v3 Req 41's roll clause struck, and CLAUDE.md's
  *"Dice are rolled on the server"* rewritten to say what is true instead.

## Acceptance criteria

- [ ] Every roll row on the sheet shows the derived pool as dice and counts; no roll button exists
      for any reader, and `RollsSection`'s `onRoll` / `canRoll` props are gone.
- [ ] The die icon is decided deliberately: **it is not a `GlyphName`** — that list is persisted
      inside `EquipmentSlotPlacement`, so adding `d20` to it would put a decoration into stored data.
      The ticket records where the icon lives and why.
- [ ] A roll whose pool cannot be derived still chips with its reason (`ErrorChip`), exactly as today.
- [ ] `POST` roll and roll-listing routes are removed from `apiRouter.ts`; `routes/rolls/` is deleted
      along with `rolls.test.ts`, and `routeGuards.test.ts` still passes with its corpus one module
      smaller.
- [ ] `ROLL_EVENT` is removed from `types/api.ts`, from `recordEvent`'s writers, and from
      `liveEvents.ts`'s answer table — **and `eventFanOut.test.ts`'s derived writer count still
      holds**, since it is derived from a list that names every non-sheet writer.
- [ ] Stored roll Events are addressed explicitly: the ticket says whether existing rows are left in
      place as history or removed, and if the `event` table's shape changes it lands a **migration
      with a test that applies it to the previous schema** (CLAUDE.md; migrations are forward-only).
- [ ] `diceSimulator.ts`, `RollOutcome`, `useRoller`, `RollBreakdown` and `RollHistoryPanel` are
      deleted with their tests; `fallow dead-code` reports nothing new.
- [ ] **The ladder survives intact**: `diceLadder`, `rollDefinition` and `rollCalculator` are
      untouched, `/config/rolls` still edits definitions and ladders, and TICKET-ROLL-08's fractional
      remainder still has its tests.
- [ ] Requirement 15 is marked **RETIRED (TICKET-ROLL-09, 2026-09-02)** in
      [requirements.md](../../v1.0_foundation/requirements.md), in Requirement 9's format; v3 Req 41's
      roll clause and its user story are amended; CLAUDE.md's *"Dice are rolled on the server"* is
      rewritten. No criterion is left standing that the app deliberately fails.
- [ ] The three-root boundary and the `verifier` baselines hold: `yarn run check` clean,
      `npx tsc --noEmit` at exactly its 2 documented errors, and the test count's drop is **stated
      and accounted for** in [TEST_STATUS.md](../../../TEST_STATUS.md) rather than silently absorbed.
- [ ] Unit tests cover: a roll row rendering its pool as dice, a roll row whose pool fails, and a
      sheet rendering identically for a Player and a DM.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: the sheet's Rolls section for both a Player and a DM at a table
      (ask the User first).

## Notes

- **This is the milestone's only ticket that touches `src/server/`**, and it touches it by deleting.
  Nothing new crosses the boundary.
- **The reason server rolls existed was trust**, and it was a good reason: a client-rolled die is a
  die the table cannot verify. It evaporates when the die is plastic and everyone can see it. Record
  that in the amended CLAUDE.md line rather than deleting the sentence without explanation — the next
  reader will otherwise re-derive the old argument.
- **A roll log is not obviously worthless**, and if the User wants *"Alice rolled Melee"* announced
  at the table without a result, that is a different feature and a different ticket. This ticket
  removes the resolver; it does not design a replacement.
- The dice ladder is the surviving crown jewel here — TICKET-ROLL-03/04/08 built it and every one of
  those tests should still be green when this lands.
