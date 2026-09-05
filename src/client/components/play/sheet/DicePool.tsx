/**
 * Dice Pool
 *
 * A derived pool drawn as dice: one die glyph per rung that has any, the count beside it, and the
 * flat the ladder could not fill a die with. *"Pick up one d20, one d12, one d6, and add 1."*
 *
 * ## Why it is here and not in `components/ui`
 *
 * It has **one caller** — `RollsSection` — and the house rule introduces no abstraction before its
 * third. A `ui/Dice` primitive today would be a component library entry with a single consumer and
 * no second opinion about what it should look like. If a second surface ever wants dice (a monster
 * block, a shop's damage column), that is the moment to promote it.
 *
 * ## Why the die is not a `GlyphName`
 *
 * `GLYPH_NAMES` is **persisted, import-validated ruleset vocabulary**: an `EquipmentSlotPlacement`
 * stores one, so adding `d20` to that list would put a piece of sheet decoration into stored data
 * and into every ruleset's export forever. The drawing lives here instead, where nothing serialises
 * it (TICKET-ROLL-09).
 *
 * ## One drawing for every die size
 *
 * The glyph is a d20 silhouette and it is used for a d6 too, deliberately. A ladder's rungs are
 * **ruleset data** — a game is free to define `[100, 10]` — so a drawing per size would be a set
 * that cannot be complete, and the rung it could not draw would be the interesting one. The glyph
 * says *die*; the text beside it says which, and that text is the part a Player reads.
 *
 * `aria-hidden` on the drawing, as `Glyph` is and for its reason: `1D20` is real text beside it, and
 * a screen reader announcing "image" once per rung would only be noise.
 *
 * **Validates: Concept 07, Concept 08; Requirements 21.4, 21.5, 22.1, 22.2, 22.6**
 *
 * (21.**4** and 21.**5**, the *feature* component clauses — composes `Text` rather than a raw
 * element, and owns its own layout in the sibling style module. 21.1–21.3 are about **base**
 * components and would be the wrong half to claim. **22.6** — *maintain accessibility standards
 * while applying the medieval theme* — is what the `aria-hidden` decision above answers to.)
 */

import type { DieCount } from '#shared/engine/dice/diceLadder';
import { Text } from '../../ui/Text/Text';
import { dicePoolStyles, dieCountStyles, dieGlyphStyles } from './DicePool.style';

export interface DicePoolProps {
  /** One entry per rung of the ladder, in its order; a rung with `count: 0` is skipped here */
  dice: DieCount[];
  /** What no die could take, as the ladder rounded it */
  flat: number;
}

/**
 * A polyhedral die, on `Glyph`'s 32×32 field
 *
 * A hexagon with a triangular hole — the silhouette a d20 casts, which is the shape the genre uses
 * to mean *die*. `fillRule="evenodd"` cuts the hole rather than painting a second shape in the
 * background colour, which would only be right on one background.
 */
function DieGlyph() {
  return (
    <svg className={dieGlyphStyles} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        fillRule="evenodd"
        d="M16 2 28.1 9v14L16 30 3.9 23V9L16 2Zm0 6.5L8.6 21.5h14.8L16 8.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * How the flat term reads beside the dice
 *
 * `- 3` rather than `+ -3`, the wording `formatLadderNotation` already chose for the same value, so
 * the icons and the ruleset's own phrase spell a negative leftover the same way.
 */
function flatTerm(flat: number): string {
  return flat < 0 ? `- ${Math.abs(flat)}` : `+ ${flat}`;
}

export function DicePool({ dice, flat }: DicePoolProps) {
  // A rung with no dice is dropped **here** and not in the engine: `decomposeValue` keeps every
  // rung so that `showZeroTerms` can decide, and this surface's answer is that there is nothing to
  // pick up for a `0D20`. The notation beside it still honours the ladder's own setting.
  const thrown = dice.filter(({ count }) => count > 0);

  // Nothing to pick up and nothing to add — a pool of zero. The row's notation says so in words
  if (thrown.length === 0 && flat === 0) return null;

  return (
    <span className={dicePoolStyles}>
      {thrown.map(({ size, count }) => (
        <span key={size} className={dieCountStyles}>
          <DieGlyph />
          <Text variant="caption" as="span">
            {count}D{size}
          </Text>
        </span>
      ))}

      {flat !== 0 && (
        <Text variant="caption" as="span">
          {flatTerm(flat)}
        </Text>
      )}
    </span>
  );
}
