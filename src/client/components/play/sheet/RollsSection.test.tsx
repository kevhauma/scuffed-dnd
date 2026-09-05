/**
 * Rolls Section Tests
 *
 * What a Player sees when they want to know which dice to pick up. The section draws a derived pool
 * and nothing else — TICKET-ROLL-09 took the button, the result and the breakdown with the resolver,
 * so what is asserted here is a *display*: the dice, the phrase that names them, the input behind it,
 * and a chip when the pool cannot be derived at all.
 *
 * **There is no reader branch left.** TICKET-DM-05's read-only variant, which existed because the
 * server refused a DM's roll, is now the only shape there is — the *renders identically for a Player
 * and a DM* case lives in `CharacterSheet.dmView.test.tsx`, where both readers can be arranged.
 *
 * Pure props, so no store and no mock: the section is given a group list exactly as
 * `useCharacterSheet` produces one.
 *
 * **Validates: Concept 08; Requirements 13.4, 16.6, 21.1-21.5; v3 Req 42.7, 49.10**
 */

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RollsSection } from './RollsSection';
import type { RollGroup } from './useCharacterSheet';

/** Melee, priced at 39 — Concept 07's headline row through the `[20, 12, 6]` ladder */
const melee: RollGroup = {
  label: 'offence',
  rolls: [
    {
      id: 'mel-id',
      name: 'Melee',
      input: { value: 39, error: null },
      notation: { text: '1D20 + 1D12 + 1D6 + 1', error: null },
      dice: [
        { size: 20, count: 1 },
        { size: 12, count: 1 },
        { size: 6, count: 1 },
      ],
      flat: 1,
    },
  ],
};

/** Melee priced at 12 instead: one D12, and two rungs that earned nothing */
const sparse: RollGroup = {
  label: 'offence',
  rolls: [
    {
      id: 'mel-id',
      name: 'Melee',
      input: { value: 12, error: null },
      notation: { text: '0D20 + 1D12 + 0D6 + 0', error: null },
      dice: [
        { size: 20, count: 0 },
        { size: 12, count: 1 },
        { size: 6, count: 0 },
      ],
      flat: 0,
    },
  ],
};

/** A roll whose input never evaluated, so there is no pool to show */
const broken: RollGroup = {
  label: 'offence',
  rolls: [
    {
      id: 'mel-id',
      name: 'Melee',
      input: { value: null, error: 'Undefined variable: STR' },
      notation: { text: null, error: 'Undefined variable: STR' },
      dice: [],
      flat: 0,
    },
  ],
};

describe('RollsSection', () => {
  it('should show the pool as dice, one entry per rung that has any', () => {
    render(<RollsSection rollGroups={[melee]} />);

    // The whole ticket in three assertions: the dice are derived from the character's number
    expect(screen.getByText('1D20')).toBeDefined();
    expect(screen.getByText('1D12')).toBeDefined();
    expect(screen.getByText('1D6')).toBeDefined();
  });

  it('should show the flat the ladder could not fill a die with', () => {
    render(<RollsSection rollGroups={[melee]} />);

    expect(screen.getByText('+ 1')).toBeDefined();
  });

  it('should keep the notation beside the dice, since the ladder governs that string', () => {
    render(<RollsSection rollGroups={[melee]} />);

    expect(screen.getByText('1D20 + 1D12 + 1D6 + 1')).toBeDefined();
    expect(screen.getByText('input 39')).toBeDefined();
  });

  it('should draw no die for a rung that earned none, while the notation still writes it', () => {
    // `showZeroTerms` is the ladder's decision about the *phrase*; there is nothing to pick up for
    // a `0D20`, so the icons and the string legitimately disagree on that one rung
    render(<RollsSection rollGroups={[sparse]} />);

    expect(screen.getByText('0D20 + 1D12 + 0D6 + 0')).toBeDefined();
    expect(screen.getByText('1D12')).toBeDefined();
    expect(screen.queryByText('0D20')).toBeNull();
    expect(screen.queryByText('0D6')).toBeNull();
  });

  it('should draw no flat term for a pool that carries none', () => {
    render(<RollsSection rollGroups={[sparse]} />);

    expect(screen.queryByText('+ 0')).toBeNull();
  });

  it('should chip a roll whose pool could not be derived, and show no dice for it', () => {
    render(<RollsSection rollGroups={[broken]} />);

    expect(screen.getByRole('img', { name: /Undefined variable: STR/ })).toBeDefined();
    expect(screen.queryByText(/D\d/)).toBeNull();
    // The chip is the whole explanation — the input it could not evaluate is not repeated beside it
    expect(screen.queryByText(/^input /)).toBeNull();
  });

  it('should offer no control of any kind, the dice being thrown on the table', () => {
    render(<RollsSection rollGroups={[melee]} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('should head each category only when there is more than one to tell apart', () => {
    render(<RollsSection rollGroups={[melee]} />);

    expect(screen.queryByRole('heading', { name: 'offence' })).toBeNull();
    // Sanity: the section itself is headed
    expect(screen.getByRole('heading', { name: 'Rolls' })).toBeDefined();

    render(<RollsSection rollGroups={[melee, { label: 'defence', rolls: [] }]} />);

    expect(screen.getByRole('heading', { name: 'offence' })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'defence' })).toBeDefined();
  });

  it('should say so for a ruleset that defines no rolls', () => {
    render(<RollsSection rollGroups={[]} />);

    expect(screen.getByText('This ruleset defines no rolls.')).toBeDefined();
  });
});
