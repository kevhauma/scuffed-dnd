import { popoverSurfaceStyles } from '../popover.style';

// Container styles - intrinsic only; width and placement come from the caller's className
export const containerStyles = '';

// Error message styles
export const errorMessageStyles = ['mt-2', 'text-sm', 'text-crimson', 'font-body'].join(' ');

// Suggestion list styles — placement here, paper in `popoverSurfaceStyles` (TICKET-UI-03).
// `z-10` is the lowest of the three popovers on purpose: a `Combobox` and a `FormulaEditor` are
// siblings in `StatFormDialog` and `RollDefinitionFormDialog`, and an open option list has to cover
// the formula box below it rather than the other way round.
export const suggestionListStyles = [
  'absolute',
  'top-full',
  'left-0',
  'right-0',
  'mt-1',
  popoverSurfaceStyles,
  'z-10',
  'max-h-48',
  'overflow-y-auto',
].join(' ');

// Suggestion item styles
export const suggestionItemStyles = [
  'w-full',
  'px-3 py-2',
  'text-left',
  'font-mono text-sm',
  'text-ink-900',
  'hover:bg-parchment-200',
  'transition-colors duration-150',
  'cursor-pointer',
  'border-none',
  'bg-transparent',
  'focus:outline-none focus:bg-parchment-300',
].join(' ');
