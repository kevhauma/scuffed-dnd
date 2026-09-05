/**
 * What a spell costs, resolved against the ruleset that prices it (TICKET-SPL-04)
 *
 * A `Spell` carries a list of `{ resourceStatId, amount }` rows and nothing else — no pool name, no
 * order, no total. What a surface wants is *"90 Mana"*, which needs the ruleset in hand, so the
 * resolution lives here and is done **at read time** like every other derived value: retitling the
 * Mana pool relabels every Spellbook row and every compendium card on the next render, with nothing
 * invalidated and nothing stored.
 *
 * ## Its own module rather than a corner of `spellbook.ts`
 *
 * That module's subject is *which spells a character has* — the sheet's `FILTER`, keyed on the
 * character. This one's is *what one spell is priced at*, which is a fact about the **ruleset** and
 * is read by a surface that has no character at all. Three callers as it lands — the compendium's
 * `SpellCard`, the play surface's `SpellbookRow` and `spendSpellCost` — which is what makes it a
 * module rather than a helper repeated twice.
 *
 * ## A lost pool is stated, never blanked
 *
 * A cost whose `resourceStatId` names a stat the User has since deleted still reads as a cost —
 * *"90 (a pool this ruleset no longer has)"* — because the number is real and the reference is the
 * broken half. Dropping the row would make an unpayable spell look free, which is the one reading
 * that leaves a Player unable to act. `spellbookOf`'s lost-spell row, one level down.
 *
 * **Validates: v4 systems/13 gap 3; v4.1 D3; v3 Req 49.2**
 */

import type { Configuration, Spell, SpellCost, Stat } from '../types/config';

/** One cost with the pool it names, or with the fact that the ruleset has lost it */
export interface ResolvedSpellCost {
  cost: SpellCost;
  /** The pool the cost names, or `undefined` when this ruleset defines no such stat */
  stat: Stat | undefined;
}

/** What {@link resolveSpellCosts} needs of a ruleset — the stats a cost may name */
type PricingRuleset = Pick<Configuration, 'stats'>;

/** What a cost with no pool behind it reads as, in place of the pool's name */
const LOST_POOL = 'a pool this ruleset no longer has';

/** What a spell nobody has priced reads as — a statement of absence, not a zero */
const UNPRICED = 'unpriced';

/** How several costs are joined into one phrase */
const JOINER = ' · ';

/**
 * The costs a spell carries, or none
 *
 * **The one reader of the optional field**, so *absent means the ruleset does not price this spell*
 * is answered in a single place — `learnedSpellIdsOf`'s and `dreamLevelOf`'s pattern, and for their
 * reason: the card, the row and the cast rule must not each decide what an unpriced spell means.
 *
 * An **empty list reads as absent too**. The editor writes `undefined` rather than `[]`, so a stored
 * empty array came from an imported file — and a spell priced at nothing and a spell priced at
 * nothing-in-particular are the same spell to every caller here.
 *
 * @param spell The compendium entry being priced
 * @returns Its cost rows, or an empty list when it has none
 */
export function spellCostsOf(spell: Pick<Spell, 'costs'>): readonly SpellCost[] {
  const stored = spell.costs;

  return Array.isArray(stored) ? stored : [];
}

/**
 * Each of a spell's costs paired with the pool it names
 *
 * Derived every read and stored nowhere — see the module header. The rows keep the order the User
 * authored them in, because that is the order the editor lists them in and a reordering here would
 * make the two surfaces disagree about one list.
 *
 * @param spell The compendium entry being priced
 * @param config The ruleset whose stats the costs name
 * @returns One resolved row per cost, in the spell's own order
 */
export function resolveSpellCosts(
  spell: Pick<Spell, 'costs'>,
  config: PricingRuleset
): ResolvedSpellCost[] {
  const costs = spellCostsOf(spell);

  return costs.map((cost) => {
    const stat = config.stats.find((candidate) => candidate.id === cost.resourceStatId);

    return { cost, stat };
  });
}

/**
 * What one resolved cost reads as — `90 Mana`, or `90 (a pool this ruleset no longer has)`
 *
 * The bracketed form rather than a bare number, so a broken reference reads as broken instead of as
 * a price with a missing unit.
 */
function oneCostLabel(resolved: ResolvedSpellCost): string {
  const { cost, stat } = resolved;
  const pool = stat === undefined ? `(${LOST_POOL})` : stat.name;

  return `${cost.amount} ${pool}`;
}

/**
 * What a spell's whole price reads as — `90 Mana`, `90 Mana · 2 Stamina`, or `unpriced`
 *
 * One sentence for every surface that states a cost, so the compendium card and the Spellbook row
 * cannot word the same fact two ways.
 *
 * @param resolved The spell's costs, already paired with their pools
 * @returns The phrase, or {@link UNPRICED} when the list is empty
 */
export function spellCostLabel(resolved: readonly ResolvedSpellCost[]): string {
  if (resolved.length === 0) return UNPRICED;

  const parts = resolved.map(oneCostLabel);

  return parts.join(JOINER);
}
