/**
 * Materials Configuration Panel Tests
 *
 * The store is real with storage mocked, so what the level dialog offers is what the ruleset
 * actually holds and a save really goes through `updateMaterial`.
 *
 * What is asserted through the DOM is TICKET-MAT-01's whole point: a tier's modifiers target
 * **stats** — resources included, so "+50 max Mana" is expressible — and never a derived stat,
 * whose formula is its only source.
 *
 * **Validates: Concept 09; Requirements 6.4, 6.5, 6.6, 21.1-21.5**
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Configuration, Stat } from '#shared/types/config';

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../stores/configStore';
import { chooseFromCombobox, comboboxOptions } from '../../ui/Combobox/Combobox.fixtures';
import { isShown, markedText } from '../../ui/Highlight/Highlight.fixtures';
import { clickRowAction } from '../shared/rowActions.fixtures';
import { MaterialsConfigPanel } from './MaterialsConfigPanel';

function stat(overrides: Partial<Stat> & Pick<Stat, 'id' | 'name' | 'abbreviation'>): Stat {
  return {
    description: '',
    order: 0,
    countsTowardTotal: true,
    isResource: false,
    rounding: 'none',
    ...overrides,
  };
}

function createConfig(overrides: Partial<Configuration> = {}): Configuration {
  return {
    id: 'config1',
    name: 'Test Config',
    version: '1.0',
    schemaVersion: 10,
    stats: [
      stat({ id: 'str-id', name: 'Strength', abbreviation: 'STR', order: 0 }),
      stat({ id: 'mana-id', name: 'Mana', abbreviation: 'MANA', order: 1, isResource: true }),
      stat({ id: 'apt-id', name: 'APT', abbreviation: 'APT', order: 2, formula: 'STR / 2' }),
    ],
    skills: [
      {
        id: 'STL',
        name: 'Stealth',
        description: '',
        statWeights: [{ statId: 'str-id', weight: 0.2 }],
      },
    ],
    materials: [
      {
        id: 'fur',
        name: 'Fur',
        description: '',
        categoryId: 'cloth',
        levels: [
          {
            level: 1,
            name: 'Fur 1',
            bonuses: [{ statId: 'mana-id', modifier: 50 }],
            value: { tierId: 'gold', amount: 10 },
          },
        ],
      },
    ],
    materialCategories: [{ id: 'cloth', name: 'Cloth', description: '' }],
    items: [],
    equipmentSlots: [],
    races: [],
    currencyTiers: [{ id: 'gold', name: 'Gold', order: 0, conversionToNext: 10 }],
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    ...overrides,
  };
}

/** A material's levels are collapsed until its card is expanded */
const expandMaterial = () => fireEvent.click(screen.getByRole('button', { name: '▶' }));

/** A card's actions sit behind its ⋮ menu since TICKET-UI-02 */
/**
 * Open the one material level's editor
 *
 * Addressed by name rather than by "the last Edit on the page, below the category's and the
 * material's" — the level's menu says which level it belongs to, so this no longer depends on the
 * order three cards happen to be drawn in.
 */
const openLevelEditor = () => {
  expandMaterial();
  clickRowAction('level 1 of Fur', 'Edit');
};

/** A badge's text is split across nodes, so it is matched on the span's whole content */
const badge = (text: string) =>
  screen.getByText(
    (_content, element) => element?.tagName === 'SPAN' && element.textContent === text
  );

/** The stat picker on the first bonus row */
const TARGET_PICKER = 'Stat for bonus row 1';

/** What that picker offers, as a User reads it */
const targetOptions = () => comboboxOptions(TARGET_PICKER);

