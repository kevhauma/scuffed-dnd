/**
 * Formula Preview Styles
 *
 * The ladder is a real table because it is real tabular data — a level and what the formula
 * produces at it — and a screen reader reading "level 15, 4.5" is the whole point of the column
 * headers. `CurveGrid.style.ts` is the precedent for a feature component owning a `<table>`.
 *
 * The shell is [configTable.style.ts](./configTable.style.ts)'s since TICKET-MAT-04; `tableStyles`
 * was byte-identical to `CurveGrid`'s and now has one home.
 *
 * The two that stay are `ladder`-prefixed rather than plain, because they are **deviations** and
 * the plain names belong to the shared shell — two modules exporting `captionStyles` is a duplicate
 * export `fallow` reports and an `export *` could resolve either way. Both deviate on purpose: this
 * ladder is dense (`p-1`) because it sits inside a preview card rather than on a page, and its
 * caption is **visible** where the shared one is `sr-only`, because a configuration table sits under
 * a heading that already names it while this caption is the only thing saying what the nine rows
 * are a sweep of.
 */

export const ladderCaptionStyles = 'text-left mb-1';

export const ladderHeaderCellStyles = 'p-1 border-b border-stone-300';

export const levelCellStyles = 'p-1 border-b border-stone-200 font-mono w-16';

export const resultCellStyles = 'p-1 border-b border-stone-200 font-mono';
