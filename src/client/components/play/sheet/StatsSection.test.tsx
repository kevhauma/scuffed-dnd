/**
 * Stats Section Tests
 *
 * The grouped sheet, both ways round (TICKET-STAT-04): a ruleset that names groups draws a heading
 * per distinct name, and one that names none draws the flat list it always has — same rows, same
 * order, no heading invented for them.
 *
 * **And the groups stack** (TICKET-STAT-05). Each group is its own block in the ruleset's order, the
 * frame declares a column flow and none of the utilities that would put the blocks side by side, and
 * the ungrouped frame carries no class at all. jsdom paints nothing, so the last of those reads a
 * declaration rather than a geometry — the ticket's live browser pass is what measured the pixels.
 *
 * **And the rows survive their controls** (TICKET-DM-05): with no spend handler — the table's DM,
 * whose `invest-stat-points` meets a 404 — each row keeps its value and **what is already invested in
 * it**, and loses the two buttons.
 *
 * Pure props, so no store and no mock: the section is given the stats exactly as
 * `useCharacterSheet` produces them.
 *
 * **Validates: Concept 01; Requirements 11.3, 13.4, 21.1-21.5; v3 Req 42.7, 49.10**
 */

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PointBudgetView } from '../shared/pointBudgetView';
import { StatsSection } from './StatsSection';
import type { StatBreakdown } from './useCharacterSheet';

/**
 * A stat as the sheet's view model holds one
 *
 * @param name - The stat's name, doubling as its id
 * @param group - Which group it belongs to, or undefined for ungrouped
 * @returns A complete `StatBreakdown`
 */
function stat(name: string, group?: string): StatBreakdown {
  return {
    id: name,
    name,
    abbreviation: name.slice(0, 3).toUpperCase(),
    group,
    isResource: false,
    isDerived: false,
    invested: 0,
    gain: { value: 0, error: null },
    race: 0,
    equipment: 0,
    current: 0,
    max: { value: 12, error: null },
    isOverMax: false,
  };
}

/**
 * The layout utilities STAT-05 took off the frame
 *
 * Any one of them puts the groups side by side again, which is the bug that ticket names. Kept as a
 * pattern rather than a single class because `md:grid-flow-col` was only one spelling of it.
 */
const SIDEWAYS_FLOW = /grid-flow-col|auto-cols|grid-cols|flex-row/;

/**
 * The frame `StatGroupStack` puts its group blocks in
 *
 * Walked up from a row rather than from a heading, because the ungrouped case has no heading and it
 * is exactly the case that must keep its old bare markup: a `CountRow`'s root carries the row rule,
 * its parent is the group's block, and that block's parent is the frame.
 *
 * @param label - The name and code a `CountRow` draws, e.g. `Strenght (STR)`
 * @returns The element holding every group block
 */
function frameAround(label: string): HTMLElement {
  const name = screen.getByText(label);
  const row = name.closest('div.border-b') as HTMLElement;
  const block = row.parentElement as HTMLElement;
  return block.parentElement as HTMLElement;
}

/**
 * Render the section over the given stats, with no point pool to spend
 *
 * @param stats - What the ruleset defines
 */
function renderSection(stats: StatBreakdown[]) {
  const onChangeInvestedPoints = vi.fn();
  render(
    <StatsSection
      stats={stats}
      statTotal={0}
      budget={null}
      onChangeInvestedPoints={onChangeInvestedPoints}
    />
  );
}

