/**
 * Skills Configuration Panel Tests
 *
 * The store is real with storage mocked, so what the cards show is what the ruleset actually holds.
 * Weight rows are exercised through the dialog rather than through the hook (TICKET-SKL-03): the
 * add/remove buttons and the two boxes are the surface a User has, and a row that cannot be added
 * by clicking is a row that does not exist however well the manager handles it.
 *
 * **Validates: Concept 02; Requirements 21.1-21.5**
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calculateSkills } from '#shared/engine/calculators/skillCalculator';
import { BONUS_DIVIDER, FOCUS_CHOSEN, FOCUS_OTHER } from '#shared/engine/coreDials';
import { optionalConstant } from '#shared/engine/formula/constants';
import { createFreshConfiguration } from '#shared/services/freshConfiguration';
import type { Configuration } from '#shared/types/config';

vi.mock('../../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useConfigStore } from '../../../../stores/configStore';
import { chooseFromCombobox } from '../../../ui/Combobox/Combobox.fixtures';
import { clickRowEdit } from '../../shared/rowActions.fixtures';
import { SkillsPanel } from './SkillsPanel';

const config: Configuration = {
  id: 'config1',
  name: 'Test Config',
  version: '1.0',
  schemaVersion: 11,
  stats: [
    {
      id: 'stat-str',
      name: 'Strength',
      abbreviation: 'STR',
      description: '',
      order: 0,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
    },
    {
      id: 'stat-dex',
      name: 'Dexterity',
      abbreviation: 'DEX',
      description: '',
      order: 1,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
    },
  ],
  skills: [
    {
      id: 'skill-smithing',
      name: 'Black smithing',
      description: 'Working metal',
      statWeights: [{ statId: 'stat-str', weight: 0.2 }],
    },
  ],
  materials: [],
  materialCategories: [],
  items: [],
  equipmentSlots: [],
  races: [],
  currencyTiers: [],
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

function storedSkills() {
  return useConfigStore.getState().config?.skills ?? [];
}

/** The dialog's weight rows: each is a stat picker paired with a number box */
function weightRows() {
  const dialog = screen.getByRole('dialog');
  return {
    pickers: within(dialog).getAllByRole('combobox'),
    weights: within(dialog).getAllByPlaceholderText('Weight'),
  };
}

/**
 * Submit the dialog
 *
 * Dispatched on the `<form>` rather than by clicking the submit button. jsdom only translates a
 * click into a submit event once React has committed the pending render, so a click landing
 * straight after a `fireEvent.change` on a controlled field is silently swallowed — the dialog
 * stays open and the assertion fails for a reason that has nothing to do with the code under test.
 * This is the same `onSubmit={onSave}` path a real click takes; that the button is wired to reach
 * it is asserted separately below.
 */
function save() {
  const form = screen.getByRole('dialog').querySelector('form');
  if (!form) throw new Error('The skill dialog rendered no form to submit');
  fireEvent.submit(form);
}

/** The one skill card's editor, reached through its ⋮ menu (TICKET-UI-02) */
function openEditor() {
  clickRowEdit(/^Actions for /);
}

