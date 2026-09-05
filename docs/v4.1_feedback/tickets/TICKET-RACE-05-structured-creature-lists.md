# TICKET-RACE-05 — Creature types and sizes become rows, not words

- **Area:** Races (configuration)
- **Type:** Refactor (shape) + Feature (editor)
- **Traceability:** Requirements 8.1, 18.5, 21.4, 21.5;
  <!-- 8.2/8.3/8.4 struck at implementation: 8.2 is Main_Skill bonuses, an entity that no longer
       exists (TICKET-STAT-01), and 8.3/8.4 are multi-race blending, which is TICKET-RACE-02/04's
       ground and untouched here. 18.1 is *formula references*; the validator arm this ticket
       rewrites is a dangling **entity** reference, reported through 18.5's report. -->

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

## Implementation notes

> **1. The validator's *a ruleset with no list validates nothing* carve-out is gone** (2026-09-05).
> TICKET-RACE-03 wrote it because a race then held a **word**: against an empty vocabulary a word
> might have been a deliberate one-off rather than a mistake, so reporting every one of them would
> have buried the report. An **id** has no such reading — it can only have come from a row that once
> existed — so a race holding an id against a ruleset that has lost the whole list is precisely the
> case worth reporting. `raceIdentityIssues` now checks a *present* field always, and the severity
> stays `warning` because nothing derives from a type or a size. The three-bullet docblock on that
> function was rewritten rather than edited around, and `data-model`'s race section follows.

> **2. `RETIRED_FIELDS` became shape-aware rather than gaining a second table** (2026-09-05). The
> criterion below says *`RETIRED_FIELDS` names the two `string[]` lists*, which as written would
> refuse every valid file: `retiredFieldErrors` fires on `config[field] !== undefined`, and the new
> shape keeps **the same two keys**. So the table's value gained an optional
> `retiredShape?: (value: unknown) => boolean` — absent means presence is the whole test (the three
> existing entries keep their wording exactly), present means the key survives under a new shape and
> only the old form is refused. A second `RESHAPED_FIELDS` table was rejected as a second place to
> forget one. A **shape** refusal also skips that collection's `ENTITY_SPECS` walk
> (`carriesRetiredShape`), so an old-shape file gets the one sentence naming the replacement rather
> than that sentence buried under one `creatureTypes[0] must be an object` per word.

> **3. *Rename in place* is an Edit dialog, not an `Input` in the cell** (2026-09-05, User ruling).
> The to-be asks for *rename in place*; a text box living in a table cell would contradict the shared
> idiom's rule 6 — *cell text goes through `ui/Text`* — and would make this the only one of four
> configuration tables whose rows are editable where they are drawn. What the feedback is actually
> asking for is that renaming be **possible and safe**, which is the id on the row rather than the
> widget it is typed into.

> **4. `referenceArms.test.ts` deliberately gets no rows for the two new kinds** (2026-09-05). Its
> mechanism is a substring scan of `shared/types/` for the *referring field's name*, and the
> referring fields are `type` and `size` — words `config.ts` contains hundreds of times. A row there
> would report a match from the first character of the file and pass whatever the arm did, which is
> the exact vacuous-green failure that file exists to prevent. The guard is behavioural instead, in
> `dependencies.test.ts`, and the reasoning is written into `referenceArms.test.ts`'s header as a
> fourth section so nobody "fixes" the omission.

## Acceptance criteria

- [x] `Configuration.creatureSizes` and `creatureTypes` hold rows with stable ids; `Race.type` and
      `Race.size` hold an id. Both stay additive-optional — *absent means none* — so a ruleset that
      names neither is still valid and validates nothing.
      (`CreatureTerm` + `CREATURE_LIST` in [`types/config.ts`](../../../src/shared/types/config.ts),
      both `Race` docblocks rewritten; *absent means none* answered once by `creatureTermsOf` in the
      new [`engine/creatureTerms.ts`](../../../src/shared/engine/creatureTerms.ts) — proved by
      `creatureTerms.test.ts` *reads an absent vocabulary as none* and by `importExport.races.test.ts`
      *should round-trip a ruleset that says nothing about creatures*, which asserts neither key
      grows on the way through.)
