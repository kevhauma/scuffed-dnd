/**
 * Opening a card's ⋮ menu and picking an action, for the panel suites
 *
 * TICKET-UI-02 moved every configuration card's Edit/Delete pair behind a `ui/Menu`, which turned
 * one `fireEvent.click` per test into four lines of the same arrangement. Nine panel suites wrote
 * that arrangement identically and four more wrote it with the subject loosened to a pattern; this
 * is the one copy, for the same reason
 * [`rowActionItems.ts`](./rowActionItems.ts) is the one copy of the items themselves — the third
 * caller is a debt the ticket that creates it pays.
 *
 * It is a `.fixtures.ts` rather than a plain module deliberately: `.dependency-cruiser.mjs` counts
 * that suffix as a test file, which is what lets it import `@testing-library` without production
 * code gaining a path to the harness.
 *
 * **Validates: Requirements 21.4**
 */

import { fireEvent, screen } from '@testing-library/react';

/**
 * Open the ⋮ menu belonging to `subject` and click the item named `action`
 *
 * @param subject - The row's name, or a pattern when the suite renders exactly one menu and the
 *   name carries a value the test does not want to restate
 * @param action - The menu item's label, as the reader sees it
 */
export function clickRowAction(subject: string | RegExp, action: string): void {
  const name = typeof subject === 'string' ? `Actions for ${subject}` : subject;
  const trigger = screen.getByRole('button', { name });
  fireEvent.click(trigger);

  const item = screen.getByRole('menuitem', { name: action });
  fireEvent.click(item);
}

/** The overwhelmingly common case: open the row's menu and pick *Edit* */
export function clickRowEdit(subject: string | RegExp): void {
  clickRowAction(subject, 'Edit');
}
