# TICKET-RACE-05 — Creature types and sizes become rows, not words

- **Area:** Races (configuration)
- **Type:** Refactor (shape) + Feature (editor)
- **Traceability:** Requirements 8.1, 8.2, 8.3, 8.4, 18.1, 21.4, 21.5;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape),
  [D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions),
  [D7](../overview.md#d7--every-feature-ships-its-sheet-data-in-full);
  v4 [systems/04](../../v4.0_sheet_parity/systems/04-races.md),
  [systems/14](../../v4.0_sheet_parity/systems/14-passives-and-reference-tables.md);
  TICKET-REF-01 (stable ids and rename safety).

## User story

As a User, I want the creature types and sizes to be proper rows I can describe, rename and reorder,
so my vocabulary is a table I maintain rather than a bag of words I can only add to and delete from.

## Description

The two creature reference lists are `string[]` edited as removable chips. That is the least
structure a list can have: no description, no order the User controls, no rename — and because a
race stores the **word**, correcting a typo silently orphans every race that used it. This ticket
gives both lists rows with stable ids, points races at those ids, and turns the chip box into the
milestone's third table.

## Current situation (as-is)

- [`Configuration.creatureSizes?: string[]`](../../../src/shared/types/config.ts) and
  `creatureTypes?: string[]` — two flat lists of the User's own words, additive-optional, *absent
  means none*.
- [`Race.type?: string`](../../../src/shared/types/config.ts) and `Race.size?: string` store **the
  word itself**, explicitly *"not a reference by id: the reference lists hold the User's own words,
  so the value is the word."* A value the list does not carry is a
  [validator](../../../src/shared/engine/validator.ts) **finding**, never a refusal.
- [`ReferenceListEditor`](../../../src/client/components/config/races/ReferenceListEditor.tsx) is the
  whole editor: chips with an `×` each, plus an add box. It refuses a blank and an exact duplicate,
  and nothing else. There is **no rename and no reorder** — correcting `humaniod` means deleting it
  and adding the fix, which leaves every race pointing at a word that no longer exists.
- The seeded [`races.json`](../../imports/races.json) carries both lists as words, and the sheet's
  misspellings (`humaniod`, `guargantian`) are recorded deliberately (v4.0 D1 — the sheet wins).

## Desired result (to-be)

- **Each list becomes rows** — `{ id, name, description? }` — with the id stable from creation and
  never reused, exactly as every other entity in the ruleset works (TICKET-REF-01). Order is the
  User's, and a size list is genuinely ordered: `tiny → gargantuan` is an axis.
- **`Race.type` and `Race.size` reference by id**, so renaming a row relabels every race that holds
  it and correcting `humaniod` costs nothing. The validator's *finding* becomes a dangling-id
  finding rather than an unknown-word one, and delete stays guarded the way every referenced entity
  is (TICKET-REF-02).
- **The editor becomes a table** with UI-02's row menu: name, description, reorder, rename in place,
  delete. Both lists share it — they are the same shape and the panel already renders two of them.

## Acceptance criteria

- [ ] `Configuration.creatureSizes` and `creatureTypes` hold rows with stable ids; `Race.type` and
      `Race.size` hold an id. Both stay additive-optional — *absent means none* — so a ruleset that
      names neither is still valid and validates nothing.
- [ ] Renaming a row changes every race's displayed type or size with no other write, and a test
      pins that (the rename-safety property TICKET-REF-01 exists for).
- [ ] Deleting a referenced row is **guarded** through the existing
      [`useGuardedDelete`](../../../src/client/components/config/shared/useGuardedDelete.ts) →
      `BlockedDeleteDialog` path, naming the races that hold it.
- [ ] Reordering persists and drives every place the list is offered — the race form's pickers read
      the ruleset's order, not an alphabetical one.
- [ ] The editor is a table with UI-02's row menu, shared between both lists, and
      `ReferenceListEditor`'s chip layout is **deleted** rather than left beside it.
- [ ] Persistence goes through the store action ([`useRaceManager`](../../../src/client/components/config/races/useRaceManager.ts)
      → `useConfigStore`), never a direct storage call — including reorder, which is a write like any
      other.
- [ ] `SUPPORTED_SCHEMA_VERSION` is bumped **once for the milestone**
      ([D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions)): raise it
      here if [TICKET-SPL-04](./TICKET-SPL-04-spell-resource-costs.md) has not already, and inherit
      it if it has. `RETIRED_FIELDS` names the two `string[]` lists so a stale file says what
      replaced them. **No conversion ships.**
- [ ] The import shape gate ([`importExport.ts`](../../../src/shared/services/importExport.ts))
      accepts the new shape and refuses the old one honestly; `importExport.races.test.ts` covers
      both directions.
- [ ] The fragment is regenerated: [`races.json`](../../imports/races.json) carries both lists as
      rows with the sheet's own spellings preserved, built in
      [`scripts/build-fragments.mjs`](../../../scripts/build-fragments.mjs) — **never by hand-editing
      the JSON** — with `source.ranges` cited, then `yarn run sheet:source` + `yarn run sheet:import`
      rerun and `sheetImport.test.ts` green.
- [ ] Unit tests cover: a rename relabelling a race, a guarded delete, a reorder persisting, an
      absent list, and a race holding an id no row carries (a validator finding, not a crash).
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: renaming `humaniod` and watching the race cards follow
      (ask the User first).

## Notes

- **This is the one ticket in the milestone that changes a rule rather than a rendering.** The
  as-is doc argues the value *should be* the word; the feedback asks for rename in place, and rename
  in place without ids is data loss. Recorded here rather than left as an implementation surprise.
- **The sheet's misspellings survive.** `humaniod` and `guargantian` are the User's vocabulary
  (v4.0 D1) and this ticket does not tidy them — it makes tidying them *possible*, which is a
  different thing.
- **`challengeRate` is not in scope.** It has a four-module ceiling enforced by
  `components/config/races/challengeRate.test.ts`; a table column for it would be a fifth module and
  a deliberate decision of its own.
- Follows MAT-04's column idiom; needs UI-02 for the row menu.
