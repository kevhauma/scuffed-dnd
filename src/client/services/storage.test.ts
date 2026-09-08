/**
 * Storage Service Tests
 *
 * Unit tests for LocalStorage abstraction
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withCoreDials } from '#shared/services/coreDialBackfill.fixtures';
import type { Character } from '#shared/types/character';
import type { Configuration } from '#shared/types/config';
import {
  clearAllData,
  getStorageSize,
  isStorageAvailable,
  loadCharacters,
  loadConfiguration,
  readStoredSnapshot,
  StorageError,
  StorageParseError,
  StorageQuotaError,
  StorageSchemaError,
  saveCharacters,
  saveConfiguration,
} from './storage';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (index: number) => Object.keys(store)[index] || null,
  };
})();

// Replace global localStorage
Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('Storage Service', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  describe('saveConfiguration', () => {
    it('should save configuration to localStorage', () => {
      const config: Configuration = {
        id: 'test-config',
        name: 'Test Config',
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
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      };

      saveConfiguration(config);

      const stored = localStorage.getItem('dnd_builder_config');
      expect(stored).toBeTruthy();
      expect(JSON.parse(stored ?? '')).toEqual(config);
    });

    it('should throw StorageQuotaError when quota is exceeded', () => {
      const config: Configuration = {
        id: 'test-config',
        name: 'Test Config',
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
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      };

      // Mock quota exceeded error
      const originalSetItem = localStorage.setItem;
      localStorage.setItem = vi.fn(() => {
        const error = new Error('QuotaExceededError');
        error.name = 'QuotaExceededError';
        throw error;
      });

      expect(() => saveConfiguration(config)).toThrow(StorageQuotaError);
      expect(() => saveConfiguration(config)).toThrow('storage quota exceeded');

      // Restore
      localStorage.setItem = originalSetItem;
    });

    it('should throw StorageError for other errors', () => {
      const config: Configuration = {
        id: 'test-config',
        name: 'Test Config',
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
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      };

      // Mock generic error
      const originalSetItem = localStorage.setItem;
      localStorage.setItem = vi.fn(() => {
        throw new Error('Generic error');
      });

      expect(() => saveConfiguration(config)).toThrow(StorageError);

      // Restore
      localStorage.setItem = originalSetItem;
    });
  });

  describe('loadConfiguration', () => {
    it('should load configuration from localStorage', () => {
      // Complete, so the load is an identity: a stored ruleset missing a core dial gains it here
      // (TICKET-CORE-02), which the block at the bottom of this file covers on its own
      const config: Configuration = withCoreDials({
        id: 'test-config',
        name: 'Test Config',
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
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      });

      const serialized = JSON.stringify(config);
      localStorage.setItem('dnd_builder_config', serialized);

      const loaded = loadConfiguration();
      expect(loaded).toEqual(config);
    });

    it('should return null when no configuration exists', () => {
      const loaded = loadConfiguration();
      expect(loaded).toBeNull();
    });

    it('should throw StorageParseError for corrupted data', () => {
      localStorage.setItem('dnd_builder_config', 'invalid json {{{');

      expect(() => loadConfiguration()).toThrow(StorageParseError);
      expect(() => loadConfiguration()).toThrow('corrupted');
    });
  });

  describe('saveCharacters', () => {
    it('should save character array to localStorage', () => {
      const characters: Character[] = [
        {
          id: 'char-1',
          name: 'Test Character',
          configurationId: 'config-1',
          raceIds: [],
          investedStatPoints: {},
          investedSkillPoints: {},
          currentResourceValues: {},
          experience: 0,
          inventory: { equippedItems: {}, composedItems: [] },
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      ];

      saveCharacters(characters);

      const stored = localStorage.getItem('dnd_builder_characters');
      expect(stored).toBeTruthy();
      expect(JSON.parse(stored ?? '')).toEqual(characters);
    });

    it('should throw StorageQuotaError when quota is exceeded', () => {
      const characters: Character[] = [];

      // Mock quota exceeded error
      const originalSetItem = localStorage.setItem;
      localStorage.setItem = vi.fn(() => {
        const error = new Error('QuotaExceededError');
        error.name = 'QuotaExceededError';
        throw error;
      });

      expect(() => saveCharacters(characters)).toThrow(StorageQuotaError);

      // Restore
      localStorage.setItem = originalSetItem;
    });
  });

  describe('loadCharacters', () => {
    it('should load character array from localStorage', () => {
      const characters: Character[] = [
        {
          id: 'char-1',
          name: 'Test Character',
          configurationId: 'config-1',
          raceIds: [],
          investedStatPoints: {},
          investedSkillPoints: {},
          currentResourceValues: {},
          experience: 0,
          inventory: { equippedItems: {}, composedItems: [] },
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      ];

      localStorage.setItem('dnd_builder_characters', JSON.stringify(characters));

      const loaded = loadCharacters();
      expect(loaded).toEqual(characters);
    });

    it('should return empty array when no characters exist', () => {
      const loaded = loadCharacters();
      expect(loaded).toEqual([]);
    });

    it('should refuse non-array data rather than reporting no characters (CR-05)', () => {
      localStorage.setItem('dnd_builder_characters', JSON.stringify({ invalid: 'data' }));

      // Returning `[]` here had the next autoSave overwrite whatever this was
      expect(() => loadCharacters()).toThrow(StorageSchemaError);
      expect(localStorage.getItem('dnd_builder_characters')).toBe('{"invalid":"data"}');
    });

    it('should throw StorageParseError for corrupted data', () => {
      localStorage.setItem('dnd_builder_characters', 'invalid json [[[');

      expect(() => loadCharacters()).toThrow(StorageParseError);
    });
  });

  describe('clearAllData', () => {
    it('should remove all stored data', () => {
      localStorage.setItem('dnd_builder_config', 'test');
      localStorage.setItem('dnd_builder_characters', 'test');

      clearAllData();

      expect(localStorage.getItem('dnd_builder_config')).toBeNull();
      expect(localStorage.getItem('dnd_builder_characters')).toBeNull();
    });

    it('should clear the two keys the app actually writes, and only those (CR-39)', () => {
      // `dnd_builder_ui_state` was cleared here while nothing ever wrote it. Anything else in
      // LocalStorage belongs to somebody else and is not this app's to remove.
      localStorage.setItem('unrelated_app_key', 'not ours');

      clearAllData();

      expect(localStorage.getItem('unrelated_app_key')).toBe('not ours');
    });
  });

  describe('isStorageAvailable', () => {
    it('should return true when storage is available', () => {
      expect(isStorageAvailable()).toBe(true);
    });

    it('should return false when storage is not available', () => {
      const originalSetItem = localStorage.setItem;
      localStorage.setItem = vi.fn(() => {
        throw new Error('Storage not available');
      });

      expect(isStorageAvailable()).toBe(false);

      // Restore
      localStorage.setItem = originalSetItem;
    });
  });

  describe('getStorageSize', () => {
    it('should return 0 for empty storage', () => {
      localStorageMock.clear();
      expect(getStorageSize()).toBe(0);
    });

    it('should calculate approximate storage size', () => {
      localStorageMock.clear();
      localStorage.setItem('key1', 'value1');
      localStorage.setItem('key2', 'value2');

      const size = getStorageSize();
      // key1 (4) + value1 (6) + key2 (4) + value2 (6) = 20
      expect(size).toBeGreaterThan(0);
    });
  });
  describe('the v1 clean break (TICKET-STAT-01)', () => {
    /** A ruleset as v1 wrote it: main skills, no `schemaVersion`, stats that are all formulas */
    const v1Config = {
      id: 'old',
      name: 'Old Ruleset',
      version: '1.0.0',
      mainSkills: [{ id: 'id-str', code: 'STR', name: 'Strength', description: '', maxLevel: 20 }],
      stats: [{ id: 'id-hp', name: 'Health', description: '', formula: 'STR * 10' }],
      skills: [],
      materials: [],
      materialCategories: [],
      items: [],
      equipmentSlots: [],
      races: [],
      currencyTiers: [],
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    };

    it('refuses a v1 ruleset by name rather than crashing on a field that is not there', () => {
      localStorage.setItem('dnd_builder_config', JSON.stringify(v1Config));

      // Converting is not on the table: v1's focus stat, spend-derived level and speciality base
      // levels have no faithful mapping, so a conversion would invent a ruleset nobody authored
      expect(() => loadConfiguration()).toThrow(StorageSchemaError);
    });

    it('says what the User can do about it', () => {
      localStorage.setItem('dnd_builder_config', JSON.stringify(v1Config));

      expect(() => loadConfiguration()).toThrow(/older version of the app/);
    });

    it('refuses a v1 character rather than handing back one every read would crash on', () => {
      const raw = JSON.stringify([
        { id: 'old', name: 'Aria', mainSkillLevels: { STR: 5 }, currentStatValues: {} },
        {
          id: 'new',
          name: 'Bree',
          investedStatPoints: { 'id-str': 5 },
          currentResourceValues: {},
          experience: 0,
          // Readable means readable *by this build*, and since TICKET-INV-05 that includes the
          // inventory's third collection — see the composed-items case below
          inventory: { equippedItems: {}, composedItems: [] },
        },
      ]);
      localStorage.setItem('dnd_builder_characters', raw);

      // Refused whole, not filtered down to Bree (CR-05): the filtered array was what the next
      // autoSave wrote back, permanently deleting Aria with no notice and no backup offer
      expect(() => loadCharacters()).toThrow(StorageSchemaError);
      expect(() => loadCharacters()).toThrow(/1 of 2 saved characters/);
      expect(localStorage.getItem('dnd_builder_characters')).toBe(raw);
    });

    /**
     * A character written before TICKET-RES-01 has no `experience` (TICKET-RES-01)
     *
     * Its absence is the *quiet* kind, which is why it is checked rather than trusted: the
     * schemaVersion gate reads the **Configuration**, so a characters key beside a fresh or absent
     * config never meets IO-03's notice (IO-03 implementation note 5). Left through,
     * `lookupCurve(curve, undefined)` falls past every range check and returns the first row — a
     * confident level 1 — and an award computes `undefined + n` and persists `NaN`.
     */
    it.each([
      ['absent', undefined],
      ['null', null],
      ['not a number', 'lots'],
      ['NaN', Number.NaN],
    ])('refuses the whole load when a character experience is %s', (_label, experience) => {
      const raw = JSON.stringify([
        {
          id: 'stale',
          name: 'Aria',
          investedStatPoints: { 'id-str': 5 },
          currentResourceValues: {},
          ...(experience === undefined ? {} : { experience }),
        },
        {
          id: 'new',
          name: 'Bree',
          investedStatPoints: { 'id-str': 5 },
          currentResourceValues: {},
          experience: 0,
          // Readable means readable *by this build*, and since TICKET-INV-05 that includes the
          // inventory's third collection — see the composed-items case below
          inventory: { equippedItems: {}, composedItems: [] },
        },
      ]);
      localStorage.setItem('dnd_builder_characters', raw);

      expect(() => loadCharacters()).toThrow(StorageSchemaError);
      expect(localStorage.getItem('dnd_builder_characters')).toBe(raw);
    });

    it('loads a roster whose characters are all readable', () => {
      localStorage.setItem(
        'dnd_builder_characters',
        JSON.stringify([
          {
            id: 'new',
            name: 'Bree',
            investedStatPoints: { 'id-str': 5 },
            currentResourceValues: {},
            experience: 0,
            inventory: { equippedItems: {}, composedItems: [] },
          },
        ])
      );

      expect(loadCharacters().map((character) => character.id)).toEqual(['new']);
    });

    it('refuses a roster written before composed items (TICKET-INV-05, v4 D6)', () => {
      // v4.0's clean break reaching the roster. Such a character's `equippedItems` holds *template*
      // ids, which resolve to builds nobody has — an ordinary-looking sheet with every Player's gear
      // silently gone. Refusing routes it to `IncompatibleDataNotice` and a backup instead.
      const raw = JSON.stringify([
        {
          id: 'v3',
          name: 'Aria',
          investedStatPoints: { 'id-str': 5 },
          currentResourceValues: {},
          experience: 0,
          inventory: { equippedItems: { head: 'item-helm' }, miscItems: [] },
        },
      ]);
      localStorage.setItem('dnd_builder_characters', raw);

      expect(() => loadCharacters()).toThrow(StorageSchemaError);
      expect(localStorage.getItem('dnd_builder_characters')).toBe(raw);
    });

    it('leaves the refused ruleset byte-identical in storage (TICKET-IO-03)', () => {
      const raw = JSON.stringify(v1Config);
      localStorage.setItem('dnd_builder_config', raw);

      expect(() => loadConfiguration()).toThrow(StorageSchemaError);

      // Refused, not removed — the User has not decided anything yet
      expect(localStorage.getItem('dnd_builder_config')).toBe(raw);
    });
  });

  describe('readStoredSnapshot (TICKET-IO-03)', () => {
    it('hands back both blobs exactly as stored, without parsing them', () => {
      // Deliberately ugly spacing: a snapshot that came back re-serialised would lose it
      const rawConfig = '{ "id":"old",  "name" : "Old Ruleset" }';
      const rawCharacters = '[ {"id":"aria"} ]';
      localStorage.setItem('dnd_builder_config', rawConfig);
      localStorage.setItem('dnd_builder_characters', rawCharacters);

      expect(readStoredSnapshot()).toEqual({ config: rawConfig, characters: rawCharacters });
    });

    it('reports an absent key as null rather than as an empty string', () => {
      expect(readStoredSnapshot()).toEqual({ config: null, characters: null });
    });

    it('reads data no other function in this module can open', () => {
      // The whole point: the backup path works on exactly the bytes `loadConfiguration` refused
      localStorage.setItem('dnd_builder_config', '{"id":"old","version":"1.0.0"}');

      expect(() => loadConfiguration()).toThrow(StorageSchemaError);
      expect(readStoredSnapshot().config).toBe('{"id":"old","version":"1.0.0"}');
    });
  });

  describe('reference form at the storage boundary (TICKET-REF-01)', () => {
    const config: Configuration = withCoreDials({
      id: 'test-config',
      name: 'Test Config',
      version: '1.0.0',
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
      races: [],
      currencyTiers: [],
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    });

    it('writes formulas with references resolved to ids', () => {
      saveConfiguration(config);

      const raw = JSON.parse(localStorage.getItem('dnd_builder_config') as string) as Configuration;
      expect(raw.stats.find((candidate) => candidate.formula)?.formula).toBe('[id-str] * 10');
    });

    it('hands back the display form on load', () => {
      saveConfiguration(config);

      expect(loadConfiguration()).toEqual(config);
    });

    it('spells a stored formula with the abbreviation the stat has now', () => {
      saveConfiguration(config);

      const raw = JSON.parse(localStorage.getItem('dnd_builder_config') as string);
      raw.stats[0].abbreviation = 'STG';
      localStorage.setItem('dnd_builder_config', JSON.stringify(raw));

      expect(loadConfiguration()?.stats.find((candidate) => candidate.formula)?.formula).toBe(
        'STG * 10'
      );
    });

    it('completes a configuration written before entities had ids', () => {
      const legacy = {
        ...config,
        stats: config.stats.map(({ id: _dropped, ...rest }: (typeof config.stats)[number]) => rest),
      };
      localStorage.setItem('dnd_builder_config', JSON.stringify(legacy));

      const loaded = loadConfiguration();
      expect(loaded?.stats[0].id).toBeTruthy();
      expect(loaded?.stats.find((candidate) => candidate.formula)?.formula).toBe('STR * 10');
    });
  });

  describe('core dials are completed on read (TICKET-CORE-02)', () => {
    /** A ruleset with nothing in it, so each case can say exactly what it does hold */
    function base(): Configuration {
      return {
        id: 'test-config',
        name: 'Test Config',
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
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      };
    }

    /** The same ruleset with every core dial stated, at ids a test can predict */
    function complete(): Configuration {
      const empty = base();
      return withCoreDials(empty);
    }

    function store(overrides: Partial<Configuration>): void {
      const empty = base();
      const stored: Configuration = { ...empty, ...overrides };
      const serialized = JSON.stringify(stored);
      localStorage.setItem('dnd_builder_config', serialized);
    }

    /** What the loaded ruleset states, by name */
    function loadedNames(): { constants: string[]; curves: string[] } {
      const loaded = loadConfiguration();
      return {
        constants: (loaded?.constants ?? []).map((constant) => constant.name),
        curves: (loaded?.curves ?? []).map((curve) => curve.name),
      };
    }

    it('gives a ruleset that states none of them all six seeded dials', () => {
      // The two focus dials are **not** among them (v4.2 D4): absent is a real answer there, and
      // seeding them would switch focus skills on for a ruleset that never mentioned them
      store({});

      const named = loadedNames();
      expect(named.constants).toEqual([
        'bonus_divider',
        'points_per_level',
        'race_blend_divisor',
        'race_count',
      ]);
      expect(named.curves).toEqual(['point_buy', 'xp_thresholds']);
    });

    it('adds only the one constant a ruleset is missing, keeping the User’s own values', () => {
      const stated = complete();
      const missingOne = (stated.constants ?? []).filter(
        (constant) => constant.name !== 'race_count'
      );
      // A value that happens to equal the seed is still the User's, and is left alone
      const retuned = missingOne.map((constant) =>
        constant.name === 'bonus_divider'
          ? { ...constant, value: 5, displayName: 'Mine' }
          : constant
      );
      store({ constants: retuned, curves: stated.curves });

      const loaded = loadConfiguration();
      const divider = (loaded?.constants ?? []).find(
        (constant) => constant.name === 'bonus_divider'
      );
      const count = (loaded?.constants ?? []).find((constant) => constant.name === 'race_count');

      expect(divider?.displayName).toBe('Mine');
      expect(divider?.id).toBe('fixture-dial-bonus_divider');
      expect(count?.value).toBe(2);
    });

    it('adds the xp_thresholds curve to a ruleset that has point_buy and not it', () => {
      const stated = complete();
      const onlyPointBuy = (stated.curves ?? []).filter((curve) => curve.name === 'point_buy');
      store({ constants: stated.constants, curves: onlyPointBuy });

      const named = loadedNames();
      expect(named.curves).toEqual(['point_buy', 'xp_thresholds']);
      expect(named.constants).toEqual([
        'bonus_divider',
        'points_per_level',
        'race_blend_divisor',
        'race_count',
      ]);
    });

    it('leaves an unusable value alone rather than repairing it', () => {
      // Reported by `validateConfiguration`, never overwritten: the number is the User's, and a
      // silent rewrite is a change they cannot see
      const stated = complete();
      const broken = (stated.constants ?? []).map((constant) =>
        constant.name === 'race_count' ? { ...constant, value: 2.5 } : constant
      );
      store({ constants: broken, curves: stated.curves });

      const loaded = loadConfiguration();
      const count = (loaded?.constants ?? []).find((constant) => constant.name === 'race_count');
      expect(count?.value).toBe(2.5);
    });

    it('leaves a complete ruleset byte-identical', () => {
      const stated = complete();
      const serialized = JSON.stringify(stated);
      localStorage.setItem('dnd_builder_config', serialized);

      const loaded = loadConfiguration();
      expect(loaded).toEqual(stated);
    });
  });
});
