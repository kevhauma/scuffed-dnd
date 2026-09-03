/**
 * Menu Component
 *
 * One small control that holds a row's actions, so a page of forty cards reads as forty names
 * rather than eighty buttons (TICKET-UI-02, v4.1 D4). The trigger is a ⋮ by default and whatever
 * the caller supplies otherwise — an avatar, on the beam.
 *
 * **Positioning, and Requirement 21.3.** A popover has to hang off something, and the library's
 * rule is that a base component adds no positioning to its *outermost* element while placing its
 * own sub-elements freely (`Dialog`'s `fixed inset-0`, `FormulaEditor`'s popover). This follows
 * `FormulaEditor` literally rather than claiming a third exception: the root carries nothing but
 * the caller's `className`, an inner anchor carries `relative`, and the sheet hangs off that. The
 * split is written down in [Menu.style.ts](./Menu.style.ts) and asserted in `Menu.test.tsx`.
 *
 * **The ⋮ is a character, not a glyph.** `Glyph`'s names live in `types/config.ts` because they
 * are *persisted* — an `EquipmentSlotPlacement` stores one and `importExport.ts` validates against
 * the set — so putting a menu icon in there would widen an import-validated vocabulary for a piece
 * of decoration, and offer a ⋮ in the equipment-slot picker besides. `Dialog` draws its close
 * control as a literal `×` and the cards draw their disclosures as `▶`/`▼`; this is that.
 *
 * **What it does not share with `Dialog`.** Both restore focus to their opener, and there the
 * resemblance stops: a dialog traps Tab because `aria-modal` is a claim the browser does not
 * enforce, and a menu must *not* — Tab out of a menu is how you leave it. `Dialog` collects
 * anything focusable; this collects the `role="menuitem"` buttons it rendered itself. Two callers
 * needing different answers is the wrong half of the third-caller rule, so nothing was extracted.
 *
 * **What it deliberately does not do**, because no criterion asks and no caller needs it: Home/End,
 * typeahead, `aria-activedescendant`, submenus, disabled items, left alignment, and flipping when
 * it would run off the viewport.
 *
 * **Validates: Requirements 21.1, 21.2, 21.3, 21.6, 21.7, 22.1-22.4, 22.6;
 * WAI-ARIA menu button pattern**
 */

import type React from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../Button/Button';
import {
  anchorStyles,
  baseStyles,
  type MenuItemToneName,
  menuItemStyles,
  popoverStyles,
  triggerStyles,
} from './Menu.style';

/**
 * How an item reads
 *
 * A const object rather than a base component's own inline variant union: the values are spelled
 * at eighteen call sites, and a string that leaves the component stops being that exception.
 * `satisfies` pins it to the tones the style module can actually draw, so a tone with no styling
 * is a compile error here rather than an unstyled item on a card.
 */
export const MENU_ITEM_TONE = {
  DEFAULT: 'default',
  DANGER: 'danger',
} as const satisfies Record<string, MenuItemToneName>;

/** One of {@link MENU_ITEM_TONE} */
export type MenuItemTone = (typeof MENU_ITEM_TONE)[keyof typeof MENU_ITEM_TONE];

/** One line in the menu */
export interface MenuItem {
  /** What the line says — "Edit", "Delete", "Add Level" */
  label: string;
  /** What pressing it does. Runs once, after the menu has closed and focus is back on the trigger */
  onSelect: () => void;
  /** How it reads; `DEFAULT` when absent */
  tone?: MenuItemTone;
}

export interface MenuProps {
  /**
   * Who this menu belongs to — "Actions for Strength"
   *
   * Required, and it names the *row* rather than the control, because a page carrying forty
   * identical "More actions" buttons is a page a screen reader cannot navigate.
   */
  label: string;
  items: MenuItem[];
  /** What sits inside the trigger; the ⋮ when absent */
  triggerContent?: React.ReactNode;
  className?: string;
}

/** The ⋮ itself. `aria-hidden`, because the trigger's accessible name is the caller's `label` */
const DOTS = <span aria-hidden="true">⋮</span>;

/**
 * The items currently on screen, in the order they are drawn
 *
 * Read off the DOM rather than held in a ref array: the popover is this component's own markup,
 * so the query cannot pick up anything it did not render, and there is no second list to keep in
 * step with the first.
 *
 * @param popover - The open sheet, or null when it is closed
 * @returns Every item button, top to bottom
 */
function menuItemsOf(popover: HTMLElement | null): HTMLElement[] {
  if (!popover) return [];
  const drawn = popover.querySelectorAll<HTMLElement>('[role="menuitem"]');
  return Array.from(drawn);
}

/**
 * Put focus on an end of the list — the first item going down, the last going up
 *
 * Two callers, and the second is the reason this is a function: the menu can be *already open*
 * when an arrow key arrives (a mouse opened it, and the reader then reached for the keyboard), and
 * in that case re-setting the open state changes nothing, so no effect runs and focus would sit on
 * the trigger for ever. `Menu.test.tsx` pins it, and that test is the evidence — the browser run
 * that seemed to show it was sending an empty `key` and proved nothing either way.
 *
 * @param popover - The open sheet
 * @param delta - 1 for down, -1 for up
 */
