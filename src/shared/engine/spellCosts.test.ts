/**
 * What a spell costs, resolved against the ruleset that prices it (TICKET-SPL-04)
 *
 * Three questions, and each is a decision rather than plumbing: what *absent* means, what a cost
 * whose pool the ruleset has lost reads as, and how several of them are joined. The label is the
 * sentence three surfaces show, so it is asserted character for character here rather than through
 * any of them.
 *
 * **Validates: v4 systems/13 gap 3; v4.1 D3; v3 Req 49.2**
 */

import { describe, expect, it } from 'vitest';
import type { Spell, Stat } from '../types/config';
import { resolveSpellCosts, spellCostLabel, spellCostsOf } from './spellCosts';

function aPool(id: string, name: string): Stat {
  return {
    id,
    name,
    abbreviation: name.slice(0, 3).toUpperCase(),
    description: '',
    order: 0,
    countsTowardTotal: false,
    isResource: true,
    rounding: 'none',
  };
}

const MANA = aPool('stat-mana', 'Mana');
const STAMINA = aPool('stat-stamina', 'Stamina');
const RULES = { stats: [MANA, STAMINA] };

/** A spell priced however the case needs it, with the rest of the entry out of the way */
function priced(costs?: Spell['costs']): Spell {
  return { id: 'spell-1', name: 'Firebolt', rangeTime: '', effectTemplate: '', costs };
}

/** The label a spell reads as, which is the two functions used the way every caller uses them */
function labelOf(spell: Spell): string {
  const resolved = resolveSpellCosts(spell, RULES);

  return spellCostLabel(resolved);
}

describe('spellCostsOf', () => {
  it('reads an absent list as none, so nothing else has to decide what absent means', () => {
    const unpriced = priced(undefined);

    expect(spellCostsOf(unpriced)).toEqual([]);
  });

  it('reads an empty list the same way an absent one reads', () => {
    // The editor writes `undefined`; `[]` arrives by import, and a spell priced at
    // nothing-in-particular is the same spell whichever shape of nothing it carries
    const emptied = priced([]);

    expect(spellCostsOf(emptied)).toEqual([]);
  });

  it('hands back what the spell holds, in the order the User authored it', () => {
    const rows = [
      { resourceStatId: STAMINA.id, amount: 2 },
      { resourceStatId: MANA.id, amount: 90 },
    ];
    const spell = priced(rows);

    expect(spellCostsOf(spell)).toEqual(rows);
  });
});

describe('resolveSpellCosts', () => {
  it('pairs each cost with the pool it names', () => {
    const spell = priced([{ resourceStatId: MANA.id, amount: 90 }]);
    const resolved = resolveSpellCosts(spell, RULES);

    expect(resolved).toHaveLength(1);
    expect(resolved[0].stat).toEqual(MANA);
    expect(resolved[0].cost.amount).toBe(90);
  });

  it('keeps a row whose stat the ruleset no longer has, rather than dropping it', () => {
    // Dropping it would make an unpayable spell look free, which is the one reading a Player
    // cannot act on — `spellbookOf`'s lost-spell row, one level down
    const spell = priced([{ resourceStatId: 'stat-gone', amount: 90 }]);
    const resolved = resolveSpellCosts(spell, RULES);

    expect(resolved).toHaveLength(1);
    expect(resolved[0].stat).toBeUndefined();
  });

  it('pairs a cost with a stat that is not a pool, leaving the judgement to its readers', () => {
    // `engine/validator.ts` warns and `spendSpellCost` refuses; this only says which stat it is,
    // because a resolver that filtered would hide the very row the warning is about
    const strength: Stat = { ...aPool('stat-str', 'Strength'), isResource: false };
    const spell = priced([{ resourceStatId: strength.id, amount: 5 }]);
    const resolved = resolveSpellCosts(spell, { stats: [strength] });

    expect(resolved[0].stat).toEqual(strength);
  });
});

describe('spellCostLabel', () => {
  it('states one cost as the amount and the ruleset’s own pool name', () => {
    // The pool's name, never the word "mana" — a table playing with Vigor reads Vigor (v3 Req 49.2)
    const spell = priced([{ resourceStatId: MANA.id, amount: 90 }]);

    const label = labelOf(spell);
    expect(label).toBe('90 Mana');
  });

  it('joins several costs in the order they were authored', () => {
    const spell = priced([
      { resourceStatId: MANA.id, amount: 90 },
      { resourceStatId: STAMINA.id, amount: 2 },
    ]);

    const label = labelOf(spell);
    expect(label).toBe('90 Mana · 2 Stamina');
  });

  it('says unpriced rather than showing a zero the ruleset does not contain', () => {
    const spell = priced(undefined);

    const label = labelOf(spell);
    expect(label).toBe('unpriced');
  });

  it('says a zero the User did author, which is a different statement from unpriced', () => {
    const free = priced([{ resourceStatId: MANA.id, amount: 0 }]);

    const label = labelOf(free);
    expect(label).toBe('0 Mana');
  });

  it('states a cost whose pool is gone rather than leaving the number without a unit', () => {
    const spell = priced([{ resourceStatId: 'stat-gone', amount: 90 }]);

    const label = labelOf(spell);
    expect(label).toBe('90 (a pool this ruleset no longer has)');
  });
});
