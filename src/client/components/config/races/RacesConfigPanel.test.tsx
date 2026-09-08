/**
 * Races Configuration Panel Tests
 *
 * The store is real with storage mocked, so what the panel shows is what the ruleset actually
 * holds and a save really goes through `updateRace`.
 *
 * The two things asserted through the DOM are TICKET-RACE-01's whole point: a race is edited as
 * **absolute values** rather than as ± rows, and the block's shape is decided by the ruleset's
 * stats — add a stat and every race grows a row for it, at 0, rather than becoming half-defined.
 *
 * **Validates: Concept 04; Requirements 8.1, 21.4, 21.5**
 */

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RACE_BLEND_DIVISOR, RACE_COUNT } from '#shared/engine/coreDials';
import { createFreshConfiguration } from '#shared/services/freshConfiguration';
import type { Configuration, Constant, Stat } from '#shared/types/config';

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../stores/configStore';
import {
  chooseFromCombobox,
  comboboxOptions,
  comboboxText,
} from '../../ui/Combobox/Combobox.fixtures';
import { clickRowAction, clickRowEdit } from '../shared/rowActions.fixtures';
import { RacesConfigPanel } from './RacesConfigPanel';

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
    schemaVersion: 11,
    stats: [
      stat({ id: 'str-id', name: 'Strength', abbreviation: 'STR', order: 0 }),
      stat({ id: 'dex-id', name: 'Dexterity', abbreviation: 'DEX', order: 1 }),
    ],
    skills: [],
    materials: [],
    materialCategories: [],
    items: [],
    equipmentSlots: [],
    races: [
      {
        id: 'dwarf',
        name: 'Dwarf',
        description: 'Stout',
        statValues: { 'str-id': 14, 'dex-id': 3 },
      },
    ],
    currencyTiers: [],
    // The two dials the header now states. Every ruleset that reaches a store holds them —
    // `backfillCoreDials` puts a seeded dial back at each read boundary — so a fixture without them
    // would be a document the app cannot actually be handed (TICKET-CORE-02).
    constants: [
      {
        id: 'const-race-count',
        name: RACE_COUNT.name,
        displayName: RACE_COUNT.displayName,
        description: RACE_COUNT.description,
        value: RACE_COUNT.seed,
      },
      {
        id: 'const-race-blend-divisor',
        name: RACE_BLEND_DIVISOR.name,
        displayName: RACE_BLEND_DIVISOR.displayName,
        description: RACE_BLEND_DIVISOR.description,
        value: RACE_BLEND_DIVISOR.seed,
      },
    ],
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    ...overrides,
  };
}

/**
 * The one race card's editor, reached through its ⋮ menu (TICKET-UI-02)
 *
 * Named rather than pattern-matched since TICKET-RACE-05: the vocabularies are tables now, and each
 * of their rows has an *Actions for …* menu of its own, so `/^Actions for /` matches several.
 */
const openEditor = () => clickRowEdit('Dwarf');

