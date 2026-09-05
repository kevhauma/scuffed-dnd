/**
 * Import/Export — races
 *
 * The stat block on the wire, and the creature identity fields beside it. Split out of
 * `importExport.test.ts` by TICKET-SPL-01; see that file's header for the split's rule.
 *
 * **Validates: Requirements 1.4, 1.5, 1.6; TICKET-RACE-01, TICKET-RACE-05**
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { Configuration } from '../types/config';
import {
  importConfiguration,
  serializeConfiguration,
  validateConfigurationShape,
} from './importExport';
import { makeValidConfiguration } from './importExport.fixtures';

describe('Import/Export — races', () => {
  let validConfig: Configuration;

  beforeEach(() => {
    validConfig = makeValidConfiguration();
  });

  describe('race stat blocks (TICKET-RACE-01)', () => {
    const withRaces = (races: unknown) => validateConfigurationShape({ ...validConfig, races });

    it('should accept a block keyed by stat id, and an empty one', () => {
      const result = withRaces([
        { id: 'elf', name: 'Elf', description: '', statValues: { 'id-str': 12 } },
        { id: 'empty', name: 'Empty', description: '', statValues: {} },
      ]);

      expect(result).toEqual({ isValid: true, errors: [] });
    });

    it('should reject a race that still carries v1 modifiers', () => {
      const result = withRaces([{ id: 'elf', name: 'Elf', description: '', skillModifiers: [] }]);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('races[0].statValues must be an object keyed by stat id');
    });

    it('should reject a non-numeric entry rather than coercing it', () => {
      const result = withRaces([
        { id: 'elf', name: 'Elf', description: '', statValues: { 'id-str': '12' } },
      ]);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('races[0].statValues.id-str must be a finite number');
    });

    it('should reject an array in place of the block, which JSON makes easy to confuse', () => {
      const result = withRaces([{ id: 'elf', name: 'Elf', description: '', statValues: [] }]);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('races[0].statValues must be an object keyed by stat id');
    });
  });

  describe('race stat block round-trip (TICKET-RACE-01)', () => {
    const roundTrip = async (config: Configuration): Promise<Configuration> =>
      importConfiguration(serializeConfiguration(config));

    it('should survive export then import unchanged', async () => {
      const withRaces: Configuration = {
        ...validConfig,
        races: [
          { id: 'dwarf', name: 'Dwarf', description: 'Stout', statValues: { 'id-str': 14 } },
          { id: 'empty', name: 'Empty', description: '', statValues: {} },
        ],
      };

      const imported = await roundTrip(withRaces);

      expect(imported.races).toEqual(withRaces.races);
    });

    it('should keep the block spelled in stat ids on the wire, not in abbreviations', async () => {
      // The export is the reference-form boundary: a formula comes back as ids, and a stat block
      // was already ids — so it passes through untranslated, and a rename cannot orphan it
      const withRaces: Configuration = {
        ...validConfig,
        races: [{ id: 'dwarf', name: 'Dwarf', description: '', statValues: { 'id-str': 14 } }],
      };

      const raw = JSON.parse(serializeConfiguration(withRaces));

      expect(raw.races[0].statValues).toEqual({ 'id-str': 14 });
    });
  });

  describe('creature identity and the vocabularies (TICKET-RACE-05)', () => {
    const roundTrip = (config: Configuration): Configuration =>
      importConfiguration(serializeConfiguration(config));

    it('should round-trip a ruleset that says nothing about creatures, so the fields cost nothing to not have', () => {
      // Additive-optional throughout: no `type`, no `size`, no `challengeRate`, neither vocabulary
      // — and nothing grows one on the way through
      const withRaces: Configuration = {
        ...validConfig,
        races: [{ id: 'dwarf', name: 'Dwarf', description: 'Stout', statValues: { 'id-str': 14 } }],
      };

      const imported = roundTrip(withRaces);

      expect(imported.races).toEqual(withRaces.races);
      expect('type' in imported.races[0]).toBe(false);
      expect('creatureSizes' in imported).toBe(false);
      expect('creatureTypes' in imported).toBe(false);
    });

    it('should round-trip the identity fields and both vocabularies', () => {
      const withIdentity: Configuration = {
        ...validConfig,
        // The workbook's own spellings, kept: the sheet wins (overview D1)
        creatureSizes: [
          { id: 'creature-size-tiny', name: 'tiny' },
          { id: 'creature-size-small', name: 'small' },
          { id: 'creature-size-guargantian', name: 'guargantian' },
        ],
        creatureTypes: [
          { id: 'creature-type-humaniod', name: 'humaniod', description: 'People-shaped' },
          { id: 'creature-type-ooze', name: 'Ooze' },
        ],
        races: [
          {
            id: 'dwarf',
            name: 'Dwarf',
            description: 'Stout',
            statValues: { 'id-str': 14 },
            type: 'creature-type-humaniod',
            size: 'creature-size-small',
            challengeRate: 0,
          },
        ],
      };

      const imported = roundTrip(withIdentity);

      expect(imported.races).toEqual(withIdentity.races);
      expect(imported.creatureSizes).toEqual(withIdentity.creatureSizes);
      expect(imported.creatureTypes).toEqual(withIdentity.creatureTypes);
    });

    it('should keep the vocabulary in the order the ruleset holds it', () => {
      // Array order **is** display order, and a size list is an axis — a round trip that sorted
      // would undo the User's own arrangement
      const outOfAlphabeticalOrder: Configuration = {
        ...validConfig,
        creatureSizes: [
          { id: 'creature-size-tiny', name: 'tiny' },
          { id: 'creature-size-huge', name: 'huge' },
          { id: 'creature-size-medium', name: 'medium' },
        ],
      };

      const names = roundTrip(outOfAlphabeticalOrder).creatureSizes?.map((term) => term.name);

      expect(names).toEqual(['tiny', 'huge', 'medium']);
    });

    it('should keep a challenge rate of 0, which is what every playable race has', () => {
      // `0` is the value the whole field exists to record, so a falsy-check anywhere on the path
      // would erase exactly the data there is
      const withRate: Configuration = {
        ...validConfig,
        races: [{ id: 'dwarf', name: 'Dwarf', description: '', statValues: {}, challengeRate: 0 }],
      };

      expect(roundTrip(withRate).races[0].challengeRate).toBe(0);
    });

    it('should refuse an identity field of the wrong kind', () => {
      const config = {
        ...validConfig,
        races: [{ id: 'dwarf', name: 'Dwarf', description: '', statValues: {}, type: 7 }],
      };

      const result = validateConfigurationShape(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('races[0].type must be a creature type id when present');
    });

    it('should refuse a vocabulary that is not a list of rows', () => {
      const notAList = validateConfigurationShape({ ...validConfig, creatureSizes: 'medium' });
      const rowWithNoId = validateConfigurationShape({
        ...validConfig,
        creatureTypes: [{ name: 'humaniod' }],
      });

      expect(notAList.errors).toContain("Field 'creatureSizes' must be an array when present");
      expect(rowWithNoId.errors).toContain('creatureTypes[0].id must be a non-empty string');
    });

    it('should refuse the retired word list, naming what replaced it', () => {
      // The keys survived the reshape and their contents did not, so presence cannot be the test —
      // `RETIRED_FIELDS` carries a `retiredShape` for exactly these two (TICKET-RACE-05)
      const oldShape = validateConfigurationShape({
        ...validConfig,
        creatureTypes: ['humaniod', 'construct'],
      });

      expect(oldShape.isValid).toBe(false);
      expect(oldShape.errors).toContain(
        "Field 'creatureTypes' carries a shape this build no longer reads — creature types are rows now: each is { id, name, description? }, and a race's 'type' holds the id (TICKET-RACE-05)"
      );
      // …and *only* that, rather than one "must be an object" per word underneath the sentence
      // that already said where the words went
      const aboutTheWords = oldShape.errors.filter((error) => error.startsWith('creatureTypes['));
      expect(aboutTheWords).toEqual([]);
    });

    it('should accept the current shape rather than refusing every valid file', () => {
      // The other half of the shape-aware retirement, and the one that would have been broken by a
      // presence-only entry: the key is *current*, so a row list has to pass
      const current = validateConfigurationShape({
        ...validConfig,
        creatureTypes: [{ id: 'creature-type-fey', name: 'fey' }],
      });

      expect(current).toEqual({ isValid: true, errors: [] });
    });

    it('should accept an empty vocabulary, which is neither shape', () => {
      const empty = validateConfigurationShape({ ...validConfig, creatureSizes: [] });

      expect(empty).toEqual({ isValid: true, errors: [] });
    });

    it('should accept a race naming an id no row carries — that is the validator’s finding', () => {
      // The shape gate checks kinds; whether the id resolves is `engine/validator.ts`'s warning,
      // because a dangling reference still renders and still plays
      const config: Configuration = {
        ...validConfig,
        creatureTypes: [{ id: 'creature-type-humaniod', name: 'humaniod' }],
        races: [{ id: 'x', name: 'X', description: '', statValues: {}, type: 'creature-type-fey' }],
      };

      const result = validateConfigurationShape(config);

      expect(result.isValid).toBe(true);
    });
  });
});
