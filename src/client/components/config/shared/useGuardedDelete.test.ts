/**
 * Guarded Delete Hook Tests
 *
 * Two refusals down one channel, and the point of the second half of this file is that they stay
 * distinguishable: a reference list keeps the attempt so *Delete anyway* can re-run it, and a
 * core-dial refusal keeps no attempt at all (TICKET-CORE-02).
 *
 * **Validates: Requirement 23; Concept 00 §6; Requirements 2.5, 2.6**
 */

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CoreDialRefusal } from '#shared/engine/coreDialProtection';
import { CORE_DIAL_LOSS } from '#shared/engine/coreDialProtection';
import type { EntityReference } from '#shared/engine/dependencies';
import type { BlockedDelete, ReferencedDelete } from './useGuardedDelete';
import { DELETE_BLOCK, useGuardedDelete } from './useGuardedDelete';

const reference: EntityReference = {
  holderKind: 'Stat',
  holderName: 'Health',
  field: 'formula',
  holderId: 'id-hp',
};

const protection: CoreDialRefusal = {
  dial: 'bonus_divider',
  loss: CORE_DIAL_LOSS.DELETED,
  message: '"bonus_divider" is one of the dials the engine reads by name.',
};

/** The referenced arm, or a failure — narrowing in the assertions would read as noise */
function referenced(blocked: BlockedDelete | null): ReferencedDelete {
  if (blocked?.kind !== DELETE_BLOCK.REFERENCED) {
    throw new Error(`Expected a referenced refusal, got ${String(blocked?.kind)}`);
  }
  return blocked;
}

describe('useGuardedDelete', () => {
  it('holds nothing when the delete went through', () => {
    const action = vi.fn(() => []);
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Main skill STR', action));

    expect(action).toHaveBeenCalledWith();
    expect(result.current.blocked).toBeNull();
  });

  it('keeps the refusal and what the User was trying to delete', () => {
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Main skill STR', () => [reference]));

    const blocked = referenced(result.current.blocked);
    expect(blocked.label).toBe('Main skill STR');
    expect(blocked.references).toEqual([reference]);
  });

  it('re-runs the same action with force, then clears the refusal', () => {
    const action = vi.fn((options?: { force?: boolean }) => (options?.force ? [] : [reference]));
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Main skill STR', action));
    act(() => {
      const blocked = referenced(result.current.blocked);
      blocked.force();
    });

    expect(action).toHaveBeenLastCalledWith({ force: true });
    expect(action).toHaveBeenCalledTimes(2);
    expect(result.current.blocked).toBeNull();
  });

  it('clears the refusal when the User backs out', () => {
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Main skill STR', () => [reference]));
    act(() => result.current.dismissBlocked());

    expect(result.current.blocked).toBeNull();
  });

  it('holds a core-dial refusal apart from a reference list, with no way to insist', () => {
    // The two paths are distinct all the way to the dialog: this one carries the Kernel's sentence
    // and **no** `force`, so no later edit can grow an override on a shape that cannot express one
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Constant Bonus divider', () => protection));

    const blocked = result.current.blocked;
    expect(blocked?.kind).toBe(DELETE_BLOCK.PROTECTED);
    expect(blocked).not.toHaveProperty('force');
    expect(blocked).not.toHaveProperty('references');
  });

  it('renders the store action’s own sentence for a protected delete', () => {
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Constant Bonus divider', () => protection));

    const blocked = result.current.blocked;
    const message = blocked?.kind === DELETE_BLOCK.PROTECTED ? blocked.message : '';
    expect(message).toBe(protection.message);
  });

  it('does not re-run a protected delete, because there is nothing to insist with', () => {
    const action = vi.fn(() => protection);
    const { result } = renderHook(() => useGuardedDelete());

    act(() => result.current.attemptDelete('Constant Bonus divider', action));
    act(() => result.current.dismissBlocked());

    expect(action).toHaveBeenCalledTimes(1);
    expect(result.current.blocked).toBeNull();
  });
});
