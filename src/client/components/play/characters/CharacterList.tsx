/**
 * My Characters
 *
 * Play mode's entry point: every character of the Player's — the ones in this browser and, signed in,
 * the ones on their Account — which game each is in, a way into the right sheet, and a way to make
 * another. Layout and composition only; the decisions live in `useCharacterListManager`.
 *
 * **The heading is *My Characters* since TICKET-CHAR-06**, which is v4.1 D8's own name for the page
 * and what the account menu's item promises. Signed out the page is otherwise exactly what it was:
 * the browser's characters, no request made, no empty games section, no sign-in prompt (v3 D6).
 *
 * **No ruleset open no longer means no list.** It used to return early with *No Ruleset Yet* and
 * nothing else, which — once the Account's characters are on this page — would have hidden them
 * entirely from somebody who happens to have no ruleset open. Creation still needs one, so the
 * notice takes the Create button's place rather than the whole page's.
 *
 * **Validates: Requirements 11.1, 17.4, 21.1-21.5**
 */

import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Dialog } from '../../ui/Dialog/Dialog';
import { Text } from '../../ui/Text/Text';
import { CharacterCard } from './CharacterCard';
import { useCharacterListManager } from './useCharacterListManager';

export function CharacterList() {
  const {
    entries,
    hasConfiguration,
    accountError,
    isAccountPending,
    pendingDeleteCharacter,
    handleCreate,
    handleOpen,
    handleRequestDelete,
    handleCancelDelete,
    handleConfirmDelete,
  } = useCharacterListManager();

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Text variant="h1" as="h1">
          My Characters
        </Text>
        {/* A character cannot exist without a ruleset, so creation is not offered without one */}
        {hasConfiguration && (
          <Button variant="primary" onClick={handleCreate}>
            Create Character
          </Button>
        )}
      </div>

      {/* Only the Account's half can fail; the browser's is a store read that cannot */}
      {accountError && (
        <Card className="border-crimson p-4 mb-6">
          <div role="alert">
            <Text variant="error" as="p">
              {accountError}
            </Text>
          </div>
        </Card>
      )}

      {!hasConfiguration && (
        <Card className="p-8 text-center mb-6">
          <Text variant="h4" as="h2" className="mb-2">
            No Ruleset Yet
          </Text>
          <Text variant="body-secondary">
            Characters are built on a configuration. Set one up in configuration mode first, then
            come back here to create your first character.
          </Text>
        </Card>
      )}

      {/* `isAccountPending` is false signed out, so the browser-only page decides instantly as it
          always did — signed in it stops *No Characters Yet* flashing over a roster that is on its
          way, which is the one state the empty card would be lying about */}
      {entries.length === 0 && hasConfiguration && !isAccountPending ? (
        <Card className="p-8 text-center">
          <Text variant="h4" as="h2" className="mb-2">
            No Characters Yet
          </Text>
          <Text variant="body-secondary" className="mb-6">
            Create your first character to start playing on this ruleset.
          </Text>
          <Button variant="primary" onClick={handleCreate}>
            Create Character
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <CharacterCard
              key={entry.id}
              entry={entry}
              onOpen={handleOpen}
              onDelete={handleRequestDelete}
            />
          ))}
        </div>
      )}

      <Dialog
        open={pendingDeleteCharacter !== null}
        onClose={handleCancelDelete}
        title="Delete Character"
      >
        <Text variant="body" className="mb-6">
          Delete {pendingDeleteCharacter?.name ?? 'this character'}? This cannot be undone.
        </Text>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={handleCancelDelete}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleConfirmDelete}>
            Delete Character
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
