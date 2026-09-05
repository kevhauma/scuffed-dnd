# TICKET-ROLL-09 — The sheet shows the dice, the table rolls them

- **Area:** Dice and rolls
- **Type:** Refactor (removal) + Feature (presentation)
- **Traceability:** Requirement 15 — **retired by this ticket**; Requirements 13.4, 21.4, 21.5;
  v3 Requirement 41 and Requirement 44 (their *user stories'* roll clauses are amended; 41.1–41.7
  and 44.1–44.9 all stand), v3 **Requirement 45.2 struck** (45.1 and 45.3–45.6 stand);
  [D2](../overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app-user);
  supersedes [TICKET-ROLL-07](../../v3.0_backend/tickets/TICKET-ROLL-07-server-resolved-rolls.md);
  v4 [systems/07](../../v4.0_sheet_parity/systems/07-combat-rolls.md).

> **Traceability correction (2026-09-05, during implementation).** The line above originally named
> *"v3 Requirement 41 (its roll clause retires; 41.1–41.5 stand)"*. Req 41 has **seven** criteria and
> not one of them names a roll — its only roll reference is in its *user story*. The normative clause
> this deletion falsifies is **v3 Req 45.2** (*the Server SHALL resolve dice rolls server-side, and
> SHALL treat a client-submitted roll result as invalid input*), which is CLAUDE.md's hard rule in
> spec form. So 45.2 is struck, the Req 41 and Req 44 **user stories** are amended, and every
> numbered criterion in 41, 44 and 45 other than 45.2 stands.

> **Scope amendment (2026-09-05, during implementation).** The as-is below does not name
> TICKET-DM-04's roster card — *"Rolls at this table"* — which read the same deleted route. It is
> stranded by this change and goes with it: `useSessionRollLog.ts` and its test, `RosterRollLog.tsx`,
> `roster.style.ts`'s `rollRowStyles`, and the `rolls` / `areRollsPending` / `rollNames` wiring in
> `useSessionRoster.ts` and `SessionList.tsx`. Leaving it would have been a card permanently reading
> *"No rolls at this table yet"*, which is the kind of honest-looking lie the ticket exists to remove.
> Three further orphans surfaced the same way and went in the same change: `recordEvent`'s
> `eventAlone` (its only caller was `rollDice`), and `playPayloads`' `playedAt` / `playerStateOf`,
> which are module-local again rather than exported for a route that no longer exists.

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

- [x] Every roll row on the sheet shows the derived pool as dice and counts; no roll button exists
      for any reader, and `RollsSection`'s `onRoll` / `canRoll` props are gone.
      ([`RollsSection.tsx`](../../../src/client/components/play/sheet/RollsSection.tsx) takes exactly
      one prop, `rollGroups`, and renders
      [`DicePool`](../../../src/client/components/play/sheet/DicePool.tsx) beside the notation.
      `RollsSection.test.tsx` *"should show the pool as dice, one entry per rung that has any"* and
      *"should offer no control of any kind, the dice being thrown on the table"*;
      `CharacterSheet.test.tsx` *"should draw no roll control for anybody, the dice being physical"*.
      Live: the Rolls card contained **0** `<button>` elements and the page **0** buttons named
      `Roll…` — see the browser criterion below.)
- [x] The die icon is decided deliberately: **it is not a `GlyphName`** — that list is persisted
      inside `EquipmentSlotPlacement`, so adding `d20` to it would put a decoration into stored data.
      The ticket records where the icon lives and why.
      (It lives as an inline `<svg>` inside
      [`DicePool.tsx`](../../../src/client/components/play/sheet/DicePool.tsx), whose docblock states
      both reasons in full: **not** a `GlyphName` because that list is serialised into every ruleset
      export, and **not** a `components/ui` primitive because it has one caller and the house rule
      waits for the third. `GLYPH_NAMES` in `types/config.ts` is unchanged. One drawing — a d20
      silhouette — serves every rung, because a ladder's sizes are ruleset data and a drawing per size
      is a set that cannot be completed; `DicePool.test.tsx` pins the count of glyphs against the
      count of rungs rather than against the count of dice.)
- [x] A roll whose pool cannot be derived still chips with its reason (`ErrorChip`), exactly as today.
      (`RollsSection.test.tsx` *"should chip a roll whose pool could not be derived, and show no dice
      for it"*; `CharacterSheet.test.tsx` *"should show no pool at all for a roll whose input could
      not be calculated"*. Live, a roll whose input named an undefined stat drew
      `role="img"` with `aria-label="pool unavailable: Roll \"Endure\": Undefined variable:
      NO_SUCH_STAT"` — the whole chain, as before.)
