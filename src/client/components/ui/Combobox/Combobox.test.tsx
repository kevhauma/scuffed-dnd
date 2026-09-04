/**
 * Combobox Component Tests
 *
 * The keyboard and screen-reader contract, which is the whole reason this is a primitive rather
 * than a filter box bolted onto one panel: eighteen call sites inherit whatever these assert.
 *
 * Three of them guard a specific mistake rather than a feature:
 *
 * - **"keeps focus in the filter box while the arrows move"** is the one that separates this
 *   component from `Menu`. Roving DOM focus would pass every other case here and make typing
 *   impossible, so the assertion is on `document.activeElement` *and* on `aria-activedescendant`
 *   together — either alone is satisfied by the wrong implementation.
 * - **"closes on a press outside"** presses and never clicks, so a dismissal listener moved from
 *   `mousedown` to `click` fails it. `Menu.test.tsx` records why that distinction is worth a case.
 * - **"hands focus back before it reports the choice"** pins the documented ordering, which
 *   `Dialog` depends on: a dialog remembers whatever held focus when it mounted.
 *
 * **Validates: Requirements 21.1, 21.2, 21.3, 21.6, 21.7, 22.1, 22.4, 22.6**
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox, type ComboboxOption } from './Combobox';

const LABEL = 'Skill for skill bonus row 1';

const SKILLS: ComboboxOption[] = [
  { value: 'archery', label: 'Archery' },
  { value: 'blacksmithing', label: 'Blacksmithing' },
  { value: 'lockpicking', label: 'Lock picking' },
  { value: 'skinning-lower', label: 'skinning' },
  { value: 'skinning-upper', label: 'Skinning' },
];

interface HarnessOptions {
  value?: string;
  options?: ComboboxOption[];
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
}

function renderCombobox({
  value = '',
  options = SKILLS,
  placeholder,
  error,
  disabled,
}: HarnessOptions = {}) {
  const onChange = vi.fn();
  render(
    <Combobox
      aria-label={LABEL}
      value={value}
      options={options}
      placeholder={placeholder}
      error={error}
      disabled={disabled}
      onChange={onChange}
    />
  );

  const trigger = screen.getByRole('combobox', { name: LABEL });
  return { trigger, onChange };
}

/**
 * One style constant's source text, from `const` to the end of its initialiser
 *
 * All three spellings the style module uses: a plain string literal, a `.join(' ')` over an array,
 * and an `as const` object of variants. An empty string for a constant that is not there, so a
 * *renamed* constant fails the assertion that reads it rather than throwing somewhere less
 * informative — and the case below pins that each name it asks for was actually found.
 *
 * @param source - The whole style module's text
 * @param name - The constant to pull out
 * @returns Its declaration, or an empty string
 */
function declarationOf(source: string, name: string): string {
  const declaration = new RegExp(`const ${name}[\\s\\S]*?(?:\\.join\\(' '\\);|\\} as const;|';)`);
  const found = source.match(declaration);
  return found?.[0] ?? '';
}

/** Open the sheet and hand back its filter box */
function openWith(trigger: HTMLElement) {
  fireEvent.click(trigger);
  const filter = screen.getByRole('textbox', { name: 'Filter options' });
  return filter;
}

