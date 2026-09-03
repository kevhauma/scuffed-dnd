/**
 * The Account's half of *My Characters*, on its own (TICKET-CHAR-06)
 *
 * Three claims, and the first is the one v3 D6 rests on: **disabled, this hook touches nothing**.
 * It is asserted with `fetch` stubbed to **throw** rather than counted, because a hook that fetched
 * and swallowed the answer would satisfy a call-count assertion — `useRulesetManager.test.ts`'s
 * shape, for the same guarantee one page over.
 *
 * **Validates: v3 Req 36.1, 40.7**
 */

import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type MyCharacterListing, SESSION_STATUS } from '#shared/types/api';
import type { Character } from '#shared/types/character';

import { useMyServerCharacters } from './useMyServerCharacters';

/** A JSON response, as `apiRequest` reads one */
function jsonResponse(status: number, body: unknown): Response {
  const text = JSON.stringify(body);

  return new Response(text, { status, headers: { 'content-type': 'application/json' } });
}

/** One character at a table, in the wire shape */
function seatedCharacter() {
  const character = { id: 'seated-1', name: 'Quackers' } as Character;

  return {
    id: 'seated-1',
    sessionId: 'session-1',
    rulesetId: null,
    ownerAccountId: 'account-1',
    name: 'Quackers',
    revision: 1,
    createdAt: 1,
    updatedAt: 1,
    character,
  };
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe('useMyServerCharacters', () => {
  it('should ask the server nothing at all while it is disabled (v3 D6)', () => {
    const throwing = vi.fn(() => {
      throw new Error('local mode must not reach the network');
    });
    vi.stubGlobal('fetch', throwing);

    const { result } = renderHook(() => useMyServerCharacters(false));

    expect(result.current.characters).toEqual([]);
    expect(result.current.sessions).toEqual([]);
    // Not *pending*: signed out there is no answer on its way, and a page that waited for one would
    // hold its empty state open forever
    expect(result.current.isPending).toBe(false);
  });

  it('should answer with both halves of the listing once the read lands', async () => {
    const listing: MyCharacterListing = {
      characters: [seatedCharacter()],
      sessions: [{ id: 'session-1', name: 'Tuesday night', status: SESSION_STATUS.ACTIVE }],
    };
    const answer = jsonResponse(200, listing);
    const fetchMock = vi.fn(async () => answer);
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useMyServerCharacters(true));

    await waitFor(() => expect(result.current.isPending).toBe(false));

    expect(result.current.characters).toHaveLength(1);
    expect(result.current.sessions).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it('should turn a refusal into a message rather than a silently empty roster', async () => {
    const refused = jsonResponse(500, { error: { code: 'internal', message: 'Something broke.' } });
    const fetchMock = vi.fn(async () => refused);
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useMyServerCharacters(true));

    await waitFor(() => expect(result.current.error).not.toBeNull());

    // An empty list *and* a message: the page renders the notice above the roster rather than
    // claiming this Account has no characters
    expect(result.current.characters).toEqual([]);
    expect(result.current.isPending).toBe(false);
  });
});
