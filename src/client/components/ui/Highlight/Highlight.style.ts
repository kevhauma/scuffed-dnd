/**
 * Highlight Component Styles
 *
 * A matched span is the passage somebody ran a wet brush of ink over — `amber` at low opacity, the
 * candle-light this theme already uses for *look here* (a focus ring, a prerequisite note), rather
 * than a browser's default acid yellow.
 *
 * **There is no `baseStyles` here, and that is deliberate rather than an omission.** `Highlight`
 * renders a fragment of text nodes and `<mark>`s and has no outermost element of its own, so there
 * is nothing for Requirement 21.3 to be violated *on* — the constant the library-wide convention
 * test looks for would be a class string attached to nothing. The one style below is intrinsic to
 * the mark itself: colour, radius, and the hair of padding that keeps the ink off the letters.
 */

/** The wet-ink wash over one matched span */
export const markStyles = ['rounded-sm', 'bg-amber/40', 'px-0.5', 'text-ink-900'].join(' ');
