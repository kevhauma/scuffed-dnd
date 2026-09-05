/**
 * Creature vocabularies — the two lists a race's identity is picked from (TICKET-RACE-05)
 *
 * The ruleset holds a list of {@link CreatureTerm} rows per axis — the kinds a creature may be, and
 * the sizes — and a `Race` names one of each **by id**. This module is the read side of that: *what
 * does this ruleset offer*, and *what is this id called*. [`passives.ts`](./passives.ts)'s shape,
 * and for its reason — the sheet, the validator and the editor must not each decide what an absent
 * list means or what a dangling id looks like.
 *
 * Nothing here is persisted. A race stores an id; what a card *shows* is that id resolved against
 * the list at read time, which is what makes renaming `humaniod` relabel every race holding it on
 * the next render rather than requiring a write to each one.
 *
 * ## Absent means none, in one place
 *
 * Both fields are additive-optional and a ruleset that names no vocabulary has neither key. Readers
 * go through {@link creatureTermsOf} rather than writing `config.creatureTypes ?? []` at the call
 * site — `learnedSpellIdsOf`'s, `focusPicksOf`'s and `dreamLevelOf`'s rule.
 *
 * ## A name for an id no row carries is `undefined`, and there is deliberately no `?? id` fallback
 *
 * The three callers want three different things from a dangling id and only one of them wants the
 * raw id. A **race card** shows nothing, because a uuid on a card is worse than a blank; the
 * **validator** quotes the id, because that is the thing the User has to repoint; the **race form**
 * offers it as an option labelled *not in this ruleset's list*, because dropping it is how the next
 * save silently erases the race's kind. Baking one of those three in here would make the other two
 * unpick it.
 *
 * **Validates: v4 systems/14**
 */

import type { Configuration, CreatureList, CreatureTerm } from '../types/config';

/** What {@link creatureTermsOf} needs of a ruleset — the two lists, either of which may be absent */
type CreatureVocabularies = Pick<Configuration, CreatureList>;

/**
 * The terms this ruleset offers on one axis, in the order it holds them
 *
 * Array order **is** display order (see {@link CreatureTerm}); nothing here sorts, because a size
 * list is an axis the User arranged and alphabetising `gargantuan, huge, large, medium` would
 * destroy the one thing it was arranged for.
 *
 * @param config The ruleset holding the vocabularies
 * @param list Which axis — a {@link CreatureList}, which is also the field's name
 * @returns The rows, or an empty list when the ruleset names none
 */
export function creatureTermsOf(
  config: CreatureVocabularies,
  list: CreatureList
): readonly CreatureTerm[] {
  const stored = config[list];

  return Array.isArray(stored) ? stored : [];
}

/**
 * What one term is called, given the list it should be in
 *
 * @param terms The list to look in — what {@link creatureTermsOf} returned
 * @param id The id a race holds, or `undefined` when the race says nothing about that axis
 * @returns The term's name, or `undefined` when the race says nothing or the id names no row
 */
export function creatureTermName(
  terms: readonly CreatureTerm[],
  id: string | undefined
): string | undefined {
  if (id === undefined) return undefined;

  const found = terms.find((term) => term.id === id);
  return found?.name;
}
