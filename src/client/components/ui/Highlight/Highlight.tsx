/**
 * Highlight Component
 *
 * Draws a piece of text with every occurrence of a search term marked, so a filtered list says
 * *why* each surviving row survived rather than merely being shorter (TICKET-POL-05).
 *
 * ```tsx
 * <Highlight text={skill.name} term={search.term} />
 * ```
 *
 * **This is the one highlighter in the tree, and it is meant to be reused as it stands.**
 * [TICKET-CHAR-05](../../../../../docs/v4.1_feedback/tickets/TICKET-CHAR-05-sheet-skill-search.md)
 * puts a search over the character sheet's forty-eight skills and imports *this component*, by deep
 * path, exactly as the fourteen configuration cards do — there is nothing panel-specific in here to
 * work around and no reason to mint a second one. The contract for a caller whose rows look nothing
 * like a card:
 *
 * - **Pass the field you searched, not the row.** It takes a string, so it does not know or care
 *   whether that string came from a `Skill`, a `Constant` or a table cell.
 * - **A row that matched on two fields renders two of these**, one over each — the term is the
 *   same, and neither call needs to know about the other.
 * - **An empty term, or a term that matches nothing, renders the bare string** with no elements
 *   around it, so a component's markup is identical unfiltered to what it was before it gained a
 *   search. That is what lets a card adopt this without rewriting its tests.
 * - **A test that asserts on a *marked* row must ask for the concatenation.** Testing Library's
 *   default text matcher reads an element's own text nodes rather than its `textContent`, so
 *   `getByText('Battleaxe')` finds nothing once a mark splits the word — the row is intact and the
 *   query is not. Use a function matcher (`(_, element) => element?.textContent === name`).
 *   `Highlight.test.tsx` pins both halves of that, because it is the one surprise in here.
 * - **What "matches" means is not yours to decide.** Folding, and the offsets it marks, live in
 *   `Highlight.match.ts` beside this file; `Combobox`'s dropdown filter folds through the same
 *   function, which is what keeps a page search and a dropdown search from disagreeing about
 *   whether `olv` finds `Ölvir`.
 *
 * **Marking a substring means putting elements around it, never handing the DOM a string of
 * markup.** The pieces below are React children built by walking the matched ranges — a text run,
 * a `<mark>`, a text run — so the ruleset's own words are escaped by React exactly as they are
 * everywhere else. React's raw-markup escape hatch is barred across the whole client by a case in
 * `libraryConventions.test.ts`, which is what makes that a fact rather than a promise.
 *
 * **No `className`, and so no Requirement 21.6.** This component has no outermost element to hang
 * one on: it returns a fragment, which is also why Requirement 21.3 is satisfied here by
 * construction rather than by argument. Placement and width belong to whatever element the caller
 * has already wrapped its text in.
 *
 * 21.6 is deliberately absent — it is about accepting a `className`, and this has no element to put
 * one on. 22.1 is present because the mark's ground is a theme decision (`amber` at 40% rather than
 * a browser's default acid yellow), which is what `Highlight.style.ts` argues.
 *
 * **Validates: Requirements 21.1, 21.2, 21.3, 21.7, 22.1**
 */

import type { ReactNode } from 'react';
import { matchRanges } from './Highlight.match';
import { markStyles } from './Highlight.style';

export interface HighlightProps {
  /** The text as the User reads it — the field that was searched, not the whole row */
  text: string;
  /** What the User has typed; blank marks nothing */
  term: string;
}

export function Highlight({ text, term }: HighlightProps) {
  const ranges = matchRanges(text, term);
  if (ranges.length === 0) {
    return <>{text}</>;
  }

  // Plain runs are pushed as strings rather than wrapped in a span: React needs no key for a
  // string child, and the DOM then holds exactly the text nodes it held before the search existed
  const pieces: ReactNode[] = [];
  let cursor = 0;

  for (const range of ranges) {
    if (range.start > cursor) {
      const plain = text.slice(cursor, range.start);
      pieces.push(plain);
    }

    const matched = text.slice(range.start, range.end);
    const mark = (
      <mark key={range.start} className={markStyles}>
        {matched}
      </mark>
    );
    pieces.push(mark);
    cursor = range.end;
  }

  if (cursor < text.length) {
    const tail = text.slice(cursor);
    pieces.push(tail);
  }

  return <>{pieces}</>;
}