describe('SkillsPanel', () => {
  beforeEach(() => {
    useConfigStore.setState({ config: structuredClone(config), isLoaded: true });
  });

  it('should show each skill’s weight rows as stat and weight, not as a formula', () => {
    render(<SkillsPanel />);

    expect(screen.getByText('Black smithing')).toBeTruthy();
    expect(screen.getByText('STR × 0.2')).toBeTruthy();
  });

  it('should wire the dialog’s confirm button to submit rather than to a handler', () => {
    render(<SkillsPanel />);

    openEditor();
    const confirm = within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Update Skill',
    });

    // The one part of the button `save()` cannot exercise for itself: that reaching `onSave` is the
    // form's job, so keyboard Enter in any field saves the way the button does
    expect(confirm.getAttribute('type')).toBe('submit');
    expect(confirm.closest('form')).not.toBeNull();
  });

  it('should add a weight row to an existing skill and store it', async () => {
    render(<SkillsPanel />);

    openEditor();
    expect(weightRows().pickers).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Add Stat' }));
    await waitFor(() => expect(weightRows().pickers).toHaveLength(2));

    chooseFromCombobox('Stat for weight row 2', 'Dexterity (DEX)');
    fireEvent.change(weightRows().weights[1], { target: { value: '0.1' } });
    save();

    await waitFor(() =>
      expect(storedSkills()[0].statWeights).toEqual([
        { statId: 'stat-str', weight: 0.2 },
        { statId: 'stat-dex', weight: 0.1 },
      ])
    );
  });

  it('should remove a weight row and store the skill without it', async () => {
    render(<SkillsPanel />);

    openEditor();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
    save();

    await waitFor(() => expect(storedSkills()[0].statWeights).toEqual([]));
  });

  it('should change a weight row’s stat and weight', async () => {
    render(<SkillsPanel />);

    openEditor();
    chooseFromCombobox('Stat for weight row 1', 'Dexterity (DEX)');
    fireEvent.change(weightRows().weights[0], { target: { value: '0.3' } });
    save();

    await waitFor(() =>
      expect(storedSkills()[0].statWeights).toEqual([{ statId: 'stat-dex', weight: 0.3 }])
    );
  });

  it('should name every weight-row control by its row (CR-35)', async () => {
    render(<SkillsPanel />);

    openEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Add Stat' }));
    await waitFor(() => expect(weightRows().pickers).toHaveLength(2));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('combobox', { name: 'Stat for weight row 1' })).toBeDefined();
    expect(within(dialog).getByRole('combobox', { name: 'Stat for weight row 2' })).toBeDefined();
    expect(within(dialog).getByRole('spinbutton', { name: 'Weight for row 2' })).toBeDefined();
  });

  it('should create a new skill with a weight row from the Add flow', async () => {
    render(<SkillsPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Skill' }));
    fireEvent.change(screen.getByPlaceholderText('Lock picking'), {
      target: { value: 'Hiding' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Stat' }));
    await waitFor(() => expect(weightRows().pickers).toHaveLength(1));

    chooseFromCombobox('Stat for weight row 1', 'Dexterity (DEX)');
    fireEvent.change(weightRows().weights[0], { target: { value: '0.3' } });
    save();

    await waitFor(() => expect(storedSkills()).toHaveLength(2));
    expect(storedSkills().at(-1)).toMatchObject({
      name: 'Hiding',
      statWeights: [{ statId: 'stat-dex', weight: 0.3 }],
    });
  });

  it('should refuse a skill with no name and leave the ruleset untouched', async () => {
    render(<SkillsPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Skill' }));
    save();

    await waitFor(() => expect(screen.getByText('Name is required')).toBeTruthy());
    expect(storedSkills()).toHaveLength(1);
  });

  it('should say what a skill with no weight rows is worth rather than showing nothing', () => {
    useConfigStore.setState({
      config: { ...structuredClone(config), skills: [{ ...config.skills[0], statWeights: [] }] },
      isLoaded: true,
    });
    render(<SkillsPanel />);

    expect(screen.getByText(/worth whatever the Player invests/)).toBeTruthy();
  });
});

/**
 * The three dials the engine reads about skills (TICKET-SKL-06)
 *
 * Every case names a registry entry rather than a fixture dial, for `CoreDialField.test.tsx`'s
 * reason: the labels, the sentences and the refusals are supposed to come from
 * `shared/engine/coreDials.ts`, and a test that invented its own would prove the panel can place
 * *a* field and nothing about the three it actually places.
 */
describe('SkillsPanel — the dials the engine reads (TICKET-SKL-06)', () => {
  /** The one skill's stat line, so a bonus can actually be computed */
  const STAT_VALUES: Record<string, number> = { 'stat-str': 20, 'stat-dex': 10 };

  /** A character with the one skill focused, which is what makes a focus dial visible in a number */
  const FOCUSED = { investedSkillPoints: {}, focusSkillIds: ['skill-smithing'] };

  /** Nothing wielded — the fourth argument is required so no caller can grow a default */
  const NO_GEAR: Record<string, number> = {};

  /** The ruleset as the store now holds it */
  function stored(): Configuration {
    return useConfigStore.getState().config as Configuration;
  }

  /** What the engine's own reader makes of a focus dial as the ruleset now stands */
  function asRead(dial: typeof FOCUS_CHOSEN): number | undefined {
    const constants = stored().constants ?? [];
    return optionalConstant(constants, dial.name, dial.accepts);
  }

  /** The one skill's bonus against a given ruleset — the number the whole panel exists to move */
  function bonusOf(ruleset: Configuration): number {
    const calculated = calculateSkills(ruleset, STAT_VALUES, FOCUSED, NO_GEAR);
    return calculated.bonuses['skill-smithing'] as number;
  }

  beforeEach(() => {
    const divider = {
      id: 'const-bonus-divider',
      name: BONUS_DIVIDER.name,
      displayName: BONUS_DIVIDER.displayName,
      description: BONUS_DIVIDER.description,
      value: BONUS_DIVIDER.seed,
    };
    const dialled = { ...structuredClone(config), constants: [divider] };
    useConfigStore.setState({ config: dialled, isLoaded: true });
  });

  it('should show the three dials with the registry’s own words', () => {
    render(<SkillsPanel />);

    const bonusBox = screen.getByLabelText(BONUS_DIVIDER.displayName) as HTMLInputElement;
    const chosenBox = screen.getByLabelText(FOCUS_CHOSEN.displayName) as HTMLInputElement;
    const otherBox = screen.getByLabelText(FOCUS_OTHER.displayName) as HTMLInputElement;

    expect(bonusBox.value).toBe(`${BONUS_DIVIDER.seed}`);
    const guidance = screen.getByText(BONUS_DIVIDER.description);
    expect(guidance).toBeDefined();

    // The pair, empty and explained — two blanks with no sentence beside them would read as a bug
    expect(chosenBox.value).toBe('');
    expect(otherBox.value).toBe('');
    const said = screen.getByText(/a ruleset that states neither multiplies every skill by 1/);
    expect(said).toBeDefined();
  });

  it('should leave both focus boxes empty on a fresh configuration', () => {
    // Not a fixture's emptiness but the real seeding rule: `createFreshConfiguration` states the
    // six seeded dials and neither focus one (v4.2 D4)
    const fresh = createFreshConfiguration('Fresh');
    useConfigStore.setState({ config: fresh, isLoaded: true });

    render(<SkillsPanel />);

    const chosenBox = screen.getByLabelText(FOCUS_CHOSEN.displayName) as HTMLInputElement;
    const otherBox = screen.getByLabelText(FOCUS_OTHER.displayName) as HTMLInputElement;
    expect(chosenBox.value).toBe('');
    expect(otherBox.value).toBe('');

    const bonusBox = screen.getByLabelText(BONUS_DIVIDER.displayName) as HTMLInputElement;
    expect(bonusBox.value).toBe(`${BONUS_DIVIDER.seed}`);
  });

  it('should create the constant when a focus weight is first typed', () => {
    render(<SkillsPanel />);

    const chosenBox = screen.getByLabelText(FOCUS_CHOSEN.displayName);
    fireEvent.change(chosenBox, { target: { value: '1.5' } });

    const read = asRead(FOCUS_CHOSEN);
    expect(read).toBe(1.5);
  });

  it('should delete the constant when a focus weight is cleared, not write a zero', () => {
    render(<SkillsPanel />);

    const chosenBox = screen.getByLabelText(FOCUS_CHOSEN.displayName);
    fireEvent.change(chosenBox, { target: { value: '1.5' } });
    fireEvent.change(chosenBox, { target: { value: '' } });
    // The removal is committed when the box is *left* empty rather than when it passes through
    // empty, which every backspace-and-retype does — see `useCoreDial`
    fireEvent.blur(chosenBox);

    const read = asRead(FOCUS_CHOSEN);
    expect(read).toBeUndefined();
  });

  it('should leave the skill computing exactly as before once both focus dials are cleared', () => {
    // The ticket's load-bearing property: setting a focus weight and clearing it again has to put
    // the ruleset back where it started, not leave a `0` behind that zeroes every skill
    const opening = stored();
    const untouched = bonusOf(opening);

    render(<SkillsPanel />);
    const chosenBox = screen.getByLabelText(FOCUS_CHOSEN.displayName);
    const otherBox = screen.getByLabelText(FOCUS_OTHER.displayName);
    fireEvent.change(chosenBox, { target: { value: '1.5' } });
    fireEvent.change(otherBox, { target: { value: '0.3' } });

    const stated = stored();
    const dialled = bonusOf(stated);
    expect(dialled).not.toBe(untouched);

    fireEvent.change(chosenBox, { target: { value: '' } });
    fireEvent.blur(chosenBox);
    fireEvent.change(otherBox, { target: { value: '' } });
    fireEvent.blur(otherBox);

    const emptied = stored();
    const cleared = bonusOf(emptied);
    expect(cleared).toBe(untouched);
  });

  it('should refuse a bonus divider of zero at the field, naming what the reader needs', () => {
    // The predicate is `BONUS_DIVIDER.accepts` rather than a second copy: a divider of zero makes
    // every bonus it produces infinite
    render(<SkillsPanel />);

    const bonusBox = screen.getByLabelText(BONUS_DIVIDER.displayName) as HTMLInputElement;
    fireEvent.change(bonusBox, { target: { value: '0' } });

    const refusal = `${BONUS_DIVIDER.displayName} must be ${BONUS_DIVIDER.requires}.`;
    const shown = screen.getByText(refusal);
    expect(shown).toBeDefined();

    const ruleset = stored();
    const constants = ruleset.constants ?? [];
    const unchanged = constants.find((constant) => constant.name === BONUS_DIVIDER.name);
    expect(unchanged?.value).toBe(BONUS_DIVIDER.seed);
  });

  it('should move every skill bonus when the bonus divider changes', () => {
    render(<SkillsPanel />);

    const opening = stored();
    const before = bonusOf(opening);
    const bonusBox = screen.getByLabelText(BONUS_DIVIDER.displayName);
    fireEvent.change(bonusBox, { target: { value: '2' } });

    const retuned = stored();
    const after = bonusOf(retuned);
    expect(after).toBeGreaterThan(before);
  });
});
