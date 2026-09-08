/**
 * Stats Configuration Panel Tests
 *
 * The store is real with storage mocked, so what the cards show is what the ruleset actually
 * holds. Three things are asserted through the DOM rather than through the hook, because they are
 * the ticket's *surfacings* — a rule the User cannot see is a rule that does not exist: the
 * duplicate-abbreviation refusal, the invested/derived distinction, and Concept 01's
 * resource-without-a-ceiling warning.
 *
 * Reordering is asserted through the arrows rather than through a synthetic drag: both call the
 * same `handleReorder`, and the arrows are the path a keyboard takes.
 *
 * **The embedded `point_buy` grid is asserted here rather than in a file of its own**
 * (TICKET-STAT-06). `CoreCurveSection` needs a host: its refused column removal lands in
 * `ConfigPanelShell`'s one blocked slot, which only a real panel mounts, so a standalone suite would
 * have to re-implement the shell and would then be testing the stand-in. TICKET-RES-06's own panel
 * is the second host, and covers the component again from its own side.
 *
 * **Validates: Concept 01; Concept 03; Concept 06; Requirements 3.1, 21.1-21.5, 23**
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calculateStatValues } from '#shared/engine/calculators/statCalculator';
import type { Character } from '#shared/types/character';
import type { Archetype, Configuration, Curve } from '#shared/types/config';
import { STAT_AFFINITY } from '#shared/types/config';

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
import { isShown, markedText } from '../../ui/Highlight/Highlight.fixtures';
import { clickRowAction } from '../shared/rowActions.fixtures';
import { StatsConfigPanel } from './StatsConfigPanel';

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
      description: 'Physical power',
      order: 0,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
      max: 30,
    },
    {
      id: 'mana-id',
      name: 'Mana',
      abbreviation: 'MAN',
      description: '',
      order: 1,
      countsTowardTotal: false,
      isResource: true,
      rounding: 'none',
    },
    {
      id: 'apt-id',
      name: 'Attacks per turn',
      abbreviation: 'APT',
      description: '',
      order: 2,
      countsTowardTotal: false,
      isResource: false,
      rounding: 'down',
      formula: 'STR / 10',
    },
  ],
  skills: [
    {
      id: 'heal-id',
      name: 'Healing',
      description: '',
      statWeights: [{ statId: 'str-id', weight: 0.2 }],
    },
  ],
  materials: [],
  materialCategories: [],
  items: [],
  equipmentSlots: [],
  races: [],
  currencyTiers: [],
  constants: [],
  // The registered `point_buy` dial, shortened to three rows. Its three columns are the affinity
  // names an archetype routes a spent point through, which is what CORE-02 protects; `main` carries
  // the seed's own generator so an override reads as a deviation from a pattern (Concept 06).
  curves: [
    {
      id: 'pb-id',
      name: 'point_buy',
      displayName: 'Point buy',
      description: 'What a point spent on a stat is worth, by how much the archetype favours it.',
      keyName: 'points',
      columns: [
        { id: 'col-non', name: 'non' },
        { id: 'col-sub', name: 'sub' },
        { id: 'col-main', name: 'main', generator: '0.75 * (key + 1)' },
      ],
      rows: [
        { key: 0, values: [0, 0, 0.75] },
        { key: 1, values: [1, 1, 1.5] },
        { key: 2, values: [1, 1, 2.25] },
      ],
      interpolation: 'step',
      outOfRange: 'error',
      lookupDirection: 'forward',
    },
  ],
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

/** The open dialog, so a query cannot pick up the panel's own "Add Stat" button behind it */
const dialog = () => within(screen.getByRole('dialog'));

/** A card's actions sit behind its ⋮ menu since TICKET-UI-02 */
/** Open the add dialog and fill the identity fields every save needs */
function openAddDialogWith(name: string, abbreviation: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Add Stat' }));
  fireEvent.change(dialog().getByLabelText(/^Name/), { target: { value: name } });
  fireEvent.change(dialog().getByLabelText(/^Abbreviation/), { target: { value: abbreviation } });
}

/**
 * The preview's single "at these values" number
 *
 * Read off that row rather than by text: the ladder repeats plenty of the same numbers, both as
 * level labels and as results.
 */