describe('MaterialsConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useConfigStore.setState({ config: createConfig(), isLoaded: true });
  });

  it('should show a tier bonus by the stat it targets, not by its id', () => {
    render(<MaterialsConfigPanel />);
    expandMaterial();

    // The stored form is `mana-id`; a User reads MANA
    expect(badge('MANA: +50')).toBeDefined();
  });

  it('should offer invested and resource stats as modifier targets', () => {
    render(<MaterialsConfigPanel />);
    openLevelEditor();

    const options = targetOptions();

    expect(options).toContain('Strength (STR)');
    expect(options).toContain('Mana (MANA)'); // a resource — "+50 max Mana" is the point
  });

  it('should not offer a derived stat, whose formula is its only source', () => {
    render(<MaterialsConfigPanel />);
    openLevelEditor();

    const options = targetOptions();

    expect(options).not.toContain('APT (APT)');
    expect(options).toHaveLength(2);
  });

  it('should no longer offer a speciality or combat skill as a target', () => {
    // A tier modifier lands on a stat now (Concept 09); a skill follows through the stats its
    // formula reads rather than being named directly
    render(<MaterialsConfigPanel />);
    openLevelEditor();

    // Read as labels since TICKET-UI-03: a `Combobox` puts no stored id in the DOM, and the skill
    // being absent is just as provable by the word a User would have had to pick
    const options = targetOptions();

    expect(options).not.toContain('Stealth');
  });

  it('should persist an edited modifier as a stat id, through the store', async () => {
    render(<MaterialsConfigPanel />);
    openLevelEditor();

    chooseFromCombobox(TARGET_PICKER, 'Strength (STR)');
    fireEvent.click(screen.getByRole('button', { name: 'Update Level' }));

    await waitFor(() => {
      expect(useConfigStore.getState().config?.materials[0].levels[0].bonuses).toEqual([
        { statId: 'str-id', modifier: 50 },
      ]);
    });
  });

  it('should sort the tier picker without reordering the store (CR-15)', () => {
    // Stored deliberately out of order, so an in-place sort would be visible in the store
    useConfigStore.setState({
      config: createConfig({
        currencyTiers: [
          { id: 'silver', name: 'Silver', order: 1, conversionToNext: 10 },
          { id: 'gold', name: 'Gold', order: 0, conversionToNext: 10 },
        ],
      }),
      isLoaded: true,
    });

    render(<MaterialsConfigPanel />);
    openLevelEditor();

    // The picker still reads in `order`, and the store's array is untouched by the render
    const offered = comboboxOptions('Currency Tier');
    expect(offered).toEqual(['Gold', 'Silver']);
    expect(useConfigStore.getState().config?.currencyTiers.map((tier) => tier.id)).toEqual([
      'silver',
      'gold',
    ]);
  });

  it('should say there is nothing to modify when every stat is derived', () => {
    useConfigStore.setState({
      config: createConfig({
        stats: [stat({ id: 'apt-id', name: 'APT', abbreviation: 'APT', formula: '1' })],
      }),
      isLoaded: true,
    });

    render(<MaterialsConfigPanel />);
    openLevelEditor();

    // The panel's own guidance says it too, so this matches the dialog's wording specifically
    expect(screen.getByText(/A derived stat takes its value from its formula/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Add Bonus' })).toHaveProperty('disabled', true);
  });

  describe('search over two levels (TICKET-POL-05)', () => {
    /** Two families, so a term can hit one category by name and the other by a material inside it */
    function renderCatalogue() {
      useConfigStore.setState({
        config: createConfig({
          materialCategories: [
            { id: 'cloth', name: 'Cloth', description: '' },
            { id: 'metal', name: 'Metal', description: '' },
          ],
          materials: [
            { id: 'fur', name: 'Fur', description: '', categoryId: 'cloth', levels: [] },
            { id: 'silk', name: 'Silk', description: '', categoryId: 'cloth', levels: [] },
            { id: 'iron', name: 'Iron Ore', description: '', categoryId: 'metal', levels: [] },
          ],
        }),
        isLoaded: true,
      });

      render(<MaterialsConfigPanel />);
    }

    /**
     * Type into the page's search box
     *
     * @param text - What the User types
     */
    function searchFor(text: string) {
      const box = screen.getByLabelText('Search materials');
      fireEvent.change(box, { target: { value: text } });
    }

    it('should keep a category whose own name matches, with every material in it', () => {
      // Narrowing a family you asked for by name would be the search arguing with itself
      renderCatalogue();
      searchFor('cloth');

      const cloth = isShown('Cloth');
      const fur = isShown('Fur');
      const silk = isShown('Silk');
      const metal = isShown('Metal');
      expect(cloth).toBe(true);
      expect(fur).toBe(true);
      expect(silk).toBe(true);
      expect(metal).toBe(false);
    });

    it('should keep a category for the sake of a material inside it, and narrow to that material', () => {
      renderCatalogue();
      searchFor('silk');

      const cloth = isShown('Cloth');
      const silk = isShown('Silk');
      const fur = isShown('Fur');
      const metal = isShown('Metal');
      expect(cloth).toBe(true);
      expect(silk).toBe(true);
      expect(fur).toBe(false);
      expect(metal).toBe(false);
    });

    it('should mark the level the match was found at', () => {
      renderCatalogue();
      searchFor('iron');

      const marked = markedText();
      expect(marked).toEqual(['Iron']);
    });

    it('should say a search matched nothing rather than that the ruleset is empty', () => {
      renderCatalogue();
      searchFor('zzzz');

      // Both nouns: the predicate keeps a category on its own name *or* on a material inside it,
      // so naming only materials would describe half the filter (TICKET-POL-05 review)
      const message = screen.getByText('No materials or categories match "zzzz".');
      expect(message).toBeDefined();
      expect(screen.queryByText(/No material categories configured yet/)).toBeNull();
    });
  });
});
