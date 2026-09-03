/**
 * The `/rulesets` panel keeps the narrow list it always had (TICKET-CHAR-06)
 *
 * **This file exists because of a regression that would otherwise return in silence.** CHAR-06
 * widened `GET /api/characters` from *the ones at no table* to *everything of mine*, and this hook
 * reads that endpoint. Left alone it would have started listing seated characters beside a Delete
 * button the server answers with a 409 — an action offered that cannot work. The filter is one line;
 * without a test naming it, the next person to touch this hook has no way to know it is load-bearing.
 *
 * The signed-out case is asserted the way `useRulesetManager.test.ts` asserts D6: `fetch` stubbed to
 * throw, so a hook that fetched and ignored the answer would fail rather than pass.
 *
 * **Validates: v3 Req 36.1, 40.7**
 */

import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type CharacterDocument, type MyCharacterListing, SESSION_STATUS } from '#shared/types/api';
import type { Character } from '#shared/types/character';

import { useUnseatedCharacters } from './useUnseatedCharacters';

/** One character on the wire, at a table or at none */
function document(id: string, sessionId: string | null): CharacterDocument {
  const character = { id, name: id } as Character;

  return {
    id,
    sessionId,
    rulesetId: sessionId === null ? 'ruleset-1' : null,
    ownerAccountId: 'account-1',
    name: id,
    revision: 1,
    createdAt: 1,
    updatedAt: 1,
    character,
  };
}

/** A JSON response, as `apiRequest` reads one */
function jsonResponse(status: number, body: unknown): Response {
  const text = JSON.stringify(body);

  return new Response(text, { status, headers: { 'content-type': 'application/json' } });
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe('useUnseatedCharacters', () => {
  it('issues no request at all while nobody is signed in (D6)', () => {
    const throwing = vi.fn(() => {
      throw new Error('local mode must not reach the network');
    });
    vi.stubGlobal('fetch', throwing);

    const { result } = renderHook(() => useUnseatedCharacters(false));

    expect(result.current.characters).toEqual([]);
    expect(result.current.isPending).toBe(false);
  });

  it('leaves a character that is at a table out of the panel (TICKET-CHAR-06)', async () => {
    const listing: MyCharacterListing = {
      characters: [document('uploaded-1', null), document('seated-1', 'session-1')],
      sessions: [{ id: 'session-1', name: 'Tuesday night', status: SESSION_STATUS.ACTIVE }],
    };
    const answer = jsonResponse(200, listing);
    const fetchMock = vi.fn(async () => answer);
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useUnseatedCharacters(true));

    // The endpoint answers both; this surface deletes uploads, and a Delete on a seated row would
    // meet the server's 409
    await waitFor(() => expect(result.current.isPending).toBe(false));

    const listed = result.current.characters.map((row) => row.id);

    expect(listed).toEqual(['uploaded-1']);
  });
});
