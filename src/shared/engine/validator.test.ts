/**
 * Configuration Validator Tests
 */

import { describe, expect, it } from 'vitest';
import type { Configuration, Curve, DiceLadder, InlayTier, Passive, Spell } from '../types/config';
import { RACE_COUNT } from './coreDials';
import { validateConfiguration } from './validator';

/** A stat with the boring fields filled in */
function stat(id: string, name: string, abbreviation: string, formula?: string) {
  return {
    id,
    name,
    abbreviation,
    description: '',
    order: 0,
    countsTowardTotal: true,
    isResource: false,
    rounding: 'none' as const,
    ...(formula ? { formula } : {}),
  };
}

/**
 * Helper to create a minimal valid configuration
 *
 * It carries the three invested stats the formula fixtures below name (TICKET-STAT-01 merged
 * `MainSkill` into `Stat`, so the codes a formula spells now come from here).
 */
function createMinimalConfig(): Configuration {
  return {
    id: 'test-config',
    name: 'Test Configuration',
    version: '1.0.0',
    schemaVersion: 11,
    stats: [
      stat('STR', 'Strength', 'STR'),
      stat('DEX', 'Dexterity', 'DEX'),
      stat('CON', 'Constitution', 'CON'),
    ],
    skills: [],
    materials: [],
    materialCategories: [],
    items: [],
    equipmentSlots: [],
    races: [],
    currencyTiers: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('validateConfiguration', () => {
  describe('Valid configurations', () => {
    it('should validate an empty configuration', () => {
      const config = createMinimalConfig();
      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate a configuration with valid stat formulas', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'CON',
          name: 'Constitution',
          abbreviation: 'CON',
          description: '',
          order: 1,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'STR * 10 + CON * 5',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate skills whose weights name real stats (TICKET-SKL-02)', () => {
      const config = createMinimalConfig();
      config.skills = [
        {
          id: 'MEL',
          name: 'Melee',
          description: '',
          statWeights: [
            { statId: 'STR', weight: 0.2 },
            { statId: 'DEX', weight: 0.1 },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate a roll input referencing stats and skills (TICKET-ROLL-06)', () => {
      const config = createMinimalConfig();
      config.skills = [
        {
          id: 'MEL',
          name: 'Melee',
          description: '',
          statWeights: [{ statId: 'STR', weight: 0.2 }],
        },
      ];
      config.diceLadders = [
        {
          id: 'ladder',
          name: 'Standard',
          description: '',
          dieSizes: [20, 12, 6],
          showZeroTerms: true,
          remainder: 'flat',
        },
      ];
      config.rollDefinitions = [
        {
          id: 'SWD',
          name: 'Sword',
          description: '',
          input: 'STR + skills.melee',
          ladderId: 'ladder',
          order: 0,
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate materials with valid category and stat references', () => {
      const config = createMinimalConfig();
      config.materialCategories = [{ id: 'metals', name: 'Metals', description: '' }];
      config.currencyTiers = [{ id: 'gold', name: 'Gold', order: 0, conversionToNext: 1 }];
      config.materials = [
        {
          id: 'iron',
          name: 'Iron',
          description: '',
          categoryId: 'metals',
          levels: [
            {
              level: 1,
              name: 'Iron',
              bonuses: [{ statId: 'STR', modifier: 2 }],
              value: { tierId: 'gold', amount: 10 },
            },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate items with a valid equipment slot reference', () => {
      const config = createMinimalConfig();
      config.equipmentSlots = [{ type: 'helmet', name: 'Helmet', description: '' }];
      config.items = [
        {
          id: 'helmet',
          name: 'Helmet',
          description: '',
          equipmentSlotType: 'helmet',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate an item template whose skill vector names real skills', () => {
      const config = createMinimalConfig();
      config.skills = [
        {
          id: 'STL',
          name: 'Stealth',
          description: '',
          statWeights: [{ statId: 'STR', weight: 1 }],
        },
      ];
      config.items = [
        {
          id: 'battleaxe',
          name: 'Battleaxe',
          description: '',
          skillBonuses: [{ skillId: 'STL', modifier: -1 }],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect a skill bonus naming a skill the ruleset does not define (TICKET-ITEM-01)', () => {
      // It contributes nothing at all in `calculateEquipmentSkillBonuses`, so without the report
      // the User's only clue is a bonus that quietly never applied
      const config = createMinimalConfig();
      config.items = [
        {
          id: 'battleaxe',
          name: 'Battleaxe',
          description: '',
          skillBonuses: [{ skillId: 'GONE', modifier: 2 }],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].category).toBe('Reference Validation');
      expect(result.errors[0].message).toContain('Battleaxe');
      expect(result.errors[0].message).toContain('GONE');
    });

    it('should report each dangling row, since each one has to be repointed', () => {
      const config = createMinimalConfig();
      config.items = [
        {
          id: 'battleaxe',
          name: 'Battleaxe',
          description: '',
          skillBonuses: [
            { skillId: 'GONE', modifier: 2 },
            { skillId: 'ALSO_GONE', modifier: -1 },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.errors).toHaveLength(2);
    });

    it('should validate races with valid stat references', () => {
      const config = createMinimalConfig();
      config.stats = [...config.stats, stat('WIS', 'Wisdom', 'WIS')];
      config.races = [
        {
          id: 'dwarf',
          name: 'Dwarf',
          description: '',
          statValues: { STR: 2, WIS: -1 },
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('Formula validation errors', () => {
    it('should detect undefined variable in stat formula', () => {
      const config = createMinimalConfig();
      config.stats = [...config.stats, stat('hp', 'Health', 'HEA', 'STR + UNDEFINED')];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].category).toBe('Formula Validation');
      expect(result.errors[0].message).toContain('Health');
      expect(result.errors[0].message).toContain('UNDEFINED');
    });

    it('should detect a weight naming a stat the ruleset does not define (TICKET-SKL-02)', () => {
      // A skill has no formula to hold an undefined variable — what can be wrong is a weight row
      // pointing at a stat that is gone (Concept 02)
      const config = createMinimalConfig();
      config.skills = [
        {
          id: 'MEL',
          name: 'Melee',
          description: '',
          statWeights: [
            { statId: 'STR', weight: 0.2 },
            { statId: 'MISSING', weight: 0.1 },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Melee');
      expect(result.errors[0].message).toContain('MISSING');
    });

    it('should warn about a skill with no weights at all, without refusing it', () => {
      // Concept 02's own rule: always level 0 unless the Player invests — worth saying, not an error
      const config = createMinimalConfig();
      config.skills = [{ id: 'MEL', name: 'Melee', description: '', statWeights: [] }];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.warnings.some((w) => w.message.includes('no stat weights'))).toBe(true);
    });

    it('should detect undefined variable in a roll input (TICKET-ROLL-06)', () => {
      const config = createMinimalConfig();
      config.diceLadders = [
        {
          id: 'ladder',
          name: 'Standard',
          description: '',
          dieSizes: [20, 12, 6],
          showZeroTerms: true,
          remainder: 'flat',
        },
      ];
      config.rollDefinitions = [
        {
          id: 'SWD',
          name: 'Sword',
          description: '',
          input: 'STR + NOTFOUND',
          ladderId: 'ladder',
          order: 0,
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Sword');
      expect(result.errors[0].message).toContain('NOTFOUND');
    });

    it('should detect syntax errors in formulas', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'STR + * 10',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].category).toBe('Formula Validation');
    });

    it('should name what a duplicate abbreviation actually is (CR-38)', () => {
      const config = createMinimalConfig();
      config.stats = [stat('str', 'Strength', 'STR'), stat('stm', 'Stamina', 'STR')];

      const result = validateConfiguration(config);
      const duplicate = result.errors.find((error) => error.message.includes('STR'));

      // Skill codes retired in TICKET-SKL-02; this check reads stats and must say so
      expect(duplicate?.message).toBe(
        'Duplicate stat abbreviation "STR" used by: Stat "Strength", Stat "Stamina"'
      );
      expect(duplicate?.category).toBe('Uniqueness Validation');
    });

    it('should read a duplicate abbreviation case-insensitively (CR-17)', () => {
      const config = createMinimalConfig();
      config.stats = [stat('str', 'Strength', 'STR'), stat('stm', 'Stamina', 'str')];

      const result = validateConfiguration(config);

      // `scopeFor` uppercases both into the flat space, so they are one reference — the store's
      // guard refuses this pair and the validator now agrees
      expect(
        result.errors.some((error) => error.message.includes('Duplicate stat abbreviation'))
      ).toBe(true);
    });

    it('should report duplicate constant and curve names, which import already refuses (CR-17)', () => {
      const config = createMinimalConfig();
      config.constants = [
        {
          id: 'c1',
          name: 'bonus_divider',
          displayName: 'Bonus divider',
          description: '',
          value: 30,
        },
        {
          id: 'c2',
          name: 'bonus_divider',
          displayName: 'Other divider',
          description: '',
          value: 40,
        },
      ];

      const result = validateConfiguration(config);
      const duplicate = result.errors.find((error) => error.message.includes('constant name'));

      expect(duplicate?.message).toBe(
        'Duplicate constant name "bonus_divider" used by: "Bonus divider", "Other divider"'
      );
      expect(duplicate?.category).toBe('Uniqueness Validation');
    });

    it('should report two entities sharing one id (CR-17)', () => {
      const config = createMinimalConfig();
      config.stats = [stat('same', 'Strength', 'STR'), stat('same', 'Stamina', 'STM')];

      const result = validateConfiguration(config);
      const duplicate = result.errors.find((error) => error.message.includes('share the id'));

      // Worse than a name collision: the stored form of every formula is ids
      expect(duplicate?.message).toContain('2 stats share the id "same"');
      expect(result.isValid).toBe(false);
    });

    it('should detect empty formulas', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: '',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('cannot be empty');
    });
  });

  describe('Circular dependency detection', () => {
    it('should detect circular dependency between stats', () => {
      const config = createMinimalConfig();
      // This creates a circular dependency if stats could reference each other
      // In the current design, stats only reference main skills, so this won't create a cycle
      // But we test the validator's capability
      config.stats = [
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'STR',
        },
      ];

      const result = validateConfiguration(config);

      // Should be valid since stats don't reference each other
      expect(result.isValid).toBe(true);
    });

    it('cannot build a cycle through a skill, which holds no formula (TICKET-SKL-02)', () => {
      const config = createMinimalConfig();
      config.skills = [
        {
          id: 'MEL',
          name: 'Melee',
          description: '',
          statWeights: [{ statId: 'STR', weight: 0.2 }],
        },
      ];
      // A skill's weights point at stats and nothing points back, so `skills.*` is a leaf in the
      // graph. Read from a derived stat that names one of those stats — a stat may not name a
      // skill at all since CR-02, because it is computed before any skill has a value.
      config.stats = [...config.stats, stat('agility', 'Agility', 'AGI', 'STR * 2')];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
    });

    it('reports a stat formula that names a skill, which it cannot evaluate (CR-02)', () => {
      const config = createMinimalConfig();
      config.skills = [
        {
          id: 'MEL',
          name: 'Melee',
          description: '',
          statWeights: [{ statId: 'STR', weight: 0.2 }],
        },
      ];
      config.stats = [...config.stats, stat('agility', 'Agility', 'AGI', 'skills.melee')];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.map((issue) => issue.message)).toContain(
        'Stat "Agility": Namespace not available here: skills'
      );
    });

    it('reports a cycle in a ruleset whose ids are UUIDs (CR-01)', () => {
      // The shape every saved configuration actually has: ids minted by `crypto.randomUUID()`,
      // formulas in display form. The detector used to key nodes by id and edges by spelling, so
      // this exact ruleset validated clean.
      const alphaId = '7c22b0f1-0000-4000-8000-000000000001';
      const betaId = '7c22b0f1-0000-4000-8000-000000000002';

      const config = createMinimalConfig();
      config.stats = [
        ...config.stats,
        stat(alphaId, 'Alpha', 'ALP', 'stats.beta + 1'),
        stat(betaId, 'Beta', 'BET', 'ALP * 2'),
      ];

      const result = validateConfiguration(config);
      const cycles = result.errors.filter((issue) => issue.category === 'Circular Dependency');

      expect(result.isValid).toBe(false);
      expect(cycles).toHaveLength(1);
      // Named, not id'd — the chain is node ids spelled back out through each node's label
      expect(cycles[0].message).toMatch(
        /Circular dependency detected: (Alpha → Beta → Alpha|Beta → Alpha → Beta)/
      );
    });

    it('leaves an acyclic UUID-keyed ruleset alone (CR-01)', () => {
      const config = createMinimalConfig();
      config.stats = [
        ...config.stats,
        stat('7c22b0f1-0000-4000-8000-000000000003', 'Alpha', 'ALP', 'STR + 1'),
        stat('7c22b0f1-0000-4000-8000-000000000004', 'Beta', 'BET', 'stats.alpha * 2'),
      ];

      const result = validateConfiguration(config);

      expect(result.errors.filter((issue) => issue.category === 'Circular Dependency')).toEqual([]);
    });
  });

  describe('Reference validation errors', () => {
    it('should detect invalid material category reference', () => {
      const config = createMinimalConfig();
      config.materials = [
        {
          id: 'iron',
          name: 'Iron',
          description: '',
          categoryId: 'nonexistent',
          levels: [],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].category).toBe('Reference Validation');
      expect(result.errors[0].message).toContain('Iron');
      expect(result.errors[0].message).toContain('nonexistent');
    });

    it('should detect invalid equipment slot type reference', () => {
      const config = createMinimalConfig();
      config.items = [
        {
          id: 'helmet',
          name: 'Helmet',
          description: '',
          equipmentSlotType: 'nonexistent',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Helmet');
      expect(result.errors[0].message).toContain('nonexistent');
    });

    it('reports nothing about what an item is made of, which is no longer a ruleset fact', () => {
      // TICKET-INV-05 retired the template's fused `materialId` / `materialLevel`, so the two cases
      // that used to live here — a dangling material and a dangling tier — have no `Configuration`
      // reference left to dangle. The same question is asked of a *character's* composed record, and
      // answered by the engine granting nothing and by INV-06's picker refusing the rung; neither is
      // visible to a report that reads a ruleset.
      const config = createMinimalConfig();
      config.items = [{ id: 'sword', name: 'Sword', description: '' }];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect a dangling stat reference in material bonuses (TICKET-MAT-01)', () => {
      const config = createMinimalConfig();
      config.materialCategories = [{ id: 'metals', name: 'Metals', description: '' }];
      config.currencyTiers = [{ id: 'gold', name: 'Gold', order: 0, conversionToNext: 1 }];
      config.materials = [
        {
          id: 'iron',
          name: 'Iron',
          description: '',
          categoryId: 'metals',
          levels: [
            {
              level: 1,
              name: 'Iron',
              bonuses: [{ statId: 'INVALID', modifier: 2 }],
              value: { tierId: 'gold', amount: 10 },
            },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Iron');
      expect(result.errors[0].message).toContain('INVALID');
    });

    it('should refuse a material bonus that targets a derived stat (TICKET-MAT-01)', () => {
      // A derived stat's formula is its only source, so a modifier there would be a term the
      // composition never applies — silently, which is the worst kind of wrong number
      const config = createMinimalConfig();
      config.stats = [
        ...config.stats,
        {
          id: 'apt',
          name: 'APT',
          abbreviation: 'APT',
          description: '',
          order: 9,
          countsTowardTotal: false,
          isResource: false,
          rounding: 'none',
          formula: 'STR / 2',
        },
      ];
      config.materialCategories = [{ id: 'metals', name: 'Metals', description: '' }];
      config.currencyTiers = [{ id: 'gold', name: 'Gold', order: 0, conversionToNext: 1 }];
      config.materials = [
        {
          id: 'iron',
          name: 'Iron',
          description: '',
          categoryId: 'metals',
          levels: [
            {
              level: 1,
              name: 'Iron',
              bonuses: [{ statId: 'apt', modifier: 2 }],
              value: { tierId: 'gold', amount: 10 },
            },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('APT');
      expect(result.errors[0].message).toContain('derived stat');
    });

    it('should detect invalid currency tier reference in material', () => {
      const config = createMinimalConfig();
      config.materialCategories = [{ id: 'metals', name: 'Metals', description: '' }];
      config.materials = [
        {
          id: 'iron',
          name: 'Iron',
          description: '',
          categoryId: 'metals',
          levels: [
            {
              level: 1,
              name: 'Iron',
              bonuses: [],
              value: { tierId: 'nonexistent', amount: 10 },
            },
          ],
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Iron');
      expect(result.errors[0].message).toContain('nonexistent');
    });

    it('should detect a race stat block naming a stat id the ruleset does not define', () => {
      const config = createMinimalConfig();
      config.races = [
        {
          id: 'elf',
          name: 'Elf',
          description: '',
          statValues: { INVALID: 2 },
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain('Elf');
      expect(result.errors[0].message).toContain('INVALID');
    });

    it('should accept a race stat block that names only some of the stats', () => {
      // The absent-reads-0 rule is not a validation hole: saying nothing about a stat is a valid
      // block, and only a key naming a *non-existent* stat is an error (TICKET-RACE-01)
      const config = createMinimalConfig();
      config.races = [{ id: 'elf', name: 'Elf', description: '', statValues: {} }];

      expect(validateConfiguration(config).errors).toEqual([]);
    });
  });

  describe('Uniqueness validation', () => {
    it('should detect two stats sharing an abbreviation', () => {
      // The flat space holds **stat abbreviations and nothing else** since TICKET-ROLL-06: a
      // `Skill` left it in SKL-02 and the combat codes went with the entity, so the only collision
      // left to detect is between two stats
      const config = createMinimalConfig();
      config.stats = [...config.stats, stat('strike', 'Strike', 'STR')];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].category).toBe('Uniqueness Validation');
      expect(result.errors[0].message).toContain('STR');
      expect(result.errors[0].message).toContain('Strength');
      expect(result.errors[0].message).toContain('Strike');
    });

    it('lets two skills share a name-shaped spelling without colliding on a code', () => {
      // The sheet genuinely has `skinning` and `Skinning` (Concept 02's import note). They slug
      // the same way, but neither occupies the flat space, so uniqueness has nothing to refuse.
      const config = createMinimalConfig();
      config.skills = [
        { id: 'a', name: 'skinning', description: '', statWeights: [] },
        { id: 'b', name: 'Skinning', description: '', statWeights: [] },
      ];

      expect(validateConfiguration(config).errors).toEqual([]);
    });

    it('should detect two stats sharing one abbreviation', () => {
      const config = createMinimalConfig();
      config.stats = [...config.stats, stat('str2', 'Strong', 'STR')];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].message).toContain('STR');
    });
  });

  describe('Warnings', () => {
    it('should warn about duplicate currency tier orders', () => {
      const config = createMinimalConfig();
      config.currencyTiers = [
        { id: 'copper', name: 'Copper', order: 0, conversionToNext: 10 },
        { id: 'silver', name: 'Silver', order: 0, conversionToNext: 10 },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].message).toContain('duplicate order');
    });

    it('should warn about gaps in currency tier ordering', () => {
      const config = createMinimalConfig();
      config.currencyTiers = [
        { id: 'copper', name: 'Copper', order: 0, conversionToNext: 10 },
        { id: 'gold', name: 'Gold', order: 5, conversionToNext: 10 },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].message).toContain('gaps');
    });
  });

  /**
   * Concept 02's three rules, each at the severity the page asks for. The severities are the point
   * of the group: a ruleset that reports everything as a warning teaches the User to skip warnings.
   */
  describe('skill validation (Concept 02, TICKET-SKL-03)', () => {
    function skill(id: string, name: string, statWeights: { statId: string; weight: number }[]) {
      return { id, name, description: '', statWeights };
    }

    it('should warn that a skill with no weights is worth only what the Player invests', () => {
      const config = createMinimalConfig();
      config.skills = [skill('s1', 'Meditation', [])];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toMatchObject({
        severity: 'warning',
        entityType: 'skill',
        entityId: 's1',
      });
      expect(result.warnings[0].message).toContain('no stat weights');
    });

    it('should report a weight sum above 0.5 as information, not as a problem', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Overweighted', [
          { statId: 'STR', weight: 0.5 },
          { statId: 'DEX', weight: 0.4 },
        ]),
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
      expect(result.information).toHaveLength(1);
      expect(result.information[0]).toMatchObject({
        severity: 'information',
        category: 'Balance',
        entityId: 's1',
      });
      expect(result.information[0].message).toContain('0.9');
    });

    it('should leave a skill weighted the way the sheet weighs its own alone', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Cooking', [
          { statId: 'STR', weight: 0.2 },
          { statId: 'DEX', weight: 0.1 },
        ]),
        skill('s2', 'Hiding', [{ statId: 'DEX', weight: 0.3 }]),
        // Exactly at the boundary — 0.5 is the top of the observed range, not past it
        skill('s3', 'Edge', [{ statId: 'STR', weight: 0.5 }]),
      ];

      const result = validateConfiguration(config);

      expect(result.information).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
    });

    it('should state a weight sum without floating-point noise', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Noisy', [
          { statId: 'STR', weight: 0.6 },
          { statId: 'DEX', weight: 0.1 },
        ]),
      ];

      const result = validateConfiguration(config);

      // 0.6 + 0.1 is 0.7000000000000001 in binary floating point
      expect(result.information[0].message).toContain('0.7');
      expect(result.information[0].message).not.toContain('0.7000');
    });

    it('should warn about names that differ only by case, naming both', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'skinning', [{ statId: 'STR', weight: 0.2 }]),
        skill('s2', 'Skinning', [{ statId: 'DEX', weight: 0.2 }]),
      ];

      const result = validateConfiguration(config);

      // Never an error: the sheet genuinely holds both, and a skill left the flat formula space in
      // TICKET-SKL-02, so two skills sharing a spelling collide with nothing
      expect(result.isValid).toBe(true);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].severity).toBe('warning');
      expect(result.warnings[0].message).toContain('"skinning"');
      expect(result.warnings[0].message).toContain('"Skinning"');
    });

    it('should treat surrounding whitespace as a near-duplicate too', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Charm', [{ statId: 'STR', weight: 0.2 }]),
        skill('s2', ' Charm ', [{ statId: 'DEX', weight: 0.2 }]),
      ];

      const result = validateConfiguration(config);

      expect(result.warnings).toHaveLength(1);
    });

    it('should raise one warning per colliding group rather than one per skill', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Charm', [{ statId: 'STR', weight: 0.2 }]),
        skill('s2', 'charm', [{ statId: 'STR', weight: 0.2 }]),
        skill('s3', 'CHARM', [{ statId: 'STR', weight: 0.2 }]),
      ];

      const result = validateConfiguration(config);

      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].message).toContain('"CHARM"');
    });

    it('should not flag skills whose names merely resemble one another', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Cooking', [{ statId: 'STR', weight: 0.2 }]),
        skill('s2', 'Cooling', [{ statId: 'STR', weight: 0.2 }]),
      ];

      const result = validateConfiguration(config);

      expect(result.warnings).toHaveLength(0);
    });

    it('should warn when two names differ but slug the same (CR-18)', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'Fire making', [{ statId: 'STR', weight: 0.2 }]),
        skill('s2', 'Fire-making', [{ statId: 'DEX', weight: 0.2 }]),
      ];

      const result = validateConfiguration(config);

      // Different lowercased strings, so the old comparison said nothing — while both are written
      // `skills.fire_making` and only the first answers
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].message).toContain('skills.fire_making');
      expect(result.warnings[0].message).toContain('"Fire making"');
      expect(result.warnings[0].message).toContain('"Fire-making"');
    });

    it('should name the entity a formula actually answers with (CR-18)', () => {
      const config = createMinimalConfig();
      config.skills = [
        skill('s1', 'skinning', [{ statId: 'STR', weight: 0.2 }]),
        skill('s2', 'Skinning', [{ statId: 'DEX', weight: 0.2 }]),
      ];

      const result = validateConfiguration(config);

      // First-wins is the documented contract and the sheet depends on it — the deliverable is
      // saying so, since resolution succeeds and nothing else tells the User which one won
      expect(result.warnings[0].message).toContain(
        'so "skinning" is the one any formula naming it answers with'
      );
    });

    it('should warn about colliding stat names, which had no check at all (CR-18)', () => {
      const config = createMinimalConfig();
      config.stats = [
        stat('s1', 'Max Health', 'MHP'),
        stat('s2', 'Max health', 'MXH'),
        stat('DEX', 'Dexterity', 'DEX'),
      ];

      const result = validateConfiguration(config);

      // Distinct abbreviations, so `statAbbreviationIssues` is quiet — but both are
      // `stats.max_health`, and a formula naming it silently reads the first
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].entityType).toBe('stat');
      expect(result.warnings[0].message).toContain('stats.max_health');
    });
  });

  describe('Multiple errors', () => {
    it('should report all errors in a configuration', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strong',
          abbreviation: 'STR',
          description: '',
          order: 1,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'INVALID1',
        },
        {
          id: 'mp',
          name: 'Mana',
          abbreviation: 'MAN',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'INVALID2',
        },
      ];
      config.items = [
        {
          id: 'item1',
          name: 'Item 1',
          description: '',
          equipmentSlotType: 'nonexistent1',
        },
        {
          id: 'item2',
          name: 'Item 2',
          description: '',
          equipmentSlotType: 'nonexistent2',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('Validation report structure', () => {
    it('should include timestamp in validation report', () => {
      const config = createMinimalConfig();
      const result = validateConfiguration(config);

      expect(result.timestamp).toBeDefined();
      expect(new Date(result.timestamp).getTime()).toBeGreaterThan(0);
    });

    it('should include entity information in errors', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'INVALID',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.errors[0].entityType).toBe('stat');
      expect(result.errors[0].entityId).toBe('hp');
      expect(result.errors[0].entityName).toBe('Health');
    });
  });

  describe('namespace scoping on import (TICKET-FORM-04)', () => {
    // The import-time report and the save-time guard must answer the same question the same
    // way. Both read `scopeFor`; if this file ever hardcodes the rule again, these fail.
    it('reports an unknown namespace in an imported stat formula', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'wibble.thing',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.errors.some((e) => e.message.includes('Unknown namespace: wibble'))).toBe(true);
    });

    it('reports an unknown member in an imported stat formula', () => {
      const config = createMinimalConfig();
      config.stats = [
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'stats.bogus',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.errors.some((e) => e.message.includes('Unknown member: stats.bogus'))).toBe(
        true
      );
    });

    it('reports a namespace that is out of scope for a curve generator', () => {
      // The narrowest row of the scope table now that the speciality attachment point is gone
      // (TICKET-SKL-02): a generator fills a table, so it sees `const` and its row key, not stats
      const config = createMinimalConfig();
      config.curves = [
        {
          id: 'id-xp',
          name: 'xp_thresholds',
          displayName: 'XP thresholds',
          description: '',
          keyName: 'level',
          columns: [{ id: 'col', name: 'xp_required', generator: 'stats.strength * key' }],
          rows: [{ key: 1, values: [0] }],
          interpolation: 'step',
          outOfRange: 'error',
          lookupDirection: 'reverse',
        },
      ];

      const result = validateConfiguration(config);

      expect(
        result.errors.some((e) => e.message.includes('Namespace not available here: stats'))
      ).toBe(true);
    });

    it('accepts an in-scope namespaced reference', () => {
      const config = createMinimalConfig();
      // A stat is written by its display spelling — a slug of its name — not by its id, which
      // only the stored form carries (TICKET-REF-01).
      config.stats = [
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'STR',
          name: 'Strength',
          abbreviation: 'STR',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
        {
          id: 'hp',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'STR * 10',
        },
        {
          id: 'armour',
          name: 'Armour',
          abbreviation: 'ARM',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'stats.health / 2',
        },
      ];

      const result = validateConfiguration(config);

      expect(result.errors.filter((e) => e.category === 'Formula Validation')).toEqual([]);
    });
  });

  describe('curve tables (TICKET-CRV-01)', () => {
    /** A sound curve, so each case states only what it breaks */
    function withCurve(overrides: Partial<Curve> = {}): Configuration {
      const config = createMinimalConfig();
      config.curves = [
        {
          id: 'id-growth',
          name: 'growth',
          displayName: 'Growth',
          description: '',
          keyName: 'level',
          columns: [{ id: 'col', name: 'value' }],
          rows: [
            { key: 1, values: [10] },
            { key: 2, values: [20] },
            { key: 3, values: [30] },
          ],
          interpolation: 'step',
          outOfRange: 'clamp',
          lookupDirection: 'forward',
          ...overrides,
        },
      ];
      return config;
    }

    function curveIssues(config: Configuration) {
      const report = validateConfiguration(config);
      return {
        errors: report.errors.filter((issue) => issue.category === 'Curve Validation'),
        warnings: report.warnings.filter((issue) => issue.category === 'Curve Validation'),
      };
    }

    it('accepts a sound table', () => {
      const { errors, warnings } = curveIssues(withCurve());

      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);
    });

    it('reports a duplicate key, naming the key column', () => {
      const { errors } = curveIssues(
        withCurve({
          rows: [
            { key: 1, values: [10] },
            { key: 1, values: [20] },
          ],
        })
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain('more than one row for level 1');
      expect(errors[0].entityId).toBe('id-growth');
    });

    it('reports rows that are not sorted by key', () => {
      const { errors } = curveIssues(
        withCurve({
          rows: [
            { key: 3, values: [30] },
            { key: 1, values: [10] },
          ],
        })
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain('not sorted');
    });

    it('reports a row with the wrong number of values', () => {
      const { errors } = curveIssues(withCurve({ rows: [{ key: 1, values: [10, 20] }] }));

      expect(errors.map((issue) => issue.message)).toEqual([
        expect.stringContaining('2 value(s) for 1 column(s)'),
      ]);
    });

    it('reports a curve with no value columns', () => {
      const { errors } = curveIssues(withCurve({ columns: [], rows: [] }));

      expect(errors.map((issue) => issue.message)).toEqual([
        expect.stringContaining('no value columns'),
      ]);
    });

    it('warns about a gap that silently collapses a wide band onto one value', () => {
      const { errors, warnings } = curveIssues(
        withCurve({
          rows: [
            { key: 1, values: [10] },
            { key: 2, values: [20] },
            { key: 90, values: [30] },
          ],
        })
      );

      // A warning, not an error — the challenge-rating table is deliberately this shape
      expect(errors).toEqual([]);
      expect(warnings).toHaveLength(1);
      expect(warnings[0].message).toContain('jumps from 2 to 90');
    });

    it('reports a reverse curve whose value column doubles back', () => {
      const { errors } = curveIssues(
        withCurve({
          lookupDirection: 'reverse',
          rows: [
            { key: 1, values: [500] },
            { key: 2, values: [100] },
            { key: 3, values: [900] },
          ],
        })
      );

      // A reverse lookup over a column that decreases has two equally correct answers
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain('must not decrease');
      expect(errors[0].message).toContain('drops from 500 to 100');
    });

    it('accepts a reverse curve whose value column ascends', () => {
      const { errors } = curveIssues(
        withCurve({
          lookupDirection: 'reverse',
          rows: [
            { key: 1, values: [0] },
            { key: 2, values: [300] },
            { key: 3, values: [900] },
          ],
        })
      );

      expect(errors).toEqual([]);
    });

    it('leaves a forward curve free to decrease — only the read axis has to ascend', () => {
      const { errors } = curveIssues(
        withCurve({
          rows: [
            { key: 1, values: [30] },
            { key: 2, values: [20] },
            { key: 3, values: [10] },
          ],
        })
      );

      expect(errors).toEqual([]);
    });

    it('reports a generator formula that would not produce a number (TICKET-CRV-02)', () => {
      const { errors } = curveIssues(
        withCurve({ columns: [{ id: 'col', name: 'value', generator: 'const.nope * key' }] })
      );

      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain('column "value" generator');
      expect(errors[0].message).toContain('const.nope');
    });

    it('accepts a generator naming the row key and a configured constant', () => {
      const config = withCurve({
        columns: [{ id: 'col', name: 'value', generator: 'const.step * (key + 1)' }],
      });
      config.constants = [
        {
          id: 'id-step',
          name: 'step',
          displayName: 'Step',
          description: 'Growth per level',
          value: 5,
        },
      ];

      expect(curveIssues(config).errors).toEqual([]);
    });

    it('refuses a generator reaching for a skill code, which a table cannot see', () => {
      const config = withCurve({
        columns: [{ id: 'col', name: 'value', generator: 'STR * 2' }],
      });
      expect(curveIssues(config).errors[0].message).toContain('Undefined variable: STR');
    });

    it('does not warn about gaps when the curve interpolates', () => {
      const { warnings } = curveIssues(
        withCurve({
          interpolation: 'linear',
          rows: [
            { key: 1, values: [10] },
            { key: 2, values: [20] },
            { key: 90, values: [30] },
          ],
        })
      );

      expect(warnings).toEqual([]);
    });
  });

  describe('creature identity against the vocabularies (TICKET-RACE-05)', () => {
    /** A ruleset holding one race, so each case says only what it is about */
    function withRace(race: Partial<Configuration['races'][number]>): Configuration {
      const config = createMinimalConfig();
      config.races = [{ id: 'race-1', name: 'Ducklets', description: '', statValues: {}, ...race }];
      return config;
    }

    it('should say nothing when the race names a term the vocabulary holds', () => {
      const config = withRace({ type: 'type-humaniod', size: 'size-medium' });
      config.creatureTypes = [
        { id: 'type-humaniod', name: 'humaniod' },
        { id: 'type-construct', name: 'construct' },
      ];
      config.creatureSizes = [
        { id: 'size-small', name: 'small' },
        { id: 'size-medium', name: 'medium' },
      ];

      const report = validateConfiguration(config);

      expect(report.warnings).toEqual([]);
      expect(report.isValid).toBe(true);
    });

    it('should warn when a race names a creature type the vocabulary has lost', () => {
      const config = withRace({ type: 'type-ooze' });
      config.creatureTypes = [{ id: 'type-humaniod', name: 'humaniod' }];

      const report = validateConfiguration(config);

      expect(report.warnings).toHaveLength(1);
      expect(report.warnings[0].message).toContain('non-existent creature type: type-ooze');
      expect(report.warnings[0].entityId).toBe('race-1');
      // A finding, never a refusal: nothing derives from a creature type
      expect(report.isValid).toBe(true);
    });

    it('should warn about a size the same way, and about both at once', () => {
      const config = withRace({ type: 'type-ooze', size: 'size-colossal' });
      config.creatureTypes = [{ id: 'type-humaniod', name: 'humaniod' }];
      config.creatureSizes = [{ id: 'size-small', name: 'small' }];

      const report = validateConfiguration(config);
      const messages = report.warnings.map((issue) => issue.message);

      expect(messages).toHaveLength(2);
      const namesSize = messages.some((message) =>
        message.includes('non-existent size: size-colossal')
      );
      expect(namesSize).toBe(true);
    });

    it('should warn about an id held against a ruleset that names no vocabulary at all', () => {
      // The carve-out TICKET-RACE-03 had — *a ruleset with no list validates nothing* — is
      // deliberately **gone**. It existed because a race then held a word, which against an empty
      // vocabulary might have been a one-off rather than a mistake; an id can only have come from a
      // row that once existed, so a ruleset that has lost the whole list is the case worth reporting
      const config = withRace({ type: 'type-ooze', size: 'size-colossal' });

      const report = validateConfiguration(config);
      const messages = report.warnings.map((issue) => issue.message);

      expect(messages).toHaveLength(2);
      expect(report.isValid).toBe(true);
    });

    it('should warn about an id held against an empty vocabulary', () => {
      const config = withRace({ type: 'type-ooze' });
      config.creatureTypes = [];

      const report = validateConfiguration(config);

      expect(report.warnings).toHaveLength(1);
    });

    it('should say nothing about a race that states no identity at all', () => {
      const config = withRace({});
      config.creatureTypes = [{ id: 'type-humaniod', name: 'humaniod' }];
      config.creatureSizes = [{ id: 'size-medium', name: 'medium' }];

      const report = validateConfiguration(config);

      expect(report.warnings).toEqual([]);
    });
  });

  describe('inlays (v4 systems/10, TICKET-INL-01)', () => {
    /** A ruleset holding one gem family, so each case says only what it is about */
    function withInlay(tiers: InlayTier[]): Configuration {
      const config = createMinimalConfig();
      config.inlays = [
        { id: 'zircon', name: 'Zircon', description: '', group: 'Common Gems', tiers },
      ];
      return config;
    }

    it('should say nothing about grants naming stats the ruleset defines', () => {
      const config = withInlay([{ tier: 1, bonuses: [{ statId: 'DEX', modifier: 1 }] }]);

      const report = validateConfiguration(config);

      expect(report.isValid).toBe(true);
      expect(report.errors).toEqual([]);
    });

    it('should report a grant naming a stat that does not exist', () => {
      const config = withInlay([{ tier: 4, bonuses: [{ statId: 'MANA', modifier: 400 }] }]);

      const report = validateConfiguration(config);

      expect(report.isValid).toBe(false);
      expect(report.errors[0].message).toContain('Inlay "Zircon" tier 4');
      expect(report.errors[0].message).toContain('MANA');
      expect(report.errors[0].entityId).toBe('zircon');
    });

    it('should report a grant on a derived stat, whose formula is its only source', () => {
      const config = withInlay([{ tier: 1, bonuses: [{ statId: 'APT', modifier: 2 }] }]);
      config.stats = [...config.stats, stat('APT', 'Actions', 'APT', 'DEX / 2')];

      const report = validateConfiguration(config);

      expect(report.isValid).toBe(false);
      expect(report.errors[0].message).toContain('which is a derived stat');
    });

    it('should say nothing about a ladder with a gap in it', () => {
      // Zircon's tenth row is blank in the sheet, so a family that skips a rung is data rather than
      // a defect — flagging it would put a permanent warning on a correctly imported corpus
      const config = withInlay([
        { tier: 1, bonuses: [{ statId: 'DEX', modifier: 1 }] },
        { tier: 9, bonuses: [{ statId: 'DEX', modifier: 9 }] },
      ]);

      const report = validateConfiguration(config);

      expect(report.isValid).toBe(true);
      expect(report.warnings).toEqual([]);
      expect(report.information).toEqual([]);
    });

    it('should report two families sharing an id', () => {
      const config = withInlay([]);
      const [first] = config.inlays ?? [];
      config.inlays = [first, { ...first, name: 'Obsidian' }];

      const messages = validateConfiguration(config).errors.map((issue) => issue.message);

      expect(messages.some((message) => message.includes('2 inlays share the id'))).toBe(true);
    });

    it('should validate nothing when the ruleset names no inlays', () => {
      const config = createMinimalConfig();

      expect(validateConfiguration(config).isValid).toBe(true);
    });
  });

  describe('spells (v4 systems/13, TICKET-SPL-01)', () => {
    /** A ruleset holding one spell, so each case says only what it is about */
    function withSpells(spells: Spell[]): Configuration {
      const config = createMinimalConfig();
      config.spells = spells;
      return config;
    }

    const acidSplash: Spell = {
      id: 'acid-splash',
      name: 'Acid Splash',
      rangeTime: '60f',
      effectTemplate: 'lowers the endurance of creatures hit by 3',
    };

    it('should validate nothing when the ruleset names no spells', () => {
      const config = createMinimalConfig();

      expect(validateConfiguration(config).isValid).toBe(true);
    });

    it('should say nothing about a spell whose effect is plain prose', () => {
      // 92 of the workbook's 418 effects have no placeholder at all, so a report that found
      // anything to say here would put a permanent finding on most of the compendium
      const report = validateConfiguration(withSpells([acidSplash]));

      expect(report.isValid).toBe(true);
      expect(report.errors).toEqual([]);
      expect(report.warnings).toEqual([]);
    });

    it('should say nothing about a placeholder that resolves (TICKET-SPL-03)', () => {
      const templated = { ...acidSplash, effectTemplate: 'lowers endurance by {STR}' };

      expect(validateConfiguration(withSpells([templated])).isValid).toBe(true);
    });

    it('should report a placeholder naming a stat the ruleset does not have', () => {
      // The placeholder is quoted because a sentence with three of them has to say which
      const broken = { ...acidSplash, effectTemplate: 'lowers endurance by {stats.nonesuch}' };

      const messages = validateConfiguration(withSpells([broken])).errors.map(
        (issue) => issue.message
      );

      expect(messages).toContain(
        'Spell "Acid Splash" effect {stats.nonesuch}: Unknown member: stats.nonesuch'
      );
    });

    it('should report every broken placeholder, not only the first', () => {
      // A User fixing one at a time would otherwise meet the same dialog three times
      const broken = { ...acidSplash, effectTemplate: '{stats.a} and {stats.b} and {STR}' };

      const messages = validateConfiguration(withSpells([broken])).errors.map(
        (issue) => issue.message
      );

      expect(messages.filter((message) => message.startsWith('Spell "Acid Splash"'))).toHaveLength(
        2
      );
    });

    it('should not read the prose as a formula', () => {
      // The whole reason the split lives in `template.ts`: handed this sentence, `validateFormula`
      // would report every English word as an undefined variable
      const wordy = {
        ...acidSplash,
        effectTemplate: 'The target is knocked prone and gains STR for an hour.',
      };

      expect(validateConfiguration(withSpells([wordy])).isValid).toBe(true);
    });

    it('should not let a spell effect create a circular dependency (TICKET-SPL-03)', () => {
      // The cycle-safety half of the new attachment point. Nothing in a ruleset can reference a
      // spell, and an effect is read at display time after both calculator passes — so a spell
      // reading a derived stat that reads another stat closes no loop, whatever it names.
      const config = withSpells([{ ...acidSplash, effectTemplate: '{stats.constitution} damage' }]);
      config.stats = config.stats.map((candidate) =>
        candidate.id === 'CON' ? { ...candidate, formula: 'STR * 2' } : candidate
      );

      const report = validateConfiguration(config);

      expect(report.errors.filter((issue) => issue.category === 'Circular Dependency')).toEqual([]);
      expect(report.isValid).toBe(true);
    });

    it('should say nothing about a spell with no cost, no range and no effect', () => {
      // All three absences are rows the source workbook actually has, so reporting any of them
      // would put a permanent finding on a correctly imported compendium
      const unstated: Spell = {
        id: 'gap',
        name: 'mighty fortress',
        rangeTime: '',
        effectTemplate: '',
      };

      const report = validateConfiguration(withSpells([unstated]));

      expect(report.isValid).toBe(true);
      expect(report.warnings).toEqual([]);
      expect(report.information).toEqual([]);
    });

    describe('costs against the pools the ruleset has (TICKET-SPL-04)', () => {
      /** The one resource the base fixture lacks, so a sound cost has something to point at */
      const manaPool = { ...stat('MANA', 'Mana', 'MAN'), isResource: true };

      /** The base ruleset with a real pool, and one spell priced however the case needs */
      function pricedIn(resourceStatId: string): Configuration {
        const config = createMinimalConfig();
        config.stats = [...config.stats, manaPool];
        config.spells = [{ ...acidSplash, costs: [{ resourceStatId, amount: 90 }] }];

        return config;
      }

      it('should say nothing about a cost naming a real pool', () => {
        const priced = pricedIn(manaPool.id);
        const report = validateConfiguration(priced);

        expect(report.isValid).toBe(true);
        expect(report.warnings).toEqual([]);
      });

      it('should warn about a negative cost, which would raise the pool rather than spend it', () => {
        // The gate refuses one on import and the form drops one on save, so this catches a document
        // that predates both. It matters because the spend is one spread rather than a clamped
        // write since SPL-04 — a negative would push the pool past its maximum (Requirement 14.3).
        const config = pricedIn(manaPool.id);
        config.spells = [{ ...acidSplash, costs: [{ resourceStatId: manaPool.id, amount: -50 }] }];

        const report = validateConfiguration(config);
        const messages = report.warnings.map((warning) => warning.message);

        expect(report.isValid).toBe(true);
        expect(messages).toContain(
          'Spell "Acid Splash" is priced at -50 in "Mana", which would raise the pool rather than spend it'
        );
      });

      it('should warn about a cost naming a stat the ruleset no longer has', () => {
        const missing = pricedIn('stat-gone');
        const report = validateConfiguration(missing);
        const messages = report.warnings.map((warning) => warning.message);

        // A warning, not an error: the ruleset loads and every other spell casts. Only *this*
        // spell is refused, which is a state the User would want to fix rather than be stopped by.
        expect(report.isValid).toBe(true);
        expect(messages).toContain('Spell "Acid Splash" references non-existent stat: stat-gone');
      });

      it('should warn about a cost priced in a stat that is not a pool', () => {
        // An invested stat is a number a character *has*, not one they spend — there is no current
        // value for a cast to come out of, so `spendSpellCost` refuses it
        const investedOnly = pricedIn('STR');
        const report = validateConfiguration(investedOnly);
        const messages = report.warnings.map((warning) => warning.message);

        expect(messages).toContain(
          'Spell "Acid Splash" is priced in "Strength", which is not a resource pool'
        );
      });

      it('should report every broken cost row, not only the first', () => {
        const config = createMinimalConfig();
        config.stats = [...config.stats, manaPool];
        config.spells = [
          {
            ...acidSplash,
            costs: [
              { resourceStatId: 'stat-gone', amount: 90 },
              { resourceStatId: 'STR', amount: 2 },
            ],
          },
        ];

        const report = validateConfiguration(config);

        expect(report.warnings).toHaveLength(2);
      });
    });

    it('should say nothing about two spells sharing a name, which the sheet does', () => {
      // A `Skill`'s rule (TICKET-SKL-02): nothing reaches a spell from a formula, so two spellings
      // of one name collide with nothing and are the User's to keep
      const twin = { ...acidSplash, id: 'acid-splash-2', name: 'Acid Splash' };

      const report = validateConfiguration(withSpells([acidSplash, twin]));

      expect(report.isValid).toBe(true);
    });

    it('should report two spells sharing an id, which makes a delete ambiguous', () => {
      const twin = { ...acidSplash, name: 'Acid Splash (variant)' };

      const messages = validateConfiguration(withSpells([acidSplash, twin])).errors.map(
        (issue) => issue.message
      );

      expect(messages.some((message) => message.includes('2 spells share the id'))).toBe(true);
    });
  });

  describe('passive effects (v4 systems/14, TICKET-PAS-01)', () => {
    function withPassives(passives: Passive[]): Configuration {
      const config = createMinimalConfig();
      config.passives = passives;
      return config;
    }

    const charmImmunity: Passive = {
      id: 'passive-charmed',
      name: 'Charm immunity',
      effectText: 'You cannot be charmed.',
    };

    it('should validate nothing when the ruleset names no passives', () => {
      expect(validateConfiguration(createMinimalConfig()).isValid).toBe(true);
    });

    it('should say nothing about a passive whose effect is plain prose', () => {
      // 24 of the sheet's 26 are exactly this, so a report that found something to say here would
      // put a permanent finding on almost the whole catalog
      const report = validateConfiguration(withPassives([charmImmunity]));

      expect(report.isValid).toBe(true);
      expect(report.errors).toEqual([]);
      expect(report.warnings).toEqual([]);
    });

    it('should say nothing about a placeholder that resolves', () => {
      const blindsight = { ...charmImmunity, effectText: 'blindsight out to {STR} feet' };

      expect(validateConfiguration(withPassives([blindsight])).isValid).toBe(true);
    });

    it('should report a placeholder naming a stat the ruleset does not have', () => {
      const broken = { ...charmImmunity, effectText: 'out to {stats.nonesuch} feet' };

      const messages = validateConfiguration(withPassives([broken])).errors.map(
        (issue) => issue.message
      );

      expect(messages).toContain(
        'Passive "Charm immunity" effect {stats.nonesuch}: Unknown member: stats.nonesuch'
      );
    });

    it('should not read the prose as a formula', () => {
      const wordy = { ...charmImmunity, effectText: 'The holder gains STR against poison.' };

      expect(validateConfiguration(withPassives([wordy])).isValid).toBe(true);
    });

    it('should say nothing about two passives sharing a name, which the sheet does four times', () => {
      // The poison-resistance ladder appears twice in the source tab, rows 7-10 and 15-18. The
      // sheet wins (v4 D1), so the duplicate names stand.
      const twin = { ...charmImmunity, id: 'passive-charmed-2' };

      expect(validateConfiguration(withPassives([charmImmunity, twin])).isValid).toBe(true);
    });

    it('should report two passives sharing an id, which makes a revoke ambiguous', () => {
      const twin = { ...charmImmunity, name: 'Charm immunity (greater)' };

      const messages = validateConfiguration(withPassives([charmImmunity, twin])).errors.map(
        (issue) => issue.message
      );

      expect(messages.some((message) => message.includes('2 passives share the id'))).toBe(true);
    });
  });

  describe('archetypes (TICKET-ARC-01)', () => {
    /** Two stats and a `point_buy` curve with all three affinity columns — the seeded shape */
    function withArchetypes(overrides: Partial<Configuration> = {}): Configuration {
      const config = createMinimalConfig();
      config.stats = [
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
          id: 'dex-id',
          name: 'Dexterity',
          abbreviation: 'DEX',
          description: '',
          order: 1,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
        },
      ];
      config.curves = [
        {
          id: 'id-point-buy',
          name: 'point_buy',
          displayName: 'Point buy',
          description: '',
          keyName: 'points',
          columns: [
            { id: 'col-non', name: 'non' },
            { id: 'col-sub', name: 'sub' },
            { id: 'col-main', name: 'main' },
          ],
          rows: [{ key: 1, values: [1, 1, 1] }],
          interpolation: 'step',
          outOfRange: 'clamp',
          lookupDirection: 'forward',
        },
      ];
      config.archetypes = [
        {
          id: 'strong',
          name: 'Strong',
          description: '',
          statAffinity: { 'str-id': 'main', 'dex-id': 'non' },
        },
      ];
      return { ...config, ...overrides };
    }

    it('should accept an archetype tagging every configured stat', () => {
      const result = validateConfiguration(withArchetypes());

      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
    });

    it('should warn that an untagged stat defaults to non', () => {
      const config = withArchetypes();
      config.archetypes = [
        { id: 'strong', name: 'Strong', description: '', statAffinity: { 'str-id': 'main' } },
      ];

      const { warnings } = validateConfiguration(config);

      // Concept 03's default is applied either way; the point is that the User is told it was
      expect(warnings.some((issue) => issue.message.includes('does not tag DEX'))).toBe(true);
      expect(warnings.some((issue) => issue.message.includes('defaults to "non"'))).toBe(true);
    });

    it('should name every untagged stat in one warning rather than one each', () => {
      const config = withArchetypes();
      config.archetypes = [{ id: 'blank', name: 'Blank', description: '', statAffinity: {} }];

      const { warnings } = validateConfiguration(config);
      const untagged = warnings.filter((issue) => issue.entityId === 'blank');

      expect(untagged).toHaveLength(1);
      expect(untagged[0].message).toContain('STR, DEX');
      expect(untagged[0].message).toContain('they default');
    });

    it('should report an affinity keyed by a stat the ruleset does not define', () => {
      const config = withArchetypes();
      config.archetypes = [
        {
          id: 'strong',
          name: 'Strong',
          description: '',
          statAffinity: { 'str-id': 'main', 'dex-id': 'sub', 'gone-id': 'main' },
        },
      ];

      const { errors } = validateConfiguration(config);

      expect(
        errors.some((issue) =>
          issue.message.includes('Archetype "Strong" references non-existent stat: gone-id')
        )
      ).toBe(true);
    });

    it('should report a point_buy curve with no column for an affinity in use', () => {
      const config = withArchetypes();
      // The `main` column is gone, so TICKET-ARC-02 has nothing to look a Strong point up in
      const pointBuy = config.curves?.[0];
      if (pointBuy) {
        pointBuy.columns = pointBuy.columns.filter((column) => column.name !== 'main');
        pointBuy.rows = [{ key: 1, values: [1, 1] }];
      }

      const { errors } = validateConfiguration(config);

      expect(errors.some((issue) => issue.message.includes('has no "main" column'))).toBe(true);
    });

    it('should report a missing non column even when no archetype tags anything non', () => {
      const config = withArchetypes();
      config.archetypes = [
        {
          id: 'strong',
          name: 'Strong',
          description: '',
          statAffinity: { 'str-id': 'main', 'dex-id': 'sub' },
        },
      ];
      const pointBuy = config.curves?.[0];
      if (pointBuy) {
        pointBuy.columns = pointBuy.columns.filter((column) => column.name !== 'non');
        pointBuy.rows = [{ key: 1, values: [1, 1] }];
      }

      const { errors } = validateConfiguration(config);

      // `non` is the default for a stat added later, so a ruleset with stats always needs it
      expect(errors.some((issue) => issue.message.includes('has no "non" column'))).toBe(true);
    });

    it('should report a ruleset that has archetypes but no point_buy curve at all', () => {
      // Strictly worse than a missing column, so it cannot be the quiet case
      const config = withArchetypes({ curves: [] });

      const { errors } = validateConfiguration(config);

      expect(errors.some((issue) => issue.message.includes('has no "point_buy" curve'))).toBe(true);
    });

    it('should say nothing about a missing point_buy curve when there are no archetypes', () => {
      const config = withArchetypes({ curves: [], archetypes: [] });

      expect(validateConfiguration(config).errors).toEqual([]);
    });

    it('should say nothing about point_buy columns when the ruleset has no archetypes', () => {
      const config = withArchetypes({ archetypes: [] });
      const pointBuy = config.curves?.[0];
      if (pointBuy) {
        pointBuy.columns = [{ id: 'col-non', name: 'non' }];
        pointBuy.rows = [{ key: 1, values: [1] }];
      }

      const { errors } = validateConfiguration(config);

      expect(errors.filter((issue) => issue.message.includes('column'))).toEqual([]);
    });

    it('should say nothing at all when the ruleset defines no archetypes', () => {
      const config = withArchetypes();
      config.archetypes = undefined;

      const result = validateConfiguration(config);

      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
    });
  });

  describe('dice ladders (TICKET-ROLL-03)', () => {
    /** The sheet's `[20, 12, 6]` ladder on an otherwise minimal ruleset */
    function withLadder(overrides: Partial<DiceLadder> = {}): Configuration {
      const config = createMinimalConfig();
      config.diceLadders = [
        {
          id: 'ladder-standard',
          name: 'Standard',
          description: '',
          dieSizes: [20, 12, 6],
          showZeroTerms: true,
          remainder: 'flat',
          ...overrides,
        },
      ];
      return config;
    }

    /** Every ladder message, whatever severity it came back under */
    function ladderIssues(config: Configuration): string[] {
      const report = validateConfiguration(config);
      return [...report.errors, ...report.warnings, ...report.information]
        .filter((issue) => issue.category === 'Dice Ladder Validation')
        .map((issue) => issue.message);
    }

    it('should accept the sheet ladder without comment', () => {
      expect(ladderIssues(withLadder())).toEqual([]);
    });

    it('should say nothing when the ruleset defines no ladders', () => {
      const result = validateConfiguration(createMinimalConfig());

      expect(result.errors).toEqual([]);
      expect(result.information).toEqual([]);
    });

    it('should name a ladder with no die sizes', () => {
      const messages = ladderIssues(withLadder({ dieSizes: [] }));

      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('"Standard" has no die sizes');
    });

    it('should name a die size that is not a positive whole number', () => {
      const messages = ladderIssues(withLadder({ dieSizes: [20, 0] }));

      expect(messages.some((message) => message.includes('not a positive whole number: 0'))).toBe(
        true
      );
    });

    it('should name a ladder that is not sorted largest die first', () => {
      const messages = ladderIssues(withLadder({ dieSizes: [6, 20] }));

      expect(messages).toContain(
        'Dice ladder "Standard" is not sorted largest die first: 20 follows 6'
      );
    });

    it('should treat a repeated die size as unsorted, since it is not strictly descending', () => {
      const messages = ladderIssues(withLadder({ dieSizes: [12, 12] }));

      expect(messages.some((message) => message.includes('not sorted largest die first'))).toBe(
        true
      );
    });

    it('should refuse a cap that allows no dice at all', () => {
      const messages = ladderIssues(withLadder({ maxPerDie: 0 }));

      expect(messages.some((message) => message.includes('caps each die at 0'))).toBe(true);
    });

    it('should refuse a roll whose ladder does not exist (TICKET-ROLL-05)', () => {
      const config = withLadder();
      config.rollDefinitions = [
        {
          id: 'roll-melee',
          name: 'Melee',
          description: '',
          input: 'STR',
          ladderId: 'ladder-that-went-away',
          order: 0,
        },
      ];

      const { errors } = validateConfiguration(config);

      expect(errors.map((issue) => issue.message)).toContain(
        'Roll "Melee" uses a dice ladder that does not exist: ladder-that-went-away'
      );
    });

    it('should validate a roll input at its own attachment point (TICKET-ROLL-05)', () => {
      const config = withLadder();
      config.rollDefinitions = [
        {
          id: 'roll-melee',
          name: 'Melee',
          description: '',
          input: 'STR + NOPE',
          ladderId: 'ladder-standard',
          order: 0,
        },
      ];

      const { errors, isValid } = validateConfiguration(config);

      expect(isValid).toBe(false);
      expect(errors.some((issue) => issue.message.startsWith('Roll "Melee":'))).toBe(true);
    });

    it('should accept a roll reading a stat down a ladder that exists', () => {
      const config = withLadder();
      config.rollDefinitions = [
        {
          id: 'roll-melee',
          name: 'Melee',
          description: '',
          input: 'stats.strength + 2',
          ladderId: 'ladder-standard',
          category: 'offence',
          order: 0,
        },
      ];

      expect(validateConfiguration(config).errors).toEqual([]);
    });

    it('should report a large smallest die as information rather than as a defect', () => {
      const config = withLadder({ dieSizes: [20, 12] });
      const report = validateConfiguration(config);

      expect(report.errors).toEqual([]);
      expect(report.isValid).toBe(true);
      expect(report.information.map((issue) => issue.message)).toEqual([
        'Dice ladder "Standard" has no die smaller than 12, so up to 11 of any value stays a flat bonus',
      ]);
    });
  });
  describe('the equipment grid (TICKET-INV-03)', () => {
    const withEquipment = (
      layout: Configuration['equipmentLayout'],
      slots: Configuration['equipmentSlots']
    ): Configuration => {
      const config = createMinimalConfig();
      config.equipmentLayout = layout;
      config.equipmentSlots = slots;
      return config;
    };

    const head = { type: 'head', name: 'Head', description: '' };
    const horns = { type: 'horns', name: 'Horns', description: '' };

    it('should accept a figure whose slots each have their own cell', () => {
      const config = withEquipment({ columns: 3, rows: 4 }, [
        { ...head, placement: { column: 2, row: 1, glyph: 'helm' } },
        { ...horns, placement: { column: 1, row: 1, glyph: 'slot' } },
      ]);

      expect(validateConfiguration(config).errors).toEqual([]);
    });

    it('should accept unplaced slots — absence is not a defect', () => {
      const config = withEquipment({ columns: 3, rows: 4 }, [head, horns]);

      expect(validateConfiguration(config).errors).toEqual([]);
    });

    it('should report a slot placed outside the grid', () => {
      // Unreachable through the store, which prunes as it shrinks — this arrives by import or by
      // hand-editing an export, and without the report the box just stops appearing
      const config = withEquipment({ columns: 3, rows: 2 }, [
        { ...head, placement: { column: 2, row: 4, glyph: 'helm' } },
      ]);

      expect(validateConfiguration(config).errors.map((issue) => issue.message)).toEqual([
        'Equipment slot "Head" sits at column 2, row 4, outside the 3×2 equipment grid',
      ]);
    });

    it('should report two slots claiming one cell, naming both', () => {
      const config = withEquipment({ columns: 3, rows: 4 }, [
        { ...head, placement: { column: 2, row: 1, glyph: 'helm' } },
        { ...horns, placement: { column: 2, row: 1, glyph: 'crown' } },
      ]);

      expect(validateConfiguration(config).errors.map((issue) => issue.message)).toEqual([
        'Equipment slots "Head" and "Horns" both sit at column 2, row 1 — only the first is drawn',
      ]);
    });

    it('should report a placement on a figure the ruleset does not define', () => {
      const config = withEquipment(undefined, [
        { ...head, placement: { column: 2, row: 1, glyph: 'helm' } },
      ]);

      expect(validateConfiguration(config).errors.map((issue) => issue.message)).toEqual([
        'Equipment slot "Head" is placed on a figure this ruleset does not define — open Configuration → Equipment to lay one out',
      ]);
    });
  });

  describe('core dials set to a value their reader cannot use (TICKET-CORE-02)', () => {
    /** The minimal ruleset plus one constant, which is all these cases need */
    function withConstant(name: string, value: number): Configuration {
      const config = createMinimalConfig();
      return {
        ...config,
        constants: [{ id: `id-${name}`, name, displayName: name, description: 'A dial.', value }],
      };
    }

    it('reports a divider of zero, saying the engine will fall back instead', () => {
      // The backfill adds a missing dial and never rewrites a stated one, so this is the only way
      // the User learns their number is not the one being used
      const config = withConstant('bonus_divider', 0);

      const report = validateConfiguration(config);
      const messages = report.warnings.map((issue) => issue.message);

      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('bonus_divider');
      expect(messages[0]).toContain('fall back');
      expect(report.isValid).toBe(true);
    });

    it('reports a fractional race count, which has no reading at all', () => {
      const config = withConstant('race_count', 2.5);

      const report = validateConfiguration(config);
      const messages = report.warnings.map((issue) => issue.message);

      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('race_count');
    });

    it('says what the value would have to be, in the dial’s own words (TICKET-RACE-06)', () => {
      // The same `requires` fragment the panel field renders. Two surfaces reporting one refusal in
      // two different sentences is the drift the registry pairs `accepts` and `requires` to end —
      // and before this the validator said only *the engine cannot use it*, which is not actionable
      const config = withConstant('race_count', 2.5);

      const report = validateConfiguration(config);
      const messages = report.warnings.map((issue) => issue.message);

      expect(messages[0]).toContain(RACE_COUNT.requires);
    });

    it('says nothing about a dial whose value its reader accepts', () => {
      // Zero points per level is a ruleset somebody may want, and zero races is a deliberate
      // choice — each reader states its own rule, and this asks the reader
      const perLevel = withConstant('points_per_level', 0);
      const raceless = withConstant('race_count', 0);

      const onPerLevel = validateConfiguration(perLevel);
      const onRaceless = validateConfiguration(raceless);

      expect(onPerLevel.warnings).toEqual([]);
      expect(onRaceless.warnings).toEqual([]);
    });

    it('says nothing about a dial the ruleset does not state', () => {
      const config = createMinimalConfig();

      const report = validateConfiguration(config);

      expect(report.warnings).toEqual([]);
    });

    it('checks the unseeded focus dials too, once a ruleset states one', () => {
      // Absent is a real answer for these (v4.2 D4); present and unusable is the same defect it is
      // anywhere else, and `Infinity` is what a cleared number box serialises through
      const config = withConstant('focus_chosen', Number.POSITIVE_INFINITY);

      const messages = validateConfiguration(config).warnings.map((issue) => issue.message);

      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('focus_chosen');
    });

    it('says nothing about an ordinary constant, however odd its value', () => {
      const config = withConstant('apt_value', 0);

      const report = validateConfiguration(config);

      expect(report.warnings).toEqual([]);
    });
  });
});