describe('Combobox', () => {
  it('should show the chosen label on the trigger', () => {
    const { trigger } = renderCombobox({ value: 'lockpicking' });

    expect(trigger.textContent).toBe('Lock picking');
  });

  it('should show the placeholder while nothing is chosen', () => {
    const { trigger } = renderCombobox({ placeholder: 'Choose a skill' });

    expect(trigger.textContent).toBe('Choose a skill');
  });

  it('should open on the trigger and close on a second press', () => {
    const { trigger } = renderCombobox();

    const beforeOpening = screen.queryByRole('listbox');
    expect(beforeOpening).toBeNull();

    fireEvent.click(trigger);
    const opened = screen.getByRole('listbox');
    const expandedWhenOpen = trigger.getAttribute('aria-expanded');
    expect(opened).toBeDefined();
    expect(expandedWhenOpen).toBe('true');

    fireEvent.click(trigger);
    const closed = screen.queryByRole('listbox');
    const expandedWhenClosed = trigger.getAttribute('aria-expanded');
    expect(closed).toBeNull();
    expect(expandedWhenClosed).toBe('false');
  });

  it('should put focus in the filter box when it opens', () => {
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    expect(document.activeElement).toBe(filter);
  });

  it('should show every option while the filter is empty', () => {
    const { trigger } = renderCombobox();

    openWith(trigger);
    const drawn = screen.getAllByRole('option');
    expect(drawn).toHaveLength(SKILLS.length);
  });

  it('should filter to a single match as the User types', () => {
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.change(filter, { target: { value: 'lock' } });

    const drawn = screen.getAllByRole('option');
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.textContent).toBe('Lock picking');
  });

  it('should say so when the filter matches nothing, and stay open', () => {
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.change(filter, { target: { value: 'zzzz' } });

    const drawn = screen.queryAllByRole('option');
    expect(drawn).toHaveLength(0);
    const notice = screen.getByText('No matches');
    expect(notice).toBeDefined();
    // Still open, so backspacing gets the list back rather than starting over
    const stillExpanded = trigger.getAttribute('aria-expanded');
    expect(stillExpanded).toBe('true');
  });

  it('should show every option again when the filter is cleared', () => {
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.change(filter, { target: { value: 'lock' } });
    fireEvent.change(filter, { target: { value: '' } });

    const drawn = screen.getAllByRole('option');
    expect(drawn).toHaveLength(SKILLS.length);
  });

  it('should choose an option with the mouse and close', () => {
    const { trigger, onChange } = renderCombobox();

    openWith(trigger);
    const listbox = screen.getByRole('listbox');
    const option = within(listbox).getByText('Blacksmithing');
    fireEvent.click(option);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('blacksmithing');
    const closed = screen.queryByRole('listbox');
    expect(closed).toBeNull();
  });

  it('should choose the highlighted option with Enter', () => {
    const { trigger, onChange } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    fireEvent.keyDown(filter, { key: 'Enter' });

    // Opened with nothing chosen, so the highlight starts at the top and one step down is the second
    expect(onChange).toHaveBeenCalledWith('blacksmithing');
  });

  it('should choose what the filter narrowed to, not what the arrows started on', () => {
    const { trigger, onChange } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.change(filter, { target: { value: 'lock' } });
    fireEvent.keyDown(filter, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith('lockpicking');
  });

  it('should keep focus in the filter box while the arrows move the highlight', () => {
    // The case that separates this component from `Menu`. Focus must not travel to the option, or
    // the next keystroke goes somewhere other than the filter and typing stops working.
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.keyDown(filter, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(filter);

    const highlighted = filter.getAttribute('aria-activedescendant');
    const drawn = screen.getAllByRole('option');
    expect(highlighted).toBe(drawn[1]?.id);
  });

  it('should wrap the highlight at both ends', () => {
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    const drawn = screen.getAllByRole('option');

    fireEvent.keyDown(filter, { key: 'ArrowUp' });
    const wrappedToEnd = filter.getAttribute('aria-activedescendant');
    expect(wrappedToEnd).toBe(drawn[drawn.length - 1]?.id);

    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    const wrappedToStart = filter.getAttribute('aria-activedescendant');
    expect(wrappedToStart).toBe(drawn[0]?.id);
  });

  it('should open with the highlight on whatever is already chosen', () => {
    const { trigger } = renderCombobox({ value: 'lockpicking' });

    const filter = openWith(trigger);
    const drawn = screen.getAllByRole('option');
    const highlighted = filter.getAttribute('aria-activedescendant');

    expect(highlighted).toBe(drawn[2]?.id);
  });

  it('should restore focus to the trigger on Escape without changing the value', () => {
    const { trigger, onChange } = renderCombobox({ value: 'archery' });

    const filter = openWith(trigger);
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    fireEvent.keyDown(filter, { key: 'Escape' });

    const closed = screen.queryByRole('listbox');
    expect(closed).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should stop Escape immediately, so a Dialog around it stays open', () => {
    // Most call sites are fields inside a `*FormDialog`, and `Dialog` closes on Escape from a
    // listener on `document`. Letting the keystroke through throws away the half-filled form
    // behind the dropdown — a data-loss bug, not a styling one.
    //
    // **Asserted on `stopImmediatePropagation` specifically, and that is the point of the case.**
    // The obvious `expect(documentListener).not.toHaveBeenCalled()` passes here against *either*
    // implementation, because Testing Library renders into a div under `<body>` and so React's
    // container sits below `document`. In the real app it is `document` itself (TanStack Start
    // renders `<html>`), which makes React's listener and the dialog's two listeners on one node,
    // where plain `stopPropagation` is a no-op. This was found in the browser, and pinning the
    // mechanism is the only way the suite can hold the line the environment cannot reproduce.
    const { trigger } = renderCombobox();
    const filter = openWith(trigger);

    const dismissal = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    const stoppedImmediately = vi.spyOn(dismissal, 'stopImmediatePropagation');
    fireEvent(filter, dismissal);

    const closed = screen.queryByRole('listbox');
    expect(closed).toBeNull();
    expect(stoppedImmediately).toHaveBeenCalledTimes(1);
  });

  it('should let Escape through once it is already closed', () => {
    // The other half: a closed picker must not eat the keystroke the dialog is listening for
    const onDialogEscape = vi.fn();
    document.addEventListener('keydown', onDialogEscape);

    try {
      const { trigger } = renderCombobox();

      fireEvent.keyDown(trigger, { key: 'Escape' });

      expect(onDialogEscape).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener('keydown', onDialogEscape);
    }
  });

  it('should close on a press outside and leave focus alone', () => {
    // Presses without clicking, so a listener moved to `click` fails here
    const { trigger } = renderCombobox();

    openWith(trigger);
    fireEvent.mouseDown(document.body);

    const closed = screen.queryByRole('listbox');
    expect(closed).toBeNull();
    expect(document.activeElement).not.toBe(trigger);
  });

  it('should close on Tab without committing anything', () => {
    const { trigger, onChange } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.keyDown(filter, { key: 'ArrowDown' });
    fireEvent.keyDown(filter, { key: 'Tab' });

    const closed = screen.queryByRole('listbox');
    expect(closed).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('should open from the trigger with an arrow key', () => {
    const { trigger } = renderCombobox();

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    const opened = screen.getByRole('listbox');
    expect(opened).toBeDefined();
  });

  it('should hand focus back before it reports the choice', () => {
    // `Dialog` remembers whatever held focus when it mounted, so a handler that opens one must run
    // after focus is home. Asserted by reading focus from inside the handler itself.
    const seen: (Element | null)[] = [];
    const onChange = vi.fn(() => {
      seen.push(document.activeElement);
    });

    render(<Combobox aria-label={LABEL} value="" options={SKILLS} onChange={onChange} />);
    const trigger = screen.getByRole('combobox', { name: LABEL });

    openWith(trigger);
    const listbox = screen.getByRole('listbox');
    const option = within(listbox).getByText('Archery');
    fireEvent.click(option);

    expect(seen).toEqual([trigger]);
  });

  it('should mark the chosen option as selected', () => {
    const { trigger } = renderCombobox({ value: 'archery' });

    openWith(trigger);
    const selected = screen.getAllByRole('option', { selected: true });
    expect(selected).toHaveLength(1);
    expect(selected[0]?.textContent).toBe('Archery');
  });

  it('should key options on value, so two skills spelled the same both render', () => {
    // A ruleset legitimately holds `skinning` and `Skinning` (TICKET-SKL-02's first-one-wins rule)
    const { trigger } = renderCombobox();

    const filter = openWith(trigger);
    fireEvent.change(filter, { target: { value: 'skinning' } });

    const drawn = screen.getAllByRole('option');
    expect(drawn).toHaveLength(2);
  });

  it('should draw the invalid field the way Input and Select do', () => {
    const { trigger } = renderCombobox({ error: true });

    const classes = trigger.getAttribute('class') ?? '';
    expect(classes).toContain('border-crimson');
  });

  it('should not open while it is disabled', () => {
    const { trigger } = renderCombobox({ disabled: true });

    fireEvent.click(trigger);

    const closed = screen.queryByRole('listbox');
    expect(closed).toBeNull();
  });

  it('should render and filter five hundred options without a stall', () => {
    // A **stall detector, not a benchmark**: the ceiling is deliberately far above any plausible
    // real duration, because a tight bound on shared CI hardware is a flake rather than a guard.
    // What it catches is the accidental quadratic — a filter that refolds every label per keystroke
    // per option, or a render that walks the list once per row.
    const STALL_CEILING_MS = 2000;
    const many: ComboboxOption[] = Array.from({ length: 500 }, (_unused, index) => ({
      value: `item-${index}`,
      label: `Item template ${index}`,
    }));

    const { trigger } = renderCombobox({ options: many });

    const openedAt = performance.now();
    const filter = openWith(trigger);
    const openTook = performance.now() - openedAt;

    const drawn = screen.getAllByRole('option');
    expect(drawn).toHaveLength(500);
    expect(openTook).toBeLessThan(STALL_CEILING_MS);

    const typedAt = performance.now();
    fireEvent.change(filter, { target: { value: 'template 4' } });
    const typeTook = performance.now() - typedAt;

    const narrowed = screen.getAllByRole('option');
    expect(narrowed.length).toBeLessThan(500);
    expect(typeTook).toBeLessThan(STALL_CEILING_MS);
  });

  it('should keep every scrap of positioning on the popover (Requirement 21.3)', () => {
    // The root wears nothing and the trigger wears no placement, so the component adds no layout to
    // the form it sits in — the sheet is the one piece that places itself, which is what a popover
    // is. Asserted rather than trusted, because `libraryConventions.test.ts` can only see the root
    // constant and this split is the whole Requirement 21 argument.
    const repo = process.cwd();
    const path = resolve(repo, 'src/client/components/ui/Combobox/Combobox.style.ts');
    const source = readFileSync(path, 'utf8');

    // `top-full` / `bottom-full` are in the pattern because TICKET-UI-03 added two constants that
    // spell placement *only* that way: a flip written onto the trigger by mistake would carry no
    // `absolute` and no `z-` and would otherwise sail straight through this.
    const placement = /absolute|fixed|sticky|z-\d|inset-|top-full|bottom-full/;
    const spacing = /'m[trblxy]?-\d/;

    const root = declarationOf(source, 'baseStyles');
    const trigger = declarationOf(source, 'triggerStyles');
    const triggerSizes = declarationOf(source, 'triggerSizeStyles');
    const popover = declarationOf(source, 'popoverStyles');

    // A `not.toMatch` over an empty string passes, so a renamed constant would silently stop being
    // checked. Prove each one was found before asserting anything about it.
    const found = [root, trigger, triggerSizes, popover];
    for (const declaration of found) {
      expect(declaration.length).toBeGreaterThan(0);
    }

    expect(root).not.toMatch(placement);
    expect(root).not.toMatch(spacing);
    expect(trigger).not.toMatch(placement);
    expect(trigger).not.toMatch(spacing);
    expect(trigger).not.toMatch(/relative/);
    // The size variants are trigger styling too, and are exactly where a stray placement class
    // would hide from the constant above
    expect(triggerSizes).not.toMatch(placement);
    expect(triggerSizes).not.toMatch(spacing);
    // And the sheet really is where it went, so this is a split rather than an absence
    expect(popover).toMatch(/absolute/);
    // Both placements are on the sheet too, never on the root (TICKET-UI-03's flip)
    const above = declarationOf(source, 'popoverAboveStyles');
    const below = declarationOf(source, 'popoverBelowStyles');
    expect(above).toMatch(/bottom-full/);
    expect(below).toMatch(/top-full/);
    // `z-20`: under `AppShell`'s sticky `z-30` and `Dialog`'s `z-50`, above `FormulaEditor`'s
    // `z-10`, which it is a sibling of in `StatFormDialog`
    expect(popover).toMatch(/z-20/);
  });
});
