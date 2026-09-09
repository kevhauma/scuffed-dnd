/**
 * Progression Configuration Panel Tests (TICKET-RES-06)
 *
 * The store is real with storage mocked, and the ruleset under test is the one
 * `createFreshConfiguration` actually builds rather than a fixture — which is the point of the page:
 * what a User sees on a brand-new ruleset is thirty priced levels and a per-level grant, not two
 * empty controls. A hand-written fixture here would prove the panel can draw *a* curve and nothing
 * about the one it will always be given.
 *
 * **Validates: Requirements 19.4, 21.4, 21.5, 21.7, 23; Concept 06; Concept 20**
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POINTS_PER_LEVEL, XP_THRESHOLDS_CURVE } from '#shared/engine/coreDials';
import type { Curve } from '#shared/types';

// The section's own sentence links to `/play`, and a real `Link` wants a router this suite has no
// use for — `StatsConfigPanel.test.tsx` stubs it the same way, for the same reason
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../stores/configStore';
import { ProgressionConfigPanel } from './ProgressionConfigPanel';

const PER_LEVEL_LABEL = /Points per level \(points\)/i;

/** What the ruleset now states for a constant — read off the store, not off the render */
function storedValue(name: string): number | undefined {
  const { config } = useConfigStore.getState();
  const stated = config?.constants?.find((constant) => constant.name === name);
  return stated?.value;
}

/** The ruleset's XP table as it now stands */
function storedThresholds(): Curve | undefined {
  const { config } = useConfigStore.getState();
  return config?.curves?.find((curve) => curve.name === XP_THRESHOLDS_CURVE.name);
}

/** Every threshold in stored order */
function storedLadder(): number[] {
  const curve = storedThresholds();
  const rows = curve?.rows ?? [];
  return rows.map((row) => row.values[0]);
}

/** Open a fresh ruleset, the way the dashboard's *Initialize* does */
function openFreshRuleset() {
  useConfigStore.setState({ config: null, isLoaded: true });
  useConfigStore.getState().initializeConfig('Ducklets');
}

