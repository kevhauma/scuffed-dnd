/**
 * Inlay Tier Table
 *
 * A gem family's ladder as a table (TICKET-MAT-04) — `MaterialLevelTable`'s counterpart one entity
 * over: one row per rung, the header naming each column once.
 *
 * **A missing rung is drawn as missing.** The table lists the tiers the family *has*, each row
 * headed by its own number, so Zircon's nine rows read 1 … 9 and nothing renders a tenth at zero
 * (TICKET-INL-01). A rung that grants nothing gets an empty Grants cell rather than a `0`.
 *
 * **Why this is a second table rather than the same one with different columns.** A `MaterialLevel`
 * is `{ level, name, bonuses, value }` and an `InlayTier` is `{ tier, bonuses }` — two of the four
 * columns are not shared, and a single component covering both would need its columns supplied as
 * data. That is a `Table` primitive living under `components/config/`, which
 * [D4](../../../../../docs/v4.1_feedback/overview.md#d4--configuration-pages-converge-on-one-shape)
 * rules out. What the two genuinely share is the *shell*, and that is shared, in
 * [configTable.style.ts](../shared/configTable.style.ts).
 *
 * The rows arrive sorted and carrying their **stored** index, which is what edit and delete
 * address — `InlayCard` owns that sort.
 *
 * **Validates: v4 systems/10; Requirements 21.4, 21.5, 21.7**
 */

import type { InlayTier, Stat } from '#shared/types';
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
interface InlayTierRow {
  tier: InlayTier;
  /** The position in `Inlay.tiers` — what the handlers address, not the position drawn */
  index: number;
}

interface InlayTierTableProps {
  /** The family the ladder belongs to — addresses the handlers */
  inlayId: string;
  /** The family's name — names each row's menu */
  inlayName: string;
  /** The ladder in rung order, each row carrying its stored index */
  rows: InlayTierRow[];
  /** The ruleset's stats, for spelling each grant's target */
  stats: Stat[];
  onEditTier: (inlayId: string, tierIndex: number) => void;
  onDeleteTier: (inlayId: string, tierIndex: number) => void;
}

export function InlayTierTable({
  inlayId,
  inlayName,
  rows,
  stats,
  onEditTier,
  onDeleteTier,
}: InlayTierTableProps) {
  return (
    <div className={scrollContainerStyles}>
      <table className={tableStyles}>
        <caption className={captionStyles}>
          <Text variant="body-small-secondary">Tiers of {inlayName}</Text>
        </caption>

        <thead>
          <tr>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Tier</Text>
            </th>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Grants</Text>
            </th>
            <th className={headerCellStyles} scope="col">
              <Text variant="body-small-secondary">Actions</Text>
            </th>
          </tr>
        </thead>

        <tbody>
          {rows.map(({ tier, index }) => {
            const actions = editAndDelete({
              onEdit: () => onEditTier(inlayId, index),
              onDelete: () => onDeleteTier(inlayId, index),
            });

            return (
              // The stored index, not `tier.tier` — see `MaterialLevelTable` and idiom rule 7. It
              // matters slightly more here: a ladder is allowed to have gaps (INL-01), so rung
              // numbers are already not a dense sequence.
              <tr key={index}>
                <th className={rowHeaderCellStyles} scope="row">
                  <Text variant="body-small">{tier.tier}</Text>
                </th>

                {/* Empty rather than a zero: a rung that grants nothing has nothing to say here */}
                <td className={cellStyles}>
                  {tier.bonuses.length > 0 && (
                    <StatModifierBadges modifiers={tier.bonuses} stats={stats} />
                  )}
                </td>

                <td className={actionsCellStyles}>
                  <Menu label={`Actions for tier ${tier.tier} of ${inlayName}`} items={actions} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
