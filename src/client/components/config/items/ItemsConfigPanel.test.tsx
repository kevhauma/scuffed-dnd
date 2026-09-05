/**
 * Items Configuration Panel Tests
 *
 * Tests for the ItemsConfigPanel component.
 *
 * The TICKET-ITEM-01 half drives the real store: the shop headings are the ruleset's own words
 * rather than a list the app knows, a ruleset naming no shops keeps the flat list it always had, and
 * a saved template's skill vector is **sparse** — what the panel writes is what the store holds.
 *
 * The TICKET-ITEM-03 half is about the table that replaced the card grid, and four of its cases are
 * written as **mutation proofs**: each fails against exactly one plausible mistake and against no
 * other case in the file. Looking a cell up by skill *name* instead of by id, writing a stored zero
 * for every drawn column, drawing a `0` where a template moves nothing, and flattening the shop
 * groups into one `<tbody>` are the four, and the case that catches each says so.
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Configuration, EquipmentSlot, Item, Skill } from '#shared/types/config';
import { useConfigStore } from '../../../stores/configStore';
import { chooseFromCombobox } from '../../ui/Combobox/Combobox.fixtures';
import { isShown, markedText } from '../../ui/Highlight/Highlight.fixtures';
import { drawnColumnHeaders, drawnRowHeaders } from '../shared/configTable.fixtures';
import { clickRowEdit } from '../shared/rowActions.fixtures';
import { ItemsConfigPanel } from './ItemsConfigPanel';

describe('ItemsConfigPanel', () => {
  beforeEach(() => {
    // Initialize empty config
    useConfigStore.getState().initializeConfig('Test Config');
  });

  it('renders without crashing', () => {
    render(<ItemsConfigPanel />);
    expect(screen.getByRole('heading', { name: 'Items' })).toBeDefined();
  });

  it('displays add item button', () => {
    render(<ItemsConfigPanel />);
    expect(screen.getByText('Add Item')).toBeDefined();
  });

  it('does not manage equipment slots itself (CR-20)', () => {
    render(<ItemsConfigPanel />);

    // `EquipmentSlotsConfigPanel` owns the slot flow, on `/config/equipment` since TICKET-INV-02 —
    // a second Add button and a second dialog here were two copies of the same entity
    expect(screen.queryByRole('button', { name: 'Add Equipment Slot' })).toBeNull();
  });

  it('no longer asks for materials before a template can be defined (TICKET-INV-05)', () => {
    // A template names no material since the fused pair retired, so a ruleset with no materials at
    // all can have a complete item catalog — the prerequisite went with the picker it pointed at
    render(<ItemsConfigPanel />);
    expect(screen.queryByText(/No materials configured yet/)).toBeNull();
  });

  it('offers no material picker in the form (TICKET-INV-05)', () => {
    render(<ItemsConfigPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Item' }));

    // What a thing is made of is chosen when a Player builds one — TICKET-INV-06's builder
    expect(screen.queryByLabelText(/^Material/)).toBeNull();
  });

  it('points at the equipment page when no equipment slots are configured', () => {
    render(<ItemsConfigPanel />);
    expect(screen.getByText(/Configuration → Equipment/)).toBeDefined();
  });

  it('shows empty state when no items configured', () => {
    render(<ItemsConfigPanel />);
    expect(screen.getByText(/No items configured yet/)).toBeDefined();
  });

  it('reports a refused save through the shared field, not a raw span (CR-23)', async () => {
    render(<ItemsConfigPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Item' }));

    // `FormField` associates the label, which the hand-rolled generation also did — what it also
    // brings is one error node instead of this file's `<span className="text-xs text-crimson">`
    const nameField = screen.getByLabelText(/^Name/);
    fireEvent.submit(nameField.closest('form') as HTMLFormElement);

    await waitFor(() => {
      const message = screen.getByText('Name is required');
      // `Text variant="error"`'s ground, the one every other dialog's refusal renders in
      expect(message.className).toContain('text-crimson');
    });
  });

  describe('shops and skill vectors (v4 systems/11, TICKET-ITEM-01)', () => {
    const SKILLS: Skill[] = [
      { id: 'athletics-id', name: 'Athletics', description: '', statWeights: [] },
      { id: 'sneaking-id', name: 'Sneaking', description: '', statWeights: [] },
    ];

    /**
     * A ruleset holding the given templates and the two skills a vector may name
     *
     * @param items - The templates to list
     * @returns The configuration
     */
    function createConfig(items: Item[]): Configuration {
      return {
        id: 'config1',
        name: 'Test Config',
        version: '1.0',
        schemaVersion: 11,
        stats: [],
        skills: SKILLS,
        materials: [],
        materialCategories: [],
        items,
        equipmentSlots: [],
        races: [],
        currencyTiers: [],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      };
    }

    const storedItems = () => useConfigStore.getState().config?.items ?? [];

    const openNewItemDialog = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Add Item' }));
      fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Battleaxe' } });
    };

    /** A template's actions sit behind its ⋮ menu since TICKET-UI-02 */
    const editTemplate = (name: string) => clickRowEdit(name);

    // The panel's action and the dialog's submit are both labelled "Add Item", so the save is
    // driven through the form itself — which is what the button does anyway
    const submitNewItem = () => {
      const nameField = screen.getByLabelText(/^Name/);
      fireEvent.submit(nameField.closest('form') as HTMLFormElement);
    };

    it('should list templates under the shop headings the ruleset names', () => {
      useConfigStore.setState({
        config: createConfig([
          { id: 'axe', name: 'Battleaxe', description: '', shop: 'Imperial Forge' },
          { id: 'bread', name: 'Bread', description: '', shop: 'Imperial Grocery' },
          { id: 'sword', name: 'Claymore', description: '', shop: 'Imperial Forge' },
        ]),
        isLoaded: true,
      });

      render(<ItemsConfigPanel />);

      expect(screen.getByRole('heading', { name: 'Imperial Forge' })).toBeDefined();
      expect(screen.getByRole('heading', { name: 'Imperial Grocery' })).toBeDefined();
      expect(screen.getByText('Battleaxe')).toBeDefined();
      expect(screen.getByText('Claymore')).toBeDefined();
    });

    it('should head a shop the app has never heard of, because the headings are the data', () => {
      useConfigStore.setState({
        config: createConfig([
          { id: 'potion', name: 'Elixir', description: '', shop: "Grandma's Cauldron" },
        ]),
        isLoaded: true,
      });

      render(<ItemsConfigPanel />);

      expect(screen.getByRole('heading', { name: "Grandma's Cauldron" })).toBeDefined();
    });

    it('should give a ruleset that names no shops the flat list it always had', () => {
      useConfigStore.setState({
        config: createConfig([
          { id: 'axe', name: 'Battleaxe', description: '', categoryId: 'Weapons' },
        ]),
        isLoaded: true,
      });

      render(<ItemsConfigPanel />);

      // The template is listed, and no heading was invented above it
      expect(screen.getByText('Battleaxe')).toBeDefined();
      expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
    });

    it('should keep the category filter working alongside the shops', () => {
      useConfigStore.setState({
        config: createConfig([
          { id: 'axe', name: 'Battleaxe', description: '', categoryId: 'Arsenal', shop: 'Forge' },
          { id: 'bread', name: 'Bread', description: '', categoryId: 'Bakery', shop: 'Grocery' },
        ]),
        isLoaded: true,
      });

      render(<ItemsConfigPanel />);
      chooseFromCombobox('Filter by category', 'Bakery');

      // Narrowing to one category leaves that category's shop heading and no other
      expect(screen.getByText('Bread')).toBeDefined();
      expect(screen.queryByText('Battleaxe')).toBeNull();
      expect(screen.getByRole('heading', { name: 'Grocery' })).toBeDefined();
      expect(screen.queryByRole('heading', { name: 'Forge' })).toBeNull();
    });

    describe('search, and how it composes with the category filter (TICKET-POL-05)', () => {
      /** The two-category catalog both narrowings are exercised against */
      function renderCatalogue() {
        useConfigStore.setState({
          config: createConfig([
            { id: 'axe', name: 'Battleaxe', description: '', categoryId: 'Arsenal' },
            { id: 'bow', name: 'Longbow', description: '', categoryId: 'Arsenal' },
            { id: 'bread', name: 'Breadaxe', description: '', categoryId: 'Bakery' },
          ]),
          isLoaded: true,
        });

        render(<ItemsConfigPanel />);
      }

      /**
       * Type into the page's search box
       *
       * @param text - What the User types
       */
      function searchFor(text: string) {
        const box = screen.getByLabelText('Search items');
        fireEvent.change(box, { target: { value: text } });
      }

      it('should narrow the catalog by name as the User types', () => {
        renderCatalogue();
        searchFor('longbow');

        const longbow = isShown('Longbow');
        const battleaxe = isShown('Battleaxe');
        const breadaxe = isShown('Breadaxe');
        expect(longbow).toBe(true);
        expect(battleaxe).toBe(false);
        expect(breadaxe).toBe(false);
      });

      it("should narrow on a template's category as well as its name", () => {
        // The Items predicate reads more than the name, which is the whole reason each panel owns
        // its own rather than inheriting a shared one
        renderCatalogue();
        searchFor('bakery');

        const breadaxe = isShown('Breadaxe');
        const longbow = isShown('Longbow');
        expect(breadaxe).toBe(true);
        expect(longbow).toBe(false);
      });

      it('should narrow *within* a chosen category rather than replacing it', () => {
        renderCatalogue();
        chooseFromCombobox('Filter by category', 'Arsenal');
        searchFor('axe');

        // `Breadaxe` matches the term and is in the other category, so composition is what keeps
        // it out; a search that replaced the category filter would show it
        const battleaxe = isShown('Battleaxe');
        const breadaxe = isShown('Breadaxe');
        const longbow = isShown('Longbow');
        expect(battleaxe).toBe(true);
        expect(breadaxe).toBe(false);
        expect(longbow).toBe(false);
      });

      it('should say which of the two narrowings emptied the list', () => {
        renderCatalogue();

        searchFor('zzzz');
        expect(screen.getByText('No items match "zzzz".')).toBeDefined();

        chooseFromCombobox('Filter by category', 'Bakery');
        expect(screen.getByText('No items in category "Bakery" match "zzzz".')).toBeDefined();

        // Clearing the term leaves the category narrowing standing, and Bakery has a template, so
        // the list comes back rather than blaming anything — the fourth branch is `Arsenal`'s to
        // prove, and `useItemManager.test.ts` covers all four as arithmetic
        searchFor('');
        const breadaxe = isShown('Breadaxe');
        expect(breadaxe).toBe(true);
      });

      it('should mark the matched letters in a surviving row', () => {
        renderCatalogue();
        searchFor('bread');

        const marked = markedText();
        expect(marked).toEqual(['Bread']);
      });

      it('should keep the box on screen when the term matches nothing', () => {
        // Judged on the unfiltered catalog: a box that disappeared here would leave the User
        // filtered to nothing with no way to clear it
        renderCatalogue();
        searchFor('zzzz');

        expect(screen.getByLabelText('Search items')).toBeDefined();
      });

      it('should offer no search box at all before the ruleset has items', () => {
        render(<ItemsConfigPanel />);

        expect(screen.queryByLabelText('Search items')).toBeNull();
      });
    });

    it('should store only the skills a template actually moves', async () => {
      useConfigStore.setState({ config: createConfig([]), isLoaded: true });
      render(<ItemsConfigPanel />);

      openNewItemDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Add Skill Bonus' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add Skill Bonus' }));

      chooseFromCombobox('Skill for skill bonus row 1', 'Athletics');
      fireEvent.change(screen.getByLabelText('Modifier for row 1'), { target: { value: '2' } });
      chooseFromCombobox('Skill for skill bonus row 2', 'Sneaking');
      // Left at zero: it moves nothing, so it is not part of the vector
      fireEvent.change(screen.getByLabelText('Modifier for row 2'), { target: { value: '0' } });

      submitNewItem();

      await waitFor(() => {
        expect(storedItems()[0]?.skillBonuses).toEqual([{ skillId: 'athletics-id', modifier: 2 }]);
      });
    });

    it('should drop a row whose number box was cleared, not store NaN', async () => {
      // The modifier registers `{ valueAsNumber: true }`, so an emptied box is **`NaN`** rather
      // than 0. A `!== 0` test alone lets it through, `calculateEquipmentSkillBonuses` sums it into
      // the wielder's bonus as `NaN` on the sheet, and it serialises as `"modifier": null` — which
      // this app's own `itemSkillBonusShapeErrors` then refuses on re-import. The panel must not
      // write a document its own importer rejects.
      useConfigStore.setState({ config: createConfig([]), isLoaded: true });
      render(<ItemsConfigPanel />);

      openNewItemDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Add Skill Bonus' }));
      chooseFromCombobox('Skill for skill bonus row 1', 'Athletics');
      fireEvent.change(screen.getByLabelText('Modifier for row 1'), { target: { value: '' } });

      submitNewItem();

      await waitFor(() => {
        expect(storedItems()).toHaveLength(1);
      });
      expect(storedItems()[0]).not.toHaveProperty('skillBonuses');
    });

    it('should delete the vector key when the User removes every bonus row', async () => {
      // `shop`'s rule on the other optional field: an emptied vector is the same document as one
      // that never had a vector, because `sparseSkillBonuses` returns `undefined` and
      // `mergeClearingAbsent` deletes the key
      useConfigStore.setState({
        config: createConfig([
          {
            id: 'axe',
            name: 'Battleaxe',
            description: '',
            skillBonuses: [{ skillId: 'athletics-id', modifier: 2 }],
          },
        ]),
        isLoaded: true,
      });
      render(<ItemsConfigPanel />);

      editTemplate('Battleaxe');
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(storedItems()[0]).not.toHaveProperty('skillBonuses');
      });
    });

    it('should leave a template that moves nothing without a vector key at all', async () => {
      useConfigStore.setState({ config: createConfig([]), isLoaded: true });
      render(<ItemsConfigPanel />);

      openNewItemDialog();
      submitNewItem();

      await waitFor(() => {
        expect(storedItems()).toHaveLength(1);
      });
      expect(storedItems()[0]).not.toHaveProperty('skillBonuses');
      expect(storedItems()[0]).not.toHaveProperty('shop');
    });

    it('should delete the shop key when the User clears the field', async () => {
      useConfigStore.setState({
        config: createConfig([
          { id: 'axe', name: 'Battleaxe', description: '', shop: 'Imperial Forge' },
        ]),
        isLoaded: true,
      });
      render(<ItemsConfigPanel />);

      editTemplate('Battleaxe');
      fireEvent.change(screen.getByLabelText(/^Shop/), { target: { value: '   ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(storedItems()[0]).not.toHaveProperty('shop');
      });
    });
  });

  describe('the catalog as a table (TICKET-ITEM-03)', () => {
    const ATHLETICS: Skill = {
      id: 'athletics-id',
      name: 'Athletics',
      description: '',
      statWeights: [],
    };
    const SNEAKING: Skill = {
      id: 'sneaking-id',
      name: 'Sneaking',
      description: '',
      statWeights: [],
    };
    const MAIN_HAND: EquipmentSlot = { type: 'main_hand', name: 'Main Hand', description: '' };

    /**
     * A ruleset holding these templates, over the skills and slots the case cares about
     *
     * @param items - The templates to draw
     * @param overrides - The skills and equipment slots, when a case needs something else
     * @returns The configuration
     */
    function tableConfig(items: Item[], overrides: Partial<Configuration> = {}): Configuration {
      return {
        id: 'config1',
        name: 'Test Config',
        version: '1.0',
        schemaVersion: 11,
        stats: [],
        skills: [ATHLETICS, SNEAKING],
        materials: [],
        materialCategories: [],
        items,
        equipmentSlots: [MAIN_HAND],
        races: [],
        currencyTiers: [],
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
        ...overrides,
      };
    }

    /**
     * Draw the panel over a ruleset
     *
     * @param items - The templates to draw
     * @param overrides - The skills and equipment slots, when a case needs something else
     */
    function renderTable(items: Item[], overrides: Partial<Configuration> = {}) {
      const config = tableConfig(items, overrides);
      useConfigStore.setState({ config, isLoaded: true });
      render(<ItemsConfigPanel />);
    }

    /**
     * The ordinary cells of the row a template heads, left to right
     *
     * The name is the row's `<th scope="row">` and is deliberately not among them, so a cell index
     * lines up with a column-header index shifted by one.
     *
     * @param name - The template's name, as it reads
     * @returns Category, Slot, one cell per skill, then Actions
     */
    function cellsOf(name: string): HTMLElement[] {
      const heading = screen.getByRole('rowheader', { name });
      const row = heading.closest('tr') as HTMLElement;
      return within(row).getAllByRole('cell');
    }

    it('should draw one row per template, headed by its name', () => {
      renderTable([
        { id: 'axe', name: 'Battleaxe', description: '' },
        { id: 'bow', name: 'Longbow', description: '' },
      ]);

      const drawn = drawnRowHeaders();
      expect(drawn).toEqual(['Battleaxe', 'Longbow']);
    });

    it('should give every skill a column, in the ruleset’s own order', () => {
      renderTable([{ id: 'axe', name: 'Battleaxe', description: '' }]);

      const columns = drawnColumnHeaders();
      expect(columns).toEqual(['Name', 'Category', 'Slot', 'Athletics', 'Sneaking', 'Actions']);
    });

    it('should land each bonus in the column of the skill it names', () => {
      renderTable([
        {
          id: 'axe',
          name: 'Battleaxe',
          description: '',
          skillBonuses: [
            { skillId: 'sneaking-id', modifier: -1 },
            { skillId: 'athletics-id', modifier: 2 },
          ],
        },
      ]);

      // Addressed by the header's position rather than by counting cells, so the case says
      // *under Athletics* rather than *the fourth thing on the row*
      const columns = drawnColumnHeaders();
      const athletics = columns.indexOf('Athletics');
      const sneaking = columns.indexOf('Sneaking');
      const cells = cellsOf('Battleaxe');

      // The row header is not a cell, so a column index is one ahead of its cell index
      expect(cells[athletics - 1].textContent).toBe('+2');
      expect(cells[sneaking - 1].textContent).toBe('-1');
    });

    it('should give two skills sharing a spelling two columns, keyed on id', () => {
      // The sheet genuinely holds `skinning` and `Skinning`. TICKET-SKL-02's first-one-wins is a
      // rule about resolving a **formula reference**, not a promise that names are unique.
      //
      // **Mutation proof**: looking a cell up by skill name rather than by id puts the bonus in
      // whichever column matched first, and this is the only case in the file that notices —
      // `AC: expected '+3' to be ''` on the *first* of the two `skinning` columns, which is the
      // one the knife does not move. (Recorded the other way round at first; corrected at review,
      // because a quoted failure message is offered as reproducible evidence.)
      const lower: Skill = {
        id: 'skinning-lower',
        name: 'skinning',
        description: '',
        statWeights: [],
      };
      const upper: Skill = {
        id: 'skinning-upper',
        name: 'skinning',
        description: '',
        statWeights: [],
      };
      renderTable(
        [
          {
            id: 'knife',
            name: 'Skinning Knife',
            description: '',
            skillBonuses: [{ skillId: 'skinning-upper', modifier: 3 }],
          },
        ],
        { skills: [lower, upper] }
      );

      const columns = drawnColumnHeaders();
      expect(columns).toEqual(['Name', 'Category', 'Slot', 'skinning', 'skinning', 'Actions']);

      const cells = cellsOf('Skinning Knife');
      // Category, Slot, then the two same-named columns: the bonus names the *second* skill
      expect(cells[2].textContent).toBe('');
      expect(cells[3].textContent).toBe('+3');
    });

    it('should leave a template that moves nothing with empty cells, not zeroes', () => {
      // **Mutation proof, and the one that does *not* isolate** — recorded honestly rather than
      // claimed clean. A `moved.get(skill.id) ?? 0` fails here with
      // `AC: expected [ '0', '0' ] to deeply equal [ '', '' ]`, and it *also* fails the
      // duplicate-spelling case above, whose knife leaves one `skinning` column unmoved and asserts
      // that cell is `''`. Two cases rather than one, so this proves the mistake is caught without
      // proving which case is load-bearing for it. Both are worth keeping: this one states the rule
      // (idiom rule 4 — a drawn column must not read as a stored one), the other happens to notice.
      // The narrower knife that would isolate — defaulting only when `skillBonuses` is absent
      // entirely — is a different mistake from the one worth guarding against.
      renderTable([{ id: 'rope', name: 'Rope', description: '' }]);

      const columns = drawnColumnHeaders();
      const athletics = columns.indexOf('Athletics');
      const sneaking = columns.indexOf('Sneaking');
      const cells = cellsOf('Rope');
      const skillCells = [cells[athletics - 1].textContent, cells[sneaking - 1].textContent];

      expect(skillCells).toEqual(['', '']);
    });

    it('should draw the fixed columns alone when the ruleset defines no skills', () => {
      renderTable([{ id: 'rope', name: 'Rope', description: '' }], { skills: [] });

      const columns = drawnColumnHeaders();
      expect(columns).toEqual(['Name', 'Category', 'Slot', 'Actions']);
    });

    it('should section the table by shop, one row group each', () => {
      // **Mutation proof**: flattening the groups into a single `<tbody>` leaves every heading and
      // every row exactly where it was — `getByRole('heading')` still finds both shops — and fails
      // only here, with `AC: expected [ … ] to have a length of 3 but got 2`. The shop headings'
      // own four cases (above) cannot
      // catch it, which is why the row groups are counted rather than the headings.
      renderTable([
        { id: 'axe', name: 'Battleaxe', description: '', shop: 'Imperial Forge' },
        { id: 'bread', name: 'Bread', description: '', shop: 'Imperial Grocery' },
      ]);

      const groups = screen.getAllByRole('rowgroup');
      // One `<thead>` plus one `<tbody>` per shop
      expect(groups).toHaveLength(3);

      const forge = screen.getByRole('heading', { name: 'Imperial Forge' });
      const section = forge.closest('tbody') as HTMLElement;
      // Through the fixture rather than a bare `rowheader` query: a section's heading is a
      // `<th scope="rowgroup">` *inside* the section it heads, so it is a `rowheader` too, and
      // `drawnRowHeaders` is where the "a row's own heading never spans" discriminator lives
      const named = drawnRowHeaders(section);
      expect(named).toEqual(['Battleaxe']);
    });

    it('should read an unassigned slot as a state rather than as a blank', () => {
      // All 830 imported templates are in this state — the sheet's item matrix has no slot column —
      // so this is the row a User is looking *for*, and a blank cell would hide it
      renderTable([
        { id: 'axe', name: 'Battleaxe', description: '', equipmentSlotType: 'main_hand' },
        { id: 'rope', name: 'Rope', description: '' },
      ]);

      const assigned = cellsOf('Battleaxe');
      const unassigned = cellsOf('Rope');
      expect(assigned[1].textContent).toBe('Main Hand');
      expect(unassigned[1].textContent).toBe('Unassigned');
    });

    it('should make the scrolling region reachable from the keyboard', () => {
      // 48 columns is wider than any screen, so the box scrolls — and a region that scrolls has to
      // be focusable to be scrollable without a mouse (WCAG 2.1.1)
      renderTable([{ id: 'axe', name: 'Battleaxe', description: '' }]);

      const region = screen.getByRole('region', { name: 'Item templates' });
      const reachable = region.getAttribute('tabindex');
      expect(reachable).toBe('0');
      expect(region.className).toContain('overflow-x-auto');
    });

    it('should pin the name column against the left edge while the rest scrolls', () => {
      renderTable([{ id: 'axe', name: 'Battleaxe', description: '' }]);

      const name = screen.getByRole('rowheader', { name: 'Battleaxe' });
      // A ground of its own, because the sticky cell is painted over the columns sliding under it
      expect(name.className).toContain('sticky');
      expect(name.className).toContain('left-0');
      expect(name.className).toContain('bg-parchment-50');
    });

    it('should leave a template’s stored vector byte-identical across an edit', async () => {
      // **Mutation proof, and the vector is stored in the *reverse* of column order on purpose.**
      // Writing `{ skillId, modifier: 0 }` for every drawn column is caught here and by ITEM-01's
      // four sparse cases as well, so it is not what makes this case distinct. What is: a table
      // draws its columns in the ruleset's order, and the plausible ITEM-03 mistake is to conclude
      // the *storage* should be in that order too. Sorting the saved vector by column leaves every
      // other case in the file green — the two cells still render under the right two headers — and
      // fails only here, with `AC: expected '[…"sneaking-id"…"athletics-id"…]' to be
      // '[…"athletics-id"…"sneaking-id"…]'`. Byte-identical means byte-identical.
      renderTable([
        {
          id: 'axe',
          name: 'Battleaxe',
          description: '',
          skillBonuses: [
            { skillId: 'sneaking-id', modifier: -1 },
            { skillId: 'athletics-id', modifier: 2 },
          ],
        },
      ]);

      const stored = useConfigStore.getState().config?.items ?? [];
      const before = JSON.stringify(stored);

      clickRowEdit('Battleaxe');
      const save = screen.getByRole('button', { name: 'Save Changes' });
      fireEvent.click(save);

      await waitFor(() => {
        const dialog = screen.queryByRole('dialog');
        expect(dialog).toBeNull();
      });

      const settled = useConfigStore.getState().config?.items ?? [];
      const after = JSON.stringify(settled);
      expect(after).toBe(before);
    });
  });
});
