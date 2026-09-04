/**
 * Menu Component Tests
 *
 * The keyboard and screen-reader contract, which is the whole reason this is a primitive rather
 * than a `<div>` in a card: eighteen call sites inherit whatever these assert.
 *
 * Three of them are guarding a specific mistake rather than a feature, and **which one guards what
 * was settled by mutation rather than by reasoning** — the first draft of this comment had it
 * wrong.
 *
 * - **"fires exactly once"** presses the item the way a mouse does — `mousedown`, then `click` —
 *   and guards the dismissal listener's *containment check*. Drop it and the sheet unmounts between
 *   the two events, the click lands on a detached node, and the handler fires *zero* times. It does
 *   **not** guard the choice of `mousedown`: swapping the listener to `click` leaves this green,
 *   because containment saves the item either way.
 * - **"closes on a press outside"** is what guards that choice. It presses and never clicks, so a
 *   listener moved to `click` fails it — verified by making exactly that change.
 * - **"hands focus back before it acts"** pins the documented ordering, which `Dialog` depends on:
 *   a dialog remembers whatever held focus when it mounted, so a menu that acted first would have
 *   it remember an item button that is about to be unmounted.
 *
 * **Validates: Requirements 21.1, 21.2, 21.3, 21.6, 21.7, 22.1, 22.4, 22.6**
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MENU_ITEM_TONE, Menu, type MenuItem } from './Menu';

const LABEL = 'Actions for Strength';

function renderMenu(items: MenuItem[], triggerContent?: React.ReactNode) {
  render(<Menu label={LABEL} items={items} triggerContent={triggerContent} />);
  const trigger = screen.getByRole('button', { name: LABEL });
  return { trigger };
}

/** Three plain items, for the traversal cases */
function threeItems() {
  const onSelect = vi.fn();
  const items: MenuItem[] = [
    { label: 'Edit', onSelect },
    { label: 'Add Level', onSelect },
    { label: 'Delete', onSelect, tone: MENU_ITEM_TONE.DANGER },
  ];
  return items;
}