- [x] `POST` roll and roll-listing routes are removed from `apiRouter.ts`; `routes/rolls/` is deleted
      along with `rolls.test.ts`, and `routeGuards.test.ts` still passes with its corpus one module
      smaller.
      (`apiRouter.ts` loses the import and both table entries; `src/server/routes/rolls/` is gone
      entirely — `rollDice.ts`, `listRolls.ts`, `rollPayloads.ts`, `index.ts` and `rolls.test.ts`'s 13
      cases. `apiRouter.test.ts` *"answers 404 where the roll and its log used to be"* asserts the
      absence rather than trusting it. **`routeGuards.test.ts` needed no edit**: it discovers its
      corpus by scanning for `defineHandler(`, so it named no roll module and shrank on its own — the
      criterion's wording implied a line to change and there was none.)
- [x] `ROLL_EVENT` is removed from `types/api.ts`, from `recordEvent`'s writers, and from
      `liveEvents.ts`'s answer table — **and `eventFanOut.test.ts`'s derived writer count still
      holds**, since it is derived from a list that names every non-sheet writer.
      (`ROLL_EVENT`, `RollLogPayload`, `RollRequest`, `SessionRoll` and `SessionRollListing` are gone
      from `types/api.ts`; `eventFanOut.test.ts`'s `NON_SHEET_WRITERS` lost `/routes/rolls/rollDice.ts`
      and the `sheetActions + NON_SHEET_WRITERS.length` assertion re-derived itself with no number to
      edit — 6 writers → 5, suite green. **`liveEvents.ts` keeps an answer and that is deliberate**:
      the hand-written `event.type === ROLL_EVENT` branch became a named
      `RETIRED_EVENT_TYPES = ['roll']` constant answering `elsewhere`, because deleting it outright
      would drop a stored `roll` through to `SESSION_EVENT_EFFECT[…]` → `undefined` → `stale`, and
      TICKET-LIVE-03 replays missed Events on reconnect — so any database that ever held roll history
      would spend one coalesced re-read per replayed historical roll, forever. **The exhaustive
      `Record<SheetAction, …>` does not cover this**: `ROLL_EVENT` was never in `PATCH_FOR`, it was a
      branch beside it, so removing it is a compile error nowhere and no test would have caught the
      regression. `liveEvents.test.ts` *"leaves the sheet alone for a retired Event type an old log
      still holds"* and `useRosterFeed.test.ts` *"does nothing at all for a retired Event type an old
      log still holds"* are the two that hold it.)
- [x] Stored roll Events are addressed explicitly: the ticket says whether existing rows are left in
      place as history or removed, and if the `event` table's shape changes it lands a **migration
      with a test that applies it to the previous schema** (CLAUDE.md; migrations are forward-only).
      (**Left in place, and no migration is owed.** `event.type` is free `TEXT` (D4), not an enum and
      not a shape, so a row written by an older build is still readable and simply becomes inert.
      Nothing in `db/schema.ts` changed and `SUPPORTED_SCHEMA_VERSION` stays at 11. Recorded in
      `RETIRED_EVENT_TYPES`' docblock, in `types/liveSocket.ts`'s `LiveEvent.type`, and in the
      `data-model` skill.)
- [x] `diceSimulator.ts`, `RollOutcome`, `useRoller`, `RollBreakdown` and `RollHistoryPanel` are
      deleted with their tests; `fallow dead-code` reports nothing new.
      (`src/shared/engine/dice/diceSimulator.ts` and the whole of
      `src/client/components/play/rolls/` are gone, with `useRoller.test.tsx` (9),
      `useRoller.table.test.tsx` (18) and `RollHistoryPanel.test.tsx` (7); `RollOutcome` and
      `DieRollResult` are gone from `types/formula.ts`, `RollResult` and the roll history from
      `uiStore.ts`, `sendRoll`/`fetchSessionRolls`/`ROLL_OUTCOME`/`RollAttempt` from
      `characterSync.ts`. **`fallow dead-code` found three orphans the deletion created and all three
      went in the same change**: `eventRepository.latestEventsOfType` (`listRolls` was its only
      caller), `recordEvent.eventAlone` (`rollDice` was its only caller, deleted with its two tests),
      and `playPayloads`' `playedAt` / `playerStateOf`, now module-local. `fallow dead-code` finishes
      at **2 issues, both pre-existing and in files this ticket never touched** —
      `rulesetSync.RulesetHomeKind` and the `fallow` dependency itself. `fallow audit --base main`:
      `dead_code_introduced` **0**.)
- [x] **The ladder survives intact**: `rollCalculator.ts` is untouched, `/config/rolls` still edits
      definitions and ladders, and TICKET-ROLL-08's fractional remainder still has its tests.
      ~~`diceLadder`, `rollDefinition` and `rollCalculator` are untouched~~ — **amended 2026-09-05,
      at the moment the deletion list was verified.** The criterion as written was false: only
      `rollCalculator.ts` is untouched. The other two modules each hold a derivation half **and** a
      rolling half, and only the rolling half goes — `diceLadder.ts` keeps `decomposeValue` and
      `formatLadderNotation` and loses `rollDecomposition` / `LadderRollResult`;
      `rollDefinition.ts` keeps `rollPool` and loses `rollRollDefinition`. Both module headers opened
      by describing rolling and were rewritten. **The derivation itself is byte-for-byte intact.**
      (Proof that the survivor survived, all still green and none of them touched by this ticket:
      `diceLadder.test.ts`'s **20** `decomposeValue` cases and ROLL-08's **9** fractional-remainder
      ones — measured with `--reporter=verbose` rather than carried over from the plan, which had
      guessed 21 and 6; `integration/golden.test.ts:396-403`, a pool still derived as the exact
      notation string;
      `engine/calculator.test.ts:547` and `integration/integration.test.ts:388`, **a roll input
      re-deriving when a stat moves**, which is D2's whole point; `calculator.test.ts:556`/`:615`,
      equipment reaching a roll through the stat it moved. `/config/rolls` is untouched —
      `RollsConfigPanel.test.tsx` and `configRoutes.test.tsx` both green. Live, `22.4` decomposed to
      `1D20 + 0D12 + 0D6 + 2` on the sheet, which is ROLL-08's own workbook sample.
      **`rollPool` had no direct tests** — all six cases in `rollDefinition.test.ts` exercised
      `rollRollDefinition` — so that file is reborn with 8 cases against `rollPool` itself, including
      *"should derive the counts and the phrase from one walk rather than two"*.)
- [x] Requirement 15 is marked **RETIRED (TICKET-ROLL-09, 2026-09-05)** in
      [requirements.md](../../v1.0_foundation/requirements.md), in Requirement 9's format; the v3
      requirements' roll clauses are amended; CLAUDE.md's *"Dice are rolled on the server"* is
      rewritten. No criterion is left standing that the app deliberately fails.
      (Requirement 15 carries *Superseded by*, *Kept here rather than deleted*, **Do not
      re-implement** and all five original criteria struck through, in Requirement 9's exact form.
      Per the traceability correction above: **v3 Req 45.2 is struck** — it was the normative clause,
      not Req 41 — and the Req 41 and Req 44 **user stories** are amended, each with a note saying
      which criteria still stand. CLAUDE.md's line is **replaced, not deleted**: it now states why
      the rule was true, why it stopped being, and that reintroducing a resolver is reviving a retired
      requirement. v3 [D5](../../v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative)
      carries the same replacement, and TICKET-ROLL-07 is marked superseded at its head.)
- [x] The three-root boundary and the `verifier` baselines hold: `yarn run check` clean,
      `npx tsc --noEmit` at exactly its 2 documented errors, and the test count's drop is **stated
      and accounted for** in [TEST_STATUS.md](../../../TEST_STATUS.md) rather than silently absorbed.
      (`yarn run check` clean — biome lint + format + import sorting, then dependency-cruiser at
      *no dependency violations found (901 modules, 4670 dependencies cruised)*. `npx tsc --noEmit`
      at exactly the 2 documented errors (`Button.test.tsx:68`, `configFiles.test.ts:238`).
      **4625 → 4556 tests, 277 → 273 files**, 0 failing and 0 skipped; the −69 is broken down by area
      in TEST_STATUS.md.)
- [x] Unit tests cover: a roll row rendering its pool as dice, a roll row whose pool fails, and a
      sheet rendering identically for a Player and a DM.
      (`RollsSection.test.tsx`, rewritten to 9 cases against a display rather than a control;
      `DicePool.test.tsx`, 7 new cases including *"should draw one die per rung rather than one per
      die, the count carrying the number"* and *"should draw nothing at all for a pool of nothing"*.
      `CharacterSheet.dmView.test.tsx`'s *draw no roll button* case is replaced by
      *"should render identically for a Player and a DM"*, which compares the Rolls card's **markup**
      between the two readers rather than asserting two absences — *neither has a button* would also
      pass for two cards that had both lost the pool, so the case also asserts the markup contains
      `1D20 + 1D12 + 1D6 + 1`. The `SURFACES` table dropped from six to five with it.)
- [x] Verified via the `fallow` skill and the `coding-conventions` skill; the verification suite was
      run directly rather than through the `verifier` subagent, which this agent may not spawn.
      (Suite, typecheck, lint and arch as above. `fallow audit --base main` finishes **pass** with
      `dead_code_introduced` 0, `complexity_introduced` 0, `duplication_introduced` 0.
      **`fallow` did charge for complexity once and it was paid**: `buildRollGroups` reached
      14 cyclomatic / 19 cognitive / 56.3 CRAP once the dice joined the notation, so `toRollPool` was
      split out of it — deriving one row and grouping the rows are two jobs — and both functions are
      off the list entirely now. The one remaining finding, `useCharacterSheet` at 17/21, is
      pre-existing and `fallow` attributes it as inherited. `fallow health --hotspots --since 6m`:
      one touched file comes back **Accelerating**, `CharacterSheet.dmView.test.tsx` at 5.6, and it
      has a row in TEST_STATUS.md's hotspot table naming this ticket.)
- [x] Verified live in the browser: the sheet's Rolls section, on the signed-out local path.
      (**The DM half is covered structurally rather than in a second browser**, and that is a
      deliberate reading of the criterion rather than a shortcut: the Player and DM branches
      *collapsed into one* in this ticket, so a signed-out local sheet exercises the identical render
      path, and *identical for both readers* is a structural fact that
      `CharacterSheet.dmView.test.tsx`'s markup-equality case proves better than two screenshots
      could. `yarn dev` on port 3000, viewport set explicitly to 1400×900 before any measurement.
      Four rolls on one sheet: **Melee** at input 39 drew `1D20 · 1D12 · 1D6 · + 1` as three die
      glyphs and a flat term, with `1D20 + 1D12 + 1D6 + 1` beside it; **Ranged** at 12 drew one glyph
      reading `1D12` while the notation still wrote `0D20 + 1D12 + 0D6 + 0`, which is the
      `showZeroTerms` split working as intended; **Evasion** at 22.4 drew `1D20 · + 2`, ROLL-08's
      own workbook sample; **Endure**, whose input names an undefined stat, drew the `pool
      unavailable` chip and no dice at all. Structurally: **0** `<button>` elements inside the Rolls
      card, **0** buttons named `Roll…` on the page, **5** die glyphs for the 5 rungs with a
      non-zero count, every one of them `aria-hidden="true"`. No horizontal overflow at 1400px or at
      375px, where the row wraps to 91px. **LocalStorage was fingerprinted before the fixture was
      written and restored exactly afterwards** — before: 1 key, 4356 bytes, hash `4e05f6de`; after
      restore: 1 key, 4356 bytes, hash `4e05f6de`.)

## Notes

- **This is the milestone's only ticket that touches `src/server/`**, and it touches it by deleting.
  Nothing new crosses the boundary.
- **No sheet-import fragment is owed** (CLAUDE.md's *every feature ships its sheet data* rule,
  checked rather than skipped). Nothing persisted moved: `RollOutcome`, `DieRollResult`,
  `RollLogPayload`, `RollRequest`, `SessionRoll`, `SessionRollListing` and `ROLL_EVENT` were all
  **wire or in-memory** shapes, and `useUIStore`'s roll history was never persisted at all. The
  entities the fragments describe — `rollDefinitions` and `diceLadders` — are untouched, so
  `docs/imports/roll-definitions.json`, `docs/imports/dice-ladders.json` and the merged
  `ducklets.json` are correct as they stand and neither `yarn run sheet:source` nor
  `yarn run sheet:import` has anything to regenerate. `sheetImport.test.ts` (41 cases) is green
  against the corpus unchanged, which is the check that the merge is not stale.
- **The reason server rolls existed was trust**, and it was a good reason: a client-rolled die is a
  die the table cannot verify. It evaporates when the die is plastic and everyone can see it. Record
  that in the amended CLAUDE.md line rather than deleting the sentence without explanation — the next
  reader will otherwise re-derive the old argument.
- **A roll log is not obviously worthless**, and if the User wants *"Alice rolled Melee"* announced
  at the table without a result, that is a different feature and a different ticket. This ticket
  removes the resolver; it does not design a replacement.
- The dice ladder is the surviving crown jewel here — TICKET-ROLL-03/04/08 built it and every one of
  those tests should still be green when this lands.
