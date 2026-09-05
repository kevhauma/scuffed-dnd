/**
 * Dice Pool styles (TICKET-ROLL-09)
 *
 * Sibling of the component rather than a `components/ui` entry, for the reason the component's own
 * header gives: one caller, and the house rule introduces no abstraction before its third.
 */

/**
 * The row of rungs
 *
 * Wraps, because a ruleset is free to define a five-rung ladder and a sheet column on a phone is
 * not free to grow — a pool that overflowed would push the roll's name off its own row.
 */
export const dicePoolStyles = 'flex flex-wrap items-center gap-x-2 gap-y-1';

/** One rung — the die and how many of it, tied together so a wrap never splits the pair */
export const dieCountStyles = 'flex items-center gap-1';

/**
 * The die itself
 *
 * `text-ink-700` rather than the row's near-black: the glyph is repeated once per rung and reads as
 * a bullet for the count beside it, which is the number the Player is actually after. Sized in `em`
 * so it tracks the caption it sits next to rather than needing a second decision here.
 */
export const dieGlyphStyles = 'h-[1.1em] w-[1.1em] shrink-0 text-ink-700';
