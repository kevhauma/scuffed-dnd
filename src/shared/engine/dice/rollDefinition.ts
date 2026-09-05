/**
 * Roll Definition Pool
 *
 * What one roll definition asks a character to pick up: take the input its expression evaluated to,
 * walk it down the definition's ladder, and report the dice and the phrase that names them
 * (Concepts 07 and 08).
 *
 * Replaces `combatRoll.ts`, which combined a **hand-typed** dice pool with a formula bolted on as a
 * flat bonus. The difference is the ticket that killed it: a stronger character now picks up
 * *bigger dice*, not the same dice plus a bigger number.
 *
 * **The module used to roll them too, and TICKET-ROLL-09 removed that half.** `rollRollDefinition`
 * evaluated, decomposed, threw and reported a total; the throw is a physical act at the table now
 * ([D2](../../../../docs/v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)),
 * so what survives is the derivation — the part that was actually hard, and the part a sheet needs.
 * There is no randomness left in this file.
 *
 * **Validates: Concepts 07, 08**
 */

import type { Configuration, RollDefinition } from '../../types/config';
import type { FormulaError } from '../../types/formula';
import { formulaError, withSource } from '../formula/errors';
import type { LadderDecomposition } from './diceLadder';
import { decomposeValue, formatLadderNotation } from './diceLadder';

/**
 * A roll's pool: the decomposition and the string that names it
 *
 * Both halves together because they are one answer to one question — "what does this roll throw?"
 * — and separating them is how the label and the dice would come to disagree.
 */
export interface RollPoolResult {
  decomposition: LadderDecomposition;
  notation: string;
}

/**
 * What a roll asks for at a given input (Concept 07, Concept 08)
 *
 * **The one place a pool is derived.** The sheet's `useCharacterSheet` calls it and reads *both*
 * halves of the answer — the counts become the row's dice and the string becomes its notation — so
 * the icons and the phrase cannot disagree, being one computation rather than two that agree by
 * inspection. That was the claim while the second reader was the resolver, and it is still the
 * claim now that the second reader is the same row's own label (TICKET-ROLL-09).
 *
 * @param roll - The definition being read
 * @param input - Its already-calculated input value
 * @param config - The configuration, for the ladder lookup
 * @returns The pool, or a `FormulaError` naming the roll when its ladder is gone
 */
export function rollPool(
  roll: RollDefinition,
  input: number,
  config: Configuration
): RollPoolResult | FormulaError {
  const ladder = (config.diceLadders ?? []).find((candidate) => candidate.id === roll.ladderId);

  if (!ladder) {
    // A ruleset problem the validator also reports, and the guarded delete normally prevents — but
    // an imported file can arrive already broken, and a roll with no ladder cannot produce dice
    return withSource(formulaError('not-evaluable', 'This roll has no dice ladder'), {
      kind: 'roll',
      id: roll.id,
      name: roll.name,
    });
  }

  const decomposition = decomposeValue(input, ladder);
  const notation = formatLadderNotation(decomposition, ladder);

  return { decomposition, notation };
}
