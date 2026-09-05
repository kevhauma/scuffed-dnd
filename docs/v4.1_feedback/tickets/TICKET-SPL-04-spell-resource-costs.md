# TICKET-SPL-04 — A spell names what it costs

- **Area:** Spells and casting
- **Type:** Refactor (shape) + Feature (casting)
- **Traceability:** v3 Requirements 41.2, 41.6, 41.7, 45.1; Requirements 14.2, 14.3, 14.5 (resource
  pools) — 14.4 is named only as the **contrast** this is an exception to (a cast refuses where
  `set-resource` stays open at the bottom); ~~v1.0 Requirement 20.2 and~~ v3 Req 49.2 (no hard-coded
  stat name), which is what deleting the word *mana* from `SpellbookRow` pays — **20.2 struck at
  review**, since it says the app ships no *predefined Stats*, which is about the ruleset's contents
  rather than about display text;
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

> **Implementation note, 2026-09-05 — three divergences, recorded where they were taken.**
>
> 1. **`RETIRED_FIELDS` is the wrong table for `manaCost`**, so the retirement went on
>    `ENTITY_SPECS.spells.retired` instead. `RETIRED_FIELDS` holds the **configuration root's** keys;
>    `manaCost` is a field on a *spell*, and the per-entity table is where a retirement sits beside
>    the fields that replaced it — the `items.materialId` precedent. The criterion below is amended
>    to say so.
> 2. **`spellCosts.ts`'s three callers are `useSpellbook`, `useSpellManager` and `spendSpellCost`**,
>    not the two components the plan named. `SpellbookRow` and `SpellCard` are handed the resolved
>    **label**, because `SpellbookRow`'s own docblock already states the rule (*a component that
>    reached for the engine would be a second place deciding what a spell does*) and neither
>    component holds a ruleset. The module still has three callers and still earns its place.
> 3. **`before`/`after` on an accepted cast are now joined strings** (`'30, 4'` → `'20, 1'`) rather
>    than the numbers SPL-02 returned, which is D-c in the approved plan. `ActionValue` already
>    allows a string and `chooseFocusSkills` is the precedent; a cast can move several pools and an
>    Event has one value slot.
>
> **Note 4, added at review — the only one of the four that changes behaviour**, and it was recorded
> in three places but not in this list. **A spend is no longer clamped.** The old body ended in
> `adjustResourceValue` → `setResourceValue`, whose `Math.min(value, max)` meant casting a 10-cost
> spell against a pool standing at 80 under a *fallen* maximum of 30 wrote **30**. The new body checks
> every cost and then writes once, so it writes **70**. That is deliberate and agrees with v3 Req
> 41.2's **second** clause — *leave a stored current above a fallen maximum in place rather than
> rewriting it* — and with RES-03's rule that the Player's own write is what resolves an over-max
> state. `playerActions.test.ts` pins it.
>
> **The review found the other half of that coin, which was a real defect:** with no clamp, a
> **negative** `amount` made a cast *raise* a pool, past its maximum, silently — nothing downstream
> capped it any more, which falsified this ticket's own Requirement 14.3 citation. A price is not a
> signed adjustment, so a negative row is now refused by `spellCostShapeErrors` on import, dropped by
> `sparseSpellCosts` on save, and warned about by `spellCostIssues` for a document that predates both.

- [x] `Spell.costs` exists as a list of `{resourceStatId, amount}`; `manaCost` is gone from the type,
      the form dialog, the card, the store actions and the import gate.
      (`src/shared/types/config.ts` — `SpellCost` + `Spell.costs?`; `grep -r manaCost src/ scripts/
      docs/imports/` returns nothing but the retirement message. `spellCosts.test.ts` covers the
      absent/empty/populated readings.)
- [x] The spell form edits costs as rows — add, remove, pick the pool, set the amount — using
      [TICKET-UI-03](./TICKET-UI-03-searchable-dropdowns.md)'s picker for the pool.
      (`SpellFormDialog.tsx` is `ValueRowsField`'s **fifth** caller, whose target picker is a
      `Combobox` behind `Controller`; `useSpellManager.poolOptions` narrows to `isResource` stats.
      Tests: *should offer only the ruleset's resource stats as pools a cast can spend*, *should edit
      a spell through the store*, *should keep a cost the User deliberately prices at nothing* in
      `SpellsConfigPanel.test.tsx`. Live: the Mind Flay dialog drew `Pool for cost row 1` = *Mana
      (MANA)* / `Amount for row 1` = 5 and `row 2` = *Stamina (STA)* / 4, with no *Mana cost* box.)
- [x] `castSpell` reads the costs off the spell, checks **all** of them before spending **any**, and
      spends atomically; a partial spend is impossible and a test proves it with a two-cost spell
      whose second pool is short.
      (`spendSpellCost` in `playerActions.ts`: `spendsFor` → `shortfalls` → one spread. Test *spends
      nothing at all when the second pool is short*; mutating `shortfalls` to read only the first row
      fails it. That test's comment records honestly what it does **not** prove — a refusal returns
      no character at all, so the union is what makes a partial spend unrepresentable.)
- [x] The refusal names the pool and the shortfall, extending SPL-02's sentence; an unpriced spell
      (no `costs`) still refuses with its own reason rather than casting free.
      (SPL-02's one-pool sentence is unchanged character for character — *"Meteor Storm costs 100 and
      Health is at 30 — 70 short. Nothing was spent."*; the several-pool form joins clauses, proven by
      *names every pool that falls short, not just the first*. Unpriced: *refuses a spell the ruleset
      does not price…*, and `costs: []` reads the same way.)
