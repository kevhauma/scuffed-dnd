/**
 * Guarded Delete Hook
 *
 * The one delete flow every configuration panel uses (TICKET-REF-02). The panel says what it is
 * trying to delete and how; this holds the refusal that comes back, so the panel neither derives
 * references itself nor decides whether a delete is safe — the store action already did both.
 *
 * A blocked delete keeps the attempt around, so "Delete anyway" re-runs the *same* action with
 * `force`, against whatever the configuration looks like at that moment.
 *
 * **There are two kinds of refusal now, and they are deliberately not one** (TICKET-CORE-02).
 * REF-02's is *something still points at this*, and it offers the override because the dialog shows
 * the User exactly what they would break. A **core dial's** is *the engine reads this by name*, and
 * it offers nothing: nothing points at `bonus_divider`, so there is no reference list an override
 * could be informed by, and a button there would read as *break my ruleset silently*. The two
 * arrive down one channel and are told apart by shape — an array is a reference list, an object is
 * a protection refusal — which is what keeps every other panel's delete call unchanged.
 *
 * **Validates: Requirement 23; Concept 00 §6; Requirements 2.5, 2.6**
 */

import { useState } from 'react';
import type { EntityReference } from '#shared/engine/dependencies';
import type { DeleteOptions, DeleteResult } from '../../../stores/configStore';

/** A delete action as the panels call it — returns what refused it, empty when it went through */
export type GuardedDeleteAction = (options?: DeleteOptions) => DeleteResult;

/** Which rule refused the delete, and therefore what the dialog offers */
export const DELETE_BLOCK = {
  /** Something in the ruleset points at it — overridable, with the list shown */
  REFERENCED: 'referenced',
  /** The engine reads it by name — not overridable, and there is no list */
  PROTECTED: 'protected',
} as const;

/** A delete the store refused because something points at the entity, and the way to insist */
export interface ReferencedDelete {
  kind: typeof DELETE_BLOCK.REFERENCED;
  /** What the User tried to delete, for the dialog title — "Constant APT value" */
  label: string;
  references: EntityReference[];
  force: () => void;
}

/**
 * A delete the store refused outright, with the reason and no way to insist
 *
 * No `force`, and its absence is the design rather than an omission: a shape that could not
 * represent an override is a shape no later edit can quietly grow one on.
 */
export interface ProtectedDelete {
  kind: typeof DELETE_BLOCK.PROTECTED;
  label: string;
  /** The Kernel's sentence, rendered verbatim */
  message: string;
}

export type BlockedDelete = ReferencedDelete | ProtectedDelete;

export interface GuardedDelete {
  blocked: BlockedDelete | null;
  attemptDelete: (label: string, action: GuardedDeleteAction) => void;
  dismissBlocked: () => void;
}

/**
 * Run deletes through the store's guards and hold on to a refusal
 *
 * @returns The blocked delete (or null), the way to attempt one, and the way to dismiss it
 */
export function useGuardedDelete(): GuardedDelete {
  const [blocked, setBlocked] = useState<BlockedDelete | null>(null);

  const attemptDelete = (label: string, action: GuardedDeleteAction) => {
    const outcome = action();

    // An object rather than a list is the protection refusal: no references to show, and no
    // `force` to offer, so the attempt is not kept around either
    if (!Array.isArray(outcome)) {
      setBlocked({ kind: DELETE_BLOCK.PROTECTED, label, message: outcome.message });
      return;
    }

    if (outcome.length === 0) return;

    setBlocked({
      kind: DELETE_BLOCK.REFERENCED,
      label,
      references: outcome,
      force: () => {
        action({ force: true });
        setBlocked(null);
      },
    });
  };

  return { blocked, attemptDelete, dismissBlocked: () => setBlocked(null) };
}
