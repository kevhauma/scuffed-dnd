/**
 * Reading a configuration table back, for the panel suites
 *
 * `MaterialsConfigPanel.test.tsx` and `InlaysConfigPanel.test.tsx` each wrote the same three lines
 * as a local `drawnRungs()` after TICKET-MAT-04 turned their ladders into tables. Two instances
 * stayed duplicated on purpose, and [configTable.style.ts](./configTable.style.ts) named the third
 * table's suite as the one that owed the extraction — TICKET-ITEM-03's is that suite.
 *
 * **`drawnRowHeaders`, not `drawnRungs`.** A ladder's row header is a rung number; an item
 * template's is its *name*. The general name is what lets the third caller take the helper as it
 * stands rather than reading it as being about something it is not.
 *
 * `.fixtures.ts` rather than a plain module is load-bearing: `.dependency-cruiser.mjs`'s `TESTS`
 * pattern matches `\.(test|fixtures)\.`, which is what lets this import Testing Library without
 * production code gaining a path to the harness — [`rowActions.fixtures.ts`](./rowActions.fixtures.ts)'s
 * note, for the same reason.
 */

import { screen, within } from '@testing-library/react';

/**
 * What each drawn row is headed by, top to bottom
 *
 * The idiom puts a row's identifying cell in a `<th scope="row">`, so this is the rung number, the
 * template's name — whatever that table says a row *is*. A row's other cells are ordinary cells and
 * are not among these.
 *
 * **A section heading is excluded**, and by its span rather than by its text. A sectioned table
 * heads each `<tbody>` with a `<th colSpan={n} scope="rowgroup">`, which is a `rowheader` to the
 * accessibility tree exactly as a row's own heading is — so a bare query would answer *Imperial
 * Forge, Battleaxe, Claymore, …* and read the shop as though it were a template. Spanning is the
 * honest discriminator: a row's identifying cell heads one row and never spans, and that stays
 * true whatever a section happens to be called.
 *
 * @param scope - A subtree to read instead of the whole document, for a sectioned table where the
 *   question is *which rows are in this `<tbody>`*. The span filter matters most here, since a
 *   section's own heading is inside the section it heads.
 * @returns One string per row, in the order the table drew them
 */
export function drawnRowHeaders(scope?: HTMLElement): string[] {
  const queries = scope === undefined ? screen : within(scope);
  const headings = queries.getAllByRole('rowheader');
  const ownRows = headings.filter((cell) => (cell as HTMLTableCellElement).colSpan <= 1);
  return ownRows.map((cell) => cell.textContent ?? '');
}

/**
 * What the table names its columns, left to right
 *
 * Scoped to the `<thead>` deliberately — not to work around anything, but because that is where a
 * column's name is by definition, and a query that reached into `<tbody>` would be asserting
 * against whatever a section heading happened to be spelled.
 *
 * @returns One string per column of the header row
 */
export function drawnColumnHeaders(): string[] {
  const table = screen.getByRole('table');
  const header = table.querySelector('thead') as HTMLElement;
  const headings = within(header).getAllByRole('columnheader');
  return headings.map((cell) => cell.textContent ?? '');
}
