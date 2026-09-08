/**
 * Blocked Delete Dialog Tests
 *
 * **Validates: Requirement 23; Concept 00 §6; Requirements 2.5, 2.6**
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlockedDeleteDialog } from './BlockedDeleteDialog';
import type { ProtectedDelete, ReferencedDelete } from './useGuardedDelete';
import { DELETE_BLOCK } from './useGuardedDelete';

function createBlocked(overrides: Partial<ReferencedDelete> = {}): ReferencedDelete {
  return {
    kind: DELETE_BLOCK.REFERENCED,
    label: 'Main skill STR',
    references: [
      { holderKind: 'Stat', holderName: 'Health', field: 'formula', holderId: 'id-hp' },
      { holderKind: 'Character', holderName: 'Aria', field: 'skill levels', holderId: 'char1' },
    ],
    force: vi.fn(),
    ...overrides,
  };
}

function createProtected(overrides: Partial<ProtectedDelete> = {}): ProtectedDelete {
  return {
    kind: DELETE_BLOCK.PROTECTED,
    label: 'Constant Bonus divider',
    message: '"bonus_divider" is one of the dials the engine reads by name.',
    ...overrides,
  };
}

describe('BlockedDeleteDialog', () => {
  it('renders every reference the action returned', () => {
    const blocked = createBlocked();
    render(<BlockedDeleteDialog blocked={blocked} onClose={vi.fn()} />);

    expect(screen.getByText(/Main skill STR cannot be deleted/)).toBeDefined();
    expect(screen.getByText(/Stat: Health/)).toBeDefined();
    expect(screen.getByText(/Character: Aria/)).toBeDefined();
    expect(screen.getByText('(formula)')).toBeDefined();
    expect(screen.getByText('(skill levels)')).toBeDefined();
  });

  it('stays closed when nothing was refused', () => {
    render(<BlockedDeleteDialog blocked={null} onClose={vi.fn()} />);

    expect(screen.queryByText('Still In Use')).toBeNull();
  });

  it('closes on cancel without forcing', () => {
    const blocked = createBlocked();
    const onClose = vi.fn();
    render(<BlockedDeleteDialog blocked={blocked} onClose={onClose} />);

    const cancel = screen.getByRole('button', { name: 'Cancel' });
    fireEvent.click(cancel);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(blocked.force).not.toHaveBeenCalled();
  });

  it('forces the delete when the User insists', () => {
    const blocked = createBlocked();
    render(<BlockedDeleteDialog blocked={blocked} onClose={vi.fn()} />);

    const insist = screen.getByRole('button', { name: 'Delete Anyway' });
    fireEvent.click(insist);

    expect(blocked.force).toHaveBeenCalledTimes(1);
  });

  it('offers no override at all for a core dial', () => {
    // TICKET-REF-02's escape hatch is untouched for every other entity and is deliberately absent
    // here: nothing points at `bonus_divider`, so there is no list for an override to be informed by
    const blocked = createProtected();
    render(<BlockedDeleteDialog blocked={blocked} onClose={vi.fn()} />);

    const insist = screen.queryByRole('button', { name: 'Delete Anyway' });
    expect(insist).toBeNull();
    expect(screen.queryByText(/it is referenced by/)).toBeNull();
  });

  it('says which dial and why, in the Kernel’s own sentence', () => {
    const blocked = createProtected();
    render(<BlockedDeleteDialog blocked={blocked} onClose={vi.fn()} />);

    expect(screen.getByText(blocked.message)).toBeDefined();
    expect(screen.getByText('Read By The Engine')).toBeDefined();
  });

  it('gives a protected refusal one way out, and it is not destructive', () => {
    const onClose = vi.fn();
    const blocked = createProtected();
    render(<BlockedDeleteDialog blocked={blocked} onClose={onClose} />);

    const close = screen.getByRole('button', { name: 'Close' });
    fireEvent.click(close);

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
