/**
 * Combobox Placement Tests
 *
 * The decision only, with the measuring left to the component: a layout engine is exactly what a
 * unit test does not have, and asserting `shouldOpenUpward` against numbers is what makes the rule
 * checkable at all.
 *
 * The numbers in the first case are the ones actually measured in the browser on the item form's
 * eighth skill-bonus row (TICKET-UI-03), which is the row that put this file here.
 *
 * **Validates: Requirement 21.3** — see the note on its subject for why that one and not 21.2.
 */

import { describe, expect, it } from 'vitest';
import { SHEET_HEIGHT_ESTIMATE, shouldOpenUpward } from './Combobox.placement';

describe('shouldOpenUpward', () => {
  it('should flip a field pinned to the bottom of a scrolling dialog', () => {
    // Measured live: the sheet wanted 279px and had 88px below it inside the dialog body
    const room = { above: 962, below: 88 };
    const flips = shouldOpenUpward(room);
    expect(flips).toBe(true);
  });

  it('should stay below whenever the list fits below', () => {
    const room = { above: 900, below: SHEET_HEIGHT_ESTIMATE };
    const flips = shouldOpenUpward(room);
    expect(flips).toBe(false);
  });

  it('should stay below even with far more room above, so long as below is enough', () => {
    // A dropdown belongs under its field; a flip that fires on a near-miss is worse than a list
    // that is a few pixels short of its maximum
    const room = { above: 5000, below: SHEET_HEIGHT_ESTIMATE + 1 };
    const flips = shouldOpenUpward(room);
    expect(flips).toBe(false);
  });

  it('should stay below in a box too small either way', () => {
    const room = { above: 40, below: 60 };
    const flips = shouldOpenUpward(room);
    expect(flips).toBe(false);
  });

  it('should flip when neither side fits but above is roomier', () => {
    const room = { above: 200, below: 60 };
    const flips = shouldOpenUpward(room);
    expect(flips).toBe(true);
  });

  it('should stay below on a tie, which is the expected placement', () => {
    const room = { above: 100, below: 100 };
    const flips = shouldOpenUpward(room);
    expect(flips).toBe(false);
  });
});