- [x] `statId` is removed from the cast request payload and its validator; the server derives
      everything it spends from the Snapshot's ruleset (v3 Req 45 — the server trusts no derived
      value in a request body).
      (`CastSpellRequest` **deleted** from `types/api.ts`; cast is `SpellRequest`'s third caller.
      `castSpell.ts` drops the second `idFrom`. Tests: *casts, taking the cost off the pool the
      **spell** names…* and *refuses a body with no spell named before the Kernel is asked* in
      `play.test.ts`.)
- [x] `SpellbookPanel`'s *Cast from* selector and its `pools` plumbing are **deleted**, not hidden;
      `fallow dead-code` is clean on what they leave behind. `SpellbookRow` states the cost instead.
      (Deleted from `useSpellbook.ts`: `CastingPool`, `castingPools`, `choosePool`, the `poolId`
      state, `bindActs`' `pool` parameter and the three returns; from `SpellbookPanel.tsx`: the
      `Combobox`, both pool sentences, `useId`, `canAct` and two imports; from `SpellbookRow.tsx`:
      `canCast` **and the hard-coded English word "mana"**. `fallow dead-code` reports 0 unused
      exports / files and one pre-existing `unused-type` in `rulesetSync.ts`. Test: *asks nothing
      about which pool, whatever the ruleset holds*.)
- [x] Persistence goes through the store action; nothing about the cast bypasses `characterSync`.
      (`characterStore.castSpell(characterId, spellId, config)` still routes `toTable` → the route,
      else `applyLocally`; no component or engine module touches storage. `SpellbookPanel` renders,
      `useSpellbook` binds, the store persists — unchanged shape, one parameter fewer.)
- [x] `SUPPORTED_SCHEMA_VERSION` is bumped **once for the milestone**
      ([D6](../overview.md#d6--the-clean-break-continues-one-version-bump-no-conversions)):
      **inherited at 11**, raised by [TICKET-RACE-05](./TICKET-RACE-05-structured-creature-lists.md)
      and not raised again. ~~`RETIRED_FIELDS` names `manaCost`~~ → **`ENTITY_SPECS.spells.retired`**
      names it and says `costs` replaced it (note 1 above). **No conversion.**
      (`importExport.ts`; test *should refuse a file still carrying the retired manaCost, naming what
      replaced it*.)
- [x] The fragment is regenerated: [`spells.json`](../../imports/spells.json) carries each priced
      spell's cost pointed at the ruleset's Mana pool, built in
      [`scripts/build-fragments.mjs`](../../../scripts/build-fragments.mjs) — **never by hand-editing
      the JSON** — with `source.ranges` cited and `mighty fortress`'s swapped columns still recorded
      in `notes` rather than repaired (v4.0 D1: the sheet wins). `yarn run sheet:source` +
      `yarn run sheet:import` rerun, `sheetImport.test.ts` green.
      (`buildSpells` writes `costs: [{ resourceStatId: STAT_IDS.Mana, amount }]`; `mighty fortress`
      gains **no `costs` key at all** — unpriced, not zero-cost — and its note is reworded rather than
      repaired. Two new notes say the sheet supplies the *amount* and has no column for the *pool*,
      and that costs are keyed by stat **id** so `stats.json` must load alongside. `TICKET-SPL-04`
      added to `tickets`. Both commands rerun; `npx vitest run src/shared/services/sheetImport.test.ts`
      → 41 passed, corpus still 0 errors / 6 warnings.)
- [x] Unit tests cover: a one-cost cast, a two-cost cast, a two-cost cast refused on the second pool
      with nothing spent, an unpriced spell, a cost pointing at a stat that is not a pool, and the
      import gate on both shapes.
      (All six in `playerActions.test.ts`'s `casting` block and `importExport.spells.test.ts`, plus
      three the plan added: same-pool aggregation both ways, a zero-cost cast, and the no-clamp rule.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through a subagent, per the work-ticket procedure: `npx vitest run`
      4623/4623 across 277 files, 0 failing, 0 skipped; `npx tsc --noEmit` at the documented 2-error
      baseline; `yarn run lint` and `yarn run arch` clean; `yarn run check` clean.
      `fallow audit --base main` — 0 complexity introduced, 0 dead code introduced after the
      `PricedSpell` export was made module-local, 1 duplication clone group introduced and explained
      in the report. Conventions read from the skill while writing; the `conventions-reviewer`
      subagent is the caller's to run on the diff.)
- [x] Verified live in the browser: casting from the Spellbook with no pool prompt.
      (`yarn dev` at 1440×900. **No *Cast from* control anywhere** — no combobox on the sheet, and
      neither *"Cast from"* nor *"Casting from"* in the page text. Rows read `10 Mana · 120 Feet`,
      `5 Mana · 4 Stamina · touch` and `unpriced · 270` — the ruleset's own pool names. Casting
      Firebolt moved Mana 30 → 20 with Stamina untouched; Mind Flay moved both (20 → 15 Mana, 12 → 8
      Stamina); Soul Drain was refused with *"Soul Drain costs 5 Mana + 999 Stamina and Stamina is at
      8 — 991 short. Nothing was spent."* and neither pool moved. LocalStorage was **empty before the
      check** (fingerprinted first, 0 keys), seeded, and restored to 0 keys afterwards — re-read to
      prove it.)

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
