/**
 * Character Card
 *
 * One character in *My Characters*: name, where it plays, and whatever can be done to it from here.
 *
 * **Two rows in one card since TICKET-CHAR-06.** A character in this browser shows its level and
 * races, because this browser holds the rules that derive them; one on the Account shows only where
 * it plays, because its rules are its table's Snapshot and a level derived against the wrong ruleset
 * would be a wrong number rather than a missing one. What each row can do is the entry's answer
 * (`canOpen`, `canDelete`) rather than this component's guess.
 *
 * **Validates: Requirements 11.1, 21.1-21.5**
 */

import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Text } from '../../ui/Text/Text';
import { CharacterSummaryLine } from '../shared/CharacterSummaryLine';
import type { CharacterListEntry } from './characterListEntries';

export interface CharacterCardProps {
  entry: CharacterListEntry;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  className?: string;
}

export function CharacterCard({ entry, onOpen, onDelete, className = '' }: CharacterCardProps) {
  const { id, name, where, canOpen, canDelete, summary } = entry;

  return (
    <Card className={`p-5 ${className}`.trim()}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Text variant="h5" as="h3" className="mb-1">
            {name}
          </Text>
          {summary && <CharacterSummaryLine level={summary.level} raceNames={summary.raceNames} />}
          <Text variant="body-small-secondary" as="p" className="mt-1">
            {where}
          </Text>
        </div>

        <div className="flex shrink-0 gap-2">
          {canOpen && (
            <Button variant="primary" onClick={() => onOpen(id)}>
              Open
            </Button>
          )}
          {canDelete && (
            <Button variant="danger" onClick={() => onDelete(id)}>
              Delete
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
