/**
 * Dice Pool Tests (TICKET-ROLL-09)
 *
 * The component draws a derived pool as *things to pick up*, so what has to hold is that it draws
 * one die per rung that has any, none for a rung that has none, and a flat term only when there is
 * a flat — and that the glyph itself is decoration rather than a thing a screen reader announces
 * once per rung.
 *
 * **Validates: Concept 07, Concept 08; Requirement 21.4**
 */

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DicePool } from './DicePool';

/** The `[20, 12, 6]` ladder's reading of 39 — Concept 07's headline row */
const headline = [
  { size: 20, count: 1 },
  { size: 12, count: 1 },
  { size: 6, count: 1 },
];

describe('DicePool', () => {
  it('should name every rung by its count and its size', () => {
    const { container } = render(<DicePool dice={headline} flat={1} />);

    expect(screen.getByText('1D20')).toBeDefined();
    expect(screen.getByText('1D12')).toBeDefined();
    expect(screen.getByText('1D6')).toBeDefined();
    expect(container.querySelectorAll('svg')).toHaveLength(3);
  });

  it('should draw one die per rung rather than one per die, the count carrying the number', () => {
    // Three D20s is one glyph and a `3`, not three glyphs: a pool of thirty dice has to stay a row
    const { container } = render(<DicePool dice={[{ size: 20, count: 3 }]} flat={0} />);

    expect(screen.getByText('3D20')).toBeDefined();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('should skip a rung that earned no dice', () => {
    const sparse = [
      { size: 20, count: 0 },
      { size: 12, count: 1 },
      { size: 6, count: 0 },
    ];
    const { container } = render(<DicePool dice={sparse} flat={0} />);

    expect(screen.getByText('1D12')).toBeDefined();
    expect(screen.queryByText('0D20')).toBeNull();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('should show a flat term when there is one, and nothing when the flat is zero', () => {
    const { unmount } = render(<DicePool dice={headline} flat={4} />);

    expect(screen.getByText('+ 4')).toBeDefined();

    unmount();
    render(<DicePool dice={headline} flat={0} />);

    expect(screen.queryByText('+ 0')).toBeNull();
  });

  it('should spell a negative flat as a subtraction, the way the notation does', () => {
    // `- 3` rather than `+ -3`: a leftover the ladder could not walk still has to read as arithmetic
    render(<DicePool dice={[]} flat={-3} />);

    expect(screen.getByText('- 3')).toBeDefined();
  });

  it('should draw nothing at all for a pool of nothing', () => {
    const { container } = render(<DicePool dice={[{ size: 20, count: 0 }]} flat={0} />);

    expect(container.innerHTML).toBe('');
  });

  it('should hide the glyph from assistive technology, the count beside it being real text', () => {
    // One "image" announced per rung would be noise over a row that already reads `1D20 1D12 1D6`
    const { container } = render(<DicePool dice={headline} flat={1} />);

    const glyphs = [...container.querySelectorAll('svg')];

    expect(glyphs.every((glyph) => glyph.getAttribute('aria-hidden') === 'true')).toBe(true);
  });
});