describe('Menu', () => {
  it('should open on the trigger and close on a second press', () => {
    const { trigger } = renderMenu(threeItems());

    const beforeOpening = screen.queryByRole('menu');
    expect(beforeOpening).toBeNull();

    fireEvent.click(trigger);
    const opened = screen.getByRole('menu', { name: LABEL });
    expect(opened).toBeDefined();

    fireEvent.click(trigger);
    const afterClosing = screen.queryByRole('menu');
    expect(afterClosing).toBeNull();
  });

  it('should say what it is and whether it is open', () => {
    const { trigger } = renderMenu(threeItems());

    const popup = trigger.getAttribute('aria-haspopup');
    const closed = trigger.getAttribute('aria-expanded');
    expect(popup).toBe('menu');
    expect(closed).toBe('false');

    fireEvent.click(trigger);

    const open = trigger.getAttribute('aria-expanded');
    const controls = trigger.getAttribute('aria-controls');
    const menu = screen.getByRole('menu');
    expect(open).toBe('true');
    expect(controls).toBe(menu.id);
  });

  it('should draw one menuitem per item, in the order given', () => {
    const { trigger } = renderMenu(threeItems());

    fireEvent.click(trigger);

    const drawn = screen.getAllByRole('menuitem');
    const labels = drawn.map((item) => item.textContent);
    expect(labels).toEqual(['Edit', 'Add Level', 'Delete']);
  });

  it('should close on Escape and return focus to the trigger', () => {
    const { trigger } = renderMenu(threeItems());

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const focusedItem = document.activeElement as HTMLElement;
    fireEvent.keyDown(focusedItem, { key: 'Escape' });

    const closed = screen.queryByRole('menu');
    expect(closed).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('should close on a press outside, and leave focus where the press put it', () => {
    const { trigger } = renderMenu(threeItems());

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.mouseDown(document.body);

    const closed = screen.queryByRole('menu');
    expect(closed).toBeNull();
    // Pulling focus back would steal it from whatever was just pressed
    expect(document.activeElement).not.toBe(trigger);
  });

  it('should walk the items with the arrow keys, wrapping at both ends', () => {
    const { trigger } = renderMenu(threeItems());

    // Opening downwards starts at the top of the list
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const first = document.activeElement as HTMLElement;
    expect(first.textContent).toBe('Edit');

    fireEvent.keyDown(first, { key: 'ArrowDown' });
    const second = document.activeElement as HTMLElement;
    expect(second.textContent).toBe('Add Level');

    fireEvent.keyDown(second, { key: 'ArrowUp' });
    const back = document.activeElement as HTMLElement;
    expect(back.textContent).toBe('Edit');

    // Up from the first wraps to the last
    fireEvent.keyDown(back, { key: 'ArrowUp' });
    const wrapped = document.activeElement as HTMLElement;
    expect(wrapped.textContent).toBe('Delete');
  });

  it('should reach the items by arrow key after a mouse opened it', () => {
    // Opening with the mouse leaves focus on the trigger, and re-setting the open state on the
    // first ArrowDown is a no-op React runs no effect for — so focus stayed on the trigger and the
    // list was unreachable to anyone who clicked before reaching for the keyboard. Verified by
    // mutation: without the already-open branch this fails and the other thirteen pass.
    const { trigger } = renderMenu(threeItems());

    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    const focused = document.activeElement as HTMLElement;
    expect(focused.textContent).toBe('Edit');
  });

  it('should open upwards onto the last item', () => {
    const { trigger } = renderMenu(threeItems());

    fireEvent.keyDown(trigger, { key: 'ArrowUp' });

    const focused = document.activeElement as HTMLElement;
    expect(focused.textContent).toBe('Delete');
  });

  it('should let Tab leave, closing behind it', () => {
    const { trigger } = renderMenu(threeItems());

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const focused = document.activeElement as HTMLElement;
    fireEvent.keyDown(focused, { key: 'Tab' });

    const closed = screen.queryByRole('menu');
    expect(closed).toBeNull();
    // A menu is not a modal: focus was not dragged back to the trigger
    expect(document.activeElement).not.toBe(trigger);
  });

  it("should fire an item's handler exactly once through a real press", () => {
    const onSelect = vi.fn();
    const items: MenuItem[] = [{ label: 'Edit', onSelect }];
    const { trigger } = renderMenu(items);

    fireEvent.click(trigger);
    const item = screen.getByRole('menuitem', { name: 'Edit' });

    // The dismissal listener runs on `mousedown`; the item must survive it to be clicked at all
    fireEvent.mouseDown(item);
    const stillOpen = screen.getByRole('menu');
    expect(stillOpen).toBeDefined();

    fireEvent.click(item);

    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('should hand focus back before it acts', () => {
    // The closing itself is a state change React flushes after the handler returns, so the sheet
    // is still drawn at this moment — which is exactly why the *focus* move has to be synchronous
    // and cannot wait for that render.
    const focusedWhenActing: (Element | null)[] = [];
    const items: MenuItem[] = [
      {
        label: 'Delete',
        tone: MENU_ITEM_TONE.DANGER,
        onSelect: () => focusedWhenActing.push(document.activeElement),
      },
    ];
    const { trigger } = renderMenu(items);

    fireEvent.click(trigger);
    const item = screen.getByRole('menuitem', { name: 'Delete' });
    fireEvent.click(item);

    // What a `Dialog` opened by this handler will remember as its opener — never the item button,
    // which the next render unmounts
    expect(focusedWhenActing).toEqual([trigger]);

    const closed = screen.queryByRole('menu');
    expect(closed).toBeNull();
  });

  it('should draw a danger item differently from a default one', () => {
    const { trigger } = renderMenu(threeItems());

    fireEvent.click(trigger);
    const edit = screen.getByRole('menuitem', { name: 'Edit' });
    const remove = screen.getByRole('menuitem', { name: 'Delete' });

    expect(remove.className).toContain('text-crimson');
    expect(edit.className).not.toContain('text-crimson');
  });

  it('should take the trigger the caller supplies, keeping the name and the wiring', () => {
    const avatar = <span data-testid="avatar">KH</span>;
    const { trigger } = renderMenu(threeItems(), avatar);

    const supplied = screen.getByTestId('avatar');
    expect(trigger.contains(supplied)).toBe(true);
    expect(trigger.textContent).toBe('KH');

    fireEvent.click(trigger);
    const opened = screen.getByRole('menu', { name: LABEL });
    expect(opened).toBeDefined();
  });

  it('should keep every scrap of positioning on the popover (Requirement 21.3)', () => {
    // The root wears nothing and the trigger wears typography, so the component adds no layout to
    // what a card puts it in — the popover is the one piece that places itself, which is what a
    // popover is. Asserted rather than trusted, because `libraryConventions.test.ts` can only see
    // the root constant and this file's split is the whole Requirement 21 argument.
    const repo = process.cwd();
    const path = resolve(repo, 'src/client/components/ui/Menu/Menu.style.ts');
    const source = readFileSync(path, 'utf8');

    // `top-full` / `bottom-full` joined the pattern at TICKET-UI-03: `Combobox` spells its two flip
    // placements that way and nothing else, so a placement class landing on a trigger by mistake
    // would carry no `absolute` and no `z-`. The same hole was open here.
    const placement = /absolute|fixed|sticky|z-\d|inset-|top-full|bottom-full/;
    const spacing = /'m[trblxy]?-\d/;

    const root = source.match(/const baseStyles[\s\S]*?';/)?.[0] ?? '';
    const trigger = source.match(/const triggerStyles[\s\S]*?';/)?.[0] ?? '';
    const popover = source.match(/const popoverStyles[\s\S]*?\.join\(' '\);/)?.[0] ?? '';

    expect(root).not.toMatch(placement);
    expect(root).not.toMatch(spacing);
    expect(trigger).not.toMatch(placement);
    expect(trigger).not.toMatch(spacing);
    expect(trigger).not.toMatch(/relative/);
    // And the popover really is where it went, so this is a split rather than an absence
    expect(popover).toMatch(/absolute/);
    expect(popover).toMatch(/z-\d/);
  });
});
