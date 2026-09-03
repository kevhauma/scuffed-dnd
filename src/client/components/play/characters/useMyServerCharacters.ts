/**
 * The characters on this Account, and the tables they play at (TICKET-CHAR-06)
 *
 * `/play`'s half of v4.1 D8: *My Characters* means every character of mine, so the page asks the one
 * owner-scoped route that answers that — `GET /api/characters`, widened by this ticket from *only the
 * ones at no table*.
 *
 * **`enabled` rather than an assumption**, matching `useUnseatedCharacters` and `useAccountRulesets`.
 * `/play` is deliberately **not** protected: signed out it is the browser's own roster and works
 * completely without an account
 * ([v3 D6](../../../../../docs/v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)),
 * so this hook has to be able to do nothing at all — no request, no empty section, no sign-in prompt.
 *
 * **A read, not a write, which is why it talks to `api` directly.** Persistence belongs to the store
 * action and this hook persists nothing: the page's one write is deleting a browser character, which
 * goes through `characterStore` exactly as it did before. `useSessions` and `useUnseatedCharacters`
 * are the precedent for a listing hook holding its own read.
 *
 * **Validates: v3 Req 36.1, 40.7**
 */

import { useCallback, useEffect, useState } from 'react';
import type { CharacterDocument, MyCharacterListing, MyCharacterSession } from '#shared/types/api';
import { ApiError, apiRequest } from '../../../services/api';

/** Where an Account's own characters live — a relative path, because there is one origin (D1) */
const CHARACTERS_PATH = '/api/characters';

/** What the roster surface needs from the server */
export interface MyServerCharactersState {
  characters: CharacterDocument[];
  /** The tables those characters sit at, named once each */
  sessions: MyCharacterSession[];
  /** True while the answer is still unknown — neither a list nor "none" */
  isPending: boolean;
  error: string | null;
}

/**
 * What a page with nothing read yet is
 *
 * Module-level constants rather than `[]` in the return, so the arrays keep their identity between
 * renders and a caller may depend on them (the roster's feed learned that the hard way).
 */
const NO_CHARACTERS: CharacterDocument[] = [];

/** …and the tables it has not read either */
const NO_SESSIONS: MyCharacterSession[] = [];

/** What a refusal should be shown as */
function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
}

/**
 * Drive the Account's own characters
 *
 * @param enabled False signed out, where there is no Account to have any
 * @returns The characters, their tables, and whether the answer is in
 */
export function useMyServerCharacters(enabled: boolean): MyServerCharactersState {
  const [listing, setListing] = useState<MyCharacterListing | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const answer = await apiRequest<MyCharacterListing>(CHARACTERS_PATH);

      setListing(answer);
      // Cleared on success, so a refusal that has stopped being true stops being shown
      setError(null);
    } catch (cause) {
      const refusal = messageOf(cause);

      setError(refusal);
      setListing({ characters: [], sessions: [] });
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setListing(null);
      setError(null);
      return;
    }

    void load();
  }, [enabled, load]);

  return {
    characters: listing?.characters ?? NO_CHARACTERS,
    sessions: listing?.sessions ?? NO_SESSIONS,
    isPending: enabled && listing === null,
    error,
  };
}
