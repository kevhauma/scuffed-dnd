/**
 * Roll Definition Pool Tests
 *
 * **Direct cover for `rollPool`, which had none** (TICKET-ROLL-09). Every case in this file used to
 * exercise `rollRollDefinition`, and `rollPool` was reached only through it — so deleting the
 * resolver would have left the surviving crown jewel of the dice engine tested by nothing but its
 * callers. These are that cover, written against the function itself.
 *
 * What it has to answer: the pool a number decomposes to, the phrase that names it, that the two
 * come from **one** walk, and that a definition whose ladder is gone is refused by name rather than
 * silently producing an empty pool.
 *
 * **Validates: Concepts 07, 08**
 */

import { describe, expect, it } from 'vitest';
import type { Configuration, DiceLadder, RollDefinition } from '../../types/config';
import { isFormulaError } from '../formula/errors';
import { decomposeValue, formatLadderNotation } from './diceLadder';
import { rollPool } from './rollDefinition';

const ladder: DiceLadder = {
  id: 'ladder',
  name: 'Standard',
  description: '',
  dieSizes: [20, 12, 6],
  showZeroTerms: true,
  remainder: 'flat',
};

const melee: RollDefinition = {
  id: 'mel-id',
  name: 'Melee',
  description: '',
  input: 'STR',
  ladderId: 'ladder',
  order: 0,
};

function createConfig(overrides: Partial<Configuration> = {}): Configuration {
  return {
    id: 'config1',
    name: 'Test Config',
    version: '1.0',
    schemaVersion: 11,
    stats: [],
    skills: [],
    diceLadders: [ladder],
    rollDefinitions: [melee],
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

describe('rollPool', () => {
  it('should decompose the input down the definition’s ladder and name the pool', () => {
    // 39 is Concept 07's headline row: 1D20 + 1D12 + 1D6 + 1
    const config = createConfig();
    const pool = rollPool(melee, 39, config);

    if (isFormulaError(pool)) throw new Error('expected a pool, got an error');

    expect(pool.decomposition.counts).toEqual([
      { size: 20, count: 1 },
      { size: 12, count: 1 },
      { size: 6, count: 1 },
    ]);
    expect(pool.decomposition.flat).toBe(1);
    expect(pool.notation).toBe('1D20 + 1D12 + 1D6 + 1');
  });

  it('should keep a rung that earned no dice, so the caller decides whether to show it', () => {
    // The sheet draws no `0D20` icon and the notation still writes one — both readings of the same
    // entry, which is only possible because the walk keeps it
    const config = createConfig();
    const pool = rollPool(melee, 12, config);

    if (isFormulaError(pool)) throw new Error('expected a pool, got an error');

    expect(pool.decomposition.counts).toEqual([
      { size: 20, count: 0 },
      { size: 12, count: 1 },
      { size: 6, count: 0 },
    ]);
    expect(pool.notation).toBe('0D20 + 1D12 + 0D6 + 0');
  });

  it('should derive the counts and the phrase from one walk rather than two', () => {
    // The guarantee the sheet leans on: its dice icons come from `decomposition` and its label from
    // `notation`, so they cannot disagree. Asserted as an equality against the pair run separately
    const config = createConfig();
    const pool = rollPool(melee, 26, config);

    if (isFormulaError(pool)) throw new Error('expected a pool, got an error');

    const walked = decomposeValue(26, ladder);
    const printed = formatLadderNotation(walked, ladder);

    expect(pool.decomposition).toEqual(walked);
    expect(pool.notation).toBe(printed);
  });

  it('should honour the ladder’s own showZeroTerms rather than a setting of its own', () => {
    const quiet: DiceLadder = { ...ladder, showZeroTerms: false };
    const config = createConfig({ diceLadders: [quiet] });
    const pool = rollPool(melee, 12, config);

    if (isFormulaError(pool)) throw new Error('expected a pool, got an error');

    expect(pool.notation).toBe('1D12 + 0');
  });

  it('should read the ladder the definition names rather than the first one listed', () => {
    const other: DiceLadder = { ...ladder, id: 'other', dieSizes: [100] };
    const config = createConfig({ diceLadders: [other, ladder] });
    const pool = rollPool(melee, 39, config);

    if (isFormulaError(pool)) throw new Error('expected a pool, got an error');

    expect(pool.notation).toBe('1D20 + 1D12 + 1D6 + 1');
  });

  it('should carry a fractional input into the flat, as TICKET-ROLL-08 settled', () => {
    // Endurance's 22.4 — the workbook's own sample, and the reason the flat is `ROUND`ed
    const config = createConfig();
    const pool = rollPool(melee, 22.4, config);

    if (isFormulaError(pool)) throw new Error('expected a pool, got an error');

    expect(pool.notation).toBe('1D20 + 0D12 + 0D6 + 2');
  });

  it('should refuse a roll whose ladder is gone, naming the roll', () => {
    // Reachable from an imported file that arrived already broken — the validator reports it too,
    // and a pool with no dice would be a confident wrong answer (Concept 00 §7)
    const config = createConfig({ diceLadders: [] });
    const pool = rollPool(melee, 12, config);

    expect(pool).toMatchObject({
      kind: 'not-evaluable',
      source: { kind: 'roll', id: 'mel-id', name: 'Melee' },
    });
  });

  it('should refuse a roll on a ruleset that lists no ladders at all', () => {
    // `diceLadders` is optional on a `Configuration`, so absent and empty are two different shapes
    // and both have to reach the same refusal
    const config = createConfig({ diceLadders: undefined });
    const pool = rollPool(melee, 12, config);

    const refused = isFormulaError(pool);
    expect(refused).toBe(true);
  });
});
