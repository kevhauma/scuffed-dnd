/**
 * Constants Configuration Panel Tests
 *
 * The store is real with storage mocked, so what the cards show is what the ruleset actually
 * holds. The two things worth asserting through the DOM rather than the hook are Concept 05's
 * editor requirement — the usage list on the card matching the formulas that really name the
 * constant — and TICKET-REF-02's refusal surfacing as a dialog rather than a silent no-op.
 *
 * **Validates: Concept 05; Concept 00 §6; Requirements 2.5, 2.6, 21.1-21.5**
 */

import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Configuration } from '#shared/types/config';

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../stores/configStore';
import { isShown, markedText } from '../../ui/Highlight/Highlight.fixtures';
import { clickRowAction } from '../shared/rowActions.fixtures';
import { ConstantsConfigPanel } from './ConstantsConfigPanel';

const config: Configuration = {
  id: 'config1',
  name: 'Test Config',
  version: '1.0',
  schemaVersion: 11,
  stats: [
    {
      id: 'str-id',
      name: 'Strength',
      abbreviation: 'STR',
      description: '',
      order: 0,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
    },
    {
      id: 'bonus',
      name: 'Bonus',
      abbreviation: 'BON',
      description: '',
      order: 0,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
      formula: 'STR / const.crit_divider',
    },
    // Names the *stat* member, not the constant — the walker keeps namespaces apart
    {
      id: 'plain',
      name: 'Plain',
      abbreviation: 'PLA',
      description: '',
      order: 0,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
      formula: 'STR * 2',
    },
  ],
  skills: [],
  materials: [],
  materialCategories: [],
  items: [],
  equipmentSlots: [],
  races: [],
  currencyTiers: [],
  constants: [
    {
      id: 'div-id',
      name: 'crit_divider',
      displayName: 'Crit divider',
      description: 'Levels per point of bonus.',
      value: 5,
    },
    {
      id: 'apt-id',
      name: 'apt_value',
      displayName: 'APT value',
      description: 'Speed per attack.',
      value: 30,
      unit: 'speed',
    },
  ],
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

/**
 * The card whose heading is `displayName` — cards are siblings, so scope queries to one of them
 *
 * Anchored on the panel's own list item rather than on a `Card` class, so restyling the primitive
 * cannot break a feature test.
 */
function cardFor(displayName: string): HTMLElement {
  const heading = screen.getByRole('heading', { name: displayName });
  const card = heading.closest('li');
  if (!card) throw new Error(`No card found for ${displayName}`);
  return card;
}

/**
 * A card's actions sit behind its ⋮ menu since TICKET-UI-02
 *
 * The menu is named for its own row, so this needs no `cardFor` scoping to tell two cards' Delete
 * lines apart — which is the point of naming it that way.
 */
describe('ConstantsConfigPanel', () => {
  beforeEach(() => {
    useConfigStore.setState({ config: structuredClone(config), isLoaded: true });
  });

  it('should show each constant with its formula name, value and description', () => {
    render(<ConstantsConfigPanel />);

    const card = cardFor('Crit divider');
    expect(within(card).getByText('const.crit_divider')).toBeDefined();
    expect(within(card).getByText('5')).toBeDefined();
    expect(within(card).getByText('Levels per point of bonus.')).toBeDefined();
    expect(within(cardFor('APT value')).getByText('speed')).toBeDefined();
  });

  it('should list the formulas that name a constant, and only those', () => {
    render(<ConstantsConfigPanel />);

    const used = within(cardFor('Crit divider'));
    expect(used.getByText(/Stat: Bonus/)).toBeDefined();
    expect(used.queryByText(/Stat: Plain/)).toBeNull();

    expect(
      within(cardFor('APT value')).getByText(/No formula names this constant yet/)
    ).toBeTruthy();
  });

  it('should follow a formula when the constant it names is renamed', () => {
    useConfigStore.setState({
      config: {
        ...structuredClone(config),
        constants: [
          {
            id: 'div-id',
            name: 'crit_scale',
            displayName: 'Crit divider',
            description: 'Levels per point of bonus.',
            value: 5,
          },
        ],
        stats: [
          {
            id: 'bonus',
            name: 'Bonus',
            abbreviation: 'BON',
            description: '',
            order: 0,
            countsTowardTotal: true,
            isResource: false,
            rounding: 'none',
            formula: 'STR / const.crit_scale',
          },
        ],
      },
    });

    render(<ConstantsConfigPanel />);

    expect(within(cardFor('Crit divider')).getByText(/Stat: Bonus/)).toBeDefined();
  });

  it('should refuse to delete a referenced constant, naming what points at it', () => {
    render(<ConstantsConfigPanel />);

    clickRowAction('Crit divider', 'Delete');

    const dialog = within(screen.getByRole('dialog', { name: 'Still In Use' }));
    expect(dialog.getByText(/Constant Crit divider cannot be deleted/)).toBeDefined();
    expect(dialog.getByText(/Stat: Bonus/)).toBeDefined();
    expect(useConfigStore.getState().config?.constants).toHaveLength(2);
  });

  it('should delete an unreferenced constant without a dialog', () => {
    render(<ConstantsConfigPanel />);

    clickRowAction('APT value', 'Delete');

    expect(screen.queryByText('Still In Use')).toBeNull();
    expect(useConfigStore.getState().config?.constants?.map((c) => c.id)).toEqual(['div-id']);
  });

  it('should require a description before a new constant can be saved', async () => {
    render(<ConstantsConfigPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Constant' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Add Constant' }));
    fireEvent.change(dialog.getByLabelText(/Display Name/), { target: { value: 'Crit' } });
    fireEvent.change(dialog.getByLabelText(/Formula Name/), { target: { value: 'crit_mult' } });
    fireEvent.change(dialog.getByLabelText(/Value/), { target: { value: '2' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Add Constant' }));

    // Concept 05 — a constant nobody understands is worse than the literal it replaced
    expect(await screen.findByText('Description is required')).toBeDefined();
    expect(useConfigStore.getState().config?.constants).toHaveLength(2);
  });

  it('should show the empty state for a ruleset with no constants', () => {
    const base = structuredClone(config);
    useConfigStore.setState({ config: { ...base, constants: [] } });

    render(<ConstantsConfigPanel />);

    expect(screen.getByText(/No constants configured yet/)).toBeDefined();
  });

  describe('search (TICKET-POL-05)', () => {
    /**
     * Type into the page's search box
     *
     * @param text - What the User types
     */
    function searchFor(text: string) {
      const box = screen.getByLabelText('Search constants');
      fireEvent.change(box, { target: { value: text } });
    }

    it('should narrow by display name', () => {
      render(<ConstantsConfigPanel />);
      searchFor('crit');

      const divider = isShown('Crit divider');
      const apt = isShown('APT value');
      expect(divider).toBe(true);
      expect(apt).toBe(false);
    });

    it('should narrow by the identifier a formula spells', () => {
      // Somebody arriving from a formula is holding `apt_value`, not `APT value`
      render(<ConstantsConfigPanel />);
      searchFor('apt_value');

      const apt = isShown('APT value');
      const divider = isShown('Crit divider');
      expect(apt).toBe(true);
      expect(divider).toBe(false);
    });

    it("should narrow by the constant's *value*, which is more than its name", () => {
      // The predicate that reads past the name: "which of these is the 30?" is a real question
      // this page is asked, and it is why each panel owns its own predicate rather than sharing one
      render(<ConstantsConfigPanel />);
      searchFor('30');

      const apt = isShown('APT value');
      const divider = isShown('Crit divider');
      expect(apt).toBe(true);
      expect(divider).toBe(false);
    });

    it('should mark the matched letters in a surviving card', () => {
      render(<ConstantsConfigPanel />);
      searchFor('divider');

      // Once in the display name, once inside `const.crit_divider`
      const marked = markedText();
      expect(marked).toEqual(['divider', 'divider']);
    });

    it('should mark the value when the value is what matched', () => {
      render(<ConstantsConfigPanel />);
      searchFor('30');

      const marked = markedText();
      expect(marked).toEqual(['30']);
    });

    it('should say a search matched nothing rather than that the ruleset is empty', () => {
      render(<ConstantsConfigPanel />);
      searchFor('zzzz');

      expect(screen.getByText('No constants match "zzzz".')).toBeDefined();
      expect(screen.queryByText(/No constants configured yet/)).toBeNull();
    });

    it('should offer no box before the ruleset has constants', () => {
      const base = structuredClone(config);
      useConfigStore.setState({ config: { ...base, constants: [] } });

      render(<ConstantsConfigPanel />);

      expect(screen.queryByLabelText('Search constants')).toBeNull();
    });
  });

  describe('the core set is not listed here (TICKET-CORE-02, v4.2 D3)', () => {
    /** The ruleset above plus one registered dial, which is what this panel must not draw */
    function withDial(): Configuration {
      const base = structuredClone(config);
      return {
        ...base,
        constants: [
          ...(base.constants ?? []),
          {
            id: 'core-id',
            name: 'bonus_divider',
            displayName: 'Bonus divider',
            description: 'Levels per point of bonus.',
            value: 5,
          },
        ],
      };
    }

    it('should draw no card for a constant the engine reads by name', () => {
      useConfigStore.setState({ config: withDial(), isLoaded: true });

      render(<ConstantsConfigPanel />);

      const heading = screen.queryByRole('heading', { name: 'Bonus divider' });
      expect(heading).toBeNull();
      expect(screen.getByRole('heading', { name: 'Crit divider' })).toBeDefined();
    });

    it('should leave the entry in the document, so a formula still resolves it', () => {
      // v4.2 D3 in one assertion: a display filter, not a data move — `scoping.ts` builds the
      // `const.*` namespace from this array, so removing the entry would stop autocomplete offering
      // it and stop `const.bonus_divider` resolving in a User's formula
      useConfigStore.setState({ config: withDial(), isLoaded: true });

      render(<ConstantsConfigPanel />);

      const stored = useConfigStore.getState().config?.constants ?? [];
      const names = stored.map((constant) => constant.name);
      expect(names).toContain('bonus_divider');
    });

    it('should read as empty, not as a short list, when every constant is core', () => {
      const base = structuredClone(config);
      const onlyCore = withDial().constants?.filter(
        (constant) => constant.name === 'bonus_divider'
      );
      useConfigStore.setState({ config: { ...base, constants: onlyCore }, isLoaded: true });

      render(<ConstantsConfigPanel />);

      expect(screen.getByText(/No constants configured yet/)).toBeDefined();
      expect(screen.queryByLabelText('Search constants')).toBeNull();
    });
  });
});