function previewResult(): string {
  const row = dialog().getByText('At these values').parentElement as HTMLElement;
  return within(row).getAllByText(/./)[1]?.textContent ?? '';
}

/**
 * The stat names in the order the panel lists them
 *
 * Read off the move buttons rather than the headings: one exists per stat card and nowhere else,
 * so the probe cannot pick up a heading from anything the panel renders around the list.
 */
function listedStatNames(): string[] {
  return screen
    .getAllByRole('button', { name: /^Move .+ down$/ })
    .map(
      (button) => button.getAttribute('aria-label')?.slice('Move '.length, -' down'.length) ?? ''
    );
}

describe('StatsConfigPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useConfigStore.setState({ config: structuredClone(config), isLoaded: true });
  });

  it('should list every stat with what kind it is and what bounds it', () => {
    render(<StatsConfigPanel />);

    expect(listedStatNames()).toEqual(['Strength', 'Mana', 'Attacks per turn']);
    // The badges come from the model's own rule — a formula is what makes a stat derived
    expect(screen.getAllByText('Invested')).toHaveLength(2);
    expect(screen.getByText('Derived')).toBeDefined();
    expect(screen.getByText('Resource')).toBeDefined();
    expect(screen.getByText('Max 30')).toBeDefined();
    expect(screen.getByText('Round down')).toBeDefined();
  });

  it('should say a stat is currently configured with no configuration loaded', () => {
    useConfigStore.setState({ config: null, isLoaded: true });

    render(<StatsConfigPanel />);

    expect(screen.getByText(/No configuration loaded/)).toBeDefined();
  });

  describe('the unified fields, end to end', () => {
    it('should add a stat carrying its flags, bounds and rounding', async () => {
      render(<StatsConfigPanel />);

      openAddDialogWith('Sanity', 'SAN');
      fireEvent.change(dialog().getByLabelText(/^Minimum/), { target: { value: '0' } });
      fireEvent.change(dialog().getByLabelText(/^Maximum/), { target: { value: '100' } });
      fireEvent.change(dialog().getByLabelText(/^Rounding/), { target: { value: 'nearest' } });
      fireEvent.click(dialog().getByRole('button', { name: 'Add Stat' }));

      // react-hook-form validates before it submits, so the store hears about it a tick later
      await waitFor(() => expect(useConfigStore.getState().config?.stats).toHaveLength(4));

      const sanity = useConfigStore
        .getState()
        .config?.stats.find((stat) => stat.abbreviation === 'SAN');
      expect(sanity).toMatchObject({
        name: 'Sanity',
        abbreviation: 'SAN',
        min: 0,
        max: 100,
        rounding: 'nearest',
        countsTowardTotal: true,
        isResource: false,
      });
      // Absent, not zero: an invested stat is one with no formula at all
      expect(sanity?.formula).toBeUndefined();
    });

    it('should clear a bound the User emptied rather than keeping the old number', async () => {
      render(<StatsConfigPanel />);

      // Strength is the only stat with a bound to clear — named rather than picked by position
      clickRowAction('Strength', 'Edit');
      fireEvent.change(dialog().getByLabelText(/^Maximum/), { target: { value: '' } });
      fireEvent.click(dialog().getByRole('button', { name: 'Update Stat' }));

      await waitFor(() =>
        expect(
          useConfigStore.getState().config?.stats.find((s) => s.id === 'str-id')?.max
        ).toBeUndefined()
      );
    });

    it('should load the stat being edited into the form', () => {
      render(<StatsConfigPanel />);

      clickRowAction('Strength', 'Edit');

      expect(dialog().getByLabelText(/^Name/)).toHaveProperty('value', 'Strength');
      expect(dialog().getByLabelText(/^Maximum/)).toHaveProperty('value', '30');
      // Unbounded reads as empty, never as 0
      expect(dialog().getByLabelText(/^Minimum/)).toHaveProperty('value', '');
    });
  });

  describe('reordering', () => {
    it('should move a stat down and persist the new order', () => {
      render(<StatsConfigPanel />);

      fireEvent.click(screen.getByRole('button', { name: 'Move Strength down' }));

      expect(listedStatNames()).toEqual(['Mana', 'Strength', 'Attacks per turn']);
      // `order` is rewritten from the position, so the array and the field cannot drift apart
      expect(
        useConfigStore.getState().config?.stats.map((stat) => [stat.abbreviation, stat.order])
      ).toEqual([
        ['MAN', 0],
        ['STR', 1],
        ['APT', 2],
      ]);
    });

    it('should not offer a move that would do nothing', () => {
      render(<StatsConfigPanel />);

      expect(screen.getByRole('button', { name: 'Move Strength up' })).toHaveProperty(
        'disabled',
        true
      );
      expect(screen.getByRole('button', { name: 'Move Attacks per turn down' })).toHaveProperty(
        'disabled',
        true
      );
    });
  });

  describe('the three validation surfacings', () => {
    it('should refuse an abbreviation already taken in the flat formula space', async () => {
      render(<StatsConfigPanel />);

      // `MAN` belongs to the Mana stat. The flat space holds **stat abbreviations and nothing
      // else** since TICKET-ROLL-06 took the combat codes out with the entity — a `Skill` left it
      // in SKL-02, and a roll was never in it — so the only collision left is stat against stat.
      openAddDialogWith('Mana Pool', 'MAN');
      fireEvent.click(dialog().getByRole('button', { name: 'Add Stat' }));

      // The refusal is the store's since CR-17, and it names who holds the abbreviation
      expect(await screen.findByText('MAN is already used by "Mana"')).toBeDefined();
      // Refused, not saved
      expect(useConfigStore.getState().config?.stats).toHaveLength(3);
    });

    it('should say a stat with a formula takes no investment, and one without does', () => {
      render(<StatsConfigPanel />);

      openAddDialogWith('Sanity', 'SAN');
      expect(dialog().getByText(/Invested: this stat takes points/)).toBeDefined();

      // By label since CR-13: `FormulaEditor` associates its own label with its input now
      fireEvent.change(dialog().getByLabelText(/^Formula/), {
        target: { value: 'STR * 2' },
      });

      // The two are mutually exclusive by construction — there is no switch to disagree with
      expect(dialog().getByText(/Derived: this stat accepts no invested points/)).toBeDefined();
      expect(dialog().queryByText(/Invested: this stat takes points/)).toBeNull();
    });

    it('should warn about a resource with no ceiling without refusing it', async () => {
      render(<StatsConfigPanel />);

      openAddDialogWith('Stamina', 'STA');
      fireEvent.click(dialog().getByLabelText(/Is a resource/));

      expect(dialog().getByText(/no ceiling/)).toBeDefined();

      // A warning, not a refusal: the ruleset is coherent, the sheet just cannot draw a bar
      fireEvent.click(dialog().getByRole('button', { name: 'Add Stat' }));
      await waitFor(() =>
        expect(
          useConfigStore.getState().config?.stats.some((stat) => stat.abbreviation === 'STA')
        ).toBe(true)
      );
    });

    it('should preview the formula as the User types it (TICKET-FORM-08)', () => {
      render(<StatsConfigPanel />);

      openAddDialogWith('Vitality', 'VIT');
      const formulaField = dialog().getByPlaceholderText(/STR \* 10/);

      // Nothing to preview yet
      expect(dialog().queryByText('Preview')).toBeNull();

      fireEvent.change(formulaField, { target: { value: 'STR * 2' } });

      expect(dialog().getByText('Preview')).toBeDefined();
      // 10 * 2, at the default sample value
      expect(dialog().getByLabelText('STR')).toHaveProperty('value', '10');
      expect(previewResult()).toBe('20');
    });

    it('should survive an unparseable intermediate state without losing the field', () => {
      render(<StatsConfigPanel />);

      openAddDialogWith('Vitality', 'VIT');
      const formulaField = dialog().getByPlaceholderText(/STR \* 10/);
      formulaField.focus();

      fireEvent.change(formulaField, { target: { value: 'STR *' } });

      // Typing a formula goes through half-written states; the field must not unmount under the
      // User's cursor when it does
      expect(document.activeElement).toBe(formulaField);
      expect(dialog().getByText('Preview')).toBeDefined();
      expect(dialog().queryByLabelText('STR')).toBeNull();

      fireEvent.change(formulaField, { target: { value: 'STR * 3' } });

      expect(document.activeElement).toBe(formulaField);
      expect(previewResult()).toBe('30');
    });

    it('should drop the ceiling warning once the resource has a maximum', () => {
      render(<StatsConfigPanel />);

      openAddDialogWith('Stamina', 'STA');
      fireEvent.click(dialog().getByLabelText(/Is a resource/));
      fireEvent.change(dialog().getByLabelText(/^Maximum/), { target: { value: '50' } });

      expect(dialog().queryByText(/no ceiling/)).toBeNull();
    });
  });

  describe('search (TICKET-POL-05)', () => {
    /**
     * Type into the page's search box
     *
     * @param text - What the User types
     */
    function searchFor(text: string) {
      const box = screen.getByLabelText('Search stats');
      fireEvent.change(box, { target: { value: text } });
    }

    it('should narrow by name', () => {
      render(<StatsConfigPanel />);
      searchFor('mana');

      const mana = isShown('Mana');
      const strength = isShown('Strength');
      expect(mana).toBe(true);
      expect(strength).toBe(false);
    });

    it('should narrow by abbreviation, which is what a formula spells', () => {
      // The heading carries the name and the abbreviation together, so the mark is what says the
      // abbreviation is why this row survived
      render(<StatsConfigPanel />);
      searchFor('APT');

      const marked = markedText();
      expect(marked).toEqual(['APT']);
      expect(screen.queryByRole('button', { name: /^Actions for Strength/ })).toBeNull();
    });

    it('should mark both places a term appears in one card', () => {
      // `MAN` is inside `Mana` and *is* its abbreviation — both are real matches, and marking only
      // one of them would misreport why the row is there
      render(<StatsConfigPanel />);
      searchFor('MAN');

      const marked = markedText();
      expect(marked).toEqual(['Man', 'MAN']);
    });

    it('should keep reordering meaning the same thing under a filter', () => {
      // The trap this case exists for: a filtered list renumbers, so `Move up` on the second
      // *survivor* would move whichever stat happened to be second overall. The arrows act on a
      // stat's real position, so `Attacks per turn` — third overall — swaps with `Mana`, the stat
      // above it in the whole list, even though `Strength` is not on screen at all.
      render(<StatsConfigPanel />);
      searchFor('a');

      const strengthShown = isShown('Strength STR');
      expect(strengthShown).toBe(false);

      const before = useConfigStore.getState().config?.stats ?? [];
      const orderedBefore = [...before].sort((first, second) => first.order - second.order);
      const namesBefore = orderedBefore.map((stat) => stat.name);
      expect(namesBefore).toEqual(['Strength', 'Mana', 'Attacks per turn']);

      const moveUp = screen.getByRole('button', { name: 'Move Attacks per turn up' });
      fireEvent.click(moveUp);

      const after = useConfigStore.getState().config?.stats ?? [];
      const orderedAfter = [...after].sort((first, second) => first.order - second.order);
      const namesAfter = orderedAfter.map((stat) => stat.name);
      expect(namesAfter).toEqual(['Strength', 'Attacks per turn', 'Mana']);
    });

    it('should still offer *up* on the first stat on screen when it is not the first overall', () => {
      // `Mana` is second overall and first among this term's survivors; a renumbered list would
      // have taken its up-arrow away and stranded it below a stat it can no longer pass
      render(<StatsConfigPanel />);
      searchFor('a');

      const moveUp: HTMLButtonElement = screen.getByRole('button', { name: 'Move Mana up' });
      expect(moveUp.disabled).toBe(false);
    });

    it('should say a search matched nothing rather than that the ruleset is empty', () => {
      render(<StatsConfigPanel />);
      searchFor('zzzz');

      expect(screen.getByText('No stats match "zzzz".')).toBeDefined();
      expect(screen.queryByText(/No stats configured yet/)).toBeNull();
    });
  });

  describe('the embedded point-buy table (TICKET-STAT-06, v4.2 D2)', () => {
    /** The stored `point_buy` curve, so assertions read the ruleset rather than the render */
    function storedCurve(): Curve | undefined {
      const state = useConfigStore.getState();
      const curves = state.config?.curves ?? [];
      return curves.find((curve) => curve.name === 'point_buy');
    }

    /** Type a number into one cell and commit it, the way the grid commits — on blur */
    function typeCell(label: string, value: string) {
      const cell = screen.getByLabelText(label);
      fireEvent.change(cell, { target: { value } });
      fireEvent.blur(cell);
    }

    /** An archetype that routes Strength through the `main` column */
    const bruiser: Archetype = {
      id: 'arch1',
      name: 'Bruiser',
      description: '',
      statAffinity: { 'str-id': STAT_AFFINITY.MAIN },
    };

    /** One point spent on Strength, and nothing else — the sheet this table prices */
    const spender: Character = {
      id: 'char1',
      name: 'Test',
      configurationId: 'config1',
      raceIds: [],
      investedStatPoints: { 'str-id': 1 },
      investedSkillPoints: {},
      currentResourceValues: {},
      experience: 0,
      inventory: { equippedItems: {}, composedItems: [] },
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    };

    it('should draw the ruleset’s table below the stat list, saying what the columns are', () => {
      render(<StatsConfigPanel />);

      // Headed by the ruleset's own display name, and the grid is the Curves panel's
      const heading = screen.getByRole('heading', { name: 'Point buy' });
      expect(heading).toBeDefined();
      const cell = screen.getByLabelText('main at points 1');
      expect(cell).toHaveProperty('value', '1.5');
      // The generator rides on the column header, so the pattern sits next to what it produced
      const pattern = screen.getByText('= 0.75 * (key + 1)');
      expect(pattern).toBeDefined();

      // The columns are meaningless without the archetype connection, so it is stated and linked
      const link = screen.getByRole('link', { name: 'archetype' });
      expect(link).toHaveProperty('href', expect.stringContaining('/config/archetypes'));
    });

    it('should persist a typed cell through the store and flag it as an override', () => {
      render(<StatsConfigPanel />);

      typeCell('main at points 1', '9');

      const curve = storedCurve();
      expect(curve?.rows[1].values).toEqual([1, 1, 9]);
      expect(curve?.rows[1].overridden).toEqual([false, false, true]);
    });

    it('should render an override visibly differently from a generated value in this host', () => {
      render(<StatsConfigPanel />);

      typeCell('main at points 1', '9');

      // The accessible name says so and the field is tinted — Concept 06 wants both, and the point
      // of embedding the *same* grid is that both survive the move
      const overridden = screen.getByLabelText('main at points 1 (overridden)');
      expect(overridden.className).toContain('bg-amber/20');
      const generated = screen.getByLabelText('main at points 2');
      expect(generated.className).not.toContain('bg-amber/20');
    });

    it('should put the generated value back when an override is cleared', () => {
      render(<StatsConfigPanel />);
      typeCell('main at points 1', '9');

      const clear = screen.getByRole('button', {
        name: 'Clear override for main at points 1',
      });
      fireEvent.click(clear);

      const curve = storedCurve();
      expect(curve?.rows[1].values[2]).toBe(1.5);
      expect(curve?.rows[1].overridden).toBeUndefined();
    });

    it('should add a row past the last key, delete one, and regenerate through the store', () => {
      render(<StatsConfigPanel />);

      const addRow = screen.getByRole('button', { name: 'Add Row' });
      fireEvent.click(addRow);
      const grown = storedCurve();
      expect(grown?.rows.at(-1)).toEqual({ key: 3, values: [0, 0, 0] });

      const regenerate = screen.getByRole('button', { name: 'Regenerate' });
      fireEvent.click(regenerate);
      const filled = storedCurve();
      // The generator ran over the new row too — 0.75 * (3 + 1)
      expect(filled?.rows.at(-1)?.values[2]).toBe(3);
      const report = screen.getByText(/4 cells written/);
      expect(report).toBeDefined();

      const deleteRow = screen.getByRole('button', { name: 'Delete points 3' });
      fireEvent.click(deleteRow);
      const shrunk = storedCurve();
      const keys = shrunk?.rows.map((row) => row.key);
      expect(keys).toEqual([0, 1, 2]);
    });

    it('should refuse to delete an affinity column, in the Kernel’s own words', async () => {
      render(<StatsConfigPanel />);

      const remove = screen.getByRole('button', { name: 'Delete column main' });
      fireEvent.click(remove);

      // The store's refusal, not a check this panel makes — and it offers no "delete anyway",
      // because nothing points at the column for the User to have weighed (TICKET-CORE-02)
      const blocked = await screen.findByRole('dialog');
      const scoped = within(blocked);
      const sentence = scoped.getByText(/needs its "main" column/);
      expect(sentence).toBeDefined();
      const anyway = scoped.queryByRole('button', { name: /Delete anyway/ });
      expect(anyway).toBeNull();

      const curve = storedCurve();
      expect(curve?.columns).toHaveLength(3);
    });

    it('should refuse to rename an affinity column, on the field the User typed in', async () => {
      render(<StatsConfigPanel />);

      const edit = screen.getByRole('button', { name: 'Edit column main' });
      fireEvent.click(edit);
      const editDialog = screen.getByRole('dialog', { name: 'Edit Column' });
      const columnDialog = within(editDialog);
      const nameField = columnDialog.getByLabelText(/Column Name/);
      fireEvent.change(nameField, { target: { value: 'primary' } });
      const save = columnDialog.getByRole('button', { name: 'Save Changes' });
      fireEvent.click(save);

      // A rename is the same loss as a delete as far as an archetype routing a point is concerned,
      // and it must not fail silently the way `useCurveManager`'s dropped return value would
      const refusal = await screen.findByText(/needs its "main" column/);
      expect(refusal).toBeDefined();
      const curve = storedCurve();
      const names = curve?.columns.map((column) => column.name);
      expect(names).toEqual(['non', 'sub', 'main']);
    });

    it('should let a fourth column be added and removed — only the affinities are protected', async () => {
      render(<StatsConfigPanel />);

      const addColumn = screen.getByRole('button', { name: 'Add Column' });
      fireEvent.click(addColumn);
      const addDialog = screen.getByRole('dialog', { name: 'Add Column' });
      const columnDialog = within(addDialog);
      const nameField = columnDialog.getByLabelText(/Column Name/);
      fireEvent.change(nameField, { target: { value: 'bonus' } });
      const save = columnDialog.getByRole('button', { name: 'Add Column' });
      fireEvent.click(save);

      await waitFor(() => {
        const curve = storedCurve();
        const names = curve?.columns.map((column) => column.name);
        expect(names).toEqual(['non', 'sub', 'main', 'bonus']);
      });

      const remove = screen.getByRole('button', { name: 'Delete column bonus' });
      fireEvent.click(remove);
      const curve = storedCurve();
      const names = curve?.columns.map((column) => column.name);
      expect(names).toEqual(['non', 'sub', 'main']);
    });

    it('should re-price an open sheet through the engine on the next read, storing nothing', () => {
      render(<StatsConfigPanel />);

      typeCell('main at points 1', '9');

      // The panel computes no stat value: the sheet asks the Kernel again, and the Kernel reads the
      // table the edit just wrote
      const edited = useConfigStore.getState().config as Configuration;
      const curve = storedCurve();
      const values = calculateStatValues(edited.stats, spender, {
        source: edited,
        archetype: bruiser,
        pointBuy: curve,
      });

      expect(values['str-id']).toBe(9);
      // Nothing landed on the character — the gain is derived, never stored
      expect(spender.investedStatPoints).toEqual({ 'str-id': 1 });
    });

    it('should say so rather than throw when a ruleset states no point-buy table', () => {
      const base = structuredClone(config);
      useConfigStore.setState({ config: { ...base, curves: [] }, isLoaded: true });

      render(<StatsConfigPanel />);

      // After CORE-02's backfill this ruleset should not exist; the branch is the belt to its braces
      const sentence = screen.getByText(/states no/);
      expect(sentence).toBeDefined();
      const grid = screen.queryByLabelText('main at points 1');
      expect(grid).toBeNull();
    });
  });
});
