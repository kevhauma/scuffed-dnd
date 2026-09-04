/**
 * Combobox Component Styles
 *
 * The trigger is drawn as `Select` is drawn — the same ruled-into-the-page parchment, the same
 * carved shadow, the same little ink chevron — because a converted field and an unconverted one sit
 * in the same form and must not look like two different kinds of control. The sheet below it is the
 * library's shared popover paper.
 *
 * **Where the positioning lives, and why it is here rather than on the root** (Requirement 21.3).
 * Same answer as `Menu`, which is the same answer as `FormulaEditor`: a popover needs a containing
 * block, and the cheapest honest way to get one is an inner anchor. So {@link baseStyles} is empty,
 * {@link triggerStyles} is intrinsic styling with no placement in it, and every `absolute`, `z-`
 * and margin in this file is on {@link popoverStyles} or inside the sheet. `Combobox.test.tsx`
 * asserts that split against this file's own source rather than trusting it.
 *
 * **`z-20`, the same layer as `Menu`.** Both are popovers hanging off ordinary page content, so
 * both sit under `AppShell`'s sticky header (`z-30`) — a dropdown that paints over the app beam
 * while the page scrolls is wrong — and under `Dialog` (`z-50`). It sits *above* `FormulaEditor`'s
 * `z-10`, which is not theoretical: in `StatFormDialog` and `RollDefinitionFormDialog` a picker and
 * a formula box are siblings in one form, and the open option list has to cover the box below it.
 */

import { popoverSurfaceStyles } from '../popover.style';

/**
 * The outermost element
 *
 * Empty on purpose, exactly as `Menu`'s and `FormulaEditor`'s are: width and placement are the
 * caller's to add through `className` (Requirement 21.6), and the sheet is anchored to
 * {@link anchorStyles} below rather than to this.
 */
export const baseStyles = '';

/**
 * The anchor the sheet hangs from — the component positioning its own sub-element
 *
 * `block` rather than `Menu`'s `inline-flex`: a picker is a form field, and every call site sizes
 * it with `w-full` or a fixed width on the root, which an inline wrapper would refuse to pass down.
 */
export const anchorStyles = 'relative block';

/**
 * The trigger's own look — `Select`'s, line for line
 *
 * Kept as its own constant rather than imported from `Select.style.ts` so the two can diverge if a
 * combobox ever needs to read differently; today they are identical and that is the point.
 *
 * Local to this module — it, `errorStyles` and `disabledStyles` are assembled by
 * {@link triggerClassName} and imported by nobody, which is `Button.style.ts`'s shape (CR-28). The
 * chevron's `%23…` fill is the `ink-700` token written out, because a data URI cannot reach a CSS
 * variable (CR-36) — `libraryConventions.test.ts` pins it to `--color-ink-700`, so retuning the
 * palette fails the suite rather than leaving one off-theme triangle behind.
 */
const triggerStyles = [
  'w-full',
  'font-body text-left',
  'text-ink-900',
  'bg-parchment-100',
  'border border-ink-700/40',
  'rounded',
  'shadow-carved',
  'transition-all duration-150',
  'hover:border-ink-700/70',
  'focus:outline-none focus:border-amber focus:bg-parchment-50 focus:shadow-quill',
  'cursor-pointer',
  'appearance-none',
  "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%234a3826' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")]",
  'bg-no-repeat',
].join(' ');

/**
 * How much room the trigger takes — type, padding, and the chevron's size and inset
 *
 * A **size rather than a `className` override at the call site**, which is the call `Button`'s own
 * `xs` already made and recorded: padding and typography passed from outside lose to the trigger's
 * own on stylesheet order, so a caller needing a smaller control needs a smaller size, not a fight.
 *
 * `sm` exists because `EquipmentLayoutCell` needs it and was measured needing it: on a narrow
 * viewport its board tile gives the trigger 77px, of which `md` reserves 40px for the chevron —
 * leaving 25px of text, wrapping every slot name to three lines and overflowing two of them
 * (TICKET-UI-03, review). It was passing `text-xs` to the old `Select` for exactly this reason.
 */
const triggerSizeStyles = {
  md: 'px-3 py-2 pr-10 text-base bg-[length:12px] bg-[right_0.75rem_center]',
  sm: 'px-2 py-1 pr-6 text-xs bg-[length:9px] bg-[right_0.4rem_center]',
} as const;

/** The sizes a trigger may take — the key set {@link triggerClassName} can actually draw */
export type ComboboxSizeName = keyof typeof triggerSizeStyles;

/**
 * The whole class string the trigger wears
 *
 * @param size - How much room it takes
 * @param error - Whether the field is invalid
 * @param disabled - Whether it can be opened at all
 * @returns `Select`'s treatment at the requested size, plus whichever state applies
 */
