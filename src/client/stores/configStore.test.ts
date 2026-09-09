/**
 * Configuration Store Tests
 *
 * Tests for ConfigStore CRUD operations and auto-save functionality.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoreDialRefusal } from '#shared/engine/coreDialProtection';
import { CORE_DIAL_LOSS } from '#shared/engine/coreDialProtection';
import { BONUS_DIVIDER, FOCUS_CHOSEN, FOCUS_OTHER } from '#shared/engine/coreDials';
import { creatureTermName } from '#shared/engine/creatureTerms';
import type { EntityReference } from '#shared/engine/dependencies';
import { optionalConstant } from '#shared/engine/formula/constants';
import { toStoredConfiguration } from '#shared/engine/formula/references';
// Two complementary validators, both used here: the engine's checks a loaded ruleset's referential
// integrity, the service's checks *imported JSON shape* (CR-21 gave them names that say which).
import { validateConfiguration } from '#shared/engine/validator';
import { importConfiguration, validateConfigurationShape } from '#shared/services/importExport';
import type {
  Archetype,
  Configuration,
  CreatureTerm,
  CreatureTermField,
  CurrencyTier,
  Curve,
  DiceLadder,
  EquipmentSlot,
  Inlay,
  Item,
  Material,
  MaterialCategory,
  Passive,
  Race,
  RollDefinition,
  Skill,
  Spell,
  Stat,
} from '#shared/types/config';
import { CREATURE_LIST } from '#shared/types/config';
import * as storage from '../services/storage';
import { useCharacterStore } from './characterStore';
import type { DeleteResult } from './configStore';
import { useConfigStore } from './configStore';
import { useUIStore } from './uiStore';

/**
 * The reference list a delete came back with, or a failure
 *
 * A delete answers with one of two refusals since TICKET-CORE-02 — a list of what points at the
 * entity, or a core-dial protection — so a test that wants one says which rather than casting.
 */
function referencesIn(outcome: DeleteResult): EntityReference[] {
  if (!Array.isArray(outcome)) {
    throw new Error(`Expected a reference list, got a ${outcome.loss} refusal for ${outcome.dial}`);
  }
  return outcome;
}

/** The core-dial refusal a delete came back with, or a failure */
function protectionIn(outcome: DeleteResult): CoreDialRefusal {
  if (Array.isArray(outcome)) {
    throw new Error(`Expected a core-dial refusal, got ${outcome.length} references`);
  }
  return outcome;
}

// Mock storage service
vi.mock('../services/storage', () => ({
  saveConfiguration: vi.fn(),
  loadConfiguration: vi.fn(),
  clearAllData: vi.fn(),
}));

