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
 * **Four modules import these strings; only two follow the whole idiom.** `MaterialLevelTable` and
 * `InlayTierTable` do. `CurveGrid` and `FormulaPreview` predate it and take the class strings only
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
 * 4. **An absent fact is an empty cell** — never a `0`, never a dash. A zero the User entered is a
 *    value and still reads as one.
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
 * 8. **Zero rows is the card's sentence, not the table's.** A header row over nothing is worse than
 *    a line of prose, so the card renders "No levels defined yet." *instead of* the table rather
 *    than the table rendering an empty state. `ConfigEmptyState` is the page-level answer and is
 *    deliberately not used inside a card's ladder.
 *
 * ## Deliberately not here yet
 *
 * - **A sticky first column.** TICKET-ITEM-03's template table is 48 columns wide, so the name has
 *   to stay put while the rest scrolls. Two tables do not need it, and a sticky cell is a `position`
 *   plus a `z-` that every other table would then be carrying for nothing.
 * - **Sectioned bodies.** ITEM-03 wants one `<tbody>` per shop. A table with a single `<tbody>`
 *   needs no vocabulary for that, and inventing one now would be an option with no caller.
 * - **A `ColumnHeader` component.** `fallow dupes` calls MAT-04's two `<thead>` blocks a clone —
 *   correctly: `<th className={headerCellStyles} scope="col"><Text …>Label</Text></th>` is spelled
 *   eight times across the pair, differing only in the label. It is deliberately left standing at
 *   **two tables**: the abstraction is earned on the third instance and the thing the copies differ
 *   in is exactly what rule 1 says must stay literal. ITEM-03 and RACE-05 make it four tables, which
 *   is the ticket that should pay it — and if it does, the component takes `children` and knows
 *   nothing about which column it is drawing.
 * - **A shared `drawnRungs()` test helper.** `MaterialsConfigPanel.test.tsx` and
 *   `InlaysConfigPanel.test.tsx` now spell it identically. Two instances, so it stays — but the home
 *   already exists ([`rowActions.fixtures.ts`](./rowActions.fixtures.ts), where UI-02's review put
 *   fourteen copies of `clickRowAction`), and the third table's suite is the one that owes it.
 * - **Splitting a table that outgrows one function.** Rule 1 keeps columns literal, which is right
 *   at five and produces roughly four hundred lines at ITEM-03's forty-eight. The answer is a dotted
 *   part — `ItemTable.head.tsx`, following UI-03's `Combobox.sheet.tsx` precedent, which
 *   `libraryConventions.test.ts` already recognises as a part rather than a component — **not** a
 *   column-config array, which would trade the size problem for the primitive D4 forbids. Written
 *   down here so ITEM-03 inherits the answer rather than improvising it under pressure.
 * - **A focusable scroll container.** A region that scrolls should be reachable from the keyboard,
 *   which means `tabIndex={0}` and an accessible name on the box. MAT-04 declined it: five columns
 *   do not overflow at desktop width, and a tab stop on each of 24 expanded materials is a real cost
 *   for a scroll that will not happen. **ITEM-03 inherits the question rather than the silence** —
 *   at 48 columns the overflow is guaranteed, and that is where it has to be answered.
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
