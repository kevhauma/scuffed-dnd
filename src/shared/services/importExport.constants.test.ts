/**
 * Import/Export — constants
 *
 * Split out of `importExport.test.ts` by TICKET-SPL-01; see that file's header for the split's rule.
 *
 * **Validates: Requirements 1.4, 1.5, 1.6; TICKET-CST-01**
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { FOCUS_CHOSEN, FOCUS_OTHER, RACE_BLEND_DIVISOR, RACE_COUNT } from '../engine/coreDials';
import { optionalConstant } from '../engine/formula/constants';
import type { Configuration } from '../types/config';
import { withCoreDials } from './coreDialBackfill.fixtures';
import {
  importConfiguration,
  serializeConfiguration,
  validateConfigurationShape,
} from './importExport';
import { makeValidConfiguration } from './importExport.fixtures';

describe('Import/Export — constants round-trip (TICKET-CST-01)', () => {
  let validConfig: Configuration;

  beforeEach(() => {
    validConfig = makeValidConfiguration();
  });

  // Completed through `withCoreDials` because this replaces the fixture's whole constant list: a
  // ruleset missing a core dial gains it on import (TICKET-CORE-02), so a round-trip is only an
  // identity for one that states all eight. `bonus_divider` is stated here and keeps its own id.
  const withConstants = (): Configuration =>
    withCoreDials({
      ...validConfig,
      constants: [
        {
          id: 'id-div',
          name: 'bonus_divider',
          displayName: 'Bonus divider',
          description: 'Levels per point of bonus',
          value: 5,
        },
      ],
      stats: [
        {
          id: 'health',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: true,
          rounding: 'none',
          formula: '10 / const.bonus_divider',
        },
      ],
    });

  it('survives export then import, formula and all', () => {
    const config = withConstants();
    const exported = serializeConfiguration(config);

    // The persisted formula points at the constant's id…
    expect(
      (JSON.parse(exported) as Configuration).stats.find((candidate) => candidate.formula)?.formula
    ).toBe('10 / const.[id-div]');
    // …and comes back spelled by name, with the constant itself intact
    expect(importConfiguration(exported)).toEqual(config);
  });

  it('carries a retuned race dial across export and import unchanged (TICKET-RACE-06)', () => {
    // What /config/races edits is the *value* of a constant the ruleset already states, so the
    // round-trip has nothing new to carry — and that is the claim worth pinning: a three-race
    // ruleset shared as a file is still a three-race ruleset in somebody else's browser.
    const base = withConstants();
    const stated = base.constants ?? [];
    const retuned: Configuration = {
      ...base,
      constants: stated.map((constant) => {
        if (constant.name === RACE_COUNT.name) return { ...constant, value: 3 };
        if (constant.name === RACE_BLEND_DIVISOR.name) return { ...constant, value: 1 };
        return constant;
      }),
    };

    const exported = serializeConfiguration(retuned);
    const imported = importConfiguration(exported);
    const carried = imported?.constants ?? [];
    const count = carried.find((constant) => constant.name === RACE_COUNT.name);
    const divisor = carried.find((constant) => constant.name === RACE_BLEND_DIVISOR.name);

    expect(count?.value).toBe(3);
    expect(divisor?.value).toBe(1);
    expect(imported).toEqual(retuned);
  });

  it('carries the focus dials both ways — stated, and deliberately not (TICKET-SKL-06)', () => {
    // The pair that has no seed to fall back on (v4.2 D4). Stated, their values have to survive a
    // file the way any constant does; **unstated, they have to stay unstated** — a backfill that
    // completed them here would switch focus skills on for every ruleset shared as a file.
    const base = withConstants();
    const chosen = {
      id: 'id-focus-chosen',
      name: FOCUS_CHOSEN.name,
      displayName: FOCUS_CHOSEN.displayName,
      description: FOCUS_CHOSEN.description,
      value: 1.5,
    };
    const other = {
      id: 'id-focus-other',
      name: FOCUS_OTHER.name,
      displayName: FOCUS_OTHER.displayName,
      description: FOCUS_OTHER.description,
      value: 0.3,
    };
    const stated = base.constants ?? [];
    const dialled: Configuration = { ...base, constants: [...stated, chosen, other] };

    const exported = serializeConfiguration(dialled);
    const imported = importConfiguration(exported);
    const carried = imported?.constants ?? [];
    const readChosen = optionalConstant(carried, FOCUS_CHOSEN.name, FOCUS_CHOSEN.accepts);
    const readOther = optionalConstant(carried, FOCUS_OTHER.name, FOCUS_OTHER.accepts);

    expect(readChosen).toBe(1.5);
    expect(readOther).toBe(0.3);

    const silentExport = serializeConfiguration(base);
    const silentImport = importConfiguration(silentExport);
    const silent = silentImport?.constants ?? [];
    const stillUnstated = optionalConstant(silent, FOCUS_CHOSEN.name, FOCUS_CHOSEN.accepts);
    expect(stillUnstated).toBeUndefined();
  });

  it('accepts a file that predates the entity, leaving it absent', () => {
    const { constants: _dropped, ...legacy } = withConstants();

    expect(validateConfigurationShape(legacy).isValid).toBe(true);
  });

  it('rejects a constant with no description, a bad identifier, or a non-numeric value', () => {
    const broken = {
      ...withConstants(),
      constants: [
        { id: 'a', name: 'Bad Name', displayName: '', description: 'x', value: 1 },
        { id: 'b', name: 'ok_name', displayName: '', description: '', value: 1 },
        { id: 'c', name: 'also_ok', displayName: '', description: 'x', value: 'nope' },
      ],
    };

    const result = validateConfigurationShape(broken);

    expect(result.isValid).toBe(false);
    expect(result.errors).toEqual([
      'constants[0].name must be a lowercase identifier',
      'constants[1].description is required',
      'constants[2].value must be a number',
    ]);
  });
});
