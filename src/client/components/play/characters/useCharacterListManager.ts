/**
 * Character List Manager Hook
 *
 * Owns the store selectors, the Account's listing, delete-confirmation state, and navigation
 * handlers for *My Characters*. The component renders; this decides.
 *
 * **Two homes in one list since TICKET-CHAR-06** (v4.1 D8): the browser's characters and — when
 * somebody is signed in — the Account's, seated and unseated alike, each row saying which game it is
 * in. Signed out this hook is exactly what it was: the store's roster and no request at all.
 *
 * **The order is browser-first, deliberately.** It keeps the signed-out page byte-for-byte what it
 * was, and it puts the characters this browser can create, open and delete above the ones it can
 * only point at.
 *
 * **Validates: Requirements 11.1, 17.4, 21.1-21.5; v3 Req 40.7**
 */

import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useCharacterStore } from '../../../stores/characterStore';
import { useConfigStore } from '../../../stores/configStore';
import { useAuth } from '../../auth/useAuth';
import { accountEntries, browserEntries, type CharacterListEntry } from './characterListEntries';
import { useMyServerCharacters } from './useMyServerCharacters';

export function useCharacterListManager() {
  const navigate = useNavigate();

  const config = useConfigStore((state) => state.config);
  const characters = useCharacterStore((state) => state.characters);
  const deleteCharacter = useCharacterStore((state) => state.deleteCharacter);

  // **`isPending` is a real third state and it is read, not merely mentioned.** `useAuth` answers
  // `isSignedIn: false` *while* the cookie is still resolving, so a hook that watched only that flag
  // would report *the answer is in, and it is nothing* to somebody who is signed in — which is
  // exactly the "No Characters Yet" flash `CharacterList` gates against. `useRulesetManager` is the
  // shape this copies. Nobody signed in still asks the server nothing at all (v3 D6).
  const { isSignedIn, isPending: isAuthPending } = useAuth();
  const account = useMyServerCharacters(isSignedIn);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const local = browserEntries(characters, config);
  const remote = accountEntries(account.characters, account.sessions);
  const entries: CharacterListEntry[] = [...local, ...remote];

  const pendingDeleteCharacter =
    characters.find((character) => character.id === pendingDeleteId) ?? null;

  const handleCreate = () => {
    navigate({ to: '/play/create' });
  };

  // One destination for both homes, which is the sheet's own doing: `/play/character/$id` renders a
  // local character straight from the store and fetches a table's through
  // `useOpenTableCharacter`, so a listing owes it a link and nothing more
  const handleOpen = (id: string) => {
    navigate({ to: '/play/character/$id', params: { id } });
  };

  const handleRequestDelete = (id: string) => {
    setPendingDeleteId(id);
  };

  const handleCancelDelete = () => {
    setPendingDeleteId(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteId) return;

    // Persistence belongs to the store action, not to this hook
    deleteCharacter(pendingDeleteId);
    setPendingDeleteId(null);
  };

  return {
    config,
    entries,
    hasConfiguration: config !== null,
    /** What the Account's half of the list is doing, so the page can say when it went wrong */
    accountError: account.error,
    /** True while *either* unknown is outstanding — who is asking, or what they own */
    isAccountPending: isAuthPending || account.isPending,
    pendingDeleteCharacter,
    handleCreate,
    handleOpen,
    handleRequestDelete,
    handleCancelDelete,
    handleConfirmDelete,
  };
}
