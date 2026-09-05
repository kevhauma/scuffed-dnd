/**
 * Skills Section Tests
 *
 * The grid had no tests of its own before TICKET-DM-05 — `CharacterSheet.test.tsx` covered what it
 * *renders* end to end, and there was nothing to say about it in isolation. There is now: the spend
 * handler became optional, so *what a row looks like without one* is a decision this component makes
 * and nothing else does.
 *
 * With no handler — the table's DM, whose `invest-skill-points` meets a 404 — each row keeps its
 * level, its bonus and **what is already invested in it**, and loses the two buttons.
 *
 * TICKET-CHAR-05 gave the grid a search, and the block at the bottom covers it. Two of those cases
 * are about the *interaction* between filtering and spending rather than about either alone, which
 * is where this feature could plausibly go wrong: a handler wired to a filtered index would spend on
 * the wrong skill, and a budget read per surviving row would leave the hidden ones offering a `+`
 * the pool can no longer pay for.
 *
 * Pure props, so no store and no mock.
 *
 * 13.4 struck with the module's — see `SkillsSection.tsx`'s header for why this section is not the
 * one that displays equipment bonuses separately.
 *
 * **Validates: Concept 02; Requirements 21.1-21.5; v3 Req 42.7, 49.10**
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { isShown, markedText } from '../../ui/Highlight/Highlight.fixtures';
import type { PointBudgetView } from '../shared/pointBudgetView';
import { SkillsSection } from './SkillsSection';
import type { SkillBreakdown } from './useCharacterSheet';

/**
 * A skill as the sheet's view model holds one
 *
 * @param name - The skill's name, doubling as its id
 * @param invested - Points the Player has put into it
 * @returns A complete `SkillBreakdown`
 */
function skill(name: string, invested = 0): SkillBreakdown {
  return {
    id: name,
    name,
    invested,
    bonus: { value: 2, error: null },
    total: { value: 7, error: null },
    statContributions: [{ label: 'STR × 0.5', value: 4 }],
  };
}

/** A pool with points left in it, so nothing but the reader closes a spend control */
const BUDGET: PointBudgetView = {
  pointsSpent: 3,
  grantedPoints: 0,
  pointBudget: { value: 15, error: null },
  pointsRemaining: { value: 12, error: null },
  isOverBudget: false,
};

/** One skill with three points in it, the fixture every case below reads */
const STEALTH = skill('Stealth', 3);

/**
 * A grid worth searching — two rows sharing a prefix, and one carrying an accent
 *
 * `Persuasion` and `Perception` both answer `per`, which is what makes *narrowed to one* and
 * *narrowed to several* different assertions rather than the same one twice.
 */
const GRID: SkillBreakdown[] = [STEALTH, skill('Persuasion'), skill('Perception'), skill('Élan')];