describe('ProgressionConfigPanel', () => {
  describe('with no ruleset open', () => {
    beforeEach(() => {
      useConfigStore.setState({ config: null, isLoaded: true });
    });

    it('shows the no-configuration notice rather than two dead controls (Req 19.4)', () => {
      render(<ProgressionConfigPanel />);

      const notice = screen.getByText(/No configuration loaded/i);
      expect(notice).toBeDefined();
      const field = screen.queryByLabelText(PER_LEVEL_LABEL);
      expect(field).toBeNull();
    });
  });

  describe('with a fresh ruleset open', () => {
    beforeEach(() => {
      openFreshRuleset();
      vi.clearAllMocks();
    });

    it('names itself, and offers nothing to add or to search — it is two dials', () => {
      render(<ProgressionConfigPanel />);

      const heading = screen.getByRole('heading', { name: 'Progression' });
      expect(heading).toBeDefined();
      const search = screen.queryByRole('searchbox');
      expect(search).toBeNull();
    });

    it('shows points per level as a labelled field at what the ruleset states', () => {
      render(<ProgressionConfigPanel />);

      // The unit is part of the accessible name, which is `CoreDialField`'s rule: what a screen
      // reader hears and what is on screen are one string
      const field = screen.getByLabelText(PER_LEVEL_LABEL) as HTMLInputElement;
      const shown = field.value;
      const seeded = `${POINTS_PER_LEVEL.seed}`;
      expect(shown).toBe(seeded);
    });

    it('writes an edited points per level through the store', () => {
      render(<ProgressionConfigPanel />);
      const field = screen.getByLabelText(PER_LEVEL_LABEL);

      fireEvent.change(field, { target: { value: '5' } });

      const stated = storedValue(POINTS_PER_LEVEL.name);
      expect(stated).toBe(5);
    });

    it('accepts zero, because a ruleset where levels grant nothing is a ruleset', () => {
      // `skillAllocation`'s own predicate allows it, so the field must not refuse what the
      // calculator would take
      render(<ProgressionConfigPanel />);
      const field = screen.getByLabelText(PER_LEVEL_LABEL);

      fireEvent.change(field, { target: { value: '0' } });

      const stated = storedValue(POINTS_PER_LEVEL.name);
      expect(stated).toBe(0);
    });

    it('refuses a negative grant at the field, naming the rule, and keeps what it had', () => {
      render(<ProgressionConfigPanel />);
      const field = screen.getByLabelText(PER_LEVEL_LABEL);

      fireEvent.change(field, { target: { value: '-2' } });

      const refusal = screen.getByText(/must be zero or more/i);
      expect(refusal).toBeDefined();
      const stated = storedValue(POINTS_PER_LEVEL.name);
      expect(stated).toBe(POINTS_PER_LEVEL.seed);
    });

    it('embeds the XP table as a grid, thirty levels deep', () => {
      render(<ProgressionConfigPanel />);

      // Thirty level rows plus the header row
      const rows = screen.getAllByRole('row');
      expect(rows).toHaveLength(31);
      const third = screen.getByLabelText('xp_required at level 3');
      expect(third).toBeDefined();
    });

    it('shows the thresholds the User’s generator produced', () => {
      render(<ProgressionConfigPanel />);

      const third = screen.getByLabelText('xp_required at level 3') as HTMLInputElement;
      const twentieth = screen.getByLabelText('xp_required at level 20') as HTMLInputElement;
      const early = third.value;
      const late = twentieth.value;
      expect(early).toBe('215');
      expect(late).toBe('8821');
    });

    it('edits a threshold through the existing curve store action', () => {
      render(<ProgressionConfigPanel />);
      const cell = screen.getByLabelText('xp_required at level 2');

      fireEvent.change(cell, { target: { value: '150' } });
      fireEvent.blur(cell);

      const curve = storedThresholds();
      const second = curve?.rows.find((row) => row.key === 2);
      const written = second?.values[0];
      expect(written).toBe(150);
      // A hand edit to a generated column *is* the override, which is what stops the next
      // regeneration silently rebalancing it (Concept 06)
      const flagged = second?.overridden?.[0];
      expect(flagged).toBe(true);
    });

    it('states how the engine reads the table rather than offering the three read modes', () => {
      // v4.2 D8: `reverse` and `extrapolate` are what make "which level has this XP" answerable, so
      // they are shown and not editable. A select here would be a control whose only outcomes are
      // the working one and a ruleset that silently stops deriving levels.
      render(<ProgressionConfigPanel />);

      const between = screen.getByText(/holding each row until the next one/i);
      expect(between).toBeDefined();
      const outside = screen.getByText(/extrapolated beyond them/i);
      expect(outside).toBeDefined();
      const direction = screen.queryByLabelText(/Lookup direction/i);
      expect(direction).toBeNull();
      const range = screen.queryByLabelText(/Out of range/i);
      expect(range).toBeNull();
    });

    it('offers no way to rename or delete the curve, because a core dial has neither', () => {
      render(<ProgressionConfigPanel />);

      const remove = screen.queryByText(/Delete Curve/i);
      expect(remove).toBeNull();
      const name = screen.queryByLabelText(/Curve name/i);
      expect(name).toBeNull();
    });

    it('regenerates the seeded table back to the numbers it shipped with', () => {
      render(<ProgressionConfigPanel />);
      const before = storedLadder();

      const regenerate = screen.getByRole('button', { name: 'Regenerate' });
      fireEvent.click(regenerate);

      const after = storedLadder();
      expect(after).toEqual(before);
      const report = screen.getByText(/Regenerated: 30 cells written/);
      expect(report).toBeDefined();
    });

    it('adds a level through the grid rather than through a second code path', () => {
      render(<ProgressionConfigPanel />);

      const addRow = screen.getByRole('button', { name: 'Add Row' });
      fireEvent.click(addRow);

      const curve = storedThresholds();
      const rows = curve?.rows ?? [];
      expect(rows).toHaveLength(31);
      const added = rows.at(-1)?.key;
      expect(added).toBe(31);
    });
  });

  describe('with a ruleset that tuned its own thresholds', () => {
    beforeEach(() => {
      openFreshRuleset();

      // A ruleset somebody already authored: two hand-entered rows and no generator. The seed must
      // reach a *fresh* ruleset and never overwrite this one — the ticket's most likely mistake.
      const { config } = useConfigStore.getState();
      const curves = config?.curves ?? [];
      const tuned = curves.map((curve) => {
        if (curve.name !== XP_THRESHOLDS_CURVE.name) return curve;
        return {
          ...curve,
          columns: [{ id: curve.columns[0].id, name: 'xp_required' }],
          rows: [
            { key: 1, values: [0] },
            { key: 2, values: [50] },
          ],
        };
      });
      const held = config === null ? null : { ...config, curves: tuned };
      useConfigStore.setState({ config: held });
      vi.clearAllMocks();
    });

    it('draws what the ruleset holds, not what a fresh one would have', () => {
      render(<ProgressionConfigPanel />);

      const second = screen.getByLabelText('xp_required at level 2') as HTMLInputElement;
      const shown = second.value;
      expect(shown).toBe('50');
      const third = screen.queryByLabelText('xp_required at level 3');
      expect(third).toBeNull();
    });

    it('offers no Regenerate, because a hand-entered column has no pattern to restore', () => {
      render(<ProgressionConfigPanel />);

      const regenerate = screen.queryByRole('button', { name: 'Regenerate' });
      expect(regenerate).toBeNull();
      // Still fully editable: the protection is over the name and the shape, not the numbers
      const rows = screen.getAllByRole('row');
      expect(rows).toHaveLength(3);
    });
  });
});
