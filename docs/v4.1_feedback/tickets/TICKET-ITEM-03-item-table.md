# TICKET-ITEM-03 — The item catalog as a table, one column per skill

- **Area:** Items (configuration)
- **Type:** Feature (presentation)
- **Traceability:** Requirements 7.1, ~~7.2~~, 7.3, 7.4, 21.4, 21.5, 21.7;
  [D4](../overview.md#d4--configuration-pages-converge-on-one-shape);
  v4 [systems/11](../../v4.0_sheet_parity/systems/11-items-and-shops.md).

  **7.2 dropped (2026-09-05).** It reads *"THE Application SHALL allow Users to assign an optional
  Material to each Item"*, and a template has named no material since
  [TICKET-INV-05](./TICKET-INV-05-composed-items.md) — so this table cannot validate it and the
  citation was carried forward wrongly through two tickets. Removed from `useItemManager`'s and
  `ItemsConfigPanel`'s `Validates:` lines in the same change. **The requirement itself is stale
  rather than unmet**, which is a requirement change and outranks a ticket: Requirement 7 still
  describes the fused Item/Material pair the app retired. Left for whoever amends it.

## User story

As a User, I want the item catalog as a table with a column per skill bonus, so I can see what
830 templates do to the same skill by reading down one column instead of opening 830 cards.

## Description

The items panel draws a two-column grid of cards. The v4 catalog is **830 templates across 40
categories**, and the fact a User actually wants from it is comparative — *which of these gives
Athletics?* — which a card grid cannot answer. The panel becomes a table, one row per template, with
a column for every skill the ruleset defines.

## Current situation (as-is)

- [`ItemsConfigPanel`](../../../src/client/components/config/items/ItemsConfigPanel.tsx) renders
  `shop.members` into a `grid grid-cols-1 md:grid-cols-2 gap-4` of
  [`ItemCard`](../../../src/client/components/config/items/ItemCard.tsx)s, grouped under shop
  headings, narrowed by a category `Select`.
- Each card shows the template's name, description, slot, and its skill bonuses as badges. Comparing
  two templates means finding both cards.
- [`Item.skillBonuses?: SkillModifier[]`](../../../src/shared/types/config.ts) is **deliberately
  sparse** — only the skills a template actually moves — because *"a zero contributes nothing, so
  storing one would be 48 rows of noise per template"*. That is a storage decision, and this ticket
  must not turn a display column into a stored zero.
- `equipmentSlotType` is *absent on all 830 imported templates* — the sheet's item matrix has no slot
  column ([v4.0 overview](../../v4.0_sheet_parity/overview.md#the-data-pass-d7--complete-2026-09-01)),
  and a User assigns them before a build can be worn. Finding the unassigned ones is exactly the job
  a table is good at.
- The category filter lives in
  [`useItemManager`](../../../src/client/components/config/items/useItemManager.ts) as
  `categoryFilter`; the shop grouping is `shopGroups`.

## Implementation notes (2026-09-05)

Three things landed differently from the to-be and the plan. Each is written into the criterion it
affects as well, so nothing below describes code that does not exist.

1. **The shop is a *section*, not a column** — the to-be's "fixed columns for name, category, shop
   and equipment slot" is four columns and the table has three. A shop column would repeat one word
   down all 830 rows to say what nine spanning headings say once, and the sections are what keep the
   groups legible while 48 skill columns scroll. Approved before the build; recorded here because
   the to-be's own wording says otherwise.
2. **No `ItemTable.head.tsx`.** [`configTable.style.ts`](../../../src/client/components/config/shared/configTable.style.ts)
   predicted "roughly four hundred lines at ITEM-03's forty-eight" columns and prescribed a dotted
   `head` part. The premise was wrong: the columns come from `config.skills`, so the header is a
   `skills.map(…)` beside four literal columns and `ItemTable.tsx` is under 140 lines. The
   prediction is corrected in that docblock so RACE-05 inherits the corrected version.
3. **No `React.memo` on the row, after building it and measuring it at zero** — see
   *Performance, measured* below. This reverses the approved plan.

## Performance, measured

The full v4 catalog is **830 templates × 48 skills = 52 columns, 43,160 cells**, in 10 shop sections
(9 named + the templates in no shop). Measured on the seeded corpus
([`docs/imports/ducklets.json`](../../imports/README.md)) at a 1280px viewport, React committing
synchronously for a discrete input event.

| What | Cards, dev (TICKET-POL-05) | Table, dev | Table, **production build** |
|---|---|---|---|
| First render of the full catalog (route entry) | — | 1991 / 2065 / 2081 / 2097 ms | **264 / 277 / 288 ms** |
| Clear the search back to all 830 | **896 ms** | 1523 / 1737 ms | **120 / 136 ms** |
| Narrow to 40 rows | 210 ms (63 cards) | 357 ms | 45 ms |
| Narrow to 1 row | 6–14 ms | 113 ms | 31 ms |

**Shipped uncapped, and no virtualisation library.** The ruling was *cap at N = 100 with a "Showing
100 of 830 — Show all" control if the full-catalog first render exceeds 500 ms*. In the production
build — what a User actually runs — it is **277 ms**, comfortably inside the budget, and the worst
number on the page is a 136 ms keystroke against the 896 ms the card grid already cost. The dev
numbers are ~7× higher across the board (React's development build), which is why they are shown
beside POL-05's dev figures rather than mixed with the production ones.

**`React.memo` on the row: built, measured at zero, removed.** The plan's reasoning was that a
re-render triggered by something a row cannot see — opening the Add Item dialog, a blocked-delete
notice — would rebuild 43,000 cells. The memo was built and made to *hit*: `useItemManager`'s two
row handlers went through `useCallback`, and so did `useGuardedDelete`'s `attemptDelete`, since a
panel's delete handler is built on top of it. Then, instrumented with a render counter on the
corpus: opening and closing the dialog re-renders **0 rows with the memo and 0 rows without it**,
and costs the same wall time either way (open 92–166 ms in dev in both configurations). What the
panel re-renders on, it re-renders the rows for — typing narrows the list, so the survivors' props
genuinely changed (1,660 row renders on a clear, which is 830 under StrictMode's double-invoke).
What it does not, never reaches them. So the memo bought nothing and cost a `useCallback` inside a
hook shared by sixteen panels plus a `fallow` complexity finding on `useItemManager` (14 → **16
cognitive**, one over the threshold, entirely from two extra hooks). All three were reverted.
`ItemTable.row.tsx` stays as a dotted part on the reading seam.

**One live-check item from the plan could not be settled empirically.** The plan asked whether
`border-collapse: collapse` makes a `border-r` on a sticky cell scroll away in Chrome, and said to
record whichever ships. The inset shadow shipped — `shadow-[inset_-1px_0_0_var(--color-stone-200)]`,
verified resolving to `rgb(211, 200, 179)` (`--color-stone-200`) and visibly dividing the pinned
column at full right scroll. Whether the `border-r` would actually have failed was **not
reproduced**: settling it needs a pixel comparison, and the preview harness could not produce a
usable screenshot of that region. The docblock states the shadow as the choice and the collapsed
border model as the reason, without claiming a measurement that was not taken.

**A bug the table found in the app shell, fixed here.** The scroll box behaved correctly and the
**page** grew 73px sideways anyway — a horizontal scrollbar under the whole app rather than under
the table, which criterion 5 forbids. `AppShell`'s sheet is a flex item, and a flex item's automatic
minimum size is its content's *min-content* width, so it refused to shrink below the 3,737px table.
`min-w-0` on that one element fixes it (`document.body.scrollWidth` 1338 → 1265 = `clientWidth`).
Recorded in ONBOARDING §9, because it is invisible until something wide arrives and every future
wide surface would hit it.

## Desired result (to-be)

- **One row per template**, with fixed columns for name, category, shop and equipment slot, then
  **one column per skill the ruleset defines** — every skill, always, empty cells included (User's
  choice: predictable and comparable across filters beats narrow).
  ~~and shop~~ — **the shop is a section rather than a column**; see *Implementation notes* above.
- **The row's actions are [TICKET-UI-02](./TICKET-UI-02-row-action-menu.md)'s ⋮ menu**, and the shop
  grouping survives as table sections rather than being flattened away — a ruleset that names no
  shops still gets one flat table, exactly as it gets one flat grid today.
- **The table is scrollable, not the page.** 48 skill columns is wider than any screen: the table
  scrolls horizontally inside its own container, with the name column pinned so a row stays
  identifiable at the right-hand end of it.

## Acceptance criteria

- [x] The items panel renders a table: one row per template, ordered as it is grouped today, under
      the same shop headings.
      (`ItemTable.tsx` + `ItemTable.row.tsx`; `ItemsConfigPanel.tsx` renders `<ItemTable>` where it
      drew the `md:grid-cols-2` of `ItemCard`s. *should draw one row per template, headed by its
      name* and *should section the table by shop, one row group each*; ITEM-01's four shop-heading
      cases pass **unchanged**, because the `<h3>` sits inside the spanning `<th scope="colgroup">`.
      Live: 839 `<tbody>` rows = 830 templates + 9 headings, in 10 `<tbody>` sections.)
- [x] A column exists for every skill in `config.skills`, in the ruleset's own order, whether or not
      any template moves it. A template that moves none shows an empty row of cells.
      (`ItemTable.tsx`'s `skills.map(…)` between the three fixed columns and Actions.
      *should give every skill a column, in the ruleset's own order*, *should draw the fixed columns
      alone when the ruleset defines no skills* — `['Name','Category','Slot','Actions']` — and
      *should leave a template that moves nothing with empty cells, not zeroes*, which is a mutation
      proof: rendering `0` fails it with `expected [ '0', '0' ] to deeply equal [ '', '' ]`. Live: 52
      `<thead>` headers, `colspan="52"` on each section heading.)
- [x] **Sparse storage is unchanged**: no `skillBonuses` entry is written for an empty cell, and a
      round-trip through the panel leaves a template's stored array byte-identical. A test pins that.
      (Nothing in the write path changed — `sparseSkillBonuses` is untouched. *should leave a
      template's stored vector byte-identical across an edit* stores the vector in the **reverse** of
      column order and compares `JSON.stringify` before and after a ⋮ → Edit → Save: sorting the
      saved vector into column order, the plausible ITEM-03 mistake, fails only that case. Live: ⋮ →
      Edit on Battleaxe offers **18** bonus rows, not 48, and Cancel leaves the stored ruleset at
      1,495,177 bytes exactly.)
- [x] Two skills sharing a spelling get two columns (TICKET-SKL-02's first-one-wins is a *formula
      reference* rule, not a uniqueness guarantee) — columns key on skill **id**, never on name.
      (`<ColumnHeader key={skill.id}>` and `bonusBySkillId` in `ItemTable.row.tsx`. *should give two
      skills sharing a spelling two columns, keyed on id* is a mutation proof: indexing the vector by
      resolved skill **name** — which passes every other case in the file — fails only this one, with
      `expected '+3' to be ''`.)
- [x] The table scrolls horizontally inside its own `overflow-x` container; the page body never
      scrolls sideways. The name column stays visible while scrolling.
      (`scrollContainerStyles` on the `<section>`; `stickyRowHeaderCellStyles` in
      `ItemTable.style.ts`. Live, production build at 1280px: the region is `overflow-x: auto`,
      `scrollWidth` 4242 against `clientWidth` 1055; scrolled fully right the name cell still reads
      *Battleaxe* at the container's left edge and the screenshot shows the pinned column beside
      *Stealing … zoology, Actions*. `document.body.scrollWidth === clientWidth === 1265`, i.e. the
      page does **not** scroll sideways — which needed `min-w-0` on `AppShell`'s sheet; see
      *Implementation notes*. Also *should pin the name column against the left edge while the rest
      scrolls*.)
- [x] The category filter and [TICKET-POL-05](./TICKET-POL-05-config-page-search.md)'s search both
      narrow the table, and compose: a filter plus a term is an intersection, and the empty state
      says which emptied it.
      (Untouched — both live in `useItemManager` and the table is presentational over what arrives.
      POL-05's seven composition cases and ITEM-01's category case pass unchanged. Live: typing
      `battleaxe` leaves one row, marks `Battleaxe`, and re-heads the table to *Imperial Forge*
      alone.)
- [x] Templates with no `equipmentSlotType` are visibly identifiable in the slot column — the 830
      imported rows are all in that state, so "unassigned" must read as a state rather than a blank.
      (`ItemTable.row.tsx` renders `Unassigned` in `Text variant="body-small-secondary"`, dimmer than
      a real slot name in `body-small`. *should read an unassigned slot as a state rather than as a
      blank*. Written into `configTable.style.ts` as the one stated carve-out on idiom rule 4, with
      the test that distinguishes it — *would the User act on knowing this is unset?* Live: every
      imported row reads `Unassigned`.)
- [x] Rendering the full v4 catalog (830 rows × 48 columns) is measured and stated in the ticket. If
      it needs windowing, that is a decision recorded here, not a library added quietly
      ([v3 D11](../../v3.0_backend/overview.md#d11--new-dependencies-in-full)).
      (*Performance, measured* above: **277 ms** in the production build, 2050 ms in dev, against
      POL-05's 896 ms card figure. **Shipped uncapped; no dependency added** — `package.json` is
      untouched.)
- [x] Feature layout only: `components/config/items/` owns the table, composes `Text` and the menu,
      and adds no layout style to a base component (Req 21.4, 21.5). Theme tokens only.
      (`libraryConventions.test.ts` passes — no raw `<button>`/`<select>`, no hand-rolled
      `role="menu"`, no markup string. `ItemTable.style.ts` names only `parchment-50`, `stone-200`
      via `var(--color-stone-200)`, and layout utilities; no hex, no stock Tailwind palette. No file
      under `components/ui/` was touched. The one layout class added outside the folder is
      `min-w-0` on `AppShell`, which is a shared component rather than a base one.)
- [x] Unit tests cover: a template with two bonuses landing in the right two columns, a template with
      none, a ruleset with no skills at all (fixed columns only), shop sectioning, and the sparse
      round-trip.
      (Eleven cases in `ItemsConfigPanel.test.tsx`'s *the catalog as a table (TICKET-ITEM-03)* block,
      covering all five plus the duplicate spelling, `Unassigned`, the focusable region and the
      sticky column. Four are **mutation proofs, each shown failing against exactly one mistake**,
      with the literal message recorded in the case: look a cell up by name (`expected '+3' to be
      ''`), draw a `0` in an empty cell (`expected [ '0', '0' ] to deeply equal [ '', '' ]`), flatten
      the sections into one `<tbody>` (`expected […] to have a length of 3 but got 2`), and store the
      vector in column order (`expected '[…]' to be '[…]'` on the byte-identity compare). MAT-04's
      stored-index proof has **no counterpart here** and none was faked: an `Item` is addressed by
      `id`, so that mistake is unavailable — which is also why idiom rule 7 does not bind, now
      recorded in the rule itself.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent, per this ticket's runner. `npx vitest run`
      **4561 passed / 275 files**, 0 failing, 0 skipped, against TEST_STATUS.md's 4558/276 baseline
      — +3 net. `npx tsc --noEmit` **exactly the documented 2**. `npx biome check` clean.
      `yarn run arch` no violations, 909 modules. `fallow audit --base main` reports **no dead code,
      no complexity finding and no clone group** introduced; the two it found mid-build — an unused
      `ItemTableRowProps` export and `useItemManager` at 16 cognitive — were fixed in the same
      change rather than suppressed. `fallow health --hotspots --since 6m` tags one touched file
      **accelerating**: `MaterialsConfigPanel.test.tsx`, now a row in TEST_STATUS.md's hotspot table.)
- [x] Verified live in the browser: the full seeded catalog, scrolled to the right-hand columns
      (ask the User first).
      (Asked and confirmed on the record. Production build, `yarn build && yarn start`, the 830
      templates of `docs/imports/ducklets.json`. Evidence is on each criterion above; the screenshot
      shows the table scrolled to *Stealing … zoology, Actions* with the Name column pinned.
      **LocalStorage was fingerprinted before anything was written** — `Object.keys(localStorage)`
      was **`[]`**, no stored ruleset existed — the corpus was written to `dnd_builder_config`
      (1,495,177 bytes), and it was restored to exactly that opening fingerprint afterwards and
      **re-read to prove it**: zero keys, and `/config/items` back to *No configuration loaded*.)

## Review note (2026-09-05) — two things the table stopped showing

`conventions-reviewer` found both, and neither had a recorded decision. DM-05's rule is on the books
that *removing an affordance is not a licence to remove information*, so they are recorded here
rather than left to be noticed later.

**1. `item.description` is no longer on the catalog surface.** `ItemCard` drew it under the name; the
table has no column for it, and a fifty-third column of prose would break the grid at 830 rows. It is
still edited in the dialog and still exported, so nothing is lost from the *ruleset* — what changed
is that the catalog no longer reads it back at a glance. **Deliberate**, on the grounds that the
table exists to answer "which of these gives Athletics?" and a description column answers nothing
about that. Reopen it as a `title` on the name cell if a User misses it.

**2. A bonus naming a skill the ruleset no longer defines is now invisible in the panel.**
`SkillBonusBadges` drew such a bonus as its raw id, which was a way for a User to see a row needing
repointing; the table draws a column per *defined* skill, so a stored bonus pointing at a deleted one
has no cell to appear in. This is a real behaviour change and the ticket did not name it.
**Defensible and left as is**: `engine/validator.ts` still reports the dangling reference, which is
the surface built for that job, and reviving a "columns for skills that no longer exist" case would
put deleted entities back in the header. Recorded so the next person to wonder where it went has an
answer.

## Notes

- **Follows [TICKET-MAT-04](./TICKET-MAT-04-level-tables.md)'s column idiom** — same header
  treatment, same empty cell, same action column. This is the third table in the milestone and the
  widest; it should look like the other two.
- **`ItemCard` may not survive**, and that is fine — if the table absorbs it, delete it in the same
  change (CLAUDE.md's dead-code rule; there are no external consumers). If a card view is still
  wanted for one template, say so and keep it deliberately.

  **Deleted, and `SkillBonusBadges` with it.** The table absorbed the card entirely, and `ItemCard`
  was `SkillBonusBadges`' only production consumer — so it went too, along with its seven-case test
  file and both barrel lines. TICKET-ITEM-01's argument for keeping the badges as a second component
  beside `StatModifierBadges` was an argument about a component that *had* a caller; this ticket
  removed the caller, so the argument lapses rather than being overruled.
  [`modifierBadges.style.ts`](../../../src/client/components/shared/modifierBadges.style.ts)
  **stays** and is not folded into `StatModifierBadges`: it drops to one consumer, and collapsing it
  would be a change with no reader that the second badge list would have to undo. Its docblock now
  says so.
- **The stat-modifier badge treatment does not scale to a cell.** A column cell is a number, and the
  badge component stays where it is used — do not stretch `StatModifierBadges` into a table cell.
  (Followed: a skill cell is `Text variant="body-small"` holding `+2` / `-1`, nothing more.)
- No persisted shape moves and no fragment is owed: `Item` is untouched.
  (Confirmed at close. Nothing under `src/shared/types/` changed, `SUPPORTED_SCHEMA_VERSION` is
  untouched, and `docs/imports/` is untouched — this is a rendering ticket. `sheet:import` was not
  re-run because there is nothing to regenerate.)
