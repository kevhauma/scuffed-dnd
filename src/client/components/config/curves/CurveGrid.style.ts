/**
 * Curve Grid Styles
 *
 * The one thing carrying meaning rather than decoration is `overriddenCellInputStyles`: Concept 06
 * says cells that differ from the generator are highlighted *always*, because that highlight is
 * the feature that would have caught all four of the source sheet's anomalies. It is amber — the
 * theme's "look at this" tone — rather than crimson, which reads as broken.
 *
 * The `<table>` shell itself is no longer written here. `tableStyles`, `headerCellStyles` and
 * `cellStyles` were byte-identical to what TICKET-MAT-04's two new tables needed, so all three moved
 * to [configTable.style.ts](../shared/configTable.style.ts) and `CurveGrid` imports them from there
 * — one home rather than four copies, and no second module exporting those names.
 *
 * What stays is this grid's own vocabulary — the key column and the editable cell — which no other
 * table has. `keyCellStyles` is *nearly* the shared `rowHeaderCellStyles` and deliberately not it:
 * this column holds a number a User reads down, not the top of a stacked cell, so it takes no
 * `align-top`.
 */

export const keyCellStyles = 'p-2 border-b border-stone-200 font-mono text-ink-800';

export const cellInputStyles = 'w-24 font-mono';

/** A hand-tuned cell — deviating from its generator on purpose */
export const overriddenCellInputStyles = 'w-24 font-mono bg-amber/20 border-amber';
