/**
 * Configuration Table Styles
 *
 * The one shell every configuration table draws itself in. `CurveGrid` and `FormulaPreview` had
 * already written the same `<table>` twice and agreed on it to the byte — both spelled
 * `'w-full border-collapse text-left'` and the same `border-stone-300` header / `border-stone-200`
 * body rules — and TICKET-MAT-04's material-level and inlay-tier ladders were about to make it four
 * copies. Four is well past the third caller, which is the house rule's own trigger for extracting,
 * so the shell moved here and the two originals now import their `tableStyles` from it.
 *
 * Nothing here names a column. These are class strings for the *frame* — the scroll box, the table,
 * the caption, the two kinds of header cell, an ordinary cell and the actions cell — because the
 * moment a style module knows what a column means it has become a `Table` primitive living under
 * the wrong folder, which [D4](../../../../../docs/v4.1_feedback/overview.md#d4--configuration-pages-converge-on-one-shape)
 * rules out.
 *
 * ## The idiom
 *
 * TICKET-MAT-04 sets it; TICKET-ITEM-03 and TICKET-RACE-05 copy it. Eight rules.
 *
 * **Six modules import these strings; four follow the whole idiom.** `MaterialLevelTable`,
 * `InlayTierTable`, `ItemTable` (TICKET-ITEM-03) and `CreatureTermTable` (TICKET-RACE-05) do.
 * `CurveGrid` and `FormulaPreview` predate it and take the class strings only
 * — `CurveGrid` has no `<caption>` at all, and `FormulaPreview`'s caption is deliberately *visible*
 * and keeps its own tighter cell padding. Neither is a counter-example to rule 3; they are simply
 * not in the scheme, and bringing them in was out of MAT-04's scope.
 *
 * 1. **A `<Feature>Table.tsx` beside the card**, with its columns written out literally as JSX.
 *    Never a column-config array driving a generic renderer — that is the primitive again.
 * 2. **Every *shell* class string comes from here**, so five tables read as one table. A cell's own
 *    inline spacing is the table's own business — `MaterialLevelTable`'s `ml-2` on the *entered
 *    as…* note is not a shell class and does not belong here.
 * 3. **The structure is fixed**: scroll container → `<table>` → a `<caption>` naming the subject →
 *    `<thead>` of `<th scope="col">` → `<tbody>`, one `<tr>` per row, the identifying cell as
 *    `<th scope="row">`, and the actions cell last and right-aligned holding a `ui/Menu` named for
 *    that row.
 *
 *    **One stated extension, from TICKET-RACE-05: the actions cell may carry loose ↑ ↓ ghost
 *    buttons *before* the menu.** `CreatureTermTable` does, because a creature vocabulary's order is
 *    an axis the User arranges — `tiny → gargantuan`, and the race form's pickers read that
 *    sequence — so reordering is a first-class action on the row rather than an occasional one. It
 *    stays outside the ⋮ for `StatCard`'s reason (TICKET-UI-02): a menu closes on each activation,
 *    so moving a row three places would be three open-and-pick cycles, and the arrows are the
 *    keyboard half of a drag handle. The rule is unchanged for a table whose rows have **no**
 *    meaningful order — a material's rungs are sorted by their own number, and arrows there would
 *    offer a move that means nothing.
 * 4. **An absent fact is an empty cell** — never a `0`, never a dash. A zero the User entered is a
 *    value and still reads as one.
 *
 *    **TICKET-RACE-05 is the first table to decline that carve-out on purpose**: a creature term
 *    with no description gets an **empty** cell, because a term nobody described is a complete row
 *    rather than unfinished work — the sheet's whole vocabulary has no descriptions, and there is
 *    nothing for the User to act on. The carve-out's own test is what settles it, which is why the
 *    test is written down rather than the answer.
 *
 *    **One stated carve-out, from TICKET-ITEM-03: an unset equipment slot reads `Unassigned`.** It
 *    is not an absent fact, it is *unfinished work* — all 830 imported templates are in that state,
 *    because the sheet's item matrix has no slot column and a User assigns them before a build can
 *    be worn. Finding those rows is the job the table exists for, and a blank cell hides them where
 *    a word finds them. It is set in `body-small-secondary` so it stays visibly dimmer than a real
 *    slot name. Written down as an exception rather than left to the next table to copy blind: the
 *    test is *would the User act on knowing this is unset?* — a level with no bonuses grants
 *    nothing and there is nothing to do about it, where an unassigned slot is a to-do.
 * 5. **Rows are sorted for display and carry their stored index**, because the stored index is what
 *    edit and delete address. Sorting the stored array instead would renumber what the handlers mean.
 *    **The card sorts, not the table**: a `<Feature>Table` is presentational over a `rows` prop that
 *    already arrived in display order, which is what keeps it free of the store.
 * 6. **Cell text goes through `ui/Text`**, and a name the page search matches on goes through
 *    `ui/Highlight`. Only a field the panel's own predicate actually matches on — marking a field
 *    the search never read claims a match that did not happen.
 * 7. **A `<tr>` keys on its stored index, not on the rung it displays.** Nothing in the managers
 *    enforces a unique `level`/`tier`, so a rung number is not a key. The cost is that row identity
 *    shifts for every row after a delete, which is invisible today because a row holds no state but
 *    an open ⋮; a table whose rows carry more than that has to revisit it.
 *
 *    **This is a compromise, not a preference, and it binds only where a row has no identity of its
 *    own.** A `MaterialLevel` and an `InlayTier` are rungs inside their family's array; an `Item`
 *    has an `id`, which is also what its edit and delete handlers address, so `ItemTable` keys on
 *    `item.id` and gets the stable identity the rule was settling for the absence of, and
 *    `CreatureTermTable` does the same on `term.id` — giving those rows an identity is the whole of
 *    what TICKET-RACE-05 is. Reach for the stored index only when there is genuinely nothing better.
 * 8. **Zero rows is the card's sentence, not the table's.** A header row over nothing is worse than
 *    a line of prose, so the card renders "No levels defined yet." *instead of* the table rather
 *    than the table rendering an empty state. `ConfigEmptyState` is the page-level answer and is
 *    deliberately not used inside a card's ladder.
 *
 * ## What ITEM-03 answered
 *
 * MAT-04 left five questions here for the third table to settle. It settled four of them **in its
 * own folder** and one of them here, and it corrected a prediction that turned out to rest on a
 * wrong premise. Kept as a record so RACE-05 inherits the corrected version rather than the guess.
 *
 * - **A `ColumnHeader` component — paid, and it lives here.** `fallow dupes` called MAT-04's two
 *   `<thead>` blocks a clone, correctly: `<th className={headerCellStyles} scope="col"><Text …>
 *   Label</Text></th>` was spelled eight times across the pair. ITEM-03 made it four tables and
 *   fifty-two spellings, so it paid the debt: [`ColumnHeader.tsx`](./ColumnHeader.tsx) takes
 *   `children` and a placement-only `className`, and knows nothing about which column it draws.
 *   Both MAT-04 tables adopted it in the same change.
 * - **A shared `drawnRungs()` test helper — paid, as `drawnRowHeaders()`.**
 *   [`configTable.fixtures.ts`](./configTable.fixtures.ts) holds it, renamed because an item
 *   template's row header is a *name* rather than a rung, plus a `drawnColumnHeaders()` that scopes
 *   itself to the `<thead>` — a sectioned table's spanning `<th scope="colgroup">` is a
 *   `columnheader` to the accessibility tree too, so a document-wide query reads a shop as a
 *   forty-ninth column.
 * - **A sticky first column — built, and deliberately still not here.** MAT-04's argument holds
 *   exactly as written: it is a `position` plus a `z-` that the other tables would carry for
 *   nothing. `ItemTable.style.ts` composes it locally out of `cellStyles` plus placement. The one
 *   thing worth knowing before the next table needs one: with `border-collapse: collapse` the table
 *   owns its cells' borders and paints them in the table's layer, so a `border-r` on a sticky cell
 *   **scrolls away with the columns it divides** — the divider is an inset `box-shadow`, painted by
 *   the cell, which is the layer that stays put.
 * - **Sectioned bodies — built, and also still not here.** `ItemTable` emits one `<tbody>` per
 *   shop, each headed by a spanning `<th scope="colgroup">` carrying a real `<h3>`. It needed no
 *   vocabulary from this module beyond the shell, which is the answer to whether one was owed.
 * - **A focusable scroll container — answered *yes*, for ITEM-03 only.** At 48 columns the overflow
 *   is guaranteed, so the box takes `role="region"`, an accessible name and `tabIndex={0}`
 *   (WCAG 2.1.1), unconditionally — a `skills.length > 0 &&` guard would make keyboard reachability
 *   depend on a fact the reader cannot see. **MAT-04's two tables were deliberately not
 *   retrofitted**: their argument is unchanged — five columns do not overflow at desktop width, and
 *   a tab stop on each of 24 expanded materials is a real cost for a scroll that will not happen.
 *   The asymmetry is the rule applied, not the rule half-applied.
 *
 * ### The one prediction that was wrong
 *
 * MAT-04 wrote that rule 1 "produces roughly four hundred lines at ITEM-03's forty-eight" columns
 * and prescribed a dotted `ItemTable.head.tsx` to hold them. **The premise was wrong, so the
 * prescription lapses.** ITEM-03's columns come from `config.skills` — they are the open ruleset's
 * data, not a developer-authored list — so the header is a `skills.map(…)` beside four literal
 * columns, and `ItemTable.tsx` lands well under two hundred lines. A `skills.map()` is *not* the
 * column-config array rule 1 forbids: rule 1 bans a table whose columns are described by data the
 * developer wrote, which is a `Table` primitive under the wrong folder; a table whose columns *are*
 * the entity being configured is the opposite of that.
 *
 * ITEM-03 does have a dotted part — [`ItemTable.row.tsx`](../items/ItemTable.row.tsx) — but the
 * reason is a **reading seam**, not a technical one: the table's job is columns and sections, a
 * row's job is one template, and those are two things to hold in your head rather than one. The
 * split was originally justified by `React.memo` (a memoized unit has to be its own component);
 * that memo was built, measured at **zero** re-renders saved against the 830-template corpus, and
 * removed — the seam is what survived, and it was worth keeping on its own. There is no
 * `ItemTable.head.tsx`, because a twenty-five line `<thead>` split out to satisfy a prediction that
 * no longer holds would be an abstraction with no problem behind it.
 */

/** The box the table scrolls inside, so a wide table never widens the page */
export const scrollContainerStyles = 'overflow-x-auto';

/** The table itself — full width of its container, single-ruled, left-aligned */
export const tableStyles = 'w-full border-collapse text-left';

/**
 * The caption, which names the subject for a screen reader and is not drawn
 *
 * Visually hidden rather than omitted: "Levels of Iron Ore" is the sentence that tells a
 * non-sighted reader *which* of 24 ladders they have arrived in, and on screen the family's own
 * heading is already directly above the table saying it.
 */
export const captionStyles = 'sr-only';

/** A column heading — `<th scope="col">` */
export const headerCellStyles = 'p-2 border-b border-stone-300 align-bottom';

/** The cell that identifies a row — `<th scope="row">`, the rung number */
export const rowHeaderCellStyles = 'p-2 border-b border-stone-200 align-top font-mono text-ink-800';

/** An ordinary cell */
export const cellStyles = 'p-2 border-b border-stone-200 align-top';

/** The last cell, holding the row's ⋮ */
export const actionsCellStyles = 'p-2 border-b border-stone-200 align-top text-right';