describe('RacesConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useConfigStore.setState({ config: createConfig(), isLoaded: true });
  });

  /** One stat's cell on a race card, read as "<name><value>" */
  const cellFor = (statName: string) => screen.getByText(statName).parentElement?.textContent ?? '';

  it('should show a race as a stat block over every configured stat', () => {
    render(<RacesConfigPanel />);

    expect(screen.getByText('Dwarf')).toBeDefined();
    expect(cellFor('Strength')).toBe('Strength14');
    expect(cellFor('Dexterity')).toBe('Dexterity3');
  });

  it('should total only the stats the ruleset counts', () => {
    // Concept 01's six-core rule is what makes "human 60, elf 64" checkable against the sheet
    useConfigStore.setState({
      config: createConfig({
        stats: [
          stat({ id: 'str-id', name: 'Strength', abbreviation: 'STR', order: 0 }),
          stat({
            id: 'dex-id',
            name: 'Dexterity',
            abbreviation: 'DEX',
            order: 1,
            countsTowardTotal: false,
          }),
        ],
      }),
      isLoaded: true,
    });

    render(<RacesConfigPanel />);

    expect(screen.getByText('Counted total:').parentElement?.textContent).toBe('Counted total:14');
    expect(screen.getByText('All stats:').parentElement?.textContent).toBe('All stats:17');
  });

  it('should edit absolute values rather than deltas, and persist through the store', async () => {
    render(<RacesConfigPanel />);
    openEditor();

    const strength = screen.getByLabelText('Strength (STR)') as HTMLInputElement;
    expect(strength.value).toBe('14');

    fireEvent.change(strength, { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Race' }));

    await waitFor(() => {
      expect(useConfigStore.getState().config?.races[0].statValues).toEqual({
        'str-id': 15,
        'dex-id': 3,
      });
    });
  });

  it('should gain a row when a stat is added to the ruleset, defaulting it to 0', async () => {
    render(<RacesConfigPanel />);

    // The race said nothing about Wisdom, because Wisdom did not exist when it was written
    act(() => {
      useConfigStore
        .getState()
        .addStat(stat({ id: 'wis-id', name: 'Wisdom', abbreviation: 'WIS' }));
    });

    openEditor();

    expect((screen.getByLabelText('Wisdom (WIS)') as HTMLInputElement).value).toBe('0');

    fireEvent.change(screen.getByLabelText('Wisdom (WIS)'), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Race' }));

    // The stat is picked up even though it did not exist when the dialog's defaults were built
    await waitFor(() => {
      expect(useConfigStore.getState().config?.races[0].statValues['wis-id']).toBe(7);
    });
  });

  it('should store a block without its zeros, so a zero is not a reference', async () => {
    // A dense block would make `deleteStat` refuse for every stat every race was ever saved over
    // (TICKET-REF-02's guard reads a non-zero entry as "this race points at that stat")
    render(<RacesConfigPanel />);
    openEditor();

    fireEvent.change(screen.getByLabelText('Dexterity (DEX)'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Race' }));

    await waitFor(() => {
      expect(useConfigStore.getState().config?.races[0].statValues).toEqual({ 'str-id': 14 });
    });
  });

  describe('creature identity and the vocabularies (TICKET-RACE-05)', () => {
    /**
     * The ruleset with both vocabularies named, so the pickers and the tables have something to show
     *
     * Deliberately **out of alphabetical order**, and with `medium` carrying no description: the
     * sizes are an axis the User arranged, and a term with no description is a complete row rather
     * than an unfinished one.
     */
    const withVocabularies = (races = createConfig().races) =>
      createConfig({
        races,
        creatureSizes: [
          { id: 'size-tiny', name: 'tiny', description: 'Smaller than a cat' },
          { id: 'size-huge', name: 'huge', description: 'Bigger than a cart' },
          { id: 'size-medium', name: 'medium' },
        ],
        creatureTypes: [
          { id: 'type-humaniod', name: 'humaniod', description: 'People-shaped' },
          { id: 'type-construct', name: 'construct' },
        ],
      });

    /** A Dwarf holding a live type id and a size id no row carries */
    const dwarfWithDanglingSize = () =>
      withVocabularies([
        {
          id: 'dwarf',
          name: 'Dwarf',
          description: 'Stout',
          statValues: { 'str-id': 14 },
          type: 'type-humaniod',
          size: 'size-gone',
        },
      ]);

    it('should add a term through the dialog and the store', async () => {
      useConfigStore.setState({ config: createConfig(), isLoaded: true });
      render(<RacesConfigPanel />);

      fireEvent.click(screen.getByRole('button', { name: 'Add Type' }));
      fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'humaniod' } });
      fireEvent.click(screen.getByRole('button', { name: 'Add Creature Type' }));

      await waitFor(() => {
        const stored = useConfigStore.getState().config?.creatureTypes;
        expect(stored).toHaveLength(1);
        expect(stored?.[0].name).toBe('humaniod');
      });
    });

    it('should draw an absent description as an empty cell', () => {
      // Idiom rule 4, and ITEM-03's `Unassigned` carve-out deliberately does not extend: a term with
      // no description is a complete row, not unfinished work
      useConfigStore.setState({ config: withVocabularies(), isLoaded: true });
      render(<RacesConfigPanel />);

      const row = screen.getByRole('rowheader', { name: 'medium' }).parentElement;
      const cells = row?.querySelectorAll('td') ?? [];

      expect(cells[0].textContent).toBe('');
    });

    it('should relabel every race card on rename, with no write to the race', async () => {
      // The ticket's headline: correcting `humaniod` used to orphan every race that used it
      useConfigStore.setState({
        config: withVocabularies([
          {
            id: 'dwarf',
            name: 'Dwarf',
            description: '',
            statValues: {},
            type: 'type-humaniod',
            size: 'size-medium',
          },
        ]),
        isLoaded: true,
      });
      render(<RacesConfigPanel />);
      expect(screen.getByText('medium · humaniod')).toBeDefined();
      const before = useConfigStore.getState().config?.races;

      clickRowEdit('humaniod');
      fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'humanoid' } });
      fireEvent.click(screen.getByRole('button', { name: 'Update Creature Type' }));

      await waitFor(() => {
        expect(screen.getByText('medium · humanoid')).toBeDefined();
      });
      expect(useConfigStore.getState().config?.races).toEqual(before);
    });

    it('should refuse deleting a term a race holds, naming the race in the page’s one dialog', async () => {
      useConfigStore.setState({
        config: withVocabularies([
          { id: 'dwarf', name: 'Dwarf', description: '', statValues: {}, type: 'type-humaniod' },
        ]),
        isLoaded: true,
      });
      render(<RacesConfigPanel />);

      clickRowAction('humaniod', 'Delete');

      // Scoped to the dialog: the page also draws a race card called Dwarf, and the assertion is
      // that the *refusal* names it
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeDefined();
      });
      const dialog = screen.getByRole('dialog');
      const refusal = within(dialog);
      expect(refusal.getByText(/Creature Type humaniod/)).toBeDefined();
      expect(refusal.getByText(/Dwarf/)).toBeDefined();
      expect(useConfigStore.getState().config?.creatureTypes).toHaveLength(2);
    });

    it('should reorder a vocabulary, and offer the picker the ruleset’s order', async () => {
      useConfigStore.setState({ config: withVocabularies(), isLoaded: true });
      render(<RacesConfigPanel />);

      fireEvent.click(screen.getByRole('button', { name: 'Move medium up' }));

      await waitFor(() => {
        const names = useConfigStore.getState().config?.creatureSizes?.map((term) => term.name);
        expect(names).toEqual(['tiny', 'medium', 'huge']);
      });

      // The race form reads the ruleset's sequence rather than an alphabetical one
      openEditor();
      const offered = comboboxOptions('Size');
      expect(offered).toEqual(['—', 'tiny', 'medium', 'huge']);
    });

    it('should pick a type and a size from the vocabularies and store their ids', async () => {
      useConfigStore.setState({ config: withVocabularies(), isLoaded: true });
      render(<RacesConfigPanel />);
      openEditor();

      chooseFromCombobox('Creature Type', 'construct');
      chooseFromCombobox('Size', 'medium');
      fireEvent.change(screen.getByLabelText('Challenge Rate'), { target: { value: '0' } });
      fireEvent.click(screen.getByRole('button', { name: 'Update Race' }));

      await waitFor(() => {
        const stored = useConfigStore.getState().config?.races[0];
        expect(stored?.type).toBe('type-construct');
        expect(stored?.size).toBe('size-medium');
        expect(stored?.challengeRate).toBe(0);
      });
    });

    it('should clear an identity field rather than storing it empty', async () => {
      useConfigStore.setState({
        config: withVocabularies([
          {
            id: 'dwarf',
            name: 'Dwarf',
            description: 'Stout',
            statValues: { 'str-id': 14 },
            type: 'type-humaniod',
            challengeRate: 3,
          },
        ]),
        isLoaded: true,
      });
      render(<RacesConfigPanel />);
      openEditor();

      chooseFromCombobox('Creature Type', '—');
      fireEvent.change(screen.getByLabelText('Challenge Rate'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: 'Update Race' }));

      await waitFor(() => {
        const stored = useConfigStore.getState().config?.races[0];
        expect(stored).toBeDefined();
        expect('type' in (stored ?? {})).toBe(false);
        expect('challengeRate' in (stored ?? {})).toBe(false);
      });
    });

    it('should keep an id the vocabulary no longer holds rather than silently changing the race', async () => {
      // A force-deleted term, or an imported ruleset, leaves a race pointing at nothing; the
      // validator reports it, and the editor must not quietly erase it on the next unrelated save
      useConfigStore.setState({ config: dwarfWithDanglingSize(), isLoaded: true });
      render(<RacesConfigPanel />);
      openEditor();

      const shown = comboboxText('Size');
      expect(shown).toBe("size-gone (not in this ruleset's list)");

      fireEvent.click(screen.getByRole('button', { name: 'Update Race' }));

      await waitFor(() => {
        expect(useConfigStore.getState().config?.races[0].size).toBe('size-gone');
      });
    });

    it('should show the resolved words on the card, nothing for a dangling id, and never the rate', () => {
      useConfigStore.setState({
        config: withVocabularies([
          {
            id: 'dwarf',
            name: 'Dwarf',
            description: '',
            statValues: {},
            type: 'type-humaniod',
            size: 'size-gone',
            challengeRate: 7,
          },
        ]),
        isLoaded: true,
      });

      render(<RacesConfigPanel />);

      // The card's identity line is a `<p>`; the vocabulary table's row header is a `<th>`, so the
      // selector is what tells the two apart now that the word is drawn in both places
      const identityLine = screen.getByText('humaniod', { selector: 'p' });

      // Only the kind, because the size resolves to nothing — a uuid on a card is worse than a blank
      expect(identityLine.textContent).toBe('humaniod');
      expect(screen.queryByText('size-gone')).toBeNull();
      expect(screen.queryByText('7')).toBeNull();
    });

    it('should give back the ruleset that never had a vocabulary when the last term goes', async () => {
      useConfigStore.setState({ config: withVocabularies([]), isLoaded: true });
      render(<RacesConfigPanel />);

      clickRowAction('humaniod', 'Delete');
      clickRowAction('construct', 'Delete');

      // Absent means none and *stays* absent — an empty array would be a new shape to round-trip
      await waitFor(() => {
        expect('creatureTypes' in (useConfigStore.getState().config ?? {})).toBe(false);
      });
      expect(screen.getByText('No creature types defined yet.')).toBeDefined();
    });
  });

  it('should say why there is nothing to edit when the ruleset has no stats', () => {
    useConfigStore.setState({ config: createConfig({ stats: [], races: [] }), isLoaded: true });

    render(<RacesConfigPanel />);

    expect(screen.getByText(/A race is a stat block, so add stats first/)).toBeDefined();
  });

  describe('the two dials the engine reads (TICKET-RACE-06, v4.2 D2)', () => {
    it('should state both dials above the race list, at the ruleset values', () => {
      const raceCount: Constant = {
        id: 'const-race-count',
        name: RACE_COUNT.name,
        displayName: RACE_COUNT.displayName,
        description: RACE_COUNT.description,
        value: 3,
      };
      const divisor: Constant = {
        id: 'const-race-blend-divisor',
        name: RACE_BLEND_DIVISOR.name,
        displayName: RACE_BLEND_DIVISOR.displayName,
        description: RACE_BLEND_DIVISOR.description,
        value: 4,
      };
      const config = createConfig({ constants: [raceCount, divisor] });
      useConfigStore.setState({ config, isLoaded: true });

      render(<RacesConfigPanel />);

      const countBox = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
      const divisorBox = screen.getByLabelText(RACE_BLEND_DIVISOR.displayName) as HTMLInputElement;
      expect(countBox.value).toBe('3');
      expect(divisorBox.value).toBe('4');

      // Above the race list rather than beside it — the dials govern every race on the page
      const group = screen.getByRole('heading', { name: 'Race rules' });
      const card = screen.getByText('Dwarf');
      const before = group.compareDocumentPosition(card);
      expect(before & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('should show a fresh ruleset its seeded race count rather than an empty box', () => {
      // The gap TICKET-CORE-01 closed, seen from the page: `race_count` shipped for a whole
      // milestone as a fallback in engine source, so a User could not read it anywhere
      const fresh = createFreshConfiguration('Fresh');
      useConfigStore.setState({ config: fresh, isLoaded: true });

      render(<RacesConfigPanel />);

      const countBox = screen.getByLabelText(RACE_COUNT.displayName) as HTMLInputElement;
      const seeded = `${RACE_COUNT.seed}`;
      expect(countBox.value).toBe(seeded);
    });

    it('should persist an edit through the store', async () => {
      render(<RacesConfigPanel />);

      const countBox = screen.getByLabelText(RACE_COUNT.displayName);
      fireEvent.change(countBox, { target: { value: '3' } });

      await waitFor(() => {
        const constants = useConfigStore.getState().config?.constants ?? [];
        const stated = constants.find((constant) => constant.name === RACE_COUNT.name);
        expect(stated?.value).toBe(3);
      });
    });
  });
});
