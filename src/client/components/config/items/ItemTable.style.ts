/**
 * Item Table Styles
 *
 * The three class strings the template table needs **beyond** the shared shell in
 * [configTable.style.ts](../shared/configTable.style.ts) — and they live here rather than there
 * because two of the three are answers to a problem only a forty-eight column table has.
 *
 * **The sticky Name column** is the one MAT-04 deliberately left out: *"a sticky cell is a
 * `position` plus a `z-` that every other table would then be carrying for nothing"*. It is
 * composed locally instead, from the shared row-header cell plus placement, so `MaterialLevelTable`
 * and `InlayTierTable` keep drawing exactly what they drew before. The ground is `bg-parchment-50`
 * — `Card`'s own — because a sticky cell is painted over the columns sliding underneath it and a
 * transparent one would show them through.
 *
 * **The right-hand edge is an inset shadow, not a border.** With `border-collapse: collapse` the
 * table owns its cells' borders and paints them in the table's own layer, so a `border-r` on a
 * sticky cell scrolls away with the columns it was meant to divide — a divider that vanishes
 * exactly when it starts doing work. `shadow-[inset_-1px_0_0_…]` is painted by the cell, which is
 * the layer that stays put. It names the theme variable rather than a hex.
 *
 * **The section heading cell** is the shop's name, spanning every column. There is no shop
 * *column*: it holds the same word for every row under it, so a column would repeat "Imperial
 * Forge" eight hundred and thirty times to say what one heading says once.
 *
 * **The name cell builds on `cellStyles`, not on `rowHeaderCellStyles`.** The shared row-header
 * constant is documented as *"the rung number"* and carries `font-mono text-ink-800` to make one
 * read as a number; a template's name is prose and would be wrong in a typewriter face. What the
 * two genuinely share is the cell's shell — padding, rule, alignment — and that is exactly
 * `cellStyles`. The `<th scope="row">` is what makes the cell a row header; the mono was never the
 * part doing that work.
 */

import { cellStyles } from '../shared/configTable.style';

/** Placement shared by the Name column's header and each row's name cell */
const stickyColumn = [
  'sticky left-0 z-10',
  'bg-parchment-50',
  'shadow-[inset_-1px_0_0_var(--color-stone-200)]',
].join(' ');

/** The `<th scope="col">` over the pinned Name column */
export const stickyHeaderCellStyles = stickyColumn;

/** The `<th scope="row">` naming a template — pinned, so a row stays identifiable at column 48 */
export const stickyRowHeaderCellStyles = `${cellStyles} ${stickyColumn}`;

/**
 * The spanning cell that heads a shop's section
 *
 * `pt-6` on everything but the first section is not expressible in a class string, so the space is
 * carried unconditionally and the table opens with it — which reads as the header row and the first
 * heading being set apart from each other, rather than as a stray gap.
 */
export const sectionHeadingCellStyles = 'p-2 pt-6 border-b border-stone-200 text-left';
