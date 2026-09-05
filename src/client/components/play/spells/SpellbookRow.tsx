/**
 * Spellbook Row
 *
 * One learned spell as the workbook's `Spellbook` sheet lays it out: name, cost, range/time and
 * effect — plus the two controls the app adds, *Cast* and *Unlearn* (v4 systems/13, TICKET-SPL-02).
 *
 * **The cost states the ruleset's own pool names** (TICKET-SPL-04). It read `90 mana` before — an
 * English word this file hard-coded, on a sheet whose pool a User may rename, translate or not have.
 * A spell carries `{ resourceStatId, amount }` costs now, so the row reads *"90 Mana"* out of the
 * ruleset and a table playing with *Vigor* and *Focus* says so with no code change (v3 Req 49.2,
 * v1.0 Req 20). The phrase is `spellCostLabel`'s, resolved by the hook.
 *
 * **The effect is resolved for this caster** (TICKET-SPL-03). 326 of the sheet's 418 effect cells
 * are formulas concatenating prose around computed numbers, so an effect is template text whose
 * `{placeholders}` are evaluated against the character reading it (v4 D4) — *"a 55-foot-radius
 * sphere … takes 11 fire damage"* is 11 **for them**. The resolution is the hook's; this component
 * is handed segments and hands them to `ResolvedTemplate`, the one rendering the config panel's
 * preview also uses, so what an author saw is what a Player reads.
 *
 * A placeholder that cannot be worked out — a stat the ruleset lost — becomes an error chip inside
 * an otherwise intact sentence rather than blanking the row (Concept 00 §7).
 *
 * **A row whose spell the ruleset has lost is still a row.** `spellbookOf` resolves such an id to an
 * entry with no spell behind it rather than dropping it, and drawing it is what makes it clearable:
 * the Player is the only one who can take it out of their book, and *Cast* is the one control that
 * goes away, because there is nothing left to price.
 *
 * Cited as **v3 Req 49.2** rather than v1.0 Req 20.2: 20.2 is *"SHALL NOT include any predefined
 * Stats"*, which is about the ruleset's contents, not about display text. 49.2 is the one that says
 * the app hard-codes no stat name and makes no reference to *health*, *hit points* or *mana* as
 * concepts — which is exactly what deleting the word from this row satisfies (SPL-04 review).
 *
 * **Validates: v4 systems/13 gaps 2, 3; v3 Req 49.2; Requirements 21.1-21.5**
 */

import type { ResolvedSegment } from '#shared/engine/formula/template';
import type { SpellbookEntry } from '#shared/engine/spellbook';
import { ResolvedTemplate } from '../../shared/ResolvedTemplate';
import { Button } from '../../ui/Button/Button';
import { Text } from '../../ui/Text/Text';

export interface SpellbookRowProps {
  entry: SpellbookEntry;
  /**
   * The effect with its placeholders filled in for this caster, or none when there is nothing to say
   *
   * Passed in rather than resolved here for the reason `CarriedBuild.label` is: the numbers come
   * from the character, the component draws a row, and a component that reached for the engine
   * would be a second place deciding what a spell does.
   */
  effect: ResolvedSegment[];
  /**
   * What the spell costs, in the ruleset's own words — `90 Mana`, `90 Mana · 2 Stamina`, `unpriced`
   *
   * Resolved by the hook for {@link SpellbookRowProps.effect}'s reason, and stated whatever it says:
   * an unpriced spell reads *unpriced* rather than showing a `0` the ruleset does not contain, and
   * a cost naming a deleted pool says so rather than going blank.
   */
  cost: string;
  /**
   * Spend this spell's pools, or absent when this reader may not (TICKET-DM-05)
   *
   * **Offered whatever the cost says.** The `canCast` prop that used to disable it went with the
   * pool selector at TICKET-SPL-04 — there is no longer a *no pool chosen* state to disable for, and
   * every remaining reason a cast cannot go through is a sentence the Kernel refuses with, which a
   * Player can act on where a dead button cannot.
   */
  onCast?: (spellId: string) => void;
  /** Take this spell out of the book. Absent with {@link SpellbookRowProps.onCast}. */
  onUnlearn?: (spellId: string) => void;
}

export function SpellbookRow({ entry, effect, cost, onCast, onUnlearn }: SpellbookRowProps) {
  const { spell } = entry;

  return (
    <div className="border-stone-200 border-b py-2 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <Text variant="body-small" as="span">
            {spell?.name ?? 'A spell this ruleset no longer has'}
          </Text>
          {spell && (
            <Text variant="caption" as="span">
              {cost}
              {spell.rangeTime === '' ? '' : ` · ${spell.rangeTime}`}
            </Text>
          )}
        </div>

        {/* The container goes with its buttons (TICKET-DM-05): a reader with neither handler would
            otherwise get an empty flex box holding the row's `justify-between` open against nothing */}
        {(onCast || onUnlearn) && (
          <div className="flex gap-2">
            {/* Offered even when the spell is unpriced: the Kernel's refusal names *why* it cannot be
                cast, which is a sentence the Player can act on where a missing button is not */}
            {spell && onCast && (
              <Button variant="secondary" size="sm" onClick={() => onCast(entry.spellId)}>
                Cast
              </Button>
            )}
            {onUnlearn && (
              <Button variant="danger" size="sm" onClick={() => onUnlearn(entry.spellId)}>
                Unlearn
              </Button>
            )}
          </div>
        )}
      </div>

      {effect.length > 0 && <ResolvedTemplate segments={effect} className="mt-1" />}
    </div>
  );
}
