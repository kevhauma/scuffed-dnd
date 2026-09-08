/**
 * Blocked Delete Dialog
 *
 * What the User sees when a delete is refused. **Two refusals, two dialogs, one component** — and
 * keeping them visibly different is the point rather than a styling choice.
 *
 * *Still In Use* (TICKET-REF-02) lists the things pointing at the entity and offers to insist. That
 * offer is deliberately destructive-looking and spells out the consequence, because forcing does not
 * repair the references — every formula naming the entity starts reporting an error instead of a
 * number (Concept 00 §7).
 *
 * *Read By The Engine* (TICKET-CORE-02) has **no list and no override**. Nothing in the ruleset
 * points at `bonus_divider`; a calculator reads it, which is not a reference and cannot be shown as
 * one, so there is nothing for a *Delete anyway* to be informed by. It renders the Kernel's own
 * sentence and one way out.
 *
 * It renders what the store action returned and derives nothing itself.
 *
 * **Validates: Requirement 23; Concept 00 §6; Requirements 2.5, 2.6**
 */

import { Button } from '../../ui/Button/Button';
import { Dialog } from '../../ui/Dialog/Dialog';
import { Text } from '../../ui/Text/Text';
import type { BlockedDelete, ProtectedDelete, ReferencedDelete } from './useGuardedDelete';
import { DELETE_BLOCK } from './useGuardedDelete';

interface BlockedDeleteDialogProps {
  blocked: BlockedDelete | null;
  onClose: () => void;
}

/**
 * What refused it, and therefore what the dialog is called
 *
 * Takes the answer rather than re-asking it: the two `blocked?.kind ===` tests left below are in JSX
 * that needs them to *narrow* `blocked`, which a boolean cannot do — so this is the one place the
 * question was being asked twice for no reason.
 */
function titleOf(isProtected: boolean): string {
  return isProtected ? 'Read By The Engine' : 'Still In Use';
}

/** The protected case: the Kernel's sentence, and the one way out */
function ProtectedBody({ blocked }: { blocked: ProtectedDelete }) {
  return (
    <div className="flex flex-col gap-4">
      <Text variant="body">{blocked.message}</Text>

      <Text variant="body-secondary">
        Every other constant and curve in this ruleset is yours to delete; these few are what the
        calculators themselves read, so removing one would leave them computing with a number nobody
        chose.
      </Text>
    </div>
  );
}

/** The referenced case: what points at it, and the choice to insist anyway */
function ReferencedBody({ blocked }: { blocked: ReferencedDelete }) {
  return (
    <div className="flex flex-col gap-4">
      <Text variant="body">{blocked.label} cannot be deleted — it is referenced by:</Text>

      <ul className="flex flex-col gap-1 pl-4 list-disc">
        {blocked.references.map((reference) => (
          <li key={`${reference.holderKind}-${reference.holderId}-${reference.field}`}>
            <Text variant="body-secondary" as="span">
              {reference.holderKind}: {reference.holderName}{' '}
              <span className="font-mono">({reference.field})</span>
            </Text>
          </li>
        ))}
      </ul>

      <Text variant="body-secondary">
        Deleting it anyway leaves those references dangling: every formula naming it will show an
        error instead of a value.
      </Text>
    </div>
  );
}

export function BlockedDeleteDialog({ blocked, onClose }: BlockedDeleteDialogProps) {
  const isProtected = blocked?.kind === DELETE_BLOCK.PROTECTED;
  const title = titleOf(isProtected);

  return (
    <Dialog open={blocked !== null} onClose={onClose} title={title}>
      <div className="flex flex-col gap-4">
        {blocked?.kind === DELETE_BLOCK.PROTECTED && <ProtectedBody blocked={blocked} />}
        {blocked?.kind === DELETE_BLOCK.REFERENCED && <ReferencedBody blocked={blocked} />}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {isProtected ? 'Close' : 'Cancel'}
          </Button>
          {blocked?.kind === DELETE_BLOCK.REFERENCED && (
            <Button variant="danger" onClick={() => blocked.force()}>
              Delete Anyway
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