- [x] Renaming a row changes every race's displayed type or size with no other write, and a test
      pins that (the rename-safety property TICKET-REF-01 exists for).
      (`configStore.test.ts` *should relabel every race holding a term on rename, with no other
      write* — asserts `config.races` deep-equals its pre-rename value **and** that
      `creatureTermName` now answers `humanoid`; `RacesConfigPanel.test.tsx` *should relabel every
      race card on rename, with no write to the race* asserts the same through the DOM. **Mutation
      proof**: making `updateCreatureTerm` also rewrite the races that hold the id fails both, with
      `AssertionError: expected [ Array(1) ] to deeply equal [ Array(1) ]` and `Unable to find an
      element with the text: medium · humanoid`.)
- [x] Deleting a referenced row is **guarded** through the existing
      [`useGuardedDelete`](../../../src/client/components/config/shared/useGuardedDelete.ts) →
      `BlockedDeleteDialog` path, naming the races that hold it.
      (Two `REFERENCE_TARGET_KIND`s and one `creatureTermReferences` walk in
      [`dependencies.ts`](../../../src/shared/engine/dependencies.ts);
      `configStore.deleteCreatureTerm` routes through the existing `guardedDelete`, and
      `useCreatureTerms` takes `attemptDelete` **as a parameter** from `useRaceManager` so the page
      keeps one guard and one dialog. `configStore.test.ts` *should refuse deleting a term a race
      holds, naming the race*; `RacesConfigPanel.test.tsx` asserts the refusal inside
      `role="dialog"`. Live: *Creature Type humaniod cannot be deleted — it is referenced by: Race:
      Dwarf (type)*.)
- [x] Reordering persists and drives every place the list is offered — the race form's pickers read
      the ruleset's order, not an alphabetical one.
      (`reorderCreatureTerms` mirrors `reorderStats`' contract and writes through `autoSave`;
      `configStore.test.ts` *should reorder a vocabulary and persist the new order* and *should leave
      an unnamed term where it was, at the end*; `RacesConfigPanel.test.tsx` *should reorder a
      vocabulary, and offer the picker the ruleset's order* reads `comboboxOptions('Size')` back as
      `['—','tiny','medium','huge']`. **Mutation proof**: dropping `autoSave` from the reorder fails
      **exactly one** test — `expected "spy" to be called at least once`. Live: moving `construct`
      up wrote `['construct','humanoid']` to LocalStorage and the picker offered that order; moving
      it back flipped both to `['humanoid','construct']`, which is not alphabetical.)
- [x] The editor is a table with UI-02's row menu, shared between both lists, and
      `ReferenceListEditor`'s chip layout is **deleted** rather than left beside it.
      (New [`CreatureTermTable.tsx`](../../../src/client/components/config/races/CreatureTermTable.tsx)
      — one component instantiated twice, three literal `ColumnHeader`s, keys on `term.id`, an absent
      description an **empty cell**, no `ui/Highlight` because the page's predicate matches races
      rather than terms, and loose ↑ ↓ before the `ui/Menu` on `StatCard`'s precedent, recorded in
      its header as a stated extension to idiom rule 3. `ReferenceListEditor.tsx` is `git rm`'d and
      off the barrel. See implementation note 3 for the *rename in place* reading. **Mutation
      proof**: drawing `{term.description || '—'}` fails **exactly one** test —
      `AssertionError: expected '—' to be ''`.)
- [x] Persistence goes through the store action ([`useRaceManager`](../../../src/client/components/config/races/useRaceManager.ts)
      → `useConfigStore`), never a direct storage call — including reorder, which is a write like any
      other.
      (Four list-parameterised actions on `useConfigStore` — `addCreatureTerm`, `updateCreatureTerm`,
      `deleteCreatureTerm`, `reorderCreatureTerms` — replacing RACE-03's two setters; `useCreatureTerms`
      calls nothing else, and `yarn run arch` finds no violation.)
- [x] `SUPPORTED_SCHEMA_VERSION` is bumped **once for the milestone**
      ([D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions)): raise it
      here if [TICKET-SPL-04](./TICKET-SPL-04-spell-resource-costs.md) has not already, and inherit
      it if it has. `RETIRED_FIELDS` names the two `string[]` lists so a stale file says what
      replaced them. **No conversion ships.**
      (10 → **11**, v4.1's one bump — raised here because no earlier v4.1 ticket reshaped a document.
      One line in `types/config.ts` plus 58 files that spell the literal, `scripts/build-sheet-import.mjs`
      and `examples/demo-ruleset.json` among them, all through the editor tools. `RETIRED_FIELDS`
      names both keys — see implementation note 2 for why they needed `retiredShape`. No conversion
      code was written, and none was orphaned: `git grep` finds no adapter for the word-list shape.)
