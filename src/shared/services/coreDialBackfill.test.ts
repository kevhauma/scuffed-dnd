/**
 * Completing a ruleset's core dials on read (TICKET-CORE-02)
 *
 * The three read boundaries each have their own test — `storage.test.ts` for LocalStorage,
 * `importExport.*.test.ts` for a file, `rulesetEditing.test.ts` for a stored row. This is the rule
 * itself: what gets added, what deliberately does not, and that nothing already stated is touched.
 *
 * **Validates: Requirement 23; Requirements 1.4, 1.5, 1.6, 20.7 (as amended); v3 Req 33.3**
 */

import { describe, expect, it } from 'vitest';
import type { Configuration, Curve } from '../types/config';
import { backfillCoreDials } from './coreDialBackfill';

function ruleset(overrides: Partial<Configuration> = {}): Configuration {
  return {
    id: 'config',
    name: 'Test',
    version: '1.0',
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
    ...overrides,
  };
}

function namesIn(config: Configuration): { constants: string[]; curves: string[] } {
  return {
    constants: (config.constants ?? []).map((constant) => constant.name),
    curves: (config.curves ?? []).map((curve) => curve.name),
  };
}

describe('backfillCoreDials', () => {
  it('gives a ruleset that states none of them the four seeded constants and both curves', () => {
    const empty = ruleset();

    const filled = backfillCoreDials(empty);

    const named = namesIn(filled);
    expect(named.constants).toEqual([
      'bonus_divider',
      'points_per_level',
      'race_blend_divisor',
      'race_count',
    ]);
    expect(named.curves).toEqual(['point_buy', 'xp_thresholds']);
  });

  it('does not seed the two focus dials, because unset is a real answer (v4.2 D4)', () => {
    // Forcing a value here would switch focus skills on for every ruleset that has never mentioned
    // them — a change to what characters compute, dressed as a repair
    const empty = ruleset();

    const filled = backfillCoreDials(empty);

    const named = namesIn(filled);
    expect(named.constants).not.toContain('focus_chosen');
    expect(named.constants).not.toContain('focus_other');
  });

  it('does not seed apt_value, which no calculator reads (v4.2 D1)', () => {
    const empty = ruleset();

    const filled = backfillCoreDials(empty);

    const named = namesIn(filled);
    expect(named.constants).not.toContain('apt_value');
  });

  it('adds only, keeping a stated dial exactly as it is', () => {
    const mine = {
      id: 'mine',
      name: 'bonus_divider',
      displayName: 'Mine',
      description: 'My own words.',
      value: 9,
      unit: 'levels',
    };
    const stated = ruleset({ constants: [mine] });

    const filled = backfillCoreDials(stated);

    const kept = (filled.constants ?? []).find((constant) => constant.name === 'bonus_divider');
    expect(kept).toEqual(mine);
  });

  it('keeps a stated dial whose value happens to equal the seed', () => {
    // The value is the User's whatever it is: *set to 5* and *unset* are different statements, and
    // only one of them is this function's business
    const seedValued = {
      id: 'mine',
      name: 'race_count',
      displayName: 'Mine',
      description: 'Two, as it happens.',
      value: 2,
    };
    const stated = ruleset({ constants: [seedValued] });

    const filled = backfillCoreDials(stated);

    const kept = (filled.constants ?? []).find((constant) => constant.name === 'race_count');
    expect(kept?.id).toBe('mine');
    expect(kept?.displayName).toBe('Mine');
  });

  it('never repairs an unusable value — that is validateConfiguration’s to report', () => {
    const broken = {
      id: 'mine',
      name: 'race_count',
      displayName: 'Race count',
      description: 'Half a parent.',
      value: 2.5,
    };
    const stated = ruleset({ constants: [broken] });

    const filled = backfillCoreDials(stated);

    const kept = (filled.constants ?? []).find((constant) => constant.name === 'race_count');
    expect(kept?.value).toBe(2.5);
  });

  it('adds the one constant a ruleset is missing and nothing else', () => {
    const empty = ruleset();
    const complete = backfillCoreDials(empty);
    const missingOne = (complete.constants ?? []).filter(
      (constant) => constant.name !== 'points_per_level'
    );
    const nearly = ruleset({ constants: missingOne, curves: complete.curves });

    const filled = backfillCoreDials(nearly);

    const named = namesIn(filled);
    expect(named.constants).toEqual([
      'bonus_divider',
      'race_blend_divisor',
      'race_count',
      'points_per_level',
    ]);
  });

  it('adds a missing curve without disturbing the one that is there', () => {
    const empty = ruleset();
    const complete = backfillCoreDials(empty);
    const onlyPointBuy = (complete.curves ?? []).filter((curve) => curve.name === 'point_buy');
    const nearly = ruleset({ constants: complete.constants, curves: onlyPointBuy });

    const filled = backfillCoreDials(nearly);

    const named = namesIn(filled);
    expect(named.curves).toEqual(['point_buy', 'xp_thresholds']);
    expect(filled.curves?.[0]).toEqual(onlyPointBuy[0]);
  });

  it('leaves a ruleset’s own xp_thresholds alone, seed or no seed (TICKET-RES-06)', () => {
    // The mistake RES-06 was most likely to make: it gave a fresh ruleset thirty generated levels,
    // and a ruleset that already priced its own progression must see none of them. Backfill adds a
    // *missing* dial; it has never rewritten a stated one, and this is the case that says so for the
    // dial whose rows just changed.
    const tuned: Curve = {
      id: 'mine',
      name: 'xp_thresholds',
      displayName: 'Levels',
      description: 'My campaign’s own ladder.',
      keyName: 'level',
      columns: [{ id: 'mine-col', name: 'xp_required' }],
      rows: [
        { key: 1, values: [0] },
        { key: 2, values: [42] },
      ],
      interpolation: 'linear',
      outOfRange: 'clamp',
      lookupDirection: 'reverse',
    };
    const stated = ruleset({ curves: [tuned] });

    const filled = backfillCoreDials(stated);

    const kept = (filled.curves ?? []).find((curve) => curve.name === 'xp_thresholds');
    expect(kept).toEqual(tuned);
  });

  it('hands back the identical object when nothing is missing', () => {
    // Not merely an equal one: the common path does no copying, and a caller can assert *this
    // ruleset was untouched* by identity
    const empty = ruleset();
    const complete = backfillCoreDials(empty);

    const again = backfillCoreDials(complete);

    expect(again).toBe(complete);
  });

  it('leaves every other collection alone', () => {
    const stated = ruleset({ currencyTiers: [] });

    const filled = backfillCoreDials(stated);

    expect(filled.stats).toBe(stated.stats);
    expect(filled.skills).toBe(stated.skills);
    expect(filled.name).toBe('Test');
  });
});
