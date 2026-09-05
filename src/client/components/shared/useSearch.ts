/**
 * Search Hook
 *
 * The term a search box holds, and the question a list asks of it (TICKET-POL-05). Every
 * configuration section with a list calls this in its `useXManager`, hands the state to
 * `ConfigPanelShell` — which draws the box — and uses {@link SearchState.matches} to narrow its own
 * rows.
 *
 * **The shell owns the box; the panel owns the predicate.** There is deliberately no shared
 * predicate here, because "matches" is not the same question twice: a skill matches on its name, an
 * item on its name and its category, a constant on its name and its *value*. So this answers only
 * *does the term appear in any of these strings*, and the panel names the strings. A shared
 * `matchesEntity(entity, term)` would have to know every entity in the ruleset, and would be wrong
 * for the fifteenth.
 *
 * **The term is component state and is never persisted** — no store action, no LocalStorage key,
 * gone on reload. It is a draft the way `ReferenceListEditor`'s half-typed word is, and persisting
 * it would mean a User returning to a page they filtered last week and finding it empty.
 *
 * What "matches" *means* is `ui/Highlight/Highlight.match`, which is also what marks the spans in
 * the surviving rows — one fold, so the rows that survive and the letters that light up cannot
 * disagree.
 *
 * No `Validates:` line: v1.0's requirements say nothing about searching a list, and Requirement 21
 * is about the component library's shape rather than about what a hook decides.
 */

import { useCallback, useState } from 'react';
import { matchesTerm } from '../ui/Highlight/Highlight.match';

export interface SearchState {
  /** What the User has typed, verbatim — what the box shows and what the highlighter marks */
  term: string;
  setTerm: (next: string) => void;
  /**
   * Whether the User has actually asked for anything
   *
   * What tells an empty state which sentence to say: *no skills configured yet* and *no skills
   * match "xyz"* are different facts, and conflating them tells a User their ruleset is empty when
   * it is merely filtered.
   */
  isActive: boolean;
  /**
   * Whether any of these fields contains the term
   *
   * Absent fields are skipped, so an optional column costs the caller no ternary. Answers `true`
   * while the term is blank, which makes `list.filter((row) => matches(row.name))` a no-op on an
   * untouched box rather than something the caller has to guard.
   */
  matches: (...fields: (string | undefined)[]) => boolean;
}

export function useSearch(): SearchState {
  const [term, setTerm] = useState('');

  const matches = useCallback(
    (...fields: (string | undefined)[]) => {
      const trimmed = term.trim();
      if (trimmed === '') return true;

      return fields.some((field) => {
        if (field === undefined) return false;
        return matchesTerm(field, trimmed);
      });
    },
    [term]
  );

  const trimmed = term.trim();

  return { term, setTerm, isActive: trimmed !== '', matches };
}
