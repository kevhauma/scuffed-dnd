/**
 * Rolls Section
 *
 * Each roll definition's derived pool — the dice to pick up, how many of each, and the phrase the
 * ruleset spells them with (Concept 08). Grouped by `category`, ordered by `order`.
 *
 * The pool is the **derivation**, not a bonus: `Melee 1D20 + 1D12 + 1D6 + 1`. That is the whole of
 * TICKET-ROLL-06 in one line — raise a stat and the row changes, because the dice come from the
 * character rather than from a number typed into the ruleset.
 *
 * **There is no roll button, for any reader** (TICKET-ROLL-09,
 * [D2](../../../../../docs/v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)).
 * Rolling is a physical act at the table, so the app has nothing to offer that a hand and a die do
 * not do better. TICKET-DM-05 had already drawn this row without controls for a table's DM, on the
 * reasoning that *a live-looking roll button is the most misleading control on the page*; that
 * branch is now the only branch, and a Player and a DM read an identical section. Nothing here is
 * conditional on who is looking.
 *
 * `21.4, 21.5` rather than `21.1-21.5`: this is a feature component, and 21.1–21.3 are the clauses
 * about what a **base** component may style — the same reading its new `DicePool` sibling records,
 * applied here because this line was being reshaped anyway (ROLL-09 review).
 *
 * **Validates: Concept 08; Requirements 13.4, 16.6, 21.4, 21.5; v3 Req 42.7, 49.10**
 */

import { Card } from '../../ui/Card/Card';
import { ErrorChip } from '../../ui/ErrorChip/ErrorChip';
import { Text } from '../../ui/Text/Text';
import { DicePool } from './DicePool';
import type { RollGroup } from './useCharacterSheet';

export interface RollsSectionProps {
  rollGroups: RollGroup[];
}

export function RollsSection({ rollGroups }: RollsSectionProps) {
  return (
    <Card className="p-6">
      <Text variant="h4" as="h2" className="mb-3">
        Rolls
      </Text>

      {rollGroups.length === 0 ? (
        <Text variant="body-small-secondary">This ruleset defines no rolls.</Text>
      ) : (
        rollGroups.map((group) => (
          <div key={group.label} className="mb-4 last:mb-0">
            {/* Only worth a heading when there is more than one group to tell apart */}
            {rollGroups.length > 1 && (
              <Text variant="body-small-secondary" as="h3" className="mb-1 capitalize">
                {group.label}
              </Text>
            )}

            {group.rolls.map((roll) => (
              <div key={roll.id} className="border-b border-stone-200 py-2 last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <Text variant="body-small" as="span">
                    {roll.name}
                  </Text>

                  <div className="flex flex-wrap items-center gap-2">
                    {roll.notation.error !== null ? (
                      /* A pool that could not be derived chips with its reason and shows no dice —
                         exactly as it did when there was a button to disable */
                      <ErrorChip label="pool unavailable" detail={roll.notation.error} />
                    ) : (
                      <>
                        {/* The dice, then the ruleset's own phrase for them: the icons say what to
                            pick up, and the notation is the string `showZeroTerms` governs, so a
                            ladder that wants `0D20` written out still gets it */}
                        <DicePool dice={roll.dice} flat={roll.flat} />

                        {roll.notation.text !== null && (
                          <Text variant="highlight" as="span">
                            {roll.notation.text}
                          </Text>
                        )}

                        <Text variant="caption" as="span">
                          input {roll.input.value}
                        </Text>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))
      )}
    </Card>
  );
}
