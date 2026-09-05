/**
 * Item Table Row
 *
 * One template's row of [`ItemTable`](./ItemTable.tsx) — its name, category and slot, then one cell
 * per skill the ruleset defines, then its ⋮.
 *
 * **This is a dotted part rather than a component of its own** (UI-03's `Combobox.sheet.tsx`
 * precedent), split on the seam between *the table* — its columns, its shop sections, its scroll
 * box — and *one template's row*, which is where the sparse lookup, the `Unassigned` carve-out and
 * the sign live. Nothing here holds state, so this is a reading split rather than a rendering one.
 *
 * **It is deliberately not `React.memo`'d, and that is a reversal of the approved plan** — recorded
 * on TICKET-ITEM-03 with the numbers. The plan's argument was sound in the abstract (830 rows × 52
 * columns is ~43,000 cells, so a re-render triggered by something a row cannot see would be
 * expensive) and the memo was built, made to hit — `useItemManager`'s two row handlers went through
 * `useCallback`, and `useGuardedDelete` too, since a panel handler is built on top of its
 * `attemptDelete` — and then **measured, on the 830-template corpus, at exactly zero**: opening and
 * closing the Add Item dialog re-renders **0** rows with the memo and **0** rows without it, and
 * costs the same wall time either way. What the panel re-renders on, it re-renders the rows for
 * (typing narrows the list, so the survivors' props genuinely changed); what it does not, it does
 * not reach the rows at all. So the memo bought nothing and cost a `useCallback` in a hook shared
 * by sixteen panels plus a `fallow` complexity finding on this one. Measure before memoizing; this
 * is the case where the reasoning was right and the number was zero.
 *
 * **A drawn column is a rendering, never a stored zero.** The ruleset's forty-eight skills all get
 * a cell; `Item.skillBonuses` stays sparse and a skill the template does not move gets an *empty*
 * cell — not a `0`, which is the shared idiom's rule 4 and here also the difference between a table
 * and a storage change. A zero the User did enter is a value and still reads as one.
 *
 * **Cells are looked up by skill `id`, never by name.** The sheet genuinely holds two skills
 * spelled `skinning` and `Skinning`; TICKET-SKL-02's *first one wins* is a rule about resolving a
 * **formula reference**, not a promise that names are unique. Two skills sharing a spelling get two
 * columns, and a bonus lands in exactly the one it names.
 *
 * **Validates: Requirements 7.1, 7.3, 7.4, 21.4, 21.5, 21.7; v4 systems/11**
 */

import type { EquipmentSlot, Item, Skill } from '#shared/types';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { actionsCellStyles, cellStyles } from '../shared/configTable.style';
import { editAndDelete } from '../shared/rowActionItems';
import { stickyRowHeaderCellStyles } from './ItemTable.style';

// Not exported, like `MaterialLevelTableProps` and `InlayTierTableProps`: a dotted part's props are
// its component's business, and an export nothing imports is a claim that something does
interface ItemTableRowProps {
  item: Item;
  /** The ruleset's skills in its own order — one cell each, moved or not */
  skills: Skill[];
  /** Read-only: how to spell the slot a template names */
  equipmentSlots: EquipmentSlot[];
  /**
   * What the page is filtered by; blank marks nothing (TICKET-POL-05).
   *
   * Marked in **both** fields the panel's predicate reads — the name and the category — because a
   * row that survived on its category and shows no mark reads as one the filter forgot about.
   */
  searchTerm: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * What this template does to each skill it names, one entry per skill
 *
 * Summed rather than last-one-wins, because the form permits two rows naming the same skill and
 * `calculateEquipmentSkillBonuses` adds them — a cell reading `+2` under a vector that gives a
 * wielder `+5` would be a table disagreeing with the sheet it describes.
 *
 * @param item - The template
 * @returns Its stored vector indexed by skill id
 */
function bonusBySkillId(item: Item): Map<string, number> {
  const indexed = new Map<string, number>();

  for (const bonus of item.skillBonuses ?? []) {
    const standing = indexed.get(bonus.skillId) ?? 0;
    indexed.set(bonus.skillId, standing + bonus.modifier);
  }

  return indexed;
}

export function ItemTableRow({
  item,
  skills,
  equipmentSlots,
  searchTerm,
  onEdit,
  onDelete,
}: ItemTableRowProps) {
  // Guarded rather than matched straight: an unset `equipmentSlotType` is `undefined`, and a
  // ruleset carrying a slot with no `type` would otherwise be found by it
  const equipmentSlot = item.equipmentSlotType
    ? equipmentSlots.find((slot) => slot.type === item.equipmentSlotType)
    : undefined;
  const moved = bonusBySkillId(item);
  const actions = editAndDelete({
    onEdit: () => onEdit(item.id),
    onDelete: () => onDelete(item.id),
  });

  return (
    <tr>
      {/* The template is what the row is *about*, so it heads the row — and it is the cell pinned
          against the left edge, because at column 48 it is the only thing saying whose row this is */}
      <th className={stickyRowHeaderCellStyles} scope="row">
        <Text variant="body-small">
          <Highlight text={item.name} term={searchTerm} />
        </Text>
      </th>

      <td className={cellStyles}>
        {item.categoryId && (
          <Text variant="body-small">
            <Highlight text={item.categoryId} term={searchTerm} />
          </Text>
        )}
      </td>

      {/* Not an empty cell: all 830 imported templates are in this state, and an unassigned slot is
          unfinished work rather than an absent fact — the one stated carve-out on idiom rule 4.
          Dimmer than a real slot name, so the two are told apart at a glance down the column */}
      <td className={cellStyles}>
        {equipmentSlot ? (
          <Text variant="body-small">{equipmentSlot.name}</Text>
        ) : (
          <Text variant="body-small-secondary">Unassigned</Text>
        )}
      </td>

      {skills.map((skill) => {
        const modifier = moved.get(skill.id);
        const sign = modifier !== undefined && modifier >= 0 ? '+' : '';

        return (
          <td className={cellStyles} key={skill.id}>
            {modifier !== undefined && (
              <Text variant="body-small">
                {sign}
                {modifier}
              </Text>
            )}
          </td>
        );
      })}

      <td className={actionsCellStyles}>
        <Menu label={`Actions for ${item.name}`} items={actions} />
      </td>
    </tr>
  );
}
