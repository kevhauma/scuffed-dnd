/**
 * The Popover Sheet
 *
 * The one surface every small sheet in the library is drawn on — `FormulaEditor`'s suggestion
 * list, `Menu`'s unrolled tab and `Combobox`'s option list. They are the same object: a scrap of
 * parchment that appears over the page and is gone again the moment you have chosen.
 *
 * **Surface only, never placement.** The three callers hang their sheets off different corners at
 * different heights and different `z-` layers, and those differences are real — a menu opens under
 * the ⋮ it belongs to, a suggestion list spans the field it completes. So this constant carries the
 * paper and nothing else, and each component keeps its own `absolute`, its own `z-` and its own
 * margin in its own `.style.ts`. That is what lets `Menu.test.tsx`'s Requirement 21.3 assertion
 * still read the split off `Menu.style.ts`'s own source.
 *
 * Extracted at TICKET-UI-03 rather than earlier because that is when the **third** caller arrived:
 * two copies of six class names is a coincidence, three is a fact about the theme.
 *
 * No `Validates:` line, which is the convention every other `.style.ts` under `ui/` follows: a
 * style module holds the class strings its component validates a requirement *with*, and the
 * citation belongs on the component.
 */

/**
 * The paper a popover is drawn on
 *
 * `surface-vellum` over `parchment-50` for the grain, an ink hairline with a `parchment-50` inset
 * ring so the border reads as a rule rather than a box edge, and `shadow-parchment-lg` to lift the
 * sheet off whatever it covers.
 */
export const popoverSurfaceStyles = [
  'bg-parchment-50',
  'surface-vellum',
  'border border-ink-700/50',
  'ring-1 ring-inset ring-parchment-50',
  'rounded-md',
  'shadow-parchment-lg',
].join(' ');
