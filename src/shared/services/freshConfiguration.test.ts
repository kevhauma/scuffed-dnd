/**
 * What a brand-new ruleset arrives holding (TICKET-RUL-01)
 *
 * The function had two lines of coverage while it was private to `configStore` — "stats is empty",
 * "skills is empty" — which said nothing about the half that matters. It now has **two callers**,
 * `useConfigStore.initializeConfig` and `POST /api/rulesets`, and v3 Req 33.3 rests on both getting
 * the same ruleset, so what it seeds is worth stating here rather than in either caller's suite.
 *
 * **Validates: Requirements 1.1, 20.7 (as amended by TICKET-CORE-01); v3 Req 33.3**
 */

import { describe, expect, it } from 'vitest';
import { calculateCharacterLevel } from '../engine/characterSummary';
import {
  CORE_DIALS,
  DIAL_READER,
  POINT_BUY_CURVE,
  SEEDED_CONSTANT_DIALS,
  XP_THRESHOLDS_CURVE,
} from '../engine/coreDials';
import type { Character } from '../types/character';
import { SUPPORTED_SCHEMA_VERSION } from '../types/config';
import { createFreshConfiguration } from './freshConfiguration';

/** Somebody to read a level off — only `experience` matters, and each case supplies its own */
const A_CHARACTER: Character = {
  id: 'char-1',
  name: 'Test Character',
  configurationId: 'config-1',
  raceIds: [],
  investedStatPoints: {},
  investedSkillPoints: {},
  currentResourceValues: {},
  experience: 0,
  inventory: { equippedItems: {}, composedItems: [] },
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

describe('createFreshConfiguration', () => {
  /** The seeded XP table, which three cases below read in three different ways */
  const seededThresholds = () => {
    const config = createFreshConfiguration('Ducklets');
    return config.curves?.find((candidate) => candidate.name === XP_THRESHOLDS_CURVE.name);
  };

  /** Level → the total experience the seeded table prices it at */
  const pricedLevels = () => {
    const curve = seededThresholds();
    const entries = (curve?.rows ?? []).map((row) => [row.key, row.values[0]] as const);
    return new Map(entries);
  };

  it('is not empty — it arrives with the seed constants', () => {
    const config = createFreshConfiguration('Ducklets');
    const seeded = config.constants?.map((constant) => constant.name);

    expect(seeded).toEqual([
      'bonus_divider',
      'points_per_level',
      'race_blend_divisor',
      'race_count',
      'apt_value',
    ]);
  });

  it('seeds every registered core dial at the value the registry documents', () => {
    // The criterion this whole ticket exists for: the set the engine *reads* and the set a fresh
    // document *states* are one set, derived rather than kept in step by hand. `race_count` is the
    // dial that was read for a milestone and never seeded.
    const constants = createFreshConfiguration('Ducklets').constants ?? [];
    const entries = constants.map((constant) => [constant.name, constant] as const);
    const byName = new Map(entries);

    for (const dial of SEEDED_CONSTANT_DIALS) {
      const seeded = byName.get(dial.name);

      expect(seeded?.value, dial.name).toBe(dial.seed);
      expect(seeded?.displayName, dial.name).toBe(dial.displayName);
      expect(seeded?.description, dial.name).toBe(dial.description);
    }
  });

  it('leaves both focus dials unset, because unset is a real answer (v4.2 D4)', () => {
    // Seeding them would switch focus skills on for every ruleset that has never mentioned them —
    // a change to what characters compute, dressed as a UI change. `focusDials().stated` is the
    // half that would silently stop being answerable.
    const constants = createFreshConfiguration('Ducklets').constants ?? [];
    const names = constants.map((constant) => constant.name);
    const exempt = CORE_DIALS.filter((dial) => dial.read === DIAL_READER.OPTIONAL_CONSTANT);
    const exemptNames = exempt.map((dial) => dial.name);

    expect(exemptNames).toEqual(['focus_chosen', 'focus_other']);
    for (const dial of exempt) {
      expect(names, dial.name).not.toContain(dial.name);
    }
  });

  it('seeds apt_value, which is not a core dial and is not registered as one', () => {
    // v4.2 D1's case that proves the rule: no calculator reads it, so it stays an ordinary constant
    // the User may delete, rewriting their own APT formula
    const constants = createFreshConfiguration('Ducklets').constants ?? [];
    const aptValue = constants.find((constant) => constant.name === 'apt_value');
    const registered = CORE_DIALS.map((dial) => dial.name);

    expect(aptValue?.value).toBe(30);
    expect(registered).not.toContain('apt_value');
  });

  it('seeds the point-buy curve with its generated column already filled', () => {
    // The `main` column ships as a generator (`0.75 * (key + 1)`) run through the formula engine
    // rather than as sixteen literals, so retuning it is a one-field edit. A table whose generated
    // column is still zeros is the regression this catches.
    const curve = createFreshConfiguration('Ducklets').curves?.find(
      (candidate) => candidate.name === POINT_BUY_CURVE.name
    );

    expect(curve?.columns.map((column) => column.name)).toEqual(['non', 'sub', 'main']);
    expect(curve?.rows.at(-1)?.values).toEqual([5, 7, 12]);
  });

  it('seeds xp_thresholds with the User’s own progression, thirty levels deep', () => {
    // Concept 06's open question #8 was open until the User answered it (v4.2 D6), which is why the
    // curve shipped one placeholder row for two milestones. The generator is the shape; the rows are
    // what the formula engine made of it.
    const curve = seededThresholds();

    expect(curve?.columns[0].generator).toBe('round(100 * (1.15 ^ (key - 1) - 1) / 0.15)');
    expect(curve?.rows).toHaveLength(30);
    expect(curve?.lookupDirection).toBe('reverse');
  });

  it('prices the levels D6 tabulates, exactly', () => {
    // Spot values from the decision record, so a change to the generator that still produces thirty
    // plausible rows is a failure here rather than a silent rebalance of every campaign
    const priced = pricedLevels();

    expect(priced.get(1)).toBe(0);
    expect(priced.get(2)).toBe(100);
    expect(priced.get(3)).toBe(215);
    expect(priced.get(4)).toBe(347);
    expect(priced.get(5)).toBe(499);
    expect(priced.get(10)).toBe(1679);
    expect(priced.get(20)).toBe(8821);
    expect(priced.get(30)).toBe(37717);
  });

  it('rises on every one of the thirty rows, because the table is read backwards', () => {
    // `lookupDirection` is `reverse` — XP in, level out — and a table that dipped anywhere could not
    // be read that way coherently: two levels would answer to the same experience
    const curve = seededThresholds();
    const thresholds = (curve?.rows ?? []).map((row) => row.values[0]);
    const rising = thresholds.every((value, index) => index === 0 || value > thresholds[index - 1]);

    const shown = thresholds.join(', ');
    expect(thresholds).toHaveLength(30);
    expect(rising, shown).toBe(true);
  });

  it('lets a character on a brand-new ruleset actually level (Concept 20)', () => {
    // The whole reason the seed exists: read backwards, 215 experience is level 3, and every level
    // affordance in the app hangs off exactly this lookup. `characterSummary` is the only thing that
    // answers it — nothing stores a level, here or anywhere (v3 Req 42.2).
    const config = createFreshConfiguration('Ducklets');
    const character = { ...A_CHARACTER, experience: 215 };

    const level = calculateCharacterLevel(character, config);

    expect(level).toBe(3);
  });

  it('keeps levelling a character past the last seeded row, by extrapolation', () => {
    // `outOfRange` is `extrapolate` and stays that way, so thirty rows is where the table stops
    // rather than where progression does
    const config = createFreshConfiguration('Ducklets');
    const character = { ...A_CHARACTER, experience: 60_000 };

    const level = calculateCharacterLevel(character, config);

    expect(typeof level).toBe('number');
    expect(level as number).toBeGreaterThan(30);
  });

  it('seeds one ladder and four rolls that point at it', () => {
    const config = createFreshConfiguration('Ducklets');
    const ladder = config.diceLadders?.[0];

    expect(ladder?.dieSizes).toEqual([20, 12, 6]);
    expect(config.rollDefinitions?.map((roll) => roll.name)).toEqual([
      'Melee',
      'Ranged',
      'Evasion',
      'Endure',
    ]);
    // Every roll down the one ladder: minted as a pair precisely so this cannot drift
    expect(config.rollDefinitions?.every((roll) => roll.ladderId === ladder?.id)).toBe(true);
  });

  it('gives every roll an input that computes, so a new ruleset opens with no errors', () => {
    // `stats.str` and friends would name members a fresh ruleset has none of, and four errors on a
    // brand-new configuration is a worse first impression than four placeholders
    expect(createFreshConfiguration('Ducklets').rollDefinitions?.map((roll) => roll.input)).toEqual(
      ['0', '0', '0', '0']
    );
  });

  it('is at the schema version this build reads', () => {
    expect(createFreshConfiguration('Ducklets').schemaVersion).toBe(SUPPORTED_SCHEMA_VERSION);
  });

  it('shares no identity between two calls', () => {
    // Two rulesets made the same way are two rulesets. The server relies on this: `POST
    // /api/rulesets` uses the document's own id as the row's, so a repeated id would be a
    // primary-key collision rather than a cosmetic clash.
    const first = createFreshConfiguration('Ducklets');
    const second = createFreshConfiguration('Ducklets');

    expect(second.id).not.toBe(first.id);
    expect(second.constants?.[0].id).not.toBe(first.constants?.[0].id);
    expect(second.diceLadders?.[0].id).not.toBe(first.diceLadders?.[0].id);
  });
});
