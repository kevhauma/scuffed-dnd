/**
 * Creature Terms Tests (TICKET-RACE-05)
 *
 * The two questions three callers ask of a vocabulary — *what does this ruleset offer* and *what is
 * this id called* — and the two answers that are easy to get wrong: an absent list is none rather
 * than a crash, and an id no row carries is `undefined` rather than the id itself.
 */

import { describe, expect, it } from 'vitest';
import type { Configuration, CreatureTerm } from '../types/config';
import { CREATURE_LIST } from '../types/config';
import { creatureTermName, creatureTermsOf } from './creatureTerms';

/** Only the two fields this module reads, which is all its parameter type asks for */
type Vocabularies = Pick<Configuration, 'creatureTypes' | 'creatureSizes'>;

const TYPES: CreatureTerm[] = [
  { id: 'type-humaniod', name: 'humaniod', description: 'People-shaped' },
  { id: 'type-ooze', name: 'Ooze' },
];

describe('creatureTermsOf', () => {
  it('returns the vocabulary the ruleset holds, in its own order', () => {
    const config: Vocabularies = { creatureTypes: TYPES };

    const found = creatureTermsOf(config, CREATURE_LIST.TYPES);

    expect(found).toEqual(TYPES);
  });

  it('never sorts, because the order is the data', () => {
    // A size list is an axis the User arranged — `tiny → gargantuan` — so alphabetising it here
    // would destroy the one thing it was arranged for
    const config: Vocabularies = {
      creatureSizes: [
        { id: 'size-tiny', name: 'tiny' },
        { id: 'size-huge', name: 'huge' },
        { id: 'size-medium', name: 'medium' },
      ],
    };

    const names = creatureTermsOf(config, CREATURE_LIST.SIZES).map((term) => term.name);

    expect(names).toEqual(['tiny', 'huge', 'medium']);
  });

  it('reads an absent vocabulary as none', () => {
    // Absent means none, answered here rather than by a `?? []` at each of the three call sites
    const found = creatureTermsOf({}, CREATURE_LIST.SIZES);

    expect(found).toEqual([]);
  });

  it('answers per list, so naming one vocabulary says nothing about the other', () => {
    const config: Vocabularies = { creatureTypes: TYPES };

    const sizes = creatureTermsOf(config, CREATURE_LIST.SIZES);

    expect(sizes).toEqual([]);
  });
});

describe('creatureTermName', () => {
  it('resolves an id to the word a card shows', () => {
    const found = creatureTermName(TYPES, 'type-ooze');

    expect(found).toBe('Ooze');
  });

  it('answers undefined for a race that says nothing about that axis', () => {
    const unsaid = creatureTermName(TYPES, undefined);

    expect(unsaid).toBeUndefined();
  });

  it('answers undefined for an id no row carries, rather than falling back to the id', () => {
    // Deliberately **no** `?? id` here: the three callers want three different things from a
    // dangling id — the card shows nothing, the validator quotes it, the race form offers it as an
    // unlisted option — so baking one in would make the other two unpick it
    const dangling = creatureTermName(TYPES, 'type-gone');

    expect(dangling).toBeUndefined();
  });
});
