/**
 * Material Level Table
 *
 * A material's ladder as a table (TICKET-MAT-04): one row per level, one fact per column, the
 * header naming each column once instead of every row repeating the labels. The v4 corpus is 24
 * families × 10 rungs, and comparing tier 3 against tier 7 is what reading down a column is for —
 * where ten stacked boxes made you read all ten.
 *
 * **Values follow Requirement 10.4 and nothing here formats them.** The amount is shown in the tier
 * it reads most naturally in (`normalizeCurrency` → `formatCurrency`), with the amount the User
 * actually entered kept beside it whenever normalizing moved tiers. The stored value is never
 * rewritten — the column is a rendering of it, not a second copy.
 *
 * **An absent fact is an empty cell.** A level with no bonuses gets a blank Bonuses cell, not a `0`
 * and not a missing row. A value the User entered *as* zero still reads as an amount, because zero
 * is something they said.
 *
 * The rows arrive already sorted and already carrying their **stored** index, which is what the
 * edit and delete handlers address — see `MaterialCard`, which owns that sort.
 * [configTable.style.ts](../shared/configTable.style.ts) carries the shell and the idiom.
 *
 * **Validates: Requirements 6.4, 6.5, 6.6, 10.4, 21.4, 21.5, 21.7**
 */

import { formatCurrency, normalizeCurrency } from '#shared/engine/currency';
import type { CurrencyTier, MaterialLevel, Stat } from '#shared/types';
import { StatModifierBadges } from '../../shared/StatModifierBadges';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import {
  actionsCellStyles,
  captionStyles,
  cellStyles,
  headerCellStyles,
  rowHeaderCellStyles,
  scrollContainerStyles,
  tableStyles,
} from '../shared/configTable.style';
import { editAndDelete } from '../shared/rowActionItems';

/** One drawn row: the rung, and where it sits in the stored ladder */
interface MaterialLevelRow {
  level: MaterialLevel;
  /** The position in `Material.levels` — what the handlers address, not the position drawn */
  index: number;
}

interface MaterialLevelTableProps {
  /** The family the ladder belongs to — addresses the handlers */
  materialId: string;
  /** The family's name — names each row's menu, so forty menus stay told apart */
  materialName: string;
  /** The ladder in display order, each row carrying its stored index */
  rows: MaterialLevelRow[];
  /** The ruleset's stats, for spelling each bonus's target (TICKET-MAT-01) */
  stats: Stat[];
  currencyTiers: CurrencyTier[];
  onEditLevel: (materialId: string, levelIndex: number) => void;
  onDeleteLevel: (materialId: string, levelIndex: number) => void;
}

export function MaterialLevelTable({
  materialId,
  materialName,
  rows,
  stats,
  currencyTiers,
  onEditLevel,
  onDeleteLevel,
}: MaterialLevelTableProps) {
  return (
    <div className={scrollContainerStyles}>
      <table className={tableStyles}>
        <caption className={captionStyles}>
          <Text variant="body-small-secondary">Levels of {materialName}</Text>
        </caption>

        <thead>
          <tr>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Level</Text>
            </th>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Name</Text>
            </th>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Bonuses</Text>
            </th>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Value</Text>
            </th>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Actions</Text>
            </th>
          </tr>
        </thead>

        <tbody>
          {rows.map(({ level, index }) => {
            const natural = normalizeCurrency(level.value, currencyTiers);
            const shown = formatCurrency(natural, currencyTiers);
            const wasMoved = natural.tierId !== level.value.tierId;
            const enteredTier = currencyTiers.find((tier) => tier.id === level.value.tierId);
            const enteredTierName = enteredTier?.name ?? 'Unknown';
            const actions = editAndDelete({
              onEdit: () => onEditLevel(materialId, index),
              onDelete: () => onDeleteLevel(materialId, index),
            });

            return (
              // Keyed on the **stored index**, not on `level.level`, which is what the boxes this
              // replaced used. Nothing in `useMaterialManager` enforces a unique rung number, so a
              // ruleset with two level 3s would collide on a rung key. The cost is that identity
              // shifts for every row after a delete — invisible while a row holds no state but an
              // open ⋮ (idiom rule 7).
              <tr key={index}>
                {/* The rung is what the row is *about*, so it heads the row rather than sitting in
                    it — that is what makes a screen reader say "3, Iron 3, STR: +3" */}
                <th className={rowHeaderCellStyles} scope="row">
                  <Text variant="body-small">{level.level}</Text>
                </th>

                <td className={cellStyles}>
                  <Text variant="body-small">{level.name}</Text>
                </td>

                {/* Empty rather than a zero: a tier that grants nothing has nothing to say here */}
                <td className={cellStyles}>
                  {level.bonuses.length > 0 && (
                    <StatModifierBadges modifiers={level.bonuses} stats={stats} />
                  )}
                </td>

                <td className={cellStyles}>
                  <Text variant="body-small">{shown}</Text>
                  {wasMoved && (
                    <Text variant="caption" className="ml-2">
                      entered as {level.value.amount} {enteredTierName}
                    </Text>
                  )}
                </td>

                <td className={actionsCellStyles}>
                  <Menu
                    label={`Actions for level ${level.level} of ${materialName}`}
                    items={actions}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