function focusEndOf(popover: HTMLElement | null, delta: number): void {
  const drawn = menuItemsOf(popover);
  const destination = delta > 0 ? drawn[0] : drawn[drawn.length - 1];
  destination?.focus();
}

/**
 * Where an arrow key should put focus, wrapping at both ends
 *
 * With nothing in the list focused yet, `ArrowDown` lands on the first item and `ArrowUp` on the
 * last, which is the same rule that opens the menu from the trigger.
 *
 * @param items - The items on screen
 * @param delta - 1 for down, -1 for up
 * @returns The item to focus, or undefined when there are none
 */
function neighbour(items: HTMLElement[], delta: number): HTMLElement | undefined {
  if (items.length === 0) return undefined;

  const focused = document.activeElement as HTMLElement | null;
  const current = items.indexOf(focused as HTMLElement);
  const unfocusedStart = delta > 0 ? -1 : 0;
  const start = current === -1 ? unfocusedStart : current;
  const next = (start + delta + items.length) % items.length;

  return items[next];
}

export function Menu({ label, items, triggerContent = DOTS, className = '' }: MenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  /** Which end takes focus when the menu opens by arrow key; null when a pointer opened it */
  const focusOnOpen = useRef<number | null>(null);
  const menuId = useId();

  /**
   * `Button` takes no `ref`, so the trigger is found by the one attribute only it carries. Widening
   * the primitive to forward one is a change every call site in the app would wear, and this needs
   * nothing from it.
   */
  const focusTrigger = () => {
    anchorRef.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
  };

  const closeAndReturnFocus = () => {
    setIsOpen(false);
    focusTrigger();
  };

  // Opening by arrow key puts focus on an end of the list, which cannot happen until the sheet is
  // on screen — so the intent is recorded at the keystroke and spent here.
  useEffect(() => {
    if (!isOpen) return;

    const delta = focusOnOpen.current;
    focusOnOpen.current = null;
    if (delta === null) return;

    focusEndOf(popoverRef.current, delta);
  }, [isOpen]);

  // A press outside closes the menu and **leaves focus alone**: pulling it back to the trigger
  // would steal it from whatever was just clicked. `mousedown` rather than `click` so the sheet is
  // gone before the press completes — with the containment check below keeping an item's own press
  // out of it, which is what lets that item's handler still run.
  useEffect(() => {
    if (!isOpen) return;

    const handlePressAnywhere = (event: MouseEvent) => {
      const anchor = anchorRef.current;
      const target = event.target as Node;
      if (anchor && !anchor.contains(target)) setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePressAnywhere);
    return () => document.removeEventListener('mousedown', handlePressAnywhere);
  }, [isOpen]);

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

    // Otherwise the page scrolls under the menu that just opened
    event.preventDefault();
    const delta = event.key === 'ArrowDown' ? 1 : -1;

    // Already open — a mouse opened it and the reader has now reached for the keyboard. Setting
    // the state again would change nothing and run no effect, so focus moves here and now.
    if (isOpen) {
      focusEndOf(popoverRef.current, delta);
      return;
    }

    focusOnOpen.current = delta;
    setIsOpen(true);
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      closeAndReturnFocus();
      return;
    }

    // Tab leaves, and the menu closes behind it. A menu is not a modal: trapping focus here would
    // make the sheet inescapable by keyboard.
    if (event.key === 'Tab') {
      setIsOpen(false);
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

    event.preventDefault();
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const drawn = menuItemsOf(popoverRef.current);
    const destination = neighbour(drawn, delta);
    destination?.focus();
  };

  /**
   * Close, hand focus back, *then* act — in that order.
   *
   * A handler that opens a `Dialog` is the common case, and `Dialog` remembers whatever held focus
   * when it mounted. Acting first would have it remember the item button, which this render is
   * about to unmount.
   */
  const select = (item: MenuItem) => {
    closeAndReturnFocus();
    item.onSelect();
  };

  const combinedClassName = [baseStyles, className].filter(Boolean).join(' ');

  return (
    <div className={combinedClassName}>
      <div ref={anchorRef} className={anchorStyles}>
        <Button
          variant="ghost"
          size="xs"
          className={triggerStyles}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          // Only while it exists: pointing at an absent id is a broken relationship, not an empty one
          aria-controls={isOpen ? menuId : undefined}
          aria-label={label}
          onClick={() => setIsOpen(!isOpen)}
          onKeyDown={handleTriggerKeyDown}
        >
          {triggerContent}
        </Button>

        {isOpen && (
          // The container is not a tab stop and takes no `tabIndex`: its *items* hold focus, which
          // is the WAI-ARIA menu button pattern. It carries the key handler because every one of
          // those items is inside it.
          <div
            ref={popoverRef}
            id={menuId}
            role="menu"
            aria-label={label}
            className={popoverStyles}
            onKeyDown={handleMenuKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                // Roving focus: the list is reached by arrow key from the trigger, never by Tab
                tabIndex={-1}
                className={menuItemStyles(item.tone ?? MENU_ITEM_TONE.DEFAULT)}
                onClick={() => select(item)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