- [x] The import shape gate ([`importExport.ts`](../../../src/shared/services/importExport.ts))
      accepts the new shape and refuses the old one honestly; `importExport.races.test.ts` covers
      both directions.
      (Two `ENTITY_SPECS` rows at `presence: 'optional'`; `REFERENCE_LIST_SUBJECTS`,
      `referenceListErrors` and `ReferenceListKey` deleted with their call site, and
      `EveryCollectionIsChecked` re-homed onto `ENTITY_SPECS` — where it is now *stronger*, since
      `UncheckedCollectionKey` is `Exclude<AnyCollectionKey, CollectionKey>` and a future `string[]`
      collection has no table at all. Four new cases: *should refuse the retired word list, naming
      what replaced it* (and only that), *should accept the current shape rather than refusing every
      valid file*, *should accept an empty vocabulary, which is neither shape*, *should keep the
      vocabulary in the order the ruleset holds it*. **Mutation proof**: making `retiredShape` always
      answer false fails **exactly one** test — `expected [ …(2) ] to include 'Field
      \'creatureTypes\' carries a sha…'`.)
- [x] The fragment is regenerated: [`races.json`](../../imports/races.json) carries both lists as
      rows with the sheet's own spellings preserved, built in
      [`scripts/build-fragments.mjs`](../../../scripts/build-fragments.mjs) — **never by hand-editing
      the JSON** — with `source.ranges` cited, then `yarn run sheet:source` + `yarn run sheet:import`
      rerun and `sheetImport.test.ts` green.
      (`buildCreatureVocabularies` mints `{ id, name }` rows under **distinct prefixes** —
      `creature-size-swarm` / `creature-type-swarm`, because the sheet's `swarm` is on both lists and
      the merge's `collisions()` walks every id across every array — with **no `description`**, since
      the Naming tab has none and D7 forbids inventing one. `buildRaces` resolves each cell to an id
      and **throws naming the race** on a word the tab does not list, trimming first. Both commands
      rerun: `races 25, creatureSizes 7, creatureTypes 17`; `humaniod`, `guargantian` and `Ooze`
      stand as written. `npx vitest run src/shared/services/sheetImport.test.ts` green.)
- [x] Unit tests cover: a rename relabelling a race, a guarded delete, a reorder persisting, an
      absent list, and a race holding an id no row carries (a validator finding, not a crash).
      (All five, plus the new `creatureTerms.test.ts`. The dangling-id case is
      `validator.test.ts` *should warn when a race names a creature type the vocabulary has lost* —
      `Race "Ducklets" references non-existent creature type: type-ooze` — that suite's fixture race
      is *Ducklets*, and the `Dwarf` in the browser evidence below is the live run's — severity `warning`,
      `isValid` still `true`. **Mutation proof**: emptying the `creature-type` arm fails three cases,
      all of them that arm's own guard at three layers — store, engine and panel.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent, per the ticket procedure — `npx vitest run`
      **4588 / 4588**, 0 failing, 0 skipped; `npx tsc --noEmit` at the documented 2-error baseline
      exactly; `yarn run lint` clean; `yarn run check` clean. `fallow audit --base main`: *no issues
      in 88 changed files*, 0 dead code introduced, 0 duplication, and all 14 complexity findings
      inherited — `buildRaces` measured 6/8/33 on `main` by `git stash` and 6/8/35 after, so it grew
      two lines and no threshold. No touched file is newly Accelerating. The **conventions skill was
      read against the diff at the end**, which caught the ticket's own violations of *test code is
      in scope for the no-nested-calls rule*: fourteen new assertion and arrangement sites across the
      five suites were bound to intermediates, with no test lost.)
- [x] Verified live in the browser: renaming `humaniod` and watching the race cards follow
      (ask the User first).
      (Asked and approved. `resize_window` to 1440×900 first. **LocalStorage held zero keys** at the
      start — a fresh preview profile with nothing of the User's in it — reported before writing;
      both app keys were removed afterwards and re-read as `[]` after a reload. Built a stat, two
      creature types and a Dwarf holding `humaniod` through the real UI: the stored race carried the
      **id** `04700f62-…` and `construct` carried no `description` key at all. Renaming `humaniod` →
      `humanoid` relabelled the Dwarf card and left the race's stored `type` byte-identical. The
      guarded delete refused, naming *Race: Dwarf (type)*; forcing it left the card showing **no**
      identity line and the dashboard reporting *Race "Dwarf" references non-existent creature type:
      04700f62-…*. No console errors.)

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