describe('ConfigStore', () => {
  beforeEach(() => {
    // Reset store state
    useConfigStore.setState({ config: null, isLoaded: false });
    vi.clearAllMocks();
  });

  describe('Initialization', () => {
    it('should initialize empty configuration', () => {
      const { initializeConfig } = useConfigStore.getState();

      initializeConfig('Test Config');

      const { config, isLoaded } = useConfigStore.getState();
      expect(isLoaded).toBe(true);
      expect(config).toBeDefined();
      expect(config?.name).toBe('Test Config');
      expect(config?.stats).toEqual([]);
      expect(config?.skills).toEqual([]);
      expect(config?.materials).toEqual([]);
      expect(config?.materialCategories).toEqual([]);
      expect(config?.items).toEqual([]);
      expect(config?.equipmentSlots).toEqual([]);
      expect(config?.races).toEqual([]);
      expect(config?.currencyTiers).toEqual([]);
      expect(storage.saveConfiguration).toHaveBeenCalledWith(config);
    });

    it('should load configuration from storage', () => {
      const mockConfig = {
        id: 'test-id',
        name: 'Loaded Config',
        version: '1.0.0',
        schemaVersion: 11,
        stats: [],
        skills: [],
        materials: [],
        materialCategories: [],
        items: [],
        equipmentSlots: [],
        races: [],
        currencyTiers: [],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      } as Configuration;

      vi.mocked(storage.loadConfiguration).mockReturnValue(mockConfig);

      const { loadConfig } = useConfigStore.getState();
      loadConfig();

      const { config, isLoaded } = useConfigStore.getState();
      expect(isLoaded).toBe(true);
      expect(config).toEqual(mockConfig);
    });

    it('should replace the whole configuration and persist it', () => {
      useConfigStore.getState().initializeConfig('Original');
      const original = useConfigStore.getState().config;
      if (!original) throw new Error('initializeConfig produced no configuration');

      useConfigStore.getState().replaceConfig({
        ...original,
        id: 'imported-id',
        name: 'Imported',
        version: '9.9.9',
      });

      // Applying an import discards the current ruleset — the app holds exactly one
      const { config, isLoaded } = useConfigStore.getState();
      expect(config?.id).toBe('imported-id');
      expect(config?.name).toBe('Imported');
      expect(config?.version).toBe('9.9.9');
      expect(isLoaded).toBe(true);
      expect(storage.saveConfiguration).toHaveBeenCalledWith(config);
    });

    it('should rename the configuration without touching anything else', () => {
      useConfigStore.getState().initializeConfig('Original');
      const before = useConfigStore.getState().config;

      useConfigStore.getState().renameConfig('Grimdark Hollow');

      const after = useConfigStore.getState().config;
      expect(after?.name).toBe('Grimdark Hollow');
      expect(after?.id).toBe(before?.id);
      expect(after?.constants).toEqual(before?.constants);
      expect(storage.saveConfiguration).toHaveBeenCalledWith(after);
    });

    it('should ignore a rename when there is no configuration', () => {
      useConfigStore.getState().renameConfig('Nothing To Rename');

      expect(useConfigStore.getState().config).toBeNull();
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    describe('discardStoredData (TICKET-IO-03)', () => {
      it('should clear both keys and empty both stores', () => {
        useConfigStore.getState().initializeConfig('To Be Discarded');
        useCharacterStore.setState({
          characters: [{ id: 'aria' }] as never,
          isLoaded: true,
        });
        vi.clearAllMocks();

        useConfigStore.getState().discardStoredData();

        expect(storage.clearAllData).toHaveBeenCalledTimes(1);
        expect(useConfigStore.getState().config).toBeNull();
        expect(useConfigStore.getState().isLoaded).toBe(true);
        expect(useCharacterStore.getState().characters).toEqual([]);
        expect(useCharacterStore.getState().isLoaded).toBe(true);
      });

      it('should not write a replacement over what it cleared', () => {
        useConfigStore.getState().initializeConfig('To Be Discarded');
        vi.clearAllMocks();

        useConfigStore.getState().discardStoredData();

        // Start-fresh means *nothing*, not a fresh default — the dashboard offers that next
        expect(storage.saveConfiguration).not.toHaveBeenCalled();
      });
    });
  });

  describe('Stats CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add stat', () => {
      const stat: Stat = {
        id: 'health',
        name: 'Health',
        abbreviation: 'HEA',
        description: 'Hit points',
        order: 0,
        countsTowardTotal: true,
        isResource: true,
        rounding: 'none',
        formula: 'STR * 10',
      };

      useConfigStore.getState().addStat(stat);

      const { config } = useConfigStore.getState();
      expect(config?.stats).toHaveLength(1);
      expect(config?.stats[0]).toEqual(stat);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should refuse an abbreviation another stat already holds, in any case (CR-17)', () => {
      const stat: Stat = {
        id: 'health',
        name: 'Health',
        abbreviation: 'HEA',
        description: 'Hit points',
        order: 0,
        countsTowardTotal: true,
        isResource: true,
        rounding: 'none',
      };

      useConfigStore.getState().addStat(stat);
      vi.clearAllMocks();

      // Lowercase, because `scopeFor` uppercases an abbreviation into the flat space — `hea` and
      // `HEA` are one reference no matter how they are stored
      const refusal = useConfigStore
        .getState()
        .addStat({ ...stat, id: 'hardiness', name: 'Hardiness', abbreviation: 'hea' });

      expect(refusal).toMatchObject({ field: 'abbreviation', value: 'hea' });
      expect(refusal?.message).toContain('"Health"');
      expect(useConfigStore.getState().config?.stats).toHaveLength(1);
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('should refuse a patch that moves an abbreviation onto another stat (CR-17)', () => {
      const base = {
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none' as const,
      };

      useConfigStore
        .getState()
        .addStat({ ...base, id: 'str', name: 'Strength', abbreviation: 'STR' });
      useConfigStore
        .getState()
        .addStat({ ...base, id: 'dex', name: 'Dexterity', abbreviation: 'DEX' });
      vi.clearAllMocks();

      const refusal = useConfigStore.getState().updateStat('dex', { abbreviation: 'STR' });

      expect(refusal?.field).toBe('abbreviation');
      expect(
        useConfigStore.getState().config?.stats.find((stat) => stat.id === 'dex')?.abbreviation
      ).toBe('DEX');
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('should update stat', () => {
      const stat: Stat = {
        id: 'health',
        name: 'Health',
        abbreviation: 'HEA',
        description: 'Hit points',
        order: 0,
        countsTowardTotal: true,
        isResource: true,
        rounding: 'none',
        formula: 'STR * 10',
      };

      useConfigStore.getState().addStat(stat);
      vi.clearAllMocks();

      useConfigStore.getState().updateStat('health', { formula: 'STR * 20' });

      const { config } = useConfigStore.getState();
      expect(config?.stats.find((candidate) => candidate.formula)?.formula).toBe('STR * 20');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete stat', () => {
      const stat: Stat = {
        id: 'health',
        name: 'Health',
        abbreviation: 'HEA',
        description: 'Hit points',
        order: 0,
        countsTowardTotal: true,
        isResource: true,
        rounding: 'none',
        formula: 'STR * 10',
      };

      useConfigStore.getState().addStat(stat);
      vi.clearAllMocks();

      useConfigStore.getState().deleteStat('health');

      const { config } = useConfigStore.getState();
      expect(config?.stats).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    describe('reorderStats (TICKET-STAT-02)', () => {
      const statNamed = (id: string): Stat => ({
        id,
        name: id,
        abbreviation: id.toUpperCase(),
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      });

      beforeEach(() => {
        for (const id of ['str', 'dex', 'con']) {
          useConfigStore.getState().addStat(statNamed(id));
        }
        vi.clearAllMocks();
      });

      it('should write the array and the order field from the same sequence', () => {
        useConfigStore.getState().reorderStats(['con', 'str', 'dex']);

        expect(
          useConfigStore.getState().config?.stats.map((stat) => [stat.id, stat.order])
        ).toEqual([
          ['con', 0],
          ['str', 1],
          ['dex', 2],
        ]);
        expect(storage.saveConfiguration).toHaveBeenCalled();
      });

      it('should keep a stat the caller did not name, at the end', () => {
        useConfigStore.getState().reorderStats(['con']);

        // A partial list reorders what it names rather than dropping the rest
        expect(useConfigStore.getState().config?.stats.map((stat) => stat.id)).toEqual([
          'con',
          'str',
          'dex',
        ]);
      });

      it('should ignore an id that is not a stat', () => {
        useConfigStore.getState().reorderStats(['nope', 'dex', 'str', 'con']);

        expect(useConfigStore.getState().config?.stats.map((stat) => stat.id)).toEqual([
          'dex',
          'str',
          'con',
        ]);
      });

      it('should change no value but the order', () => {
        const before = useConfigStore.getState().config?.stats.find((stat) => stat.id === 'str');

        useConfigStore.getState().reorderStats(['con', 'dex', 'str']);

        const after = useConfigStore.getState().config?.stats.find((stat) => stat.id === 'str');
        // Reordering never affects values — references are by id (Concept 01)
        expect({ ...after, order: 0 }).toEqual({ ...before, order: 0 });
      });
    });
  });

  describe('Skills CRUD (TICKET-SKL-02)', () => {
    const melee: Skill = {
      id: 'MEL',
      name: 'Melee',
      description: 'Close combat',
      statWeights: [
        { statId: 'str', weight: 0.2 },
        { statId: 'dex', weight: 0.1 },
      ],
    };

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add a skill with its weight rows', () => {
      useConfigStore.getState().addSkill(melee);

      const { config } = useConfigStore.getState();
      expect(config?.skills).toHaveLength(1);
      expect(config?.skills[0]).toEqual(melee);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update a skill by id, not by any code', () => {
      useConfigStore.getState().addSkill(melee);
      vi.clearAllMocks();

      useConfigStore.getState().updateSkill('MEL', {
        statWeights: [{ statId: 'str', weight: 0.5 }],
      });

      const { config } = useConfigStore.getState();
      expect(config?.skills[0].statWeights).toEqual([{ statId: 'str', weight: 0.5 }]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should rename a skill without disturbing its weights', () => {
      useConfigStore.getState().addSkill(melee);
      vi.clearAllMocks();

      useConfigStore.getState().updateSkill('MEL', { name: 'Brawling' });

      const { config } = useConfigStore.getState();
      expect(config?.skills[0].name).toBe('Brawling');
      expect(config?.skills[0].statWeights).toEqual(melee.statWeights);
    });

    it('should remove the category rather than store an undefined one (CR-30)', () => {
      useConfigStore.getState().addSkill({ ...melee, category: 'Combat' });

      useConfigStore.getState().updateSkill('MEL', { category: undefined });

      expect(useConfigStore.getState().config?.skills[0]).not.toHaveProperty('category');
    });

    it('should delete a skill', () => {
      useConfigStore.getState().addSkill(melee);
      vi.clearAllMocks();

      useConfigStore.getState().deleteSkill('MEL');

      const { config } = useConfigStore.getState();
      expect(config?.skills).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });
  });

  describe('Material Categories CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add material category', () => {
      const category: MaterialCategory = {
        id: 'metals',
        name: 'Metals',
        description: 'Metal materials',
      };

      useConfigStore.getState().addMaterialCategory(category);

      const { config } = useConfigStore.getState();
      expect(config?.materialCategories).toHaveLength(1);
      expect(config?.materialCategories[0]).toEqual(category);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update material category', () => {
      const category: MaterialCategory = {
        id: 'metals',
        name: 'Metals',
        description: 'Metal materials',
      };

      useConfigStore.getState().addMaterialCategory(category);
      vi.clearAllMocks();

      useConfigStore.getState().updateMaterialCategory('metals', { name: 'Alloys' });

      const { config } = useConfigStore.getState();
      expect(config?.materialCategories[0].name).toBe('Alloys');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete material category', () => {
      const category: MaterialCategory = {
        id: 'metals',
        name: 'Metals',
        description: 'Metal materials',
      };

      useConfigStore.getState().addMaterialCategory(category);
      vi.clearAllMocks();

      useConfigStore.getState().deleteMaterialCategory('metals');

      const { config } = useConfigStore.getState();
      expect(config?.materialCategories).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });
  });

  describe('Materials CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add material', () => {
      const material: Material = {
        id: 'iron',
        name: 'Iron',
        description: 'Common metal',
        categoryId: 'metals',
        levels: [],
      };

      useConfigStore.getState().addMaterial(material);

      const { config } = useConfigStore.getState();
      expect(config?.materials).toHaveLength(1);
      expect(config?.materials[0]).toEqual(material);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update material', () => {
      const material: Material = {
        id: 'iron',
        name: 'Iron',
        description: 'Common metal',
        categoryId: 'metals',
        levels: [],
      };

      useConfigStore.getState().addMaterial(material);
      vi.clearAllMocks();

      useConfigStore.getState().updateMaterial('iron', { name: 'Steel' });

      const { config } = useConfigStore.getState();
      expect(config?.materials[0].name).toBe('Steel');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete material', () => {
      const material: Material = {
        id: 'iron',
        name: 'Iron',
        description: 'Common metal',
        categoryId: 'metals',
        levels: [],
      };

      useConfigStore.getState().addMaterial(material);
      vi.clearAllMocks();

      useConfigStore.getState().deleteMaterial('iron');

      const { config } = useConfigStore.getState();
      expect(config?.materials).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });
  });

  describe('Items CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add item', () => {
      const item: Item = {
        id: 'sword',
        name: 'Sword',
        description: 'A sharp blade',
        categoryId: 'weapons',
        equipmentSlotType: 'main_hand',
        shop: 'Imperial Forge',
      };

      useConfigStore.getState().addItem(item);

      const { config } = useConfigStore.getState();
      expect(config?.items).toHaveLength(1);
      expect(config?.items[0]).toEqual(item);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update item', () => {
      const item: Item = {
        id: 'sword',
        name: 'Sword',
        description: 'A sharp blade',
      };

      useConfigStore.getState().addItem(item);
      vi.clearAllMocks();

      useConfigStore.getState().updateItem('sword', { name: 'Longsword' });

      const { config } = useConfigStore.getState();
      expect(config?.items[0].name).toBe('Longsword');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should unequip an item rather than store an undefined slot type (CR-30)', () => {
      useConfigStore.getState().addItem({
        id: 'sword',
        name: 'Sword',
        description: 'A sharp blade',
        equipmentSlotType: 'main_hand',
        shop: 'Imperial Forge',
      });

      useConfigStore.getState().updateItem('sword', {
        equipmentSlotType: undefined,
        shop: undefined,
      });

      const item = useConfigStore.getState().config?.items[0];
      expect(item).not.toHaveProperty('equipmentSlotType');
      expect(item).not.toHaveProperty('shop');
    });

    it('should delete item', () => {
      const item: Item = {
        id: 'sword',
        name: 'Sword',
        description: 'A sharp blade',
      };

      useConfigStore.getState().addItem(item);
      vi.clearAllMocks();

      useConfigStore.getState().deleteItem('sword');

      const { config } = useConfigStore.getState();
      expect(config?.items).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });
  });

  describe('Equipment Slots CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add equipment slot', () => {
      const slot: EquipmentSlot = {
        type: 'helmet',
        name: 'Helmet',
        description: 'Head protection',
      };

      useConfigStore.getState().addEquipmentSlot(slot);

      const { config } = useConfigStore.getState();
      expect(config?.equipmentSlots).toHaveLength(1);
      expect(config?.equipmentSlots[0]).toEqual(slot);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update equipment slot', () => {
      const slot: EquipmentSlot = {
        type: 'helmet',
        name: 'Helmet',
        description: 'Head protection',
      };

      useConfigStore.getState().addEquipmentSlot(slot);
      vi.clearAllMocks();

      useConfigStore.getState().updateEquipmentSlot('helmet', { name: 'Headgear' });

      const { config } = useConfigStore.getState();
      expect(config?.equipmentSlots[0].name).toBe('Headgear');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete equipment slot', () => {
      const slot: EquipmentSlot = {
        type: 'helmet',
        name: 'Helmet',
        description: 'Head protection',
      };

      useConfigStore.getState().addEquipmentSlot(slot);
      vi.clearAllMocks();

      useConfigStore.getState().deleteEquipmentSlot('helmet');

      const { config } = useConfigStore.getState();
      expect(config?.equipmentSlots).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });
  });

  describe('Equipment layout (TICKET-INV-03)', () => {
    const head: EquipmentSlot = { type: 'head', name: 'Head', description: '' };
    const feet: EquipmentSlot = { type: 'feet', name: 'Feet', description: '' };
    const horns: EquipmentSlot = { type: 'horns', name: 'Horns', description: '' };

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      for (const slot of [head, feet, horns]) {
        useConfigStore.getState().addEquipmentSlot(slot);
      }
      vi.clearAllMocks();
    });

    it('should seed a ruleset that has never been laid out', () => {
      useConfigStore.getState().seedEquipmentLayout();

      const { config } = useConfigStore.getState();
      expect(config?.equipmentLayout).toEqual({ columns: 3, rows: 4 });
      expect(config?.equipmentSlots[0].placement).toEqual({ column: 2, row: 1, glyph: 'helm' });
      expect(config?.equipmentSlots[2].placement).toBeUndefined();
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should not re-seed over an arrangement the User already made', () => {
      // The page seeds on every visit, so this is what keeps the second visit from undoing the
      // first one's edits
      useConfigStore.getState().seedEquipmentLayout();
      useConfigStore.getState().placeEquipmentSlot('head', { column: 1, row: 1, glyph: 'crown' });
      vi.clearAllMocks();

      useConfigStore.getState().seedEquipmentLayout();

      expect(useConfigStore.getState().config?.equipmentSlots[0].placement).toEqual({
        column: 1,
        row: 1,
        glyph: 'crown',
      });
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('should turn out whoever holds the cell being claimed', () => {
      useConfigStore.getState().seedEquipmentLayout();

      useConfigStore.getState().placeEquipmentSlot('horns', { column: 2, row: 1, glyph: 'helm' });

      const slots = useConfigStore.getState().config?.equipmentSlots ?? [];
      expect(slots.find((slot) => slot.type === 'head')?.placement).toBeUndefined();
      expect(slots.find((slot) => slot.type === 'horns')?.placement).toEqual({
        column: 2,
        row: 1,
        glyph: 'helm',
      });
    });

    it('should take a slot off the figure without deleting it', () => {
      useConfigStore.getState().seedEquipmentLayout();

      useConfigStore.getState().placeEquipmentSlot('head', null);

      const slots = useConfigStore.getState().config?.equipmentSlots ?? [];
      expect(slots).toHaveLength(3);
      expect(slots[0].placement).toBeUndefined();
      expect('placement' in slots[0]).toBe(false);
    });

    it('should refuse a cell that is not on the board', () => {
      useConfigStore.getState().seedEquipmentLayout();
      vi.clearAllMocks();

      useConfigStore.getState().placeEquipmentSlot('horns', { column: 9, row: 9, glyph: 'slot' });

      const slots = useConfigStore.getState().config?.equipmentSlots ?? [];
      expect(slots.find((slot) => slot.type === 'horns')?.placement).toBeUndefined();
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('should drop the placements a shrunken grid no longer has room for', () => {
      useConfigStore.getState().seedEquipmentLayout();

      useConfigStore.getState().setEquipmentLayout({ columns: 3, rows: 2 });

      const { config } = useConfigStore.getState();
      const slots = config?.equipmentSlots ?? [];
      expect(config?.equipmentLayout).toEqual({ columns: 3, rows: 2 });
      expect(slots.find((slot) => slot.type === 'head')?.placement).toBeDefined();
      expect(slots.find((slot) => slot.type === 'feet')?.placement).toBeUndefined();
    });

    it('should clamp a grid size the app cannot draw', () => {
      useConfigStore.getState().setEquipmentLayout({ columns: 99, rows: 0 });

      expect(useConfigStore.getState().config?.equipmentLayout).toEqual({ columns: 6, rows: 1 });
    });

    it('should do nothing at all without a configuration', () => {
      useConfigStore.setState({ config: null });

      useConfigStore.getState().seedEquipmentLayout();
      useConfigStore.getState().setEquipmentLayout({ columns: 2, rows: 2 });
      useConfigStore.getState().placeEquipmentSlot('head', { column: 1, row: 1, glyph: 'helm' });

      expect(useConfigStore.getState().config).toBeNull();
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });
  });

  describe('Archetypes CRUD (TICKET-ARC-01)', () => {
    const strong: Archetype = {
      id: 'strong',
      name: 'Strong',
      description: 'Built for raw physical force',
      statAffinity: { STR: 'main' },
    };

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a fresh ruleset with no archetypes key at all', () => {
      // Absent means none, like `constants` and `curves` — a fresh ruleset does not grow an empty
      // array it would then round-trip
      expect(useConfigStore.getState().config?.archetypes).toBeUndefined();
    });

    it('should add an archetype and persist it', () => {
      useConfigStore.getState().addArchetype(strong);

      const { config } = useConfigStore.getState();
      expect(config?.archetypes).toEqual([strong]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update an archetype', () => {
      useConfigStore.getState().addArchetype(strong);
      vi.clearAllMocks();

      useConfigStore.getState().updateArchetype('strong', { name: 'Mighty' });

      expect(useConfigStore.getState().config?.archetypes?.[0].name).toBe('Mighty');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete an unreferenced archetype', () => {
      useConfigStore.getState().addArchetype(strong);
      vi.clearAllMocks();

      const references = useConfigStore.getState().deleteArchetype('strong');

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.archetypes).toEqual([]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should round-trip through export and import', () => {
      useConfigStore.getState().addArchetype(strong);

      const exported = JSON.stringify(
        toStoredConfiguration(useConfigStore.getState().config as Configuration)
      );

      expect(importConfiguration(exported).archetypes).toEqual([strong]);
    });
  });

  describe('Inlays CRUD (v4 systems/10, TICKET-INL-01)', () => {
    /** Zircon's shape: nine linear rungs and a **gap** where the sheet's tenth row is blank */
    const zircon: Inlay = {
      id: 'zircon',
      name: 'Zircon',
      description: '',
      group: 'Common Gems',
      tiers: [
        { tier: 1, bonuses: [{ statId: 'DEX', modifier: 1 }] },
        { tier: 9, bonuses: [{ statId: 'DEX', modifier: 9 }] },
      ],
    };

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a fresh ruleset with no inlays key at all', () => {
      // Absent means none, like `constants`, `curves` and `archetypes` — a fresh ruleset does not
      // grow an empty array it would then round-trip
      expect(useConfigStore.getState().config?.inlays).toBeUndefined();
    });

    it('should add an inlay and persist it', () => {
      useConfigStore.getState().addInlay(zircon);

      const { config } = useConfigStore.getState();
      expect(config?.inlays).toEqual([zircon]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should drop an unstated group on the way in rather than storing an empty key', () => {
      const ungrouped: Inlay = { ...zircon, group: undefined };

      useConfigStore.getState().addInlay(ungrouped);

      expect(useConfigStore.getState().config?.inlays?.[0]).not.toHaveProperty('group');
    });

    it('should delete the group key when the heading is cleared', () => {
      useConfigStore.getState().addInlay(zircon);
      vi.clearAllMocks();

      useConfigStore.getState().updateInlay('zircon', { group: undefined });

      const stored = useConfigStore.getState().config?.inlays?.[0];
      expect(stored).not.toHaveProperty('group');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should add a tier through the store, keeping the ladder as given', () => {
      useConfigStore.getState().addInlay(zircon);
      const grown = [...zircon.tiers, { tier: 10, bonuses: [{ statId: 'DEX', modifier: 10 }] }];
      vi.clearAllMocks();

      useConfigStore.getState().updateInlay('zircon', { tiers: grown });

      const rungs = useConfigStore.getState().config?.inlays?.[0].tiers.map((tier) => tier.tier);
      expect(rungs).toEqual([1, 9, 10]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should edit a tier in place without touching the rungs beside it', () => {
      useConfigStore.getState().addInlay(zircon);
      const edited = zircon.tiers.map((tier) =>
        tier.tier === 1 ? { tier: 1, bonuses: [{ statId: 'DEX', modifier: 4 }] } : tier
      );

      useConfigStore.getState().updateInlay('zircon', { tiers: edited });

      const tiers = useConfigStore.getState().config?.inlays?.[0].tiers;
      expect(tiers?.[0].bonuses).toEqual([{ statId: 'DEX', modifier: 4 }]);
      expect(tiers?.[1]).toEqual(zircon.tiers[1]);
    });

    it('should remove a tier without renumbering the ones that remain', () => {
      // A tier number is what a socket will name (TICKET-INV-05), so shifting the rest down would
      // silently re-price every item made with this gem
      useConfigStore.getState().addInlay(zircon);
      const remaining = zircon.tiers.filter((tier) => tier.tier !== 1);

      useConfigStore.getState().updateInlay('zircon', { tiers: remaining });

      const rungs = useConfigStore.getState().config?.inlays?.[0].tiers.map((tier) => tier.tier);
      expect(rungs).toEqual([9]);
    });

    it('should delete an inlay nothing points at', () => {
      useConfigStore.getState().addInlay(zircon);
      vi.clearAllMocks();

      const references = useConfigStore.getState().deleteInlay('zircon');

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.inlays).toEqual([]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should round-trip a gapped ladder through export and import', () => {
      useConfigStore.getState().addInlay(zircon);

      const exported = JSON.stringify(
        toStoredConfiguration(useConfigStore.getState().config as Configuration)
      );

      expect(importConfiguration(exported).inlays).toEqual([zircon]);
    });
  });

  describe('Spells CRUD (v4 systems/13, TICKET-SPL-01)', () => {
    /** A plain row of the workbook: priced, ranged, with effect text and no description */
    const acidSplash: Spell = {
      id: 'acid-splash',
      name: 'Acid Splash',
      costs: [{ resourceStatId: 'stat-mana', amount: 90 }],
      rangeTime: '60f',
      effectTemplate: 'lowers the endurance of creatures hit by 3',
    };

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a fresh ruleset with no spells key at all', () => {
      // Absent means none, like `constants`, `curves` and `inlays` — a fresh ruleset does not grow
      // an empty array it would then round-trip
      expect(useConfigStore.getState().config?.spells).toBeUndefined();
    });

    it('should add a spell and persist it', () => {
      useConfigStore.getState().addSpell(acidSplash);

      const { config } = useConfigStore.getState();
      expect(config?.spells).toEqual([acidSplash]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should drop an unstated description and cost on the way in rather than storing empty keys', () => {
      const bare: Spell = { ...acidSplash, description: undefined, costs: undefined };

      useConfigStore.getState().addSpell(bare);

      const stored = useConfigStore.getState().config?.spells?.[0];
      expect(stored).not.toHaveProperty('description');
      expect(stored).not.toHaveProperty('costs');
    });

    it('should delete the cost key when the price is cleared', () => {
      // The panel says *this ruleset does not price the spell* with an explicit `undefined`, and
      // the action has to remove the key rather than leave it present and empty
      useConfigStore.getState().addSpell(acidSplash);
      vi.clearAllMocks();

      useConfigStore.getState().updateSpell('acid-splash', { costs: undefined });

      const stored = useConfigStore.getState().config?.spells?.[0];
      expect(stored).not.toHaveProperty('costs');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should keep an empty range and an empty effect exactly as given', () => {
      // Both are real states of the source workbook, and neither may be turned into a placeholder
      const unstated: Spell = { ...acidSplash, rangeTime: '', effectTemplate: '' };

      useConfigStore.getState().addSpell(unstated);

      const stored = useConfigStore.getState().config?.spells?.[0];
      expect(stored?.rangeTime).toBe('');
      expect(stored?.effectTemplate).toBe('');
    });

    it('should edit a spell in place, leaving the rest of the compendium alone', () => {
      const fireball: Spell = {
        id: 'fireball',
        name: 'Fireball',
        costs: [{ resourceStatId: 'stat-mana', amount: 150 }],
        rangeTime: '150 Feet',
        effectTemplate: 'takes 11 fire damage',
      };
      useConfigStore.getState().addSpell(acidSplash);
      useConfigStore.getState().addSpell(fireball);

      const raised = [{ resourceStatId: 'stat-mana', amount: 180 }];
      useConfigStore.getState().updateSpell('fireball', { costs: raised });

      const spells = useConfigStore.getState().config?.spells;
      expect(spells?.[0]).toEqual(acidSplash);
      expect(spells?.[1].costs).toEqual(raised);
    });

    it('should delete a spell, since nothing can point at one yet', () => {
      useConfigStore.getState().addSpell(acidSplash);
      vi.clearAllMocks();

      const references = useConfigStore.getState().deleteSpell('acid-splash');

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.spells).toEqual([]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should round-trip an unpriced spell through export and import', () => {
      // `mighty fortress`'s shape: the workbook has its mana and range columns swapped, so it has
      // no readable cost and the compendium records the gap rather than inventing a number
      const unpriced: Spell = {
        id: 'mighty-fortress',
        name: 'mighty fortress',
        rangeTime: '270',
        effectTemplate: '',
      };
      useConfigStore.getState().addSpell(unpriced);

      const exported = JSON.stringify(
        toStoredConfiguration(useConfigStore.getState().config as Configuration)
      );

      expect(importConfiguration(exported).spells).toEqual([unpriced]);
    });
  });

  describe('Passives CRUD (v4 systems/14, TICKET-PAS-01)', () => {
    /** A plain row of the sheet's tab: a name and a sentence that computes nothing */
    const charmImmunity: Passive = {
      id: 'passive-charmed',
      name: 'Charm immunity',
      effectText: 'You cannot be charmed.',
    };

    /** One of the two rows that are live formulas */
    const blindsight: Passive = {
      id: 'passive-blindsight',
      name: 'Blindsight',
      effectText: 'blindsight out to {skills.stealth.level * 10} feet',
    };

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a fresh ruleset with no passives key at all', () => {
      expect(useConfigStore.getState().config?.passives).toBeUndefined();
    });

    it('should add a passive and persist it', () => {
      useConfigStore.getState().addPassive(charmImmunity);

      expect(useConfigStore.getState().config?.passives).toEqual([charmImmunity]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should keep an empty effect exactly as given', () => {
      const unwritten: Passive = { ...charmImmunity, effectText: '' };

      useConfigStore.getState().addPassive(unwritten);

      expect(useConfigStore.getState().config?.passives?.[0].effectText).toBe('');
    });

    it('should edit a passive in place, leaving the rest of the catalog alone', () => {
      useConfigStore.getState().addPassive(charmImmunity);
      useConfigStore.getState().addPassive(blindsight);

      useConfigStore.getState().updatePassive('passive-blindsight', { name: 'Blind sight' });

      const passives = useConfigStore.getState().config?.passives;
      expect(passives?.[0]).toEqual(charmImmunity);
      expect(passives?.[1].name).toBe('Blind sight');
      expect(passives?.[1].effectText).toBe(blindsight.effectText);
    });

    it('should delete a passive nobody holds', () => {
      useConfigStore.getState().addPassive(charmImmunity);
      vi.clearAllMocks();

      const references = useConfigStore.getState().deletePassive('passive-charmed');

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.passives).toEqual([]);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should refuse to delete a passive a character holds, naming the holder', () => {
      // The guard is live from the first day here, unlike `deleteSpell` and `deleteInlay`, because
      // `Character.passiveIds` lands in the same ticket as the catalog
      useConfigStore.getState().addPassive(charmImmunity);
      useCharacterStore.setState({
        characters: [
          {
            id: 'char1',
            name: 'Quackers',
            configurationId: 'config1',
            raceIds: [],
            investedStatPoints: {},
            investedSkillPoints: {},
            currentResourceValues: {},
            experience: 0,
            passiveIds: ['passive-charmed'],
            inventory: { equippedItems: {}, composedItems: [] },
            createdAt: '2024-01-01',
            updatedAt: '2024-01-01',
          },
        ],
      });
      vi.clearAllMocks();

      const references = useConfigStore.getState().deletePassive('passive-charmed');

      expect(references.map((reference) => reference.holderName)).toEqual(['Quackers']);
      expect(useConfigStore.getState().config?.passives).toHaveLength(1);
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('should delete anyway when forced, leaving the holder an id they can revoke', () => {
      useConfigStore.getState().addPassive(charmImmunity);
      useCharacterStore.setState({
        characters: [
          {
            id: 'char1',
            name: 'Quackers',
            configurationId: 'config1',
            raceIds: [],
            investedStatPoints: {},
            investedSkillPoints: {},
            currentResourceValues: {},
            experience: 0,
            passiveIds: ['passive-charmed'],
            inventory: { equippedItems: {}, composedItems: [] },
            createdAt: '2024-01-01',
            updatedAt: '2024-01-01',
          },
        ],
      });

      const references = useConfigStore.getState().deletePassive('passive-charmed', {
        force: true,
      });

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.passives).toEqual([]);
    });

    it('should round-trip a templated passive through export and import', () => {
      useConfigStore.getState().addPassive(blindsight);

      const exported = JSON.stringify(
        toStoredConfiguration(useConfigStore.getState().config as Configuration)
      );

      expect(importConfiguration(exported).passives).toEqual([blindsight]);
    });
  });

  describe('Races CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add race', () => {
      const race: Race = {
        id: 'human',
        name: 'Human',
        description: 'Versatile race',
        statValues: { STR: 1 },
      };

      useConfigStore.getState().addRace(race);

      const { config } = useConfigStore.getState();
      expect(config?.races).toHaveLength(1);
      expect(config?.races[0]).toEqual(race);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update race', () => {
      const race: Race = {
        id: 'human',
        name: 'Human',
        description: 'Versatile race',
        statValues: {},
      };

      useConfigStore.getState().addRace(race);
      vi.clearAllMocks();

      useConfigStore.getState().updateRace('human', { name: 'Humans' });

      const { config } = useConfigStore.getState();
      expect(config?.races[0].name).toBe('Humans');
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete race', () => {
      const race: Race = {
        id: 'human',
        name: 'Human',
        description: 'Versatile race',
        statValues: {},
      };

      useConfigStore.getState().addRace(race);
      vi.clearAllMocks();

      useConfigStore.getState().deleteRace('human');

      const { config } = useConfigStore.getState();
      expect(config?.races).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    describe('creature identity (TICKET-RACE-03)', () => {
      const withIdentity = (overrides: Partial<Race> = {}): Race => ({
        id: 'human',
        name: 'Human',
        description: '',
        statValues: {},
        ...overrides,
      });

      it('should drop an identity field that arrives empty rather than storing it undefined', () => {
        // The editor spells "says nothing" as an explicit `undefined`, which is how `updateRace` is
        // told to clear one — on the way *in* there is nothing to clear, so the key is not stored
        useConfigStore
          .getState()
          .addRace(withIdentity({ type: undefined, size: 'medium', challengeRate: undefined }));

        const stored = useConfigStore.getState().config?.races[0];
        expect('type' in (stored ?? {})).toBe(false);
        expect('challengeRate' in (stored ?? {})).toBe(false);
        expect(stored?.size).toBe('medium');
      });

      it('should clear an identity field on update rather than leaving it present and empty', () => {
        useConfigStore.getState().addRace(withIdentity({ type: 'humaniod' }));
        vi.clearAllMocks();

        useConfigStore.getState().updateRace('human', { type: undefined });

        expect('type' in (useConfigStore.getState().config?.races[0] ?? {})).toBe(false);
        expect(storage.saveConfiguration).toHaveBeenCalled();
      });
    });

    describe('the creature vocabularies (TICKET-RACE-05)', () => {
      /** A term as the editor mints one — an unstated description arrives explicitly `undefined` */
      const term = (id: string, name: string, description?: string): CreatureTerm => ({
        id,
        name,
        description,
      });

      const typesIn = () => useConfigStore.getState().config?.creatureTypes;
      const sizesIn = () => useConfigStore.getState().config?.creatureSizes;

      /** A race holding one identity field, so each case says only what it is about */
      const raceHolding = (field: CreatureTermField, termId: string): Race => ({
        id: 'human',
        name: 'Human',
        description: '',
        statValues: {},
        [field]: termId,
      });

      /** Seed a vocabulary in one line, since three cases want three rows before they start */
      const seedSizes = (...rows: CreatureTerm[]) => {
        for (const row of rows) {
          useConfigStore.getState().addCreatureTerm(CREATURE_LIST.SIZES, row);
        }
      };

      it('should store a term on the list it was added to, and only that list', () => {
        const humaniod = term('t-1', 'humaniod');
        const medium = term('s-1', 'medium');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, humaniod);
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.SIZES, medium);

        const types = typesIn();
        const sizes = sizesIn();

        expect(types).toEqual([{ id: 't-1', name: 'humaniod' }]);
        expect(sizes).toEqual([{ id: 's-1', name: 'medium' }]);
        expect(storage.saveConfiguration).toHaveBeenCalled();
      });

      it('should drop a description that arrives empty rather than storing it undefined', () => {
        const humaniod = term('t-1', 'humaniod');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, humaniod);

        const stored = typesIn()?.[0] ?? {};

        expect('description' in stored).toBe(false);
      });

      it('should clear a description on update rather than leaving it present and empty', () => {
        const described = term('t-1', 'humaniod', 'People-shaped');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, described);

        useConfigStore
          .getState()
          .updateCreatureTerm(CREATURE_LIST.TYPES, 't-1', { description: undefined });

        const stored = typesIn()?.[0] ?? {};

        expect('description' in stored).toBe(false);
      });

      it('should relabel every race holding a term on rename, with no other write', () => {
        // The rename-safety property TICKET-REF-01 exists for, and the whole reason these rows have
        // ids: a race points at the **id**, so correcting the workbook's `humaniod` costs one write
        // to one term and nothing at all to the races
        const humaniod = term('t-1', 'humaniod');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, humaniod);
        const race = raceHolding('type', 't-1');
        useConfigStore.getState().addRace(race);
        const before = useConfigStore.getState().config?.races;

        useConfigStore.getState().updateCreatureTerm(CREATURE_LIST.TYPES, 't-1', {
          name: 'humanoid',
        });

        const after = useConfigStore.getState().config?.races;
        expect(after).toEqual(before);
        expect(after?.[0].type).toBe('t-1');
        // …and the *displayed* word follows, because it is read off the vocabulary at render time
        const vocabulary = typesIn() ?? [];
        const shown = creatureTermName(vocabulary, 't-1');
        expect(shown).toBe('humanoid');
      });

      it('should refuse deleting a term a race holds, naming the race', () => {
        const humaniod = term('t-1', 'humaniod');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, humaniod);
        const race = raceHolding('type', 't-1');
        useConfigStore.getState().addRace(race);

        const blocked = useConfigStore.getState().deleteCreatureTerm(CREATURE_LIST.TYPES, 't-1');
        const standing = typesIn();

        expect(blocked).toEqual([
          { holderKind: 'Race', holderName: 'Human', field: 'type', holderId: 'human' },
        ]);
        expect(standing).toHaveLength(1);
      });

      it('should not let a race’s size block a creature type’s delete', () => {
        // Two kinds rather than one, because the fields that point at them are two: a size holder
        // has nothing to say about a type's delete
        const humaniod = term('t-1', 'humaniod');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, humaniod);
        const race = raceHolding('size', 't-1');
        useConfigStore.getState().addRace(race);

        const blocked = useConfigStore.getState().deleteCreatureTerm(CREATURE_LIST.TYPES, 't-1');

        expect(blocked).toEqual([]);
      });

      it('should delete a term nothing holds, and spell the emptied list as absence', () => {
        const medium = term('s-1', 'medium');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.SIZES, medium);

        const blocked = useConfigStore.getState().deleteCreatureTerm(CREATURE_LIST.SIZES, 's-1');
        const stored = useConfigStore.getState().config ?? {};

        expect(blocked).toEqual([]);
        expect('creatureSizes' in stored).toBe(false);
      });

      it('should reorder a vocabulary and persist the new order', () => {
        // Array order *is* display order, and the race form's pickers read it — so a reorder is a
        // write like any other rather than a view preference
        const tiny = term('s-1', 'tiny');
        const small = term('s-2', 'small');
        const huge = term('s-3', 'huge');
        seedSizes(tiny, small, huge);
        vi.clearAllMocks();

        useConfigStore.getState().reorderCreatureTerms(CREATURE_LIST.SIZES, ['s-3', 's-1', 's-2']);

        const names = sizesIn()?.map((row) => row.name);
        expect(names).toEqual(['huge', 'tiny', 'small']);
        expect(storage.saveConfiguration).toHaveBeenCalled();
      });

      it('should leave an unnamed term where it was, at the end', () => {
        // `reorderStats`' contract: a partial list reorders what it names rather than dropping the
        // rest, so nothing can disappear from a vocabulary by being left out of a drag
        const tiny = term('s-1', 'tiny');
        const small = term('s-2', 'small');
        const huge = term('s-3', 'huge');
        seedSizes(tiny, small, huge);

        useConfigStore.getState().reorderCreatureTerms(CREATURE_LIST.SIZES, ['s-3']);

        const names = sizesIn()?.map((row) => row.name);
        expect(names).toEqual(['huge', 'tiny', 'small']);
      });

      it('should read an absent vocabulary as none rather than crashing', () => {
        // Absent means none and stays absent — a ruleset that never named a vocabulary
        const before = useConfigStore.getState().config ?? {};
        expect('creatureTypes' in before).toBe(false);

        useConfigStore.getState().reorderCreatureTerms(CREATURE_LIST.TYPES, ['t-1']);
        const blocked = useConfigStore.getState().deleteCreatureTerm(CREATURE_LIST.TYPES, 't-1');
        const after = useConfigStore.getState().config ?? {};

        expect(blocked).toEqual([]);
        expect('creatureTypes' in after).toBe(false);
      });

      it('should do nothing without a configuration', () => {
        useConfigStore.setState({ config: null });
        vi.clearAllMocks();

        const humaniod = term('t-1', 'humaniod');
        useConfigStore.getState().addCreatureTerm(CREATURE_LIST.TYPES, humaniod);

        expect(useConfigStore.getState().config).toBeNull();
        expect(storage.saveConfiguration).not.toHaveBeenCalled();
      });
    });
  });

  describe('Currency Tiers CRUD', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should add currency tier', () => {
      const tier: CurrencyTier = {
        id: 'copper',
        name: 'Copper',
        order: 0,
        conversionToNext: 10,
      };

      useConfigStore.getState().addCurrencyTier(tier);

      const { config } = useConfigStore.getState();
      expect(config?.currencyTiers).toHaveLength(1);
      expect(config?.currencyTiers[0]).toEqual(tier);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should update currency tier', () => {
      const tier: CurrencyTier = {
        id: 'copper',
        name: 'Copper',
        order: 0,
        conversionToNext: 10,
      };

      useConfigStore.getState().addCurrencyTier(tier);
      vi.clearAllMocks();

      useConfigStore.getState().updateCurrencyTier('copper', { conversionToNext: 100 });

      const { config } = useConfigStore.getState();
      expect(config?.currencyTiers[0].conversionToNext).toBe(100);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('should delete currency tier', () => {
      const tier: CurrencyTier = {
        id: 'copper',
        name: 'Copper',
        order: 0,
        conversionToNext: 10,
      };

      useConfigStore.getState().addCurrencyTier(tier);
      vi.clearAllMocks();

      useConfigStore.getState().deleteCurrencyTier('copper');

      const { config } = useConfigStore.getState();
      expect(config?.currencyTiers).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });
  });

  describe('Focus stat (retired by TICKET-ARC-03)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a ruleset with no focus-stat field at all', () => {
      const { config } = useConfigStore.getState();

      expect(config && 'focusStatBonusLevel' in config).toBe(false);
    });
  });

  describe('Stat point budget (retired by TICKET-RES-02)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a ruleset with no budget field at all — the pool is derived now', () => {
      const { config } = useConfigStore.getState();

      expect(config && 'mainSkillPointBudget' in config).toBe(false);
    });

    it('should seed the points_per_level constant the derived budget reads', () => {
      const seeded = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.name === 'points_per_level');

      expect(seeded?.value).toBe(3);
    });
  });

  describe('Auto-save', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should update timestamp on every change', () => {
      const initialConfig = useConfigStore.getState().config;
      const initialTimestamp = initialConfig?.updatedAt;

      // Wait a bit to ensure timestamp changes
      setTimeout(() => {
        useConfigStore.getState().renameConfig('Renamed');

        const updatedConfig = useConfigStore.getState().config;
        expect(updatedConfig?.updatedAt).not.toBe(initialTimestamp);
      }, 10);
    });

    it('should call saveConfiguration on every CRUD operation', () => {
      const stat: Stat = {
        id: 'str',
        name: 'Strength',
        abbreviation: 'STR',
        description: 'Physical power',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      };

      useConfigStore.getState().addStat(stat);
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(1);

      useConfigStore.getState().updateStat('str', { name: 'Might' });
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(2);

      useConfigStore.getState().deleteStat('str');
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(3);
    });
  });
  describe('Rename safety (TICKET-REF-01)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useConfigStore.getState().addStat({
        id: 'id-str',
        name: 'Strength',
        abbreviation: 'STR',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      });
      useConfigStore.getState().addStat({
        id: 'id-hp',
        name: 'Health',
        abbreviation: 'HEA',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: 'STR * 10',
      });
      useConfigStore.getState().addSkill({
        id: 'id-stl',
        name: 'Stealth',
        description: '',
        statWeights: [{ statId: 'id-str', weight: 0.5 }],
      });
      // A roll's input is the second persisted formula field since TICKET-ROLL-06 replaced the
      // combat skill's `bonusFormula` — so the rename cases below still cover two of them
      useConfigStore.getState().addDiceLadder({
        id: 'id-ladder',
        name: 'Standard',
        description: '',
        dieSizes: [20, 12, 6],
        showZeroTerms: true,
        remainder: 'flat',
      });
      useConfigStore.getState().addRollDefinition({
        id: 'id-mel',
        name: 'Melee',
        description: '',
        input: 'STR / 2',
        ladderId: 'id-ladder',
        order: 0,
      });
      useConfigStore.getState().addRace({
        id: 'race1',
        name: 'Dwarf',
        description: '',
        statValues: { 'id-str': 2 },
      });
      vi.clearAllMocks();
    });

    it('rewrites every formula naming a stat whose abbreviation changes', () => {
      useConfigStore.getState().updateStat('id-str', { abbreviation: 'STG', name: 'Might' });

      const { config } = useConfigStore.getState();
      expect(config?.stats.find((candidate) => candidate.formula)?.formula).toBe('STG * 10');
      expect(config?.rollDefinitions?.find((roll) => roll.id === 'id-mel')?.input).toBe('STG / 2');
      // …and needs to rewrite nothing at all in a race's stat block, which is keyed by stat id
      // and so was never spelled in the first place (TICKET-RACE-01) — nor in a skill's weight
      // rows, which are keyed the same way (TICKET-SKL-02)
      expect(config?.races[0].statValues).toEqual({ 'id-str': 2 });
      expect(config?.skills[0].statWeights).toEqual([{ statId: 'id-str', weight: 0.5 }]);
      expect(config?.stats[0].id).toBe('id-str');
    });

    it('rewrites a formula naming a skill whose name changes (TICKET-SKL-02)', () => {
      useConfigStore.getState().updateStat('id-hp', { formula: 'skills.stealth.bonus * 2' });
      useConfigStore.getState().updateSkill('id-stl', { name: 'Sneaking' });

      expect(
        useConfigStore.getState().config?.stats.find((candidate) => candidate.formula)?.formula
      ).toBe('skills.sneaking.bonus * 2');
    });

    it('re-slugs a stat named in another formula when the stat is renamed', () => {
      useConfigStore.getState().updateRollDefinition('id-mel', { input: 'stats.health / 4' });
      useConfigStore.getState().updateStat('id-hp', { name: 'Vitality' });

      expect(
        useConfigStore.getState().config?.rollDefinitions?.find((roll) => roll.id === 'id-mel')
          ?.input
      ).toBe('stats.vitality / 4');
    });

    it('leaves an edit that renames nothing untouched', () => {
      const before = useConfigStore.getState().config;

      useConfigStore.getState().updateStat('id-str', { description: 'Raw power' });

      const after = useConfigStore.getState().config;
      // Nothing was re-spelled, so every formula in the ruleset comes back byte-identical
      expect(after?.stats.map((stat) => stat.formula)).toEqual(
        before?.stats.map((stat) => stat.formula)
      );
      expect(after?.rollDefinitions).toEqual(before?.rollDefinitions);
      expect(after?.skills).toEqual(before?.skills);
    });
  });
  describe('Guarded deletes (TICKET-REF-02)', () => {
    beforeEach(() => {
      useConfigStore.setState({
        config: {
          id: 'config1',
          name: 'Test',
          version: '1.0',
          schemaVersion: 11,
          stats: [
            {
              id: 'id-str',
              name: 'Strength',
              abbreviation: 'STR',
              description: '',
              order: 0,
              countsTowardTotal: true,
              isResource: false,
              rounding: 'none',
            },
            {
              id: 'id-hp',
              name: 'Health',
              abbreviation: 'HEA',
              description: '',
              order: 0,
              countsTowardTotal: true,
              isResource: false,
              rounding: 'none',
              formula: 'STR * 10',
            },
          ],
          skills: [],
          materials: [],
          materialCategories: [],
          items: [],
          equipmentSlots: [],
          races: [{ id: 'dwarf', name: 'Dwarf', description: '', statValues: {} }],
          currencyTiers: [],
          createdAt: '2024-01-01',
          updatedAt: '2024-01-01',
        },
        isLoaded: true,
      });
      useCharacterStore.setState({ characters: [], isLoaded: true });
      vi.clearAllMocks();
    });

    it('refuses a delete while something points at the entity, and says what', () => {
      const references = useConfigStore.getState().deleteStat('id-str');

      expect(references.map((reference) => reference.holderName)).toEqual(['Health']);
      expect(useConfigStore.getState().config?.stats).toHaveLength(2);
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('counts a character as a reference', () => {
      useCharacterStore.setState({
        characters: [
          {
            id: 'char1',
            name: 'Aria',
            configurationId: 'config1',
            raceIds: ['dwarf'],
            investedStatPoints: {},
            investedSkillPoints: {},
            currentResourceValues: {},
            experience: 0,
            inventory: { equippedItems: {}, composedItems: [] },
            createdAt: '2024-01-01',
            updatedAt: '2024-01-01',
          },
        ],
        isLoaded: true,
      });

      const references = useConfigStore.getState().deleteRace('dwarf');

      expect(references.map((reference) => reference.holderKind)).toEqual(['Character']);
      expect(useConfigStore.getState().config?.races).toHaveLength(1);
    });

    it('deletes an unreferenced entity cleanly and returns nothing', () => {
      const references = useConfigStore.getState().deleteRace('dwarf');

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.races).toHaveLength(0);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('force deletes anyway, leaving the dependent formula as written', () => {
      const references = useConfigStore.getState().deleteStat('id-str', { force: true });

      expect(references).toEqual([]);
      expect(useConfigStore.getState().config?.stats).toHaveLength(1);
      // The formula keeps its spelling, so the sheet can name what went missing
      expect(
        useConfigStore.getState().config?.stats.find((candidate) => candidate.formula)?.formula
      ).toBe('STR * 10');
    });
  });
  describe('Constants (TICKET-CST-01)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useCharacterStore.setState({ characters: [], isLoaded: true });
      vi.clearAllMocks();
    });

    it('seeds a fresh configuration with the concept-page constants, each described', () => {
      // `race_count` joined the seeded set at TICKET-CORE-01: it had been read by `races.ts` for a
      // whole milestone with a fallback and no entry here, which is the drift the core-dial
      // registry ends. The core dials come first, then the constants a User's own formula reads.
      const constants = useConfigStore.getState().config?.constants ?? [];
      const names = constants.map((constant) => constant.name).sort();
      const values = constants.map((constant) => constant.value);
      const described = constants.every((constant) => constant.description.length > 0);
      const identified = constants.every((constant) => Boolean(constant.id));

      expect(names).toEqual([
        'apt_value',
        'bonus_divider',
        'points_per_level',
        'race_blend_divisor',
        'race_count',
      ]);
      expect(values).toEqual([5, 3, 2, 2, 30]);
      expect(described).toBe(true);
      expect(identified).toBe(true);
    });

    it('adds, updates and deletes through the store, persisting each time', () => {
      useConfigStore.getState().addConstant({
        id: 'id-new',
        name: 'crit_multiplier',
        displayName: 'Crit multiplier',
        description: 'Damage multiplier on a critical hit',
        value: 2,
      });
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(1);

      useConfigStore.getState().updateConstant('id-new', { value: 3 });
      const added = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.id === 'id-new');
      expect(added?.value).toBe(3);

      expect(useConfigStore.getState().deleteConstant('id-new')).toEqual([]);
      expect(useConfigStore.getState().config?.constants?.some((c) => c.id === 'id-new')).toBe(
        false
      );
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(3);
    });

    it('refuses to delete a constant a formula names, and says which', () => {
      // `apt_value` rather than one of the core dials, deliberately: those are refused by the
      // stricter guard before the walker runs (TICKET-CORE-02), so a dial here would pass this test
      // while proving nothing about references
      useConfigStore.getState().addStat({
        id: 'id-hp',
        name: 'Health',
        abbreviation: 'HEA',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: '10 / const.apt_value',
      });
      const apt = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.name === 'apt_value');

      const outcome = useConfigStore.getState().deleteConstant(apt?.id as string);
      const references = referencesIn(outcome);

      const holders = references.map((reference) => reference.holderName);
      expect(holders).toEqual(['Health']);
      expect(useConfigStore.getState().config?.constants?.some((c) => c.id === apt?.id)).toBe(true);
    });

    it('refuses a name another constant already holds, writing nothing (CR-17)', () => {
      const before = useConfigStore.getState().config?.constants?.length;

      const refusal = useConfigStore.getState().addConstant({
        id: 'id-clash',
        name: 'bonus_divider',
        displayName: 'Another divider',
        description: '',
        value: 7,
      });

      expect(refusal).toMatchObject({ field: 'name', value: 'bonus_divider' });
      expect(useConfigStore.getState().config?.constants?.length).toBe(before);
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('refuses a rename onto another constant, writing nothing (CR-17)', () => {
      const apt = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.name === 'apt_value');

      const refusal = useConfigStore
        .getState()
        .updateConstant(apt?.id as string, { name: 'bonus_divider' });

      // The **collision** refusal, not the core-dial one: the name is taken, which is checked first
      // because it is the truer statement about what the User just did
      expect(refusal).toMatchObject({ field: 'name', value: 'bonus_divider' });
      expect(useConfigStore.getState().config?.constants?.find((c) => c.id === apt?.id)?.name).toBe(
        'apt_value'
      );
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('re-spells every formula naming a constant when its identifier is renamed', () => {
      useConfigStore.getState().addStat({
        id: 'id-hp',
        name: 'Health',
        abbreviation: 'HEA',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: '10 / const.apt_value',
      });
      const apt = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.name === 'apt_value');

      useConfigStore.getState().updateConstant(apt?.id as string, { name: 'apt_scale' });

      expect(
        useConfigStore.getState().config?.stats.find((candidate) => candidate.formula)?.formula
      ).toBe('10 / const.apt_scale');
    });
  });

  describe('Core dials cannot be deleted or renamed (TICKET-CORE-02)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useCharacterStore.setState({ characters: [], isLoaded: true });
      vi.clearAllMocks();
    });

    /** The stored constant a registered dial's name belongs to */
    function dial(name: string) {
      const constants = useConfigStore.getState().config?.constants ?? [];
      return constants.find((constant) => constant.name === name);
    }

    /** The stored curve a registered dial's name belongs to */
    function dialCurve(name: string) {
      const curves = useConfigStore.getState().config?.curves ?? [];
      return curves.find((candidate) => candidate.name === name);
    }

    it.each(['bonus_divider', 'points_per_level', 'race_blend_divisor', 'race_count'])(
      'refuses to delete the %s constant, with no reference list and no override',
      (name) => {
        const stated = dial(name);

        const outcome = useConfigStore.getState().deleteConstant(stated?.id as string);
        const refusal = protectionIn(outcome);

        expect(refusal.dial).toBe(name);
        expect(refusal.loss).toBe(CORE_DIAL_LOSS.DELETED);
        expect(refusal.message).toContain(name);
        const survivor = dial(name);
        expect(survivor).toBeDefined();
        expect(storage.saveConfiguration).not.toHaveBeenCalled();
      }
    );

    it.each(['focus_chosen', 'focus_other'])(
      'lets a stated %s be taken away again, because unset is where it started',
      (name) => {
        // TICKET-SKL-06 reversed what CORE-02 landed here. The two exempt dials (v4.2 D4) are read
        // through `optionalConstant`, so absent is a reading rather than a gap — a ruleset that
        // once stated a focus weight has to be able to turn focus off again.
        //
        // Arranged by writing the state rather than through `addConstant`, which refuses a core
        // dial's name: a focus dial reaches a ruleset by import or by the field SKL-06 gives it,
        // never by somebody typing the name into the Add dialog
        const stated = {
          id: `id-${name}`,
          name,
          displayName: name,
          description: 'A focus weight this ruleset states.',
          value: 1.5,
        };
        const before = useConfigStore.getState().config as Configuration;
        const constants = [...(before.constants ?? []), stated];
        useConfigStore.setState({ config: { ...before, constants } });

        const outcome = useConfigStore.getState().deleteConstant(stated.id);

        expect(outcome).toEqual([]);
        const gone = dial(name);
        expect(gone).toBeUndefined();
      }
    );

    it.each(['focus_chosen', 'focus_other'])(
      'still refuses to rename %s, which is not the same as clearing it',
      (name) => {
        const stated = {
          id: `id-${name}`,
          name,
          displayName: name,
          description: 'A focus weight this ruleset states.',
          value: 1.5,
        };
        const before = useConfigStore.getState().config as Configuration;
        const constants = [...(before.constants ?? []), stated];
        useConfigStore.setState({ config: { ...before, constants } });

        const refusal = useConfigStore
          .getState()
          .updateConstant(stated.id, { name: `${name}_renamed` });

        expect(refusal).toMatchObject({ dial: name, loss: CORE_DIAL_LOSS.RENAMED });
        const survivor = dial(name);
        expect(survivor?.id).toBe(stated.id);
      }
    );

    it.each(['point_buy', 'xp_thresholds'])('refuses to delete the %s curve', (name) => {
      const stated = dialCurve(name);

      const outcome = useConfigStore.getState().deleteCurve(stated?.id as string);
      const refusal = protectionIn(outcome);

      expect(refusal.dial).toBe(name);
      expect(refusal.loss).toBe(CORE_DIAL_LOSS.DELETED);
      const survivor = dialCurve(name);
      expect(survivor).toBeDefined();
    });

    it.each(['bonus_divider', 'points_per_level', 'race_blend_divisor', 'race_count'])(
      'refuses to rename the %s constant, rather than following it into the calculator',
      (name) => {
        const stated = dial(name);

        const refusal = useConfigStore
          .getState()
          .updateConstant(stated?.id as string, { name: `${name}_renamed` });

        expect(refusal).toMatchObject({ dial: name, loss: CORE_DIAL_LOSS.RENAMED });
        const survivor = dial(name);
        expect(survivor?.id).toBe(stated?.id);
        expect(storage.saveConfiguration).not.toHaveBeenCalled();
      }
    );

    it.each(['point_buy', 'xp_thresholds'])('refuses to rename the %s curve', (name) => {
      const stated = dialCurve(name);

      const refusal = useConfigStore
        .getState()
        .updateCurve(stated?.id as string, { name: `${name}_renamed` });

      expect(refusal).toMatchObject({ dial: name, loss: CORE_DIAL_LOSS.RENAMED });
      const survivor = dialCurve(name);
      expect(survivor?.id).toBe(stated?.id);
    });

    it.each(['main', 'sub', 'non'])(
      'refuses to delete point_buy’s %s column, which an archetype routes through',
      (columnName) => {
        const pointBuy = dialCurve('point_buy');
        const column = pointBuy?.columns.find((candidate) => candidate.name === columnName);

        const outcome = useConfigStore
          .getState()
          .deleteCurveColumn(pointBuy?.id as string, column?.id as string);
        const refusal = protectionIn(outcome);

        expect(refusal.dial).toBe('point_buy');
        expect(refusal.loss).toBe(CORE_DIAL_LOSS.COLUMN_DELETED);
        expect(refusal.message).toContain(columnName);

        const kept = dialCurve('point_buy')?.columns.map((candidate) => candidate.name);
        expect(kept).toContain(columnName);
      }
    );

    it('lets a further point_buy column be added and then deleted again', () => {
      const pointBuy = dialCurve('point_buy');
      const added = { id: 'id-extra', name: 'heroic' };
      useConfigStore.getState().addCurveColumn(pointBuy?.id as string, added);

      const outcome = useConfigStore.getState().deleteCurveColumn(pointBuy?.id as string, added.id);

      expect(outcome).toEqual([]);
      const kept = dialCurve('point_buy')?.columns.map((candidate) => candidate.name);
      expect(kept).toEqual(['non', 'sub', 'main']);
    });

    it('leaves a core dial’s value, description and generator fully editable', () => {
      // The entry is protected, not the number — retuning is the whole reason the dials exist
      const perLevel = dial('points_per_level');
      const pointBuy = dialCurve('point_buy');
      const columns = (pointBuy?.columns ?? []).map((column) =>
        column.name === 'main' ? { ...column, generator: '1.5 * (key + 1)' } : column
      );

      const valueRefusal = useConfigStore
        .getState()
        .updateConstant(perLevel?.id as string, { value: 7, description: 'Retuned.' });
      const curveRefusal = useConfigStore.getState().updateCurve(pointBuy?.id as string, {
        columns,
      });

      expect(valueRefusal).toBeNull();
      expect(curveRefusal).toBeNull();
      const retuned = dial('points_per_level');
      expect(retuned?.value).toBe(7);
      expect(retuned?.description).toBe('Retuned.');
      const regenerated = dialCurve('point_buy');
      const main = regenerated?.columns.find((column) => column.name === 'main');
      expect(main?.generator).toBe('1.5 * (key + 1)');
    });

    it('refuses a forced delete too, because there is nothing for an override to weigh', () => {
      const stated = dial('bonus_divider');

      const outcome = useConfigStore
        .getState()
        .deleteConstant(stated?.id as string, { force: true });
      const refusal = protectionIn(outcome);

      expect(refusal.dial).toBe('bonus_divider');
      const survivor = dial('bonus_divider');
      expect(survivor).toBeDefined();
    });

    it.each(['focus_chosen', 'focus_other'])(
      'refuses to add a constant claiming the %s dial’s name, rather than filtering it out of sight',
      (name) => {
        // The one core-dial write a collision check cannot catch: D4 keeps these two unseeded and
        // unbackfilled, so nothing is already holding the name. Without this the write would
        // succeed and the row would never appear, because the panel filters the core set out of its
        // list (v4.2 D3) — a save that produces nothing
        const claimed = {
          id: 'id-claim',
          name,
          displayName: 'Mine',
          description: 'Typed into the Add dialog.',
          value: 1.5,
        };

        const refusal = useConfigStore.getState().addConstant(claimed);

        expect(refusal?.field).toBe('name');
        expect(refusal?.message).toContain(name);
        const added = dial(name);
        expect(added).toBeUndefined();
      }
    );

    it('refuses to add a curve claiming a core dial’s name', () => {
      // Arranged against a ruleset holding no curves at all, so the collision check has nothing to
      // say and the refusal can only be the core-dial one. A real ruleset always states both curves
      // — this is the check answering for the right reason rather than by accident
      const before = useConfigStore.getState().config as Configuration;
      const seeded = dialCurve('point_buy') as Curve;
      useConfigStore.setState({ config: { ...before, curves: [] } });
      const claimed = { ...seeded, id: 'id-claim', displayName: 'Mine' };

      const refusal = useConfigStore.getState().addCurve(claimed);

      expect(refusal?.field).toBe('name');
      expect(refusal?.message).toContain('point_buy');
      const added = dialCurve('point_buy');
      expect(added).toBeUndefined();
    });
  });

  describe('setCoreDialValue (TICKET-SKL-06)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useCharacterStore.setState({ characters: [], isLoaded: true });
      vi.clearAllMocks();
    });

    /** The stored constant a registered dial's name belongs to */
    function dial(name: string) {
      const constants = useConfigStore.getState().config?.constants ?? [];
      return constants.find((constant) => constant.name === name);
    }

    /** What the engine's own reader makes of a focus dial as the ruleset now stands */
    function asRead(name: string, accepts: (value: number) => boolean) {
      const constants = useConfigStore.getState().config?.constants ?? [];
      return optionalConstant(constants, name, accepts);
    }

    it('states a dial the ruleset has never stated, in the registry’s words', () => {
      // The path `addConstant` cannot serve: it refuses a core dial's name outright, so a focus
      // dial reaches a fresh ruleset through this action or not at all
      const before = dial(FOCUS_CHOSEN.name);
      expect(before).toBeUndefined();

      const refusal = useConfigStore.getState().setCoreDialValue(FOCUS_CHOSEN, 1.5);

      expect(refusal).toBeNull();
      const stated = dial(FOCUS_CHOSEN.name);
      expect(stated?.value).toBe(1.5);
      expect(stated?.displayName).toBe(FOCUS_CHOSEN.displayName);
      expect(stated?.description).toBe(FOCUS_CHOSEN.description);
      expect(storage.saveConfiguration).toHaveBeenCalled();
    });

    it('patches the dial a ruleset already states rather than adding a second entry', () => {
      const seeded = dial(BONUS_DIVIDER.name);

      const refusal = useConfigStore.getState().setCoreDialValue(BONUS_DIVIDER, 8);

      expect(refusal).toBeNull();
      const retuned = dial(BONUS_DIVIDER.name);
      expect(retuned?.value).toBe(8);
      expect(retuned?.id).toBe(seeded?.id);
      const constants = useConfigStore.getState().config?.constants ?? [];
      const named = constants.filter((constant) => constant.name === BONUS_DIVIDER.name);
      expect(named).toHaveLength(1);
    });

    it('un-states an optional dial, so its reader is back to reading nothing', () => {
      useConfigStore.getState().setCoreDialValue(FOCUS_OTHER, 0.3);

      const refusal = useConfigStore.getState().setCoreDialValue(FOCUS_OTHER, null);

      expect(refusal).toBeNull();
      const gone = dial(FOCUS_OTHER.name);
      expect(gone).toBeUndefined();
      // The distinction the whole ticket turns on: `undefined`, not `0`
      const read = asRead(FOCUS_OTHER.name, FOCUS_OTHER.accepts);
      expect(read).toBeUndefined();
    });

    it('refuses to un-state a seeded dial, whose reader has no way to tell it happened', () => {
      const refusal = useConfigStore.getState().setCoreDialValue(BONUS_DIVIDER, null);

      expect(refusal).toMatchObject({
        dial: BONUS_DIVIDER.name,
        loss: CORE_DIAL_LOSS.DELETED,
      });
      const survivor = dial(BONUS_DIVIDER.name);
      expect(survivor?.value).toBe(BONUS_DIVIDER.seed);
    });

    it('writes nothing at all when a dial nothing states is cleared', () => {
      // A no-op that persisted would stamp `updatedAt` and push a PUT for a ruleset that did not
      // change — which is what an empty focus box does on every render that reaches the store
      const refusal = useConfigStore.getState().setCoreDialValue(FOCUS_CHOSEN, null);

      expect(refusal).toBeNull();
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });
  });

  describe('Curves (TICKET-CRV-01)', () => {
    /**
     * The fixture is named `xp_table`, not `xp_thresholds`: TICKET-CRV-03 seeds a curve by that
     * name, and two curves sharing one identifier is exactly the ambiguity `references.ts`
     * refuses to resolve.
     */
    const curve: Curve = {
      id: 'id-xp',
      name: 'xp_table',
      displayName: 'XP table',
      description: 'Cumulative XP required per level',
      keyName: 'level',
      columns: [{ id: 'col-xp', name: 'xp_required' }],
      rows: [
        { key: 1, values: [0] },
        { key: 2, values: [300] },
      ],
      interpolation: 'step',
      outOfRange: 'extrapolate',
      lookupDirection: 'reverse',
    };

    /** The fixture curve as the store currently holds it */
    const stored = () =>
      useConfigStore.getState().config?.curves?.find((candidate) => candidate.id === 'id-xp');

    /** How many curves a fresh ruleset arrives with (TICKET-CRV-03) */
    const SEEDED = 2;

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useCharacterStore.setState({ characters: [], isLoaded: true });
      vi.clearAllMocks();
    });

    it('adds, updates and deletes through the store, persisting each time', () => {
      useConfigStore.getState().addCurve(curve);
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(1);
      expect(useConfigStore.getState().config?.curves).toHaveLength(SEEDED + 1);

      useConfigStore.getState().updateCurve('id-xp', { interpolation: 'linear' });
      expect(stored()?.interpolation).toBe('linear');

      expect(useConfigStore.getState().deleteCurve('id-xp')).toEqual([]);
      expect(stored()).toBeUndefined();
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(3);
    });

    it('refuses a second curve with the same name or the same id, writing nothing (CR-17)', () => {
      useConfigStore.getState().addCurve(curve);
      vi.clearAllMocks();

      const sameName = useConfigStore.getState().addCurve({ ...curve, id: 'id-other' });
      expect(sameName).toMatchObject({ field: 'name', value: 'xp_table' });

      const sameId = useConfigStore.getState().addCurve({ ...curve, name: 'other_table' });
      expect(sameId).toMatchObject({ field: 'id', value: 'id-xp' });

      expect(useConfigStore.getState().config?.curves).toHaveLength(SEEDED + 1);
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('refuses to delete a curve a formula calls, and says which', () => {
      useConfigStore.getState().addCurve(curve);
      useConfigStore.getState().addStat({
        id: 'id-level',
        name: 'Level',
        abbreviation: 'LEV',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: 'curve.xp_table(STR)',
      });

      const outcome = useConfigStore.getState().deleteCurve('id-xp');
      const references = referencesIn(outcome);

      const holders = references.map((reference) => reference.holderName);
      expect(holders).toEqual(['Level']);
      expect(stored()).toBeDefined();
    });

    it('re-spells every formula calling a curve when its identifier is renamed', () => {
      useConfigStore.getState().addCurve(curve);
      useConfigStore.getState().addStat({
        id: 'id-level',
        name: 'Level',
        abbreviation: 'LEV',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: 'curve.xp_table(STR)',
      });

      useConfigStore.getState().updateCurve('id-xp', { name: 'level_table' });

      expect(
        useConfigStore.getState().config?.stats.find((candidate) => candidate.formula)?.formula
      ).toBe('curve.level_table(STR)');
    });

    it('regenerates a curve through the store, persisting the result (TICKET-CRV-02)', () => {
      useConfigStore.getState().addCurve({
        ...curve,
        columns: [{ id: 'col-xp', name: 'xp_required', generator: 'const.points_per_level * key' }],
        rows: [
          { key: 1, values: [0] },
          { key: 2, values: [0], overridden: [true] },
        ],
      });
      vi.clearAllMocks();

      const report = useConfigStore.getState().regenerateCurve('id-xp');

      // `points_per_level` is a seeded constant worth 3, so row 1 becomes 3 and row 2 is kept
      expect(report).toEqual({ written: 1, kept: 1, errors: [] });
      expect(
        useConfigStore
          .getState()
          .config?.curves?.find((c) => c.id === 'id-xp')
          ?.rows.map((row) => row.values[0])
      ).toEqual([3, 0]);
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(1);
    });

    it('re-spells a generator when a constant it names is renamed (TICKET-CRV-02)', () => {
      // `apt_value` rather than `points_per_level`: renaming a core dial is refused outright since
      // TICKET-CORE-02, so a dial here would test the refusal rather than the re-spelling
      useConfigStore.getState().addCurve({
        ...curve,
        columns: [{ id: 'col-xp', name: 'xp_required', generator: 'key * const.apt_value' }],
      });
      const apt = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.name === 'apt_value');

      useConfigStore.getState().updateConstant(apt?.id as string, { name: 'xp_step' });

      // A generator is a persisted formula, so it is id-resolved like every other (TICKET-REF-01)
      expect(
        useConfigStore.getState().config?.curves?.find((c) => c.id === 'id-xp')?.columns[0]
          .generator
      ).toBe('key * const.xp_step');
    });

    it('refuses to delete a constant a generator names, and says which', () => {
      useConfigStore.getState().addCurve({
        ...curve,
        columns: [{ id: 'col-xp', name: 'xp_required', generator: 'key * const.apt_value' }],
      });
      const apt = useConfigStore
        .getState()
        .config?.constants?.find((constant) => constant.name === 'apt_value');

      const outcome = useConfigStore.getState().deleteConstant(apt?.id as string);
      const references = referencesIn(outcome);

      const fields = references.map((reference) => reference.field);
      expect(fields).toEqual(['generator']);
      expect(useConfigStore.getState().config?.constants?.some((c) => c.id === apt?.id)).toBe(true);
    });

    it('reports nothing and writes nothing for a curve that is not there', () => {
      const report = useConfigStore.getState().regenerateCurve('missing');

      expect(report).toEqual({ written: 0, kept: 0, errors: [] });
      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });

    it('keeps the column segment when it re-spells a call that names one', () => {
      useConfigStore.getState().addCurve({
        ...curve,
        columns: [
          { id: 'col-a', name: 'low' },
          { id: 'col-b', name: 'high' },
        ],
        rows: [{ key: 1, values: [0, 1] }],
      });
      useConfigStore.getState().addStat({
        id: 'id-level',
        name: 'Level',
        abbreviation: 'LEV',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: 'curve.xp_table.high(STR)',
      });

      useConfigStore.getState().updateCurve('id-xp', { name: 'level_table' });

      expect(
        useConfigStore.getState().config?.stats.find((candidate) => candidate.formula)?.formula
      ).toBe('curve.level_table.high(STR)');
    });

    it('re-spells every formula reading a column when the column is renamed (TICKET-CRV-03)', () => {
      useConfigStore.getState().addCurve({
        ...curve,
        columns: [
          { id: 'col-a', name: 'low' },
          { id: 'col-b', name: 'high' },
        ],
        rows: [{ key: 1, values: [0, 1] }],
      });
      useConfigStore.getState().addStat({
        id: 'id-level',
        name: 'Level',
        abbreviation: 'LEV',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
        formula: 'curve.xp_table.high(STR)',
      });

      useConfigStore.getState().updateCurve('id-xp', {
        columns: [
          { id: 'col-a', name: 'low' },
          { id: 'col-b', name: 'highest' },
        ],
      });

      expect(
        useConfigStore.getState().config?.stats.find((candidate) => candidate.formula)?.formula
      ).toBe('curve.xp_table.highest(STR)');
    });
  });

  describe('Seed curves (TICKET-CRV-03)', () => {
    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    const seed = (name: string) =>
      useConfigStore.getState().config?.curves?.find((curve) => curve.name === name);

    it('seeds point_buy and xp_thresholds into a fresh ruleset', () => {
      expect(useConfigStore.getState().config?.curves?.map((curve) => curve.name)).toEqual([
        'point_buy',
        'xp_thresholds',
      ]);
    });

    it('reproduces main = 0.75 × (points + 1) on every point_buy row', () => {
      const curve = seed('point_buy');
      const mainIndex = curve?.columns.findIndex((column) => column.name === 'main') ?? -1;

      expect(curve?.columns[mainIndex].generator).toBe('0.75 * (key + 1)');
      for (const row of curve?.rows ?? []) {
        expect(row.values[mainIndex]).toBeCloseTo(0.75 * (row.key + 1), 10);
      }
    });

    it('carries the concept page’s 15-point row exactly', () => {
      // 5 / 7 / 12 — the row the point-buy table is anchored on (Concept 06)
      expect(seed('point_buy')?.rows.find((row) => row.key === 15)?.values).toEqual([5, 7, 12]);
    });

    it('keeps the sheet’s 9-point sub-type anomaly rather than rounding it away', () => {
      // Concept 06 is explicit that this needs a decision, not a silent fix
      expect(seed('point_buy')?.rows.find((row) => row.key === 9)?.values[1]).toBe(4.642857142857);
    });

    it('seeds xp_thresholds with the User’s progression, and keeps its three read modes', () => {
      // The rows became real at TICKET-RES-06 (v4.2 D6); the three read modes did not move, and
      // must not — `reverse` is what makes "which level has this XP" answerable and `extrapolate` is
      // what keeps a character past level 30 levelling
      const curve = seed('xp_thresholds');
      const thresholds = (curve?.rows ?? []).map((row) => row.values[0]);

      expect(curve?.keyName).toBe('level');
      expect(curve?.columns.map((column) => column.name)).toEqual(['xp_required']);
      expect(curve?.lookupDirection).toBe('reverse');
      expect(curve?.interpolation).toBe('step');
      expect(curve?.outOfRange).toBe('extrapolate');
      expect(thresholds).toHaveLength(30);
      expect(thresholds.slice(0, 5)).toEqual([0, 100, 215, 347, 499]);
    });

    it('exports and re-imports both seeds unchanged', () => {
      const config = useConfigStore.getState().config as Configuration;

      // The persisted form is id-resolved, so this proves the seeds survive the boundary they
      // will actually cross — a shared ruleset file (TICKET-CRV-03)
      const exported = JSON.stringify(toStoredConfiguration(config), null, 2);

      expect(validateConfigurationShape(config).isValid).toBe(true);
      expect(importConfiguration(exported)).toEqual(config);
    });

    it('regenerates the point_buy seed to the same numbers it shipped with', () => {
      const curve = seed('point_buy');
      const before = curve?.rows.map((row) => [...row.values]);

      useConfigStore.getState().regenerateCurve(curve?.id as string);

      expect(seed('point_buy')?.rows.map((row) => row.values)).toEqual(before);
    });
  });

  describe('Curve grid editing (TICKET-CRV-03)', () => {
    const curveId = () =>
      useConfigStore.getState().config?.curves?.find((curve) => curve.name === 'point_buy')
        ?.id as string;

    const pointBuy = () =>
      useConfigStore.getState().config?.curves?.find((curve) => curve.name === 'point_buy');

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('adds a column and gives every row a cell for it', () => {
      useConfigStore.getState().addCurveColumn(curveId(), { id: 'col-hyper', name: 'hyper' });

      expect(pointBuy()?.columns.map((column) => column.name)).toEqual([
        'non',
        'sub',
        'main',
        'hyper',
      ]);
      for (const row of pointBuy()?.rows ?? []) {
        expect(row.values).toHaveLength(4);
      }
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(1);
    });

    it('removes a column without shifting the surviving override flags', () => {
      // A **User-added** column is what gets removed: since TICKET-CORE-02 `point_buy` may not lose
      // `non`, `sub` or `main`, and the property under test is about the splice rather than about
      // which column it was. `first` is inserted, then flagged past, then taken away again.
      const id = curveId();
      useConfigStore.getState().addCurveColumn(id, { id: 'col-first', name: 'first' });
      useConfigStore.getState().setCurveCell(id, 3, 'main', 99);

      useConfigStore.getState().deleteCurveColumn(id, 'col-first');

      const row = pointBuy()?.rows.find((candidate) => candidate.key === 3);
      const names = pointBuy()?.columns.map((column) => column.name);
      expect(names).toEqual(['non', 'sub', 'main']);
      expect(row?.values).toEqual([1, 2, 99]);
      expect(row?.overridden).toEqual([false, false, true]);
    });

    it('adds and removes rows in key order', () => {
      const id = curveId();

      useConfigStore.getState().addCurveRow(id, 16);
      expect(pointBuy()?.rows.at(-1)).toEqual({ key: 16, values: [0, 0, 0] });

      useConfigStore.getState().deleteCurveRow(id, 16);
      expect(pointBuy()?.rows.some((row) => row.key === 16)).toBe(false);
    });

    it('flags a generated cell the User types into, and unflags it on clear', () => {
      const id = curveId();

      useConfigStore.getState().setCurveCell(id, 2, 'main', 5);
      expect(pointBuy()?.rows.find((row) => row.key === 2)?.overridden).toEqual([
        false,
        false,
        true,
      ]);

      useConfigStore.getState().clearCurveOverride(id, 2, 'main');
      const row = pointBuy()?.rows.find((candidate) => candidate.key === 2);
      expect(row?.values[2]).toBeCloseTo(2.25, 10);
      expect(row?.overridden).toBeUndefined();
    });

    it('keeps an override through a regeneration', () => {
      const id = curveId();
      useConfigStore.getState().setCurveCell(id, 2, 'main', 5);

      const report = useConfigStore.getState().regenerateCurve(id);

      expect(report.kept).toBe(1);
      expect(pointBuy()?.rows.find((row) => row.key === 2)?.values[2]).toBe(5);
    });

    it('writes nothing for a curve that is not there', () => {
      useConfigStore.getState().addCurveRow('missing', 1);

      expect(storage.saveConfiguration).not.toHaveBeenCalled();
    });
  });

  describe('Dice ladders CRUD (TICKET-ROLL-03)', () => {
    const standard: DiceLadder = {
      id: 'ladder-standard',
      name: 'Standard',
      description: "The sheet's 20 | 12 | 6 ladder",
      dieSizes: [20, 12, 6],
      showZeroTerms: true,
      remainder: 'flat',
    };

    /** The fixture ladder as the store currently holds it */
    const stored = () =>
      useConfigStore
        .getState()
        .config?.diceLadders?.find((candidate) => candidate.id === 'ladder-standard');

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      vi.clearAllMocks();
    });

    it('should mint a fresh ruleset carrying the sheet ladder (TICKET-ROLL-05)', () => {
      // ROLL-03 shipped `diceLadders` absent-means-none and said ROLL-05 would seed one; this is
      // that. `[20, 12, 6]` is the best-confirmed thing in the source sheet, so it is seeded flatly
      const seeded = useConfigStore.getState().config?.diceLadders;

      expect(seeded).toHaveLength(1);
      expect(seeded?.[0].dieSizes).toEqual([20, 12, 6]);
    });

    it('should add, update and delete through the store, persisting each time', () => {
      useConfigStore.getState().addDiceLadder(standard);
      expect(stored()).toEqual(standard);

      useConfigStore.getState().updateDiceLadder('ladder-standard', { dieSizes: [100, 20, 12, 6] });
      expect(stored()?.dieSizes).toEqual([100, 20, 12, 6]);

      expect(useConfigStore.getState().deleteDiceLadder('ladder-standard')).toEqual([]);
      expect(stored()).toBeUndefined();
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(3);
    });

    it('should remove the cap rather than store an undefined maxPerDie', () => {
      useConfigStore.getState().addDiceLadder({ ...standard, maxPerDie: 2 });

      useConfigStore.getState().updateDiceLadder('ladder-standard', { maxPerDie: undefined });

      expect(stored()).not.toHaveProperty('maxPerDie');
    });

    it('should round-trip through export and import', () => {
      useConfigStore.getState().addDiceLadder({ ...standard, maxPerDie: 2 });

      const exported = JSON.stringify(
        toStoredConfiguration(useConfigStore.getState().config as Configuration)
      );

      // The seeded ladder rides along, so this asserts the added one specifically
      expect(
        importConfiguration(exported).diceLadders?.find((ladder) => ladder.id === 'ladder-standard')
      ).toEqual({ ...standard, maxPerDie: 2 });
    });

    it('should refuse an imported ladder whose remainder handling this build does not have', () => {
      useConfigStore.getState().addDiceLadder(standard);
      const config = toStoredConfiguration(useConfigStore.getState().config as Configuration);
      const ladders = config.diceLadders as unknown as Array<Record<string, unknown>>;
      ladders[0].remainder = 'smallest_die';

      const result = validateConfigurationShape(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("diceLadders[0].remainder must be 'flat'");
    });

    it('should refuse to delete a ladder a roll still points at (TICKET-ROLL-05)', () => {
      // The guard ROLL-03 deferred until something could reference a ladder
      const seeded = useConfigStore.getState().config?.diceLadders?.[0];
      if (!seeded) throw new Error('a fresh ruleset should seed a ladder');

      const references = useConfigStore.getState().deleteDiceLadder(seeded.id);

      expect(references.map((reference) => reference.holderName)).toEqual([
        'Melee',
        'Ranged',
        'Evasion',
        'Endure',
      ]);
      expect(useConfigStore.getState().config?.diceLadders).toHaveLength(1);
    });
  });

  describe('Roll definitions CRUD (TICKET-ROLL-05)', () => {
    /** The ladder a fresh ruleset seeds, which the seeded rolls all point at */
    const seededLadderId = () => useConfigStore.getState().config?.diceLadders?.[0].id ?? '';

    const rollsNow = () => useConfigStore.getState().config?.rollDefinitions ?? [];

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useCharacterStore.setState({ characters: [], isLoaded: true });
      vi.clearAllMocks();
    });

    it('should seed the sheet four rolls, all down one ladder', () => {
      expect(rollsNow().map((roll) => roll.name)).toEqual(['Melee', 'Ranged', 'Evasion', 'Endure']);
      expect(new Set(rollsNow().map((roll) => roll.ladderId))).toEqual(new Set([seededLadderId()]));
    });

    it('should seed inputs that compute on a ruleset with no stats yet', () => {
      // The to-be asked for `stats.str` and friends; a fresh ruleset has no stats, so those would
      // name members that do not exist and a brand-new configuration would open reporting errors
      expect(rollsNow().map((roll) => roll.input)).toEqual(['0', '0', '0', '0']);
      expect(
        validateConfiguration(useConfigStore.getState().config as Configuration).errors
      ).toEqual([]);
    });

    it('should say in every seeded description that the input is a placeholder', () => {
      for (const roll of rollsNow()) {
        expect(roll.description).toContain('Placeholder');
      }
    });

    it('should add, update and delete through the store, persisting each time', () => {
      const roll: RollDefinition = {
        id: 'roll-initiative',
        name: 'Initiative',
        description: '',
        input: '0',
        ladderId: seededLadderId(),
        order: 4,
      };

      useConfigStore.getState().addRollDefinition(roll);
      expect(rollsNow()).toHaveLength(5);

      useConfigStore.getState().updateRollDefinition('roll-initiative', { name: 'Init' });
      expect(rollsNow().find((candidate) => candidate.id === 'roll-initiative')?.name).toBe('Init');

      // Nothing can point at a roll — no `rolls` namespace, and history is session state
      expect(useConfigStore.getState().deleteRollDefinition('roll-initiative')).toEqual([]);
      expect(rollsNow()).toHaveLength(4);
      expect(storage.saveConfiguration).toHaveBeenCalledTimes(3);
    });

    it('should remove the category rather than store an undefined one', () => {
      const melee = rollsNow()[0];
      expect(melee.category).toBe('offence');

      useConfigStore.getState().updateRollDefinition(melee.id, { category: undefined });

      expect(rollsNow()[0]).not.toHaveProperty('category');
    });

    it("should re-spell a roll's input when the stat it reads is renamed", () => {
      useConfigStore.getState().addStat({
        id: 'id-dex',
        name: 'Dexterity',
        abbreviation: 'DEX',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      });
      const melee = rollsNow()[0];
      useConfigStore.getState().updateRollDefinition(melee.id, { input: 'stats.dexterity' });

      useConfigStore.getState().updateStat('id-dex', { name: 'Agility' });

      expect(rollsNow()[0].input).toBe('stats.agility');
    });

    it('should refuse to delete a stat a roll still reads', () => {
      useConfigStore.getState().addStat({
        id: 'id-str',
        name: 'Strength',
        abbreviation: 'STR',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      });
      const melee = rollsNow()[0];
      useConfigStore.getState().updateRollDefinition(melee.id, { input: 'stats.strength' });

      const references = useConfigStore.getState().deleteStat('id-str');

      expect(references).toEqual([
        { holderKind: 'Roll Definition', holderName: 'Melee', field: 'input', holderId: melee.id },
      ]);
    });

    it('should round-trip through export and import', () => {
      const exported = JSON.stringify(
        toStoredConfiguration(useConfigStore.getState().config as Configuration)
      );

      expect(importConfiguration(exported).rollDefinitions).toEqual(rollsNow());
    });
  });

  describe('a write LocalStorage refuses (CR-11)', () => {
    /** What `storage.ts` throws when `setItem` reports the quota, recognised by `name` */
    const quotaError = () =>
      Object.assign(new Error('Cannot save configuration: storage quota exceeded'), {
        name: 'StorageQuotaError',
      });

    beforeEach(() => {
      useConfigStore.getState().initializeConfig('Test');
      useUIStore.setState({ storageFailure: null });
      vi.clearAllMocks();
    });

    it('should surface the failure instead of throwing out of the action', () => {
      vi.mocked(storage.saveConfiguration).mockImplementationOnce(() => {
        throw quotaError();
      });

      // No `expect().toThrow()` here on purpose: the exception used to escape into the React event
      // handler that called the action, which is the half of this the User could not see
      expect(() => useConfigStore.getState().renameConfig('Grimdark Hollow')).not.toThrow();

      const failure = useUIStore.getState().storageFailure;
      expect(failure?.isQuota).toBe(true);
      expect(failure?.message).toContain('storage is full');
    });

    it('should leave state exactly as it was, so memory still matches disk', () => {
      const before = useConfigStore.getState().config;
      vi.mocked(storage.saveConfiguration).mockImplementationOnce(() => {
        throw quotaError();
      });

      useConfigStore.getState().addStat({
        id: 'unsaved',
        name: 'Unsaved',
        abbreviation: 'UNS',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      });

      // The write is attempted before the state changes, so a refused write changes neither
      expect(useConfigStore.getState().config).toBe(before);
      expect(useConfigStore.getState().config?.stats).toHaveLength(0);
    });

    it('should report a plain write failure differently from a full store', () => {
      vi.mocked(storage.saveConfiguration).mockImplementationOnce(() => {
        throw Object.assign(new Error('Failed to save configuration'), { name: 'StorageError' });
      });

      useConfigStore.getState().renameConfig('Grimdark Hollow');

      expect(useUIStore.getState().storageFailure?.isQuota).toBe(false);
    });
  });
});
