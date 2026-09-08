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
import {
  CORE_DIALS,
  DIAL_READER,
  POINT_BUY_CURVE,
  SEEDED_CONSTANT_DIALS,
} from '../engine/coreDials';
import { SUPPORTED_SCHEMA_VERSION } from '../types/config';
import { createFreshConfiguration } from './freshConfiguration';

describe('createFreshConfiguration', () => {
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

  it('seeds xp_thresholds as a shape rather than as invented numbers', () => {
    // Concept 06's open question #8 — the most campaign-defining lever in the ruleset — so it waits
    // for the User rather than shipping a made-up progression
    const curve = createFreshConfiguration('Ducklets').curves?.find(
      (candidate) => candidate.name === 'xp_thresholds'
    );

    expect(curve?.rows).toEqual([{ key: 1, values: [0] }]);
    expect(curve?.lookupDirection).toBe('reverse');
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
