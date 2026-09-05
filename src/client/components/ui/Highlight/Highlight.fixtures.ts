/**
 * Asserting on text a Highlight may have marked
 *
 * `screen.getByText('Battleaxe')` reads an element's **own** text nodes, so it stops finding a row
 * the moment a `<mark>` splits the name — which is exactly what happens to every card on a filtered
 * configuration page (TICKET-POL-05). The row is intact; the query is not. Asking for the
 * concatenation is what a filtered assertion has to do, and three suites needed to do it the day
 * this ticket landed, so it is written once here rather than three times.
 *
 * The `.fixtures.ts` name is load-bearing rather than decorative: `.dependency-cruiser.mjs`'s
 * `TESTS` pattern matches `\.(test|fixtures)\.` and exempts it from `no-dev-dep-in-production`, so
 * this file may import Testing Library where a plain `.ts` under `components/ui/` could not —
 * `Combobox.fixtures.ts`'s note, for the same reason.
 */

import { screen } from '@testing-library/react';

/**
 * Whether something on screen reads exactly this, marked or not
 *
 * @param text - The whole text, as the User reads it
 * @returns True when some element's `textContent` is exactly that
 */
export function isShown(text: string): boolean {
  const found = screen.queryAllByText((_content, element) => element?.textContent === text);
  return found.length > 0;
}

/**
 * What a filtered page has marked, in the order the marks appear
 *
 * Read off the document rather than a container, because these are asserted on whole panels; a case
 * that needs one card's marks should scope its own query instead.
 *
 * @returns One string per `<mark>` on the page
 */
export function markedText(): string[] {
  const marks = document.querySelectorAll('mark');
  const found = Array.from(marks);
  return found.map((mark) => mark.textContent ?? '');
}
