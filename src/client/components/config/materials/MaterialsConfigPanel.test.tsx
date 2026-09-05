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
 * Since TICKET-MAT-04 the ladder is a table, and the block that covers it asserts the four things
 * a reshape of that kind can silently lose: the display order, Requirement 10.4's normalised value
 * beside the entered one, an absent fact reading as an empty cell rather than a zero, and a row
 * action addressing the level it names rather than the position it is drawn at.
 *
 * 21.1-21.3 are claims about the base library — that it exists, and how its own components style
 * themselves — which a panel *test* validates even less than a feature component does. Narrowed at
 * the MAT-04 review, along with the four modules that ticket touched.
 *
 * **Validates: Concept 09; Requirements 6.4, 6.5, 6.6, 10.4, 21.4, 21.5**
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Configuration, CurrencyTier, MaterialLevel, Stat } from '#shared/types/config';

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
import { drawnRowHeaders } from '../shared/configTable.fixtures';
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

  describe('the level ladder as a table (TICKET-MAT-04)', () => {
    /** Three rungs of money, deep enough that a copper price normalises two tiers up */
    // Annotated rather than `as const satisfies`, and deliberately: this array is handed straight
    // to `createConfig`, whose `currencyTiers` is a mutable `CurrencyTier[]`, so `as const` makes it
    // `readonly` and TS4104 rejects the assignment. The `satisfies` rule exists to stop an
    // annotation *widening* a literal that something downstream depends on being narrow; nothing
    // here reads these as literal types, so the annotation is the right tool. Tried at the MAT-04
    // review and reverted — recorded so it is not re-applied.
    const LADDER_TIERS: CurrencyTier[] = [
      { id: 'copper', name: 'Copper', order: 0, conversionToNext: 10 },
      { id: 'silver', name: 'Silver', order: 1, conversionToNext: 10 },
      { id: 'gold', name: 'Gold', order: 2, conversionToNext: 10 },
    ];

    /**
     * Ten rungs, **stored deliberately out of sequence**
     *
     * A ladder that has had a rung deleted and another added is stored like this in real life —
     * `handleAddLevel` offers `levels.length + 1` — so a card that does not sort draws 7 above 2,
     * and a row action that trusts the position it is drawn at addresses the wrong level.
     *
     * Two rungs carry the awkward cases: 4 grants nothing, and 6 is worth zero.
     *
     * @returns The ladder as it sits in the store
     */
    function shuffledLadder(): MaterialLevel[] {
      const stored = [7, 2, 10, 5, 1, 9, 3, 8, 4, 6];

      return stored.map((rung) => ({
        level: rung,
        name: `Iron ${rung}`,
        bonuses: rung === 4 ? [] : [{ statId: 'str-id', modifier: rung }],
        // Rung 6 is worth zero — a price the User entered, not an absent one
        value: { tierId: 'copper', amount: rung === 6 ? 0 : rung * 100 },
      }));
    }

    /** Put that ladder on screen, expanded */
    function renderLadder() {
      const levels = shuffledLadder();
      const iron = { id: 'iron', name: 'Iron Ore', description: '', categoryId: 'cloth', levels };
      const config = createConfig({ currencyTiers: LADDER_TIERS, materials: [iron] });
      useConfigStore.setState({ config, isLoaded: true });

      render(<MaterialsConfigPanel />);
      expandMaterial();
    }

    // The rung numbers the table drew, in the order it drew them. Reading a configuration table's
    // row headers back is `drawnRowHeaders` since TICKET-ITEM-03 made it three suites; the local
    // name stays because *rung* is what these particular row headers are
    const drawnRungs = drawnRowHeaders;

    /**
     * The ordinary cells of the row a rung heads
     *
     * Addressed by the rung rather than by position, which is the whole point of the row header.
     *
     * @param rung - The level number, as it reads
     * @returns Name, Bonuses, Value, Actions — the `<th scope="row">` is not among them
     */
    function cellsOfRung(rung: string): HTMLElement[] {
      const heading = screen.getByRole('rowheader', { name: rung });
      const row = heading.closest('tr') as HTMLElement;
      return within(row).getAllByRole('cell');
    }

    it('should draw one row per level, in level order however the ladder is stored', () => {
      renderLadder();

      const drawn = drawnRungs();
      expect(drawn).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    });

    it('should name each column once in the header rather than on every row', () => {
      renderLadder();

      const headings = screen.getAllByRole('columnheader');
      const named = headings.map((cell) => cell.textContent);
      expect(named).toEqual(['Level', 'Name', 'Bonuses', 'Value', 'Actions']);

      // The ten boxes repeated these on every rung; the header says each of them once
      const oldBonusLabels = screen.queryAllByText('Bonuses:');
      const oldValueLabels = screen.queryAllByText('Value:');
      expect(oldBonusLabels).toEqual([]);
      expect(oldValueLabels).toEqual([]);
    });

    it('should show a value in the tier it reads best in, keeping the entered amount beside it', () => {
      renderLadder();

      const cells = cellsOfRung('10');
      const valueCell = cells[2];
      const read = valueCell.textContent ?? '';
      expect(read).toContain('10 Gold');
      expect(read).toContain('entered as 1000 Copper');

      // Requirement 10.4 is a display rule: the stored value is never rewritten
      const stored = useConfigStore.getState().config?.materials[0].levels ?? [];
      const rung = stored.find((level) => level.level === 10);
      expect(rung?.value).toEqual({ tierId: 'copper', amount: 1000 });
    });

    it('should leave a level that grants nothing an empty cell, never a zero', () => {
      renderLadder();

      const cells = cellsOfRung('4');
      const bonusCell = cells[1];
      const read = bonusCell.textContent;
      expect(read).toBe('');
    });

    it('should still show a price the User entered as zero', () => {
      // The empty cell above is *absence*; nought copper is a number somebody typed
      renderLadder();

      const cells = cellsOfRung('6');
      const valueCell = cells[2];
      const read = valueCell.textContent;
      expect(read).toBe('0 Copper');
    });

    it('should fire a row action against the level the row names, not the position it is drawn at', async () => {
      // Rung 3 is drawn third and stored seventh, so a table passing the drawn position deletes
      // rung 10 and leaves this one standing
      renderLadder();

      clickRowAction('level 3 of Iron Ore', 'Delete');

      await waitFor(() => {
        const left = useConfigStore.getState().config?.materials[0].levels ?? [];
        expect(left).toHaveLength(9);
      });
      const left = useConfigStore.getState().config?.materials[0].levels ?? [];
      const rungs = left.map((level) => level.level);
      expect(rungs).not.toContain(3);
    });

    it('should scroll inside its own container rather than widening the page', () => {
      renderLadder();

      const table = screen.getByRole('table');
      const container = table.parentElement;
      const classes = container?.className ?? '';
      expect(classes).toContain('overflow-x-auto');
    });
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
