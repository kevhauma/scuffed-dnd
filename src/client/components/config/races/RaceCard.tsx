/**
 * Race Card Component
 *
 * One race's stat block, plus the total the sheet checks against (Concept 04, Concept 01's
 * six-core total). Every configured stat gets a cell, at 0 when the race says nothing about it,
 * so two races read as comparable blocks rather than as two differently-shaped lists.
 *
 * **Validates: Concept 04; Requirements 21.4, 21.5**
 */

import { Fragment, useMemo } from 'react';
import { creatureTermName } from '#shared/engine/creatureTerms';
import type { CreatureTerm, Race, Stat } from '#shared/types';
import { Card } from '../../ui/Card/Card';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { editAndDelete } from '../shared/rowActionItems';

interface RaceCardProps {
  race: Race;
  /** The ruleset's stats, in display order */
  availableStats: Stat[];
  /** The ruleset's creature sizes — what `race.size`'s id is resolved against */
  creatureSizes: readonly CreatureTerm[];
  /** The ruleset's creature types — what `race.type`'s id is resolved against */
  creatureTypes: readonly CreatureTerm[];
  /**
   * What the page is filtered by; blank marks nothing (TICKET-POL-05).
   *
   * Marked in the name and in the identity line, which are the three fields the panel searches.
   */
  searchTerm?: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export function RaceCard({
  race,
  availableStats,
  creatureSizes,
  creatureTypes,
  searchTerm = '',
  onEdit,
  onDelete,
}: RaceCardProps) {
  /**
   * The block's total, and the total over just the stats the ruleset counts
   *
   * `countsTowardTotal` is the six-core rule Concept 01 confirms — it is what makes "human 60,
   * elf 64" checkable against the sheet rather than a number only this app agrees with.
   */
  /**
   * The identity words this race states, in the order the card reads them
   *
   * Built as a list rather than joined into one string so each word can be marked on its own
   * (TICKET-POL-05) — the panel searches both, and a race found by typing `construct` has to show
   * where the word was. Keyed by which field it came from, since a ruleset may legitimately spell a
   * size and a kind the same.
   *
   * **Resolved from ids, and a dangling one shows nothing** (TICKET-RACE-05). The race holds a
   * `CreatureTerm.id` now, so the word is read off the vocabulary at render time — which is what
   * makes renaming `humaniod` relabel every card holding it without a single write. An id the
   * ruleset no longer holds resolves to `undefined` and contributes no word: a uuid on a card is
   * worse than a blank, and the *report* is where a dangling reference is named
   * (`engine/validator.ts`), where it can be acted on.
   */
  const identityWords: { field: string; word: string }[] = [];
  const sizeName = creatureTermName(creatureSizes, race.size);
  const typeName = creatureTermName(creatureTypes, race.type);
  if (sizeName !== undefined) identityWords.push({ field: 'size', word: sizeName });
  if (typeName !== undefined) identityWords.push({ field: 'type', word: typeName });

  const totals = useMemo(() => {
    const all = availableStats.reduce((sum, stat) => sum + (race.statValues[stat.id] ?? 0), 0);
    const counted = availableStats
      .filter((stat) => stat.countsTowardTotal)
      .reduce((sum, stat) => sum + (race.statValues[stat.id] ?? 0), 0);
    return { all, counted };
  }, [race.statValues, availableStats]);

  return (
    <Card variant="bordered" className="p-4">
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <Text variant="h5" as="h3" className="mb-1">
            <Highlight text={race.name} term={searchTerm} />
          </Text>
          {race.description && (
            <Text variant="body-small-secondary" as="p" className="mb-2">
              {race.description}
            </Text>
          )}
          {/* The creature identity, when the race states any of it (TICKET-RACE-03). The challenge
              rate is deliberately **not** here: it is stored because the workbook has it and built
              on nothing, so the editor is its one reader. */}
          {identityWords.length > 0 && (
            <Text variant="body-small-secondary" as="p" className="mb-2">
              {/* `Fragment` rather than a `<span>` wrapper: with no term `Highlight` renders bare
                  text, so the line stays a run of text nodes and reads exactly as the joined
                  string it replaced — which is what keeps an unfiltered card unchanged */}
              {identityWords.map(({ field, word }, index) => (
                <Fragment key={field}>
                  {index > 0 && ' · '}
                  <Highlight text={word} term={searchTerm} />
                </Fragment>
              ))}
            </Text>
          )}
        </div>
        <Menu
          label={`Actions for ${race.name}`}
          items={editAndDelete({
            onEdit: () => onEdit(race.id),
            onDelete: () => onDelete(race.id),
          })}
          className="shrink-0"
        />
      </div>

      {availableStats.length === 0 ? (
        <div className="p-3 bg-parchment-100 rounded">
          <Text variant="body-small-secondary">This ruleset defines no stats.</Text>
        </div>
      ) : (
        <div className="space-y-2">
          <Text variant="body-small-secondary" className="mb-2">
            Stat Block:
          </Text>
          <div className="grid grid-cols-2 gap-2">
            {availableStats.map((stat) => (
              <div
                key={stat.id}
                className="flex justify-between items-center p-2 bg-parchment-100 rounded"
              >
                <Text variant="body-small">{stat.name}</Text>
                <Text variant="body-small" className="font-semibold text-ink-700">
                  {race.statValues[stat.id] ?? 0}
                </Text>
              </div>
            ))}
          </div>
        </div>
      )}

      {availableStats.length > 0 && (
        <div className="mt-4 pt-4 border-t border-stone-200">
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <Text variant="body-small-secondary">Counted total:</Text>
              <Text variant="body-small" className="font-semibold text-forest">
                {totals.counted}
              </Text>
            </div>
            <div className="flex items-center gap-2">
              <Text variant="body-small-secondary">All stats:</Text>
              <Text variant="body-small" className="font-semibold text-ink-700">
                {totals.all}
              </Text>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