describe('StatsSection', () => {
  it('should draw a heading per group, with each stat under its own', () => {
    renderSection([stat('Strenght', 'Physical'), stat('Int', 'Mental'), stat('Dex', 'Physical')]);

    const physical = screen.getByRole('heading', { name: 'Physical' });
    const mental = screen.getByRole('heading', { name: 'Mental' });

    // The heading's own block holds its stats and not the other group's
    expect(physical.parentElement?.textContent).toContain('Strenght');
    expect(physical.parentElement?.textContent).toContain('Dex');
    expect(physical.parentElement?.textContent).not.toContain('Int');
    expect(mental.parentElement?.textContent).toContain('Int');
  });

  it('should draw as many headings as there are distinct groups, a fourth included', () => {
    renderSection([
      stat('Strenght', 'Physical'),
      stat('Int', 'Mental'),
      stat('Health', 'Vitals'),
      stat('Luck', 'Fortune'),
    ]);

    const headings = screen.getAllByRole('heading', { level: 3 });

    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Physical',
      'Mental',
      'Vitals',
      'Fortune',
    ]);
  });

  it('should render a ruleset with no groups exactly as before — every stat, no heading', () => {
    renderSection([stat('Strenght'), stat('Dex'), stat('Con')]);

    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
    expect(screen.getByText('Strenght (STR)')).toBeDefined();
    expect(screen.getByText('Dex (DEX)')).toBeDefined();
    expect(screen.getByText('Con (CON)')).toBeDefined();
  });

  it('should leave an ungrouped stat headingless beside the groups it does not join', () => {
    renderSection([stat('Strenght', 'Physical'), stat('Luck')]);

    const headings = screen.getAllByRole('heading', { level: 3 });

    expect(headings.map((heading) => heading.textContent)).toEqual(['Physical']);
    expect(screen.getByText('Luck (LUC)')).toBeDefined();
  });

  describe('the group frame, which stacks (TICKET-STAT-05)', () => {
    it('should give each group its own block, in the ruleset’s order', () => {
      renderSection([
        stat('Strenght', 'Physical'),
        stat('Int', 'Mental'),
        stat('Health', 'Vitals'),
      ]);

      const frame = frameAround('Strenght (STR)');
      const blocks = [...frame.children];
      const opensWith = blocks.map((block) => block.firstElementChild?.textContent);

      // Three sibling blocks in document order, each led by its own heading — one group under the
      // next, rather than three cells of one row
      expect(opensWith).toEqual(['Physical', 'Mental', 'Vitals']);
    });

    it('should flow the frame down the page and never across it', () => {
      // jsdom applies no CSS, so this reads the *declaration* and not the geometry: it is the guard
      // against `md:grid-flow-col` coming back, which was STAT-05's whole bug. The live browser
      // check on the ticket is what proves the pixels.
      renderSection([stat('Strenght', 'Physical'), stat('Int', 'Mental')]);

      const frame = frameAround('Strenght (STR)');
      const flowsSideways = SIDEWAYS_FLOW.test(frame.className);

      expect(frame.className).toContain('flex-col');
      expect(flowsSideways).toBe(false);
    });

    it('should leave the ungrouped list’s frame bare, carrying no layout at all', () => {
      renderSection([stat('Strenght'), stat('Dex')]);

      const frame = frameAround('Strenght (STR)');

      // The flat list is the markup it always had: nothing to stack, so nothing to space
      const headings = screen.queryAllByRole('heading', { level: 3 });
      expect(frame.className).toBe('');
      expect(headings).toHaveLength(0);
    });
  });

  it('should still tell a ruleset with no stats at all', () => {
    renderSection([]);

    expect(screen.getByText('This ruleset defines no stats.')).toBeDefined();
  });

  describe('with no spend handler, which is the table’s DM (TICKET-DM-05)', () => {
    /** A stat with points in it and a pool to spend, so only the reader decides the controls */
    function spent(): StatBreakdown {
      return { ...stat('Strenght'), invested: 6 };
    }

    /** The pool as the header states it, so `canSpend` is not what closes the buttons here */
    const budget: PointBudgetView = {
      pointsSpent: 6,
      grantedPoints: 0,
      pointBudget: { value: 15, error: null },
      pointsRemaining: { value: 9, error: null },
      isOverBudget: false,
    };

    it('should draw no spend controls, though the pool has points left in it', () => {
      const strength = spent();
      render(<StatsSection stats={[strength]} statTotal={99} budget={budget} />);

      const spend = screen.queryByRole('button', { name: 'Spend a point on Strenght' });
      const refund = screen.queryByRole('button', { name: 'Remove a point from Strenght' });

      expect(spend).toBeNull();
      expect(refund).toBeNull();
    });

    it('should still show the value and what has been invested in it', () => {
      // Criterion 4: the buttons go, the number does not. A DM reading somebody's sheet is reading
      // exactly *how many points are in this*.
      const strength = spent();
      render(<StatsSection stats={[strength]} statTotal={99} budget={budget} />);

      const name = screen.getByText('Strenght (STR)');
      const value = screen.getByText('12');
      const invested = screen.getByText('6 points spent');

      expect(name).toBeDefined();
      expect(value).toBeDefined();
      expect(invested).toBeDefined();
    });

    it('should leave a stat with nothing invested unlabelled, as it always was', () => {
      // The `!== 0` in `CountRow`: a derived stat takes no points ever and gets no reading, rather
      // than a 0 drawn on every row that cannot be spent on
      const evasion = stat('Evasion');
      render(<StatsSection stats={[evasion]} statTotal={99} budget={budget} />);

      const reading = screen.queryByText('0 points spent');

      expect(reading).toBeNull();
    });

    it('should say who grants the pool instead', () => {
      const strength = spent();
      render(<StatsSection stats={[strength]} statTotal={99} budget={budget} />);

      const notice = screen.getByText(/quick actions/);

      expect(notice).toBeDefined();
    });
  });
});
