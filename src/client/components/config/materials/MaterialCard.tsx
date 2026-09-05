/**
 * Material Card Component
 *
 * One material family: its name, its description, and — behind the disclosure — its level ladder.
 * The ladder is a [table](./MaterialLevelTable.tsx) since TICKET-MAT-04, so ten rungs read as ten
 * rows under one header rather than as ten bordered boxes each repeating *Bonuses:* and *Value:*.
 * The disclosure stays: 24 families each showing a ten-row table at once is the problem it solves.
 *
 * How a value is displayed (Requirement 10.4) belongs to the table, not to this card.
 *
 * **Validates: Requirements 6.4, 21.4, 21.5, 21.7**
 */

import { useState } from 'react';
import type { CurrencyTier, Material, Stat } from '#shared/types';
import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { editAndDelete } from '../shared/rowActionItems';
import { MaterialLevelTable } from './MaterialLevelTable';

interface MaterialCardProps {
  material: Material;
  /** The ruleset's stats, for spelling each tier bonus's target (TICKET-MAT-01) */
  stats: Stat[];
  currencyTiers: CurrencyTier[];
  /** What the page is filtered by, marked in the name; blank marks nothing (TICKET-POL-05) */
  searchTerm?: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onAddLevel: (materialId: string) => void;
  onEditLevel: (materialId: string, levelIndex: number) => void;
  onDeleteLevel: (materialId: string, levelIndex: number) => void;
}

export function MaterialCard({
  material,
  stats,
  currencyTiers,
  searchTerm = '',
  onEdit,
  onDelete,
  onAddLevel,
  onEditLevel,
  onDeleteLevel,
}: MaterialCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // **Drawn in rung order, stored in whatever order the User added to it.** `handleAddLevel` offers
  // `levels.length + 1`, so a ladder that has had a rung deleted and another added draws out of
  // sequence otherwise. The **stored** index travels with each row, because that is what the edit
  // and delete handlers address — and the `map` copies before the `sort`, so this never reorders
  // the store's own array in a render pass (CR-15). `InlayCard` has done this since INL-01.
  const orderedLevels = material.levels
    .map((level, index) => ({ level, index }))
    .sort((first, second) => first.level.level - second.level.level);

  return (
    <Card variant="elevated" className="p-3">
      {/* Material Header */}
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-xs px-1 py-0.5"
            >
              {isExpanded ? '▼' : '▶'}
            </Button>
            <Text variant="body" className="font-semibold">
              <Highlight text={material.name} term={searchTerm} />
            </Text>
            <Text variant="body-small-secondary" className="ml-2">
              ({material.levels.length} level{material.levels.length !== 1 ? 's' : ''})
            </Text>
          </div>
          {material.description && (
            <Text variant="body-small-secondary" as="p" className="ml-8 mt-1">
              {material.description}
            </Text>
          )}
        </div>
        {/* Add Level is just another item in the list, not a prop on the menu */}
        <Menu
          label={`Actions for ${material.name}`}
          items={[
            { label: 'Add Level', onSelect: () => onAddLevel(material.id) },
            ...editAndDelete({
              onEdit: () => onEdit(material.id),
              onDelete: () => onDelete(material.id),
            }),
          ]}
          className="shrink-0"
        />
      </div>

      {/* Material Levels */}
      {isExpanded && (
        <div className="ml-8 mt-3">
          {orderedLevels.length === 0 ? (
            <Text variant="body-small-secondary" className="italic">
              No levels defined yet.
            </Text>
          ) : (
            <MaterialLevelTable
              materialId={material.id}
              materialName={material.name}
              rows={orderedLevels}
              stats={stats}
              currencyTiers={currencyTiers}
              onEditLevel={onEditLevel}
              onDeleteLevel={onDeleteLevel}
            />
          )}
        </div>
      )}
    </Card>
  );
}
