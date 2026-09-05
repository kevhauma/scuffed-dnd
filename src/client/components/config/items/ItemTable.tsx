/**
 * Item Table
 *
 * The template catalog as a table (TICKET-ITEM-03): one row per template, one column per skill the
 * ruleset defines. The v4 corpus is 830 templates across 48 skills, and the question a User
 * actually brings to it is comparative — *which of these gives Athletics?* — which a grid of 830
 * cards cannot answer at any amount of scrolling.
 *
 * **The skill columns are the ruleset's data, not a column-config array.** MAT-04's idiom rule 1
 * bans a developer-authored array of column descriptors driving a generic renderer, because that is
 * a `Table` primitive living under `components/config/` and
 * [D4](../../../../../docs/v4.1_feedback/overview.md#d4--configuration-pages-converge-on-one-shape)
 * rules it out. A `config.skills.map(…)` is not that: it is the same list `ValueRowsField`'s picker
 * and the old badges already mapped, and *which columns exist* is a fact about the open ruleset
 * rather than a decision this module makes. The four fixed columns stay literal, which is the half
 * of rule 1 that binds here.
 *
 * **The shop is a section, not a column** — see [ItemTable.style.ts](./ItemTable.style.ts). The
 * ticket's to-be says "fixed columns for name, category, shop and equipment slot"; a shop column
 * would repeat one word down every row of its own section, where a spanning heading says it once
 * and keeps the sections legible while the skills scroll. Recorded as a divergence on the ticket.
 * A ruleset naming no shops emits no heading row at all, which is the flat table it had as a flat
 * grid.
 *
 * **The scroll box is focusable, and that is ITEM-03's answer to the question MAT-04 left open.**
 * A region that scrolls must be reachable from the keyboard (WCAG 2.1.1); MAT-04 declined it
 * because five columns do not overflow and a tab stop on each of 24 expanded materials buys
 * nothing. At forty-eight columns the overflow is guaranteed, so the box takes `role="region"`, an
 * accessible name and `tabIndex={0}` — **unconditionally**, because a `skills.length > 0 &&` guard
 * would make keyboard reachability depend on a fact the reader cannot see.
 *
 * **Validates: Requirements 7.1, 7.3, 7.4, 21.4, 21.5, 21.7; v4 systems/11**
 */

import type { EquipmentSlot, Item, Skill } from '#shared/types';
import type { LabelledGroup } from '../../shared/labelledGroups';
import { Text } from '../../ui/Text/Text';
import { ColumnHeader } from '../shared/ColumnHeader';
import { captionStyles, scrollContainerStyles, tableStyles } from '../shared/configTable.style';
import { ItemTableRow } from './ItemTable.row';
import { sectionHeadingCellStyles, stickyHeaderCellStyles } from './ItemTable.style';

/** The fixed columns: Name, Category, Slot — and Actions, last, after the skills */
const FIXED_COLUMNS = 4;

interface ItemTableProps {
  /**
   * The templates under the shop that sells them, already filtered and in display order
   *
   * Presentational over what arrived: the panel's hook owns the two narrowings and the grouping,
   * which is what keeps this component free of the store (idiom rule 5).
   */
  shops: LabelledGroup<Item>[];
  /** The ruleset's skills, in its own order — one column each */
  skills: Skill[];
  equipmentSlots: EquipmentSlot[];
  /** What the page is filtered by; blank marks nothing */
  searchTerm: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ItemTable({
  shops,
  skills,
  equipmentSlots,
  searchTerm,
  onEdit,
  onDelete,
}: ItemTableProps) {
  const columnCount = FIXED_COLUMNS + skills.length;

  return (
    // A named `<section>` *is* `role="region"`, which is why no role is written here — Biome's
    // `useSemanticElements` is right that the element should carry the meaning rather than an
    // attribute restating it. `biome-ignore` on the next line and not this one: the tabIndex is a
    // WCAG 2.1.1 obligation on a box that scrolls, and the rule is stated for boxes that do not.
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be keyboard-reachable
    <section aria-label="Item templates" className={scrollContainerStyles} tabIndex={0}>
      <table className={tableStyles}>
        <caption className={captionStyles}>
          <Text variant="body-small-secondary">Item templates</Text>
        </caption>

        <thead>
          <tr>
            <ColumnHeader className={stickyHeaderCellStyles}>Name</ColumnHeader>
            <ColumnHeader>Category</ColumnHeader>
            <ColumnHeader>Slot</ColumnHeader>
            {skills.map((skill) => (
              // Keyed on the skill's **id**: two skills may share a spelling, and the sheet's
              // `skinning`/`Skinning` pair is the case that proves a name is not a key
              <ColumnHeader key={skill.id}>{skill.name}</ColumnHeader>
            ))}
            <ColumnHeader>Actions</ColumnHeader>
          </tr>
        </thead>

        {shops.map((shop) => (
          <tbody key={shop.label ?? ''}>
            {/* An unnamed group carries no heading: it is the templates the ruleset put in no shop,
                and a blank one would be a heading nobody asked for. The `<h3>` sits *inside* the
                spanning cell so the shop is still a heading to a screen reader looking for one,
                rather than only a table landmark */}
            {shop.label && (
              <tr>
                {/* `rowgroup`, not `colgroup`: this heads the rows beneath it inside its own
                    `<tbody>`, and the table has no `<colgroup>` element at all. `colgroup` would
                    map the shop to `columnheader` and announce "Imperial Forge" as a column
                    heading for the cells that follow (ITEM-03 review) */}
                <th className={sectionHeadingCellStyles} colSpan={columnCount} scope="rowgroup">
                  <Text variant="h5" as="h3">
                    {shop.label}
                  </Text>
                </th>
              </tr>
            )}

            {shop.members.map((item) => (
              // Keyed on the template's own id, which is what the handlers address too. The idiom's
              // rule 7 compromise — a stored index, because a rung number is not unique — does not
              // bind here: an `Item` has an identity of its own, so row identity survives a delete
              <ItemTableRow
                equipmentSlots={equipmentSlots}
                item={item}
                key={item.id}
                onDelete={onDelete}
                onEdit={onEdit}
                searchTerm={searchTerm}
                skills={skills}
              />
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}
