/**
 * Currency Tier Card
 *
 * Displays a single currency tier with reorder controls and edit/delete actions.
 *
 * **Validates: Requirements 10.1, 10.2, 10.3, 21.1-21.5**
 */

import type { CurrencyTier } from '#shared/types';
import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { editAndDelete } from '../shared/rowActionItems';

interface CurrencyTierCardProps {
  tier: CurrencyTier;
  isFirst: boolean;
  isLast: boolean;
  /** What the page is filtered by, marked in the name; blank marks nothing (TICKET-POL-05) */
  searchTerm?: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export function CurrencyTierCard({
  tier,
  isFirst,
  isLast,
  searchTerm = '',
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: CurrencyTierCardProps) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-4">
        {/* Reorder Controls */}
        <div className="flex flex-col gap-1">
          <Button variant="ghost" size="sm" onClick={onMoveUp} disabled={isFirst} className="px-2">
            ▲
          </Button>
          <Button variant="ghost" size="sm" onClick={onMoveDown} disabled={isLast} className="px-2">
            ▼
          </Button>
        </div>

        {/* Tier Info */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <Text variant="body-small" className="text-ink-600">
              Order: {tier.order}
            </Text>
            <Text variant="h5" as="h3">
              <Highlight text={tier.name} term={searchTerm} />
            </Text>
          </div>

          {!isLast && (
            <Text variant="body-small" className="text-ink-600">
              Conversion: {tier.conversionToNext} {tier.name} = 1 (next tier)
            </Text>
          )}

          {isLast && (
            <Text variant="body-small" className="text-ink-600 italic">
              Highest value tier
            </Text>
          )}
        </div>

        {/* Actions — the reorder controls above stay loose, for the reason `StatCard`'s do */}
        <Menu
          label={`Actions for ${tier.name}`}
          items={editAndDelete({
            onEdit: () => onEdit(tier.id),
            onDelete: () => onDelete(tier.id),
          })}
          className="shrink-0"
        />
      </div>
    </Card>
  );
}
