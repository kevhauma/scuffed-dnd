# TICKET-SPL-04 — A spell names what it costs

- **Area:** Spells and casting
- **Type:** Refactor (shape) + Feature (casting)
- **Traceability:** v3 Requirements 41.1, 41.2, 41.6, 41.7; Requirement 14.4 (resource pools);
  [D3](../overview.md#d3--a-spell-carries-its-own-costs-user),
  [D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions),
  [D7](../overview.md#d7--every-feature-ships-its-sheet-data-in-full);
  v4 [systems/13](../../v4.0_sheet_parity/systems/13-spells.md);
  supersedes the 2026-08-31 ruling *"the Player names it at cast time"*.

## User story

As a User, I want to say on the spell which resources casting it spends, so a Player casting
Fireball is not asked every time which pool it comes out of.

## Description

`Spell` carries a bare `manaCost: number` and no idea which pool that number leaves. TICKET-SPL-02
resolved that by asking the Player at cast time, because the sheet names no pool and no stat is
spelled *Mana*. The User's answer is that it was always a ruleset field. A spell gains a list of
`{resourceStatId, amount}` costs; casting spends all of them and stops asking.

## Current situation (as-is)

- [`Spell.manaCost?: number`](../../../src/shared/types/config.ts) — optional, because
  `mighty fortress` has its mana and range columns swapped in the workbook and its cost cell reads
  `1 Mile`. *Never invent a number to fill a required field*, so the cost is absent there and the
  anomaly lives in the fragment's `notes`.
- [`castSpell` in `playerActions.ts`](../../../src/shared/services/playerActions.ts) takes the pool's
  `statId` **from the request**, with the JSDoc explaining why: *"Matching one by its spelling would
  be the engine hard-coding a word, so the choice is the request's (User ruling, 2026-08-31)."* It
  has four refusals, one of which is *this ruleset does not price the spell*, and an unaffordable
  cast is refused **with the shortfall named** rather than clamped (deliberately unlike
  `setResourceValue`, Req 14.4).
- [`SpellbookPanel`](../../../src/client/components/play/spells/SpellbookPanel.tsx) renders the
  consequence: a *Cast from* pool selector above the book, present only when more than one pool
  exists, with a long JSDoc justifying why it sits on the panel rather than on each row.
- [`castSpell.ts`](../../../src/server/routes/play/castSpell.ts) and the payload validator carry
  `statId` through; [`SpellFormDialog`](../../../src/client/components/config/spells/SpellFormDialog.tsx)
  edits `manaCost` as a lone number.
- [`spells.json`](../../imports/spells.json) holds 418 rows with costs running 60–360 and no pool
  named anywhere.

## Desired result (to-be)

- **`Spell.costs?: SpellCost[]`**, each `{ resourceStatId, amount }`, replacing `manaCost`. Absent
  still means *the ruleset does not price this spell*, which keeps `mighty fortress` representable.
  A cost's `resourceStatId` points at a stat that is a resource pool, validated by
  [`validator.ts`](../../../src/shared/engine/validator.ts) as a finding, and guarded on delete like
  every other reference.
- **Casting spends every cost, or none.** All rows are checked before any is spent; a shortfall on
  any one refuses the whole cast and **names which pool and by how much** — SPL-02's refusal
  sentence, extended rather than replaced. The `statId` leaves the request.
- **The cast-time pool selector is deleted**, and the Spellbook row instead *states* what the spell
  costs and out of what.

## Acceptance criteria

- [ ] `Spell.costs` exists as a list of `{resourceStatId, amount}`; `manaCost` is gone from the type,
      the form dialog, the card, the store actions and the import gate.
- [ ] The spell form edits costs as rows — add, remove, pick the pool, set the amount — using
      [TICKET-UI-03](./TICKET-UI-03-searchable-dropdowns.md)'s picker for the pool.
- [ ] `castSpell` reads the costs off the spell, checks **all** of them before spending **any**, and
      spends atomically; a partial spend is impossible and a test proves it with a two-cost spell
      whose second pool is short.
- [ ] The refusal names the pool and the shortfall, extending SPL-02's sentence; an unpriced spell
      (no `costs`) still refuses with its own reason rather than casting free.
- [ ] `statId` is removed from the cast request payload and its validator; the server derives
      everything it spends from the Snapshot's ruleset (v3 Req 45 — the server trusts no derived
      value in a request body).
- [ ] `SpellbookPanel`'s *Cast from* selector and its `pools` plumbing are **deleted**, not hidden;
      `fallow dead-code` is clean on what they leave behind. `SpellbookRow` states the cost instead.
- [ ] Persistence goes through the store action; nothing about the cast bypasses `characterSync`.
- [ ] `SUPPORTED_SCHEMA_VERSION` is bumped **once for the milestone**
      ([D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions)): raise it
      here if [TICKET-RACE-05](./TICKET-RACE-05-structured-creature-lists.md) has not already, else
      inherit it. `RETIRED_FIELDS` names `manaCost` and says `costs` replaced it. **No conversion.**
- [ ] The fragment is regenerated: [`spells.json`](../../imports/spells.json) carries each priced
      spell's cost pointed at the ruleset's Mana pool, built in
      [`scripts/build-fragments.mjs`](../../../scripts/build-fragments.mjs) — **never by hand-editing
      the JSON** — with `source.ranges` cited and `mighty fortress`'s swapped columns still recorded
      in `notes` rather than repaired (v4.0 D1: the sheet wins). `yarn run sheet:source` +
      `yarn run sheet:import` rerun, `sheetImport.test.ts` green.
- [ ] Unit tests cover: a one-cost cast, a two-cost cast, a two-cost cast refused on the second pool
      with nothing spent, an unpriced spell, a cost pointing at a stat that is not a pool, and the
      import gate on both shapes.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: casting from the Spellbook with no pool prompt (ask the User
      first).

## Notes

- **This overturns a decision on record**, and both halves of the reasoning should move with it:
  SPL-02 chose the request because *the engine must not hard-code the word "Mana"*. That reason
  survives — the engine still hard-codes nothing, because the pool is named by the **ruleset**, which
  is where User vocabulary belongs. Update `castSpell`'s JSDoc rather than leaving an argument for a
  design the code no longer has.
- **Several costs per spell is the User's explicit choice**, taken knowing the workbook needs only
  one row. This is a deliberate exception to *no abstraction before its third caller*: the shape is
  the requirement, not a guess about future callers.
- The DM's route to the same outcome — the quick actions — is unchanged; a DM still moves a pool
  directly and does not cast.
- Casting is a **Player** action behind `requireCharacterPlayer`; nothing about the authorization
  moves.
