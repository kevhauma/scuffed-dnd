/**
 * Creature Term Table
 *
 * One creature vocabulary — the kinds a race may be, or the sizes — as a table (TICKET-RACE-05).
 * The milestone's third table, following the idiom in
 * [configTable.style.ts](../shared/configTable.style.ts).
 *
 * **One component instantiated twice, which is not the thing rule 1 forbids.** `MaterialLevelTable`
 * and `InlayTierTable` are two components because a `MaterialLevel` and an `InlayTier` share two of
 * four columns; a creature type and a creature size are the *same shape* — both are
 * `{ id, name, description? }` — so one table drawing both is one table, not a generic renderer
 * driven by a column array. The columns here are still written out literally as JSX, which is what
 * rule 1 is actually about.
 *
 * ## Four readings of the idiom, recorded rather than left for the next table to guess
 *
 * - **Keys are `term.id`**, not the stored index. That is ITEM-03's correction to rule 7 applied
 *   again: the compromise binds only where a row has no identity of its own, and these rows are the
 *   entity the whole ticket exists to give one to.
 * - **An absent description is an empty cell** (rule 4), and ITEM-03's `Unassigned` carve-out
 *   deliberately does **not** extend here. That carve-out is for *unfinished work* — all 830
 *   templates need a slot before a build can be worn — where a term with no description is a
 *   complete row: the sheet's vocabulary has no descriptions at all, and there is nothing for the
 *   User to do about it.
 * - **No `ui/Highlight`** (rule 6's second half). The panel's search predicate matches *races*, not
 *   terms — a term's name reaches it only through the race that holds it — so marking a word here
 *   would claim a match the search never made.
 * - **No focusable scroll container.** ITEM-03 took `role="region"` and `tabIndex={0}` because
 *   forty-eight columns guarantee an overflow; three columns do not overflow at any width worth
 *   designing for, so this follows MAT-04 rather than ITEM-03 — the asymmetry is the rule applied.
 *
 * **The reorder arrows are loose, before the ⋮, and that is a stated extension to idiom rule 3**,
 * which says the actions cell holds a `ui/Menu`. It holds two ghost buttons *and* the menu here, on
 * `StatCard`'s precedent (TICKET-UI-02): a menu closes on each activation, so moving `gargantuan`
 * three places would be three open-and-pick cycles, and these are the keyboard path. A vocabulary
 * whose order is an axis is the first table where the two rules meet; the answer is `StatCard`'s.
 *
 * Presentational over a `terms` prop that already arrived in the ruleset's own order (rule 5) —
 * nothing here sorts, because the order *is* the data.
 *
 * **Validates: Requirements 21.4, 21.5, 21.7; v4 systems/14**
 */

import type { CreatureTerm } from '#shared/types';
import { Button } from '../../ui/Button/Button';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { ColumnHeader } from '../shared/ColumnHeader';
import {
  actionsCellStyles,
  captionStyles,
  cellStyles,
  rowHeaderCellStyles,
  scrollContainerStyles,
  tableStyles,
} from '../shared/configTable.style';
import { editAndDelete } from '../shared/rowActionItems';

interface CreatureTermTableProps {
  /** What this vocabulary is called — "Creature Types". Names the table's caption */
  subject: string;
  /** The vocabulary in the ruleset's own order */
  terms: readonly CreatureTerm[];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  /** Move one term up (`-1`) or down (`1`) — the keyboard half of reordering */
  onMove: (id: string, delta: number) => void;
}

export function CreatureTermTable({
  subject,
  terms,
  onEdit,
  onDelete,
  onMove,
}: CreatureTermTableProps) {
  const lastIndex = terms.length - 1;

  return (
    <div className={scrollContainerStyles}>
      <table className={tableStyles}>
        <caption className={captionStyles}>
          <Text variant="body-small-secondary">{subject}</Text>
        </caption>

        <thead>
          <tr>
            <ColumnHeader>Name</ColumnHeader>
            <ColumnHeader>Description</ColumnHeader>
            <ColumnHeader>Actions</ColumnHeader>
          </tr>
        </thead>

        <tbody>
          {terms.map((term, index) => {
            const actions = editAndDelete({
              onEdit: () => onEdit(term.id),
              onDelete: () => onDelete(term.id),
            });

            return (
              // The term's own id, which is what every handler addresses too — see the header on
              // why rule 7's stored-index compromise does not bind here
              <tr key={term.id}>
                {/* The word is what the row is *about*, so it heads the row */}
                <th className={rowHeaderCellStyles} scope="row">
                  <Text variant="body-small">{term.name}</Text>
                </th>

                {/* Empty rather than a dash: a term with no description is a complete row */}
                <td className={cellStyles}>
                  {term.description !== undefined && (
                    <Text variant="body-small">{term.description}</Text>
                  )}
                </td>

                <td className={actionsCellStyles}>
                  <div className="flex items-start justify-end gap-2">
                    <Button
                      variant="ghost"
                      onClick={() => onMove(term.id, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${term.name} up`}
                      size="xs"
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => onMove(term.id, 1)}
                      disabled={index === lastIndex}
                      aria-label={`Move ${term.name} down`}
                      size="xs"
                    >
                      ↓
                    </Button>
                    <Menu label={`Actions for ${term.name}`} items={actions} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
