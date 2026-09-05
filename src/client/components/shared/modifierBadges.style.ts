/**
 * Modifier Badge Styles
 *
 * The two tones are the whole visual argument: forest reads as "this helps", crimson as "this
 * costs you", so a tier's trade-offs are legible without reading a single number.
 *
 * It was shared by both badge lists — `StatModifierBadges` over a material or inlay tier's stat
 * rows, and `SkillBonusBadges` over an item template's skill vector (TICKET-ITEM-01) — as one style
 * module because a bonus is a bonus, and a template's `+2` must not read differently from a
 * material's.
 *
 * **One consumer since TICKET-ITEM-03, and it is deliberately not collapsed back into it.** The
 * item catalog became a table with a column per skill, so a template's vector is a number in a cell
 * rather than a chip — the ticket's own note said the badge treatment does not scale to a cell —
 * and `SkillBonusBadges` went with `ItemCard`, which was its only production consumer. What remains
 * is `StatModifierBadges` in MAT-04's two ladders. Folding these four constants into that component
 * would be a change with no reader and would have to be undone the moment a second badge list
 * exists; leaving them here costs a file and keeps the argument above written down.
 */

export const containerStyles = ['flex', 'flex-wrap', 'gap-2'].join(' ');

export const badgeStyles = ['text-xs', 'px-2', 'py-1', 'rounded', 'border'].join(' ');

export const bonusToneStyles = ['bg-forest/10', 'text-forest', 'border-forest'].join(' ');

export const penaltyToneStyles = ['bg-crimson/10', 'text-crimson', 'border-crimson'].join(' ');
