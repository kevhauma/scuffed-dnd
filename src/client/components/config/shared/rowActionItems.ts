/**
 * Row Action Items
 *
 * The two lines every configuration card's ⋮ menu ends with (TICKET-UI-02). Sixteen cards and two
 * nested row lists spell exactly the same pair, which is well past the third caller, so it is
 * stated once here — the `NoControlsNotice` precedent: the ticket that creates the duplication is
 * the one that pays it off.
 *
 * The real value is not the saved lines but that **no card can spell *Delete* without
 * `MENU_ITEM_TONE.DANGER`**. A destructive action that quietly reads as an ordinary one is the
 * failure this ticket would otherwise have made eighteen chances for.
 *
 * A card with a third action composes rather than configures — there is no `onAddLevel` option
 * here, because *Add Level* is just another item in the list:
 *
 * ```tsx
 * const actions = editAndDelete({ onEdit: … , onDelete: … });
 * const items = [{ label: 'Add Level', onSelect: … }, ...actions];
 * ```
 *
 * **Validates: Requirements 21.4**
 */

import { MENU_ITEM_TONE, type MenuItem } from '../../ui/Menu/Menu';

/** What the two lines do — each already bound to the row they belong to */
export interface RowActions {
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * The *Edit* and *Delete* pair, in that order
 *
 * The labels carry no subject: the menu is named for its row (`label="Actions for Strength"`), so
 * repeating it on every line would have a screen reader read the row's name three times.
 *
 * @param actions - What each line does
 * @returns The two menu items
 */
export function editAndDelete({ onEdit, onDelete }: RowActions): MenuItem[] {
  return [
    { label: 'Edit', onSelect: onEdit },
    { label: 'Delete', onSelect: onDelete, tone: MENU_ITEM_TONE.DANGER },
  ];
}
