/**
 * Driving a Combobox from a test
 *
 * Choosing from a `Select` was one `fireEvent.change`; choosing from a `Combobox` is open, filter,
 * press. Fourteen panel suites make that gesture, so it is written once here rather than fourteen
 * times — the same call UI-02 made with `config/shared/rowActions.fixtures.ts`, and for the same
 * reason: a three-step interaction copied per suite is three chances per suite to drive it slightly
 * differently and assert slightly less.
 *
 * The `.fixtures.ts` name is load-bearing rather than decorative: `.dependency-cruiser.mjs`'s
 * `TESTS` pattern matches `\.(test|fixtures)\.` and exempts it from `no-dev-dep-in-production`, so
 * this file may import Testing Library where a plain `.ts` under `components/ui/` could not.
 */

import { fireEvent, screen, within } from '@testing-library/react';

/**
 * Pick an option out of a combobox, the way a User does
 *
 * Opens the trigger, types enough of the label to narrow the list, and presses the option. Typing
 * is included rather than optional because it is the path a real pick takes on a long list, and a
 * helper that only ever clicked would leave the filter untested at every call site.
 *
 * @param name - The combobox's accessible name, from its `Label` or its `aria-label`
 * @param label - The option to choose, spelled as the User sees it
 */
export function chooseFromCombobox(name: string | RegExp, label: string): void {
  const trigger = screen.getByRole('combobox', { name });
  fireEvent.click(trigger);

  const filter = screen.getByRole('textbox', { name: 'Filter options' });
  fireEvent.change(filter, { target: { value: label } });

  const listbox = screen.getByRole('listbox');
  const option = within(listbox).getByText(label);
  fireEvent.click(option);
}

/**
 * Everything a combobox offers, as the User reads it
 *
 * Opens the sheet, reads the labels and closes it again, so a case that only wants to know what is
 * on offer leaves the page as it found it. Labels rather than stored values, deliberately: a
 * `Combobox` puts no value in the DOM, and a test asserting on ids was asserting on something no
 * User can see.
 *
 * @param name - The combobox's accessible name
 * @returns One label per option, in the order they are drawn
 */
export function comboboxOptions(name: string | RegExp): string[] {
  const trigger = screen.getByRole('combobox', { name });
  fireEvent.click(trigger);

  const listbox = screen.getByRole('listbox');
  const drawn = within(listbox).getAllByRole('option');
  const offered = drawn.map((option) => option.textContent ?? '');

  const filter = screen.getByRole('textbox', { name: 'Filter options' });
  fireEvent.keyDown(filter, { key: 'Escape' });

  return offered;
}

/**
 * What a combobox currently says it holds
 *
 * The trigger's text, which is the chosen option's label or the placeholder — the combobox
 * equivalent of reading a `<select>`'s `value`, in the words a User would read rather than in ids.
 *
 * @param name - The combobox's accessible name
 * @returns The trigger's visible text
 */
export function comboboxText(name: string | RegExp): string {
  const trigger = screen.getByRole('combobox', { name });
  return trigger.textContent ?? '';
}
