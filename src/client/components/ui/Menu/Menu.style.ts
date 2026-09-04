/**
 * Menu Component Styles
 *
 * A tab of parchment that unrolls under the ⋮ — the same paper as `FormulaEditor`'s suggestion
 * list, because they are the same object: a small sheet that appears over the page and is gone
 * again the moment you have chosen.
 *
 * **Where the positioning lives, and why it is here rather than on the root** (Requirement 21.3).
 * The library's rule is that a base component carries no positioning *on its outermost element*,
 * and that a component placing its own sub-elements is fine — `Dialog`'s `fixed inset-0`,
 * `FormulaEditor`'s popover. A menu needs a containing block for the popover, and the cheapest
 * honest way to get one is the way `FormulaEditor` already does it: the root wears nothing, an
 * inner anchor wears `relative`, and the popover hangs off that. So {@link baseStyles} is empty,
 * {@link triggerStyles} is typography only, and every `absolute`, `z-` and margin in this file is
 * on {@link popoverStyles} or inside the sheet. `Menu.test.tsx` asserts that split rather than
 * trusting it.
 */

import { popoverSurfaceStyles } from '../popover.style';

/**
 * The outermost element
 *
 * Empty on purpose, exactly as `FormulaEditor`'s `containerStyles` is: width and placement are
 * the caller's to add through `className` (Requirement 21.6), and the popover is anchored to
 * {@link anchorStyles} below rather than to this.
 */
export const baseStyles = '';

/**
 * The anchor the popover hangs from — the component positioning its own sub-element
 *
 * `inline-flex` so the wrapper is exactly as wide as the trigger inside it; a block wrapper would
 * stretch across the card and put the right-aligned popover in the wrong place.
 */
export const anchorStyles = 'relative inline-flex';

/**
 * The trigger's own look, on top of `Button`'s `ghost`/`xs`
 *
 * Typography only. The ⋮ at `xs`'s `text-xs` is a smudge, and the character has a lot of vertical
 * air in it, so it wants a size up and its leading squeezed back down.
 */
export const triggerStyles = 'text-base leading-none';

/**
 * The unrolled sheet
 *
 * Placement here, paper in {@link popoverSurfaceStyles} — the same parchment `FormulaEditor` and
 * `Combobox` are drawn on (TICKET-UI-03). Where it hangs and what it sits above stay local,
 * because those are the parts that differ per popover.
 */
export const popoverStyles = [
  'absolute right-0 top-full',
  'mt-1',
  'z-20',
  'min-w-40',
  'py-1',
  popoverSurfaceStyles,
].join(' ');

/** What every item wears, whatever it does */
const itemBaseStyles = [
  'block w-full',
  'px-3 py-1.5',
  'text-left whitespace-nowrap',
  'font-body text-sm',
  'border-none bg-transparent',
  'cursor-pointer',
  'transition-colors duration-150',
  'focus:outline-none',
].join(' ');

/**
 * What an item's tone is worth
 *
 * `danger` is the sealing wax the app already reserves for a thing that cannot be undone — the
 * same `crimson` `Button`'s own danger variant uses, in ink rather than in fill, because a red
 * plate in a list of words would read as the whole menu being dangerous.
 *
 * Both tones carry a `focus:` ground as well as a `hover:` one: focus arrives here by arrow key
 * with no pointer anywhere near, and an item you cannot see the focus on is an item a keyboard
 * cannot use.
 */
const itemToneStyles = {
  default: 'text-ink-900 hover:bg-parchment-200 focus:bg-parchment-300',
  danger: 'text-crimson hover:bg-crimson/10 focus:bg-crimson/20',
} as const;

/** The tones an item may take — the key set {@link menuItemStyles} can actually draw */
export type MenuItemToneName = keyof typeof itemToneStyles;

/**
 * The whole class string one item wears
 *
 * @param tone - Which tone the item takes
 * @returns The item's class string
 */
export function menuItemStyles(tone: MenuItemToneName): string {
  return `${itemBaseStyles} ${itemToneStyles[tone]}`;
}
