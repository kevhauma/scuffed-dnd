/**
 * Constant Card
 *
 * One constant: what it is called in a formula, what it is worth, why it exists, and — Concept
 * 05's editor requirement — **what breaks if you change it**. The usage list is the blast radius,
 * so it sits on the card rather than behind the delete dialog: the point of naming a balance lever
 * is knowing what turning it moves.
 *
 * The references are handed in already resolved; this derives nothing.
 *
 * **Validates: Concept 05; Concept 00 §6; Requirements 21.1-21.5**
 */

import type { EntityReference } from '#shared/engine/dependencies';
import type { Constant } from '#shared/types';
import { Card } from '../../ui/Card/Card';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { editAndDelete } from '../shared/rowActionItems';
import { UsageList } from '../shared/UsageList';

interface ConstantCardProps {
  constant: Constant;
  /** Formulas naming this constant, from the reference walker */
  usages: EntityReference[];
  /**
   * What the page is filtered by; blank marks nothing (TICKET-POL-05).
   *
   * Marked in all three searched fields — the display name, the formula identifier and the value —
   * because "which of these is the 3?" is a real question this page answers, and the number lighting
   * up is the whole answer.
   */
  searchTerm?: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ConstantCard({
  constant,
  usages,
  searchTerm = '',
  onEdit,
  onDelete,
}: ConstantCardProps) {
  const writtenValue = `${constant.value}`;

  return (
    <Card variant="bordered" className="p-4">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex-1">
          <Text variant="h5" as="h3" className="mb-1">
            <Highlight text={constant.displayName} term={searchTerm} />
          </Text>
          <Text variant="highlight" as="span">
            const.
            <Highlight text={constant.name} term={searchTerm} />
          </Text>
        </div>

        <div className="flex items-center gap-2">
          <Text variant="h4" as="p" className="text-forest">
            <Highlight text={writtenValue} term={searchTerm} />
          </Text>
          {constant.unit && (
            <Text variant="body-small-secondary" as="span">
              {constant.unit}
            </Text>
          )}
        </div>

        <Menu
          label={`Actions for ${constant.displayName}`}
          items={editAndDelete({
            onEdit: () => onEdit(constant.id),
            onDelete: () => onDelete(constant.id),
          })}
          className="shrink-0"
        />
      </div>

      <Text variant="body-small-secondary" as="p" className="mb-3">
        {constant.description}
      </Text>

      <div className="pt-3 border-t border-stone-200">
        <UsageList usages={usages} emptyMessage="No formula names this constant yet." />
      </div>
    </Card>
  );
}