export function triggerClassName(
  size: ComboboxSizeName,
  error: boolean,
  disabled: boolean
): string {
  const invalid = error ? errorStyles : '';
  const inert = disabled ? disabledStyles : '';
  return [triggerStyles, triggerSizeStyles[size], invalid, inert].filter(Boolean).join(' ');
}

/**
 * Nothing chosen yet
 *
 * The same italic muted treatment `Input`'s `placeholder:` pseudo-element gives a hint, spelled as
 * a real class because this text is element content rather than a placeholder attribute.
 */
export const placeholderStyles = 'text-ink-600/70 italic';

/** The invalid-field treatment, the same one `Input` and `Select` give (CR-32) */
const errorStyles = ['border-crimson', 'focus:border-crimson'].join(' ');

/** The unchoosable field, the same one `Input` and `Select` give */
const disabledStyles = ['opacity-60', 'cursor-not-allowed', 'bg-parchment-200', 'shadow-none'].join(
  ' '
);

/**
 * The sheet — placement here, paper in `popoverSurfaceStyles`
 *
 * `left-0 right-0` so the list is exactly as wide as the field it belongs to, which is what makes a
 * long item name readable at all. Which *end* of the field it hangs from is
 * {@link popoverBelowStyles} or {@link popoverAboveStyles}; see the note on those two.
 */
export const popoverStyles = ['absolute left-0 right-0', 'z-20', popoverSurfaceStyles].join(' ');

/**
 * Hanging below the field, which is where a dropdown belongs
 *
 * The default, and the only placement until TICKET-UI-03 measured the alternative in the browser.
 */
export const popoverBelowStyles = 'top-full mt-1';

/**
 * Hanging above it instead
 *
 * **Measured, not anticipated.** A `Dialog` panel is `overflow-hidden` over an `overflow-y-auto`
 * body, so an absolutely positioned sheet low in a long form is cut off at the body's edge: on the
 * eighth skill-bonus row of the item form, 191px of a 279px sheet was below the fold. A native
 * `<select>` never had that problem, because its popup is the browser's and escapes the document.
 * Flipping is the cheap fix that keeps everything inside the same containing block — the expensive
 * one is portalling to `document.body`, which this deliberately does not do.
 */
export const popoverAboveStyles = 'bottom-full mb-1';

/** The filter box, set into the top of the sheet */
export const filterStyles = [
  'w-full',
  'px-3 py-2',
  'font-body text-sm',
  'text-ink-900',
  'bg-parchment-100',
  'border-b border-ink-700/30',
  'rounded-t-md',
  'placeholder:text-ink-600/70 placeholder:italic',
  'focus:outline-none focus:bg-parchment-50',
].join(' ');

/**
 * The scrolling list
 *
 * `max-h-60` is the whole answer to 830 item templates: the sheet is a fixed height and the options
 * scroll inside it, so the corpus never decides how tall the popover is.
 */
export const listStyles = ['max-h-60', 'overflow-y-auto', 'py-1'].join(' ');

/** What every option wears, whatever its state */
const optionBaseStyles = [
  'block w-full',
  'px-3 py-1.5',
  'text-left',
  'font-body text-sm',
  'text-ink-900',
  'border-none',
  'cursor-pointer',
  'transition-colors duration-150',
  'focus:outline-none',
].join(' ');

/**
 * The option the arrow keys are standing on
 *
 * Focus never leaves the filter box, so this highlight is the *only* thing telling a keyboard User
 * where `Enter` will land — it is load-bearing rather than decoration, which is why it is the same
 * `parchment-300` `Menu` gives a focused item rather than something fainter.
 */
const activeOptionStyles = 'bg-parchment-300';

/**
 * The rest of the list
 *
 * The ground is spelled out rather than left off, because `bg-transparent` and `bg-parchment-300`
 * are the same specificity and only source order would decide between them — an unprefixed
 * highlight losing to an unprefixed default is a bug you can only see on screen.
 */
const idleOptionStyles = 'bg-transparent hover:bg-parchment-200';

/** The option currently chosen, which reads as chosen even when the arrows have moved on */
const selectedOptionStyles = 'font-semibold';

/**
 * The whole class string one option wears
 *
 * @param isActive - Whether the arrow keys are standing on it
 * @param isSelected - Whether it is the current value
 * @returns The option's class string
 */
export function optionStyles(isActive: boolean, isSelected: boolean): string {
  const active = isActive ? activeOptionStyles : idleOptionStyles;
  const selected = isSelected ? selectedOptionStyles : '';
  return [optionBaseStyles, active, selected].filter(Boolean).join(' ');
}

/** What the sheet says when the filter has narrowed the list to nothing */
export const emptyStyles = ['px-3 py-3', 'font-body text-sm italic', 'text-ink-600'].join(' ');