describe('SkillsSection', () => {
  it('should give a Player the spend controls out of the shared pool', () => {
    const onChangeInvestedPoints = vi.fn();
    render(
      <SkillsSection
        skills={[STEALTH]}
        budget={BUDGET}
        onChangeInvestedPoints={onChangeInvestedPoints}
      />
    );

    const spend = screen.getByRole('button', { name: 'Spend a point on Stealth' });
    const refund = screen.getByRole('button', { name: 'Remove a point from Stealth' });

    expect(spend).toBeDefined();
    expect(refund).toBeDefined();
  });

  describe('with no spend handler, which is the table’s DM (TICKET-DM-05)', () => {
    it('should draw no spend controls, though the pool has points left in it', () => {
      render(<SkillsSection skills={[STEALTH]} budget={BUDGET} />);

      const spend = screen.queryByRole('button', { name: 'Spend a point on Stealth' });
      const refund = screen.queryByRole('button', { name: 'Remove a point from Stealth' });

      expect(spend).toBeNull();
      expect(refund).toBeNull();
    });

    it('should still show the level and what has been invested in it', () => {
      render(<SkillsSection skills={[STEALTH]} budget={BUDGET} />);

      const name = screen.getByText('Stealth');
      const level = screen.getByText('7');
      const invested = screen.getByText('3 points spent');

      expect(name).toBeDefined();
      expect(level).toBeDefined();
      expect(invested).toBeDefined();
    });

    it('should say who grants the pool instead', () => {
      render(<SkillsSection skills={[STEALTH]} budget={BUDGET} />);

      const notice = screen.getByText(/quick actions/);

      expect(notice).toBeDefined();
    });

    it('should still tell a ruleset with no skills at all', () => {
      render(<SkillsSection skills={[]} budget={BUDGET} />);

      const empty = screen.getByText('This ruleset defines no skills.');

      expect(empty).toBeDefined();
    });
  });

  describe('search (TICKET-CHAR-05)', () => {
    /**
     * Type into the grid's own search box
     *
     * @param text - What the Player types; `''` is the clearing case
     */
    function searchFor(text: string) {
      const box = screen.getByLabelText('Search skills');
      fireEvent.change(box, { target: { value: text } });
    }

    it('should narrow to the rows whose name holds the term', () => {
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('persu');

      const persuasion = isShown('Persuasion');
      const perception = isShown('Perception');
      const stealth = isShown('Stealth');
      expect(persuasion).toBe(true);
      expect(perception).toBe(false);
      expect(stealth).toBe(false);
    });

    it('should keep every row whose name holds the term, not merely the first', () => {
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('per');

      const marked = markedText();
      expect(marked).toEqual(['Per', 'Per']);
    });

    it('should ignore case, and mark the ruleset’s own spelling rather than the typed one', () => {
      // The mark is sliced out of the name at the offsets the fold reported, so what lights up is
      // `Persu` as the ruleset writes it — a mark reading `PERSU` would mean the highlighter had
      // rebuilt the row out of the term
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('PERSU');

      const persuasion = isShown('Persuasion');
      expect(persuasion).toBe(true);

      const marked = markedText();
      expect(marked).toEqual(['Persu']);
    });

    it('should ignore accents, so an unaccented term finds an accented name', () => {
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('elan');

      const elan = isShown('Élan');
      expect(elan).toBe(true);

      const marked = markedText();
      expect(marked).toEqual(['Élan']);
    });

    it('should say the search matched nothing, naming the term, not that the ruleset is empty', () => {
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('zzzz');

      const message = screen.getByText('No skills match "zzzz".');
      expect(message).toBeDefined();

      const wrongSentence = screen.queryByText('This ruleset defines no skills.');
      expect(wrongSentence).toBeNull();
    });

    it('should restore every row when the box is cleared', () => {
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('persu');
      searchFor('');

      const stealth = isShown('Stealth');
      const perception = isShown('Perception');
      expect(stealth).toBe(true);
      expect(perception).toBe(true);

      // And the marks go with the term — a cleared box leaves the names as they were
      const marked = markedText();
      expect(marked).toEqual([]);
    });

    it('should draw no box over a ruleset with no skills to search', () => {
      render(<SkillsSection skills={[]} budget={BUDGET} />);

      const box = screen.queryByLabelText('Search skills');
      expect(box).toBeNull();
    });

    it('should keep the term to itself — nothing stored, and gone on a fresh mount', () => {
      const before = window.localStorage.length;
      const { unmount } = render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('persu');

      const after = window.localStorage.length;
      expect(after).toBe(before);

      // A remount is what a reload leaves behind: the term is `useState`, so it goes with the tree
      unmount();
      render(<SkillsSection skills={GRID} budget={BUDGET} />);

      const box: HTMLInputElement = screen.getByLabelText('Search skills');
      expect(box.value).toBe('');
    });

    it('should spend on the row the Player can see while the grid is filtered', () => {
      // The wrong-index trap, and the reason the survivor is deliberately **third** in the grid: a
      // handler wired to a position rather than to the skill would land the point on `Stealth`,
      // which is first overall and first among nothing
      const onChangeInvestedPoints = vi.fn();
      render(
        <SkillsSection
          skills={GRID}
          budget={BUDGET}
          onChangeInvestedPoints={onChangeInvestedPoints}
        />
      );
      searchFor('perception');

      const spend = screen.getByRole('button', { name: 'Spend a point on Perception' });
      fireEvent.click(spend);

      expect(onChangeInvestedPoints).toHaveBeenCalledWith('Perception', 1);
    });

    it('should close + on the rows the filter hid once the spend empties the pool', () => {
      const onChangeInvestedPoints = vi.fn();
      const { rerender } = render(
        <SkillsSection
          skills={GRID}
          budget={BUDGET}
          onChangeInvestedPoints={onChangeInvestedPoints}
        />
      );
      searchFor('stealth');

      // What the store sends back after the last point is spent — the pool is one pool, and the
      // rows that were off screen while it emptied read the same number as the row that emptied it
      const drained: PointBudgetView = {
        ...BUDGET,
        pointsSpent: 15,
        pointsRemaining: { value: 0, error: null },
      };
      rerender(
        <SkillsSection
          skills={GRID}
          budget={drained}
          onChangeInvestedPoints={onChangeInvestedPoints}
        />
      );
      searchFor('');

      const hidden: HTMLButtonElement = screen.getByRole('button', {
        name: 'Spend a point on Perception',
      });
      const refund: HTMLButtonElement = screen.getByRole('button', {
        name: 'Remove a point from Stealth',
      });
      expect(hidden.disabled).toBe(true);
      // `−` stays open on a row with points in it, filtered or not (TICKET-RES-05)
      expect(refund.disabled).toBe(false);
    });

    it('should give the table’s DM the search too, notice and all', () => {
      render(<SkillsSection skills={GRID} budget={BUDGET} />);
      searchFor('persu');

      const notice = screen.getByText(/quick actions/);
      expect(notice).toBeDefined();

      const persuasion = isShown('Persuasion');
      const stealth = isShown('Stealth');
      expect(persuasion).toBe(true);
      expect(stealth).toBe(false);
    });
  });
});
