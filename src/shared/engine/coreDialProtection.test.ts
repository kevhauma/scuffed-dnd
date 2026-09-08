/**
 * The core-dial protection predicate (TICKET-CORE-02)
 *
 * The rule both homes call, tested where it lives rather than only through the two callers. What is
 * worth asserting here and not in a store test is the **shape** of the rule: that it answers about a
 * *loss* rather than about presence, which is what lets the two unseeded focus dials be legitimately
 * absent and still be undeletable; and that everything about a dial except its identity is left
 * alone.
 *
 * **Validates: Requirement 23; Requirements 2.6, 18.5; v3 Req 35.2**
 */

import { describe, expect, it } from 'vitest';
import type { Configuration, Constant, Curve } from '../types/config';
import { CORE_DIAL_LOSS, coreDialRefusals } from './coreDialProtection';

function constant(name: string, id: string = `id-${name}`): Constant {
  return { id, name, displayName: name, description: 'A dial.', value: 5 };
}

function pointBuy(): Curve {
  return {
    id: 'id-point-buy',
    name: 'point_buy',
    displayName: 'Point buy',
    description: 'What a point buys.',
    keyName: 'points',
    columns: [
      { id: 'col-non', name: 'non' },
      { id: 'col-sub', name: 'sub' },
      { id: 'col-main', name: 'main', generator: '0.75 * (key + 1)' },
    ],
    rows: [{ key: 0, values: [0, 0, 0.75] }],
    interpolation: 'step',
    outOfRange: 'error',
    lookupDirection: 'forward',
  };
}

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
    constants: [constant('bonus_divider'), constant('apt_value')],
    curves: [pointBuy()],
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    ...overrides,
  };
}

describe('coreDialRefusals', () => {
  it('allows an edit that changes nothing about which dials exist', () => {
    const before = ruleset();
    const after = ruleset();

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toEqual([]);
  });

  it('refuses a deleted constant dial, naming it', () => {
    const before = ruleset();
    const after = ruleset({ constants: [constant('apt_value')] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({
      dial: 'bonus_divider',
      loss: CORE_DIAL_LOSS.DELETED,
    });
  });

  it('tells a rename from a delete, by the id the entry kept', () => {
    // The distinction the User needs: the entry is still on their screen, under a name the engine
    // cannot find it by
    const before = ruleset();
    const renamed: Constant = { ...constant('bonus_scale'), id: 'id-bonus_divider' };
    const after = ruleset({ constants: [renamed, constant('apt_value')] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals[0]).toMatchObject({ dial: 'bonus_divider', loss: CORE_DIAL_LOSS.RENAMED });
  });

  it('says nothing about a constant that is not a dial', () => {
    const before = ruleset();
    const after = ruleset({ constants: [constant('bonus_divider')] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toEqual([]);
  });

  it('says nothing about a dial the ruleset never stated', () => {
    // Absence is not a loss, which is what lets the two unseeded focus dials be missing from every
    // ruleset that has never played with focus (v4.2 D4)
    const before = ruleset({ constants: [] });
    const after = ruleset({ constants: [] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toEqual([]);
  });

  it('lets a stated focus dial be un-stated, because unset is where it started', () => {
    // TICKET-SKL-06 reversed the refusal CORE-02 landed here. `focus_chosen` is read through
    // `optionalConstant`, so absent is a reading rather than a gap — refusing its removal would
    // mean a User who once typed a focus weight could never turn focus off again (v4.2 D4)
    const before = ruleset({ constants: [constant('focus_chosen')] });
    const after = ruleset({ constants: [] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toEqual([]);
  });

  it('still refuses a renamed focus dial, which is not the same as an unset one', () => {
    // Clearing the box says *this ruleset does not play with focus*; a rename leaves the value in
    // the document under a name nothing reads, which no screen would say anything about
    const renamed: Constant = { ...constant('focus_weight'), id: 'id-focus_chosen' };
    const stated = constant('focus_chosen');
    const before = ruleset({ constants: [stated] });
    const after = ruleset({ constants: [renamed] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({ dial: 'focus_chosen', loss: CORE_DIAL_LOSS.RENAMED });
  });

  it.each(['non', 'sub', 'main'])('refuses the removal of point_buy’s %s column', (name) => {
    const before = ruleset();
    const trimmed = pointBuy();
    const after = ruleset({
      curves: [{ ...trimmed, columns: trimmed.columns.filter((column) => column.name !== name) }],
    });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({
      dial: 'point_buy',
      loss: CORE_DIAL_LOSS.COLUMN_DELETED,
    });
    expect(refusals[0].message).toContain(name);
  });

  it('allows a further column to be added and taken away again', () => {
    const withExtra = pointBuy();
    const before = ruleset({
      curves: [{ ...withExtra, columns: [...withExtra.columns, { id: 'col-x', name: 'heroic' }] }],
    });
    const after = ruleset();

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toEqual([]);
  });

  it('reports the curve once, not four times, when the whole table goes', () => {
    // A curve that is gone altogether is one loss; reporting its three columns as well would be
    // three sentences about a fix that is already stated
    const before = ruleset();
    const after = ruleset({ curves: [] });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({ dial: 'point_buy', loss: CORE_DIAL_LOSS.DELETED });
  });

  it('allows every edit that is not an identity change', () => {
    // Value, display name, description, unit, rows, generators and lookup settings — the entry is
    // protected, not the number
    const before = ruleset();
    const retuned: Constant = {
      ...constant('bonus_divider'),
      value: 9,
      displayName: 'Mine',
      description: 'Retuned.',
      unit: 'levels',
    };
    const table = pointBuy();
    const after = ruleset({
      constants: [retuned, constant('apt_value')],
      curves: [
        {
          ...table,
          displayName: 'The point table',
          columns: table.columns.map((column) =>
            column.name === 'main' ? { ...column, generator: '2 * key' } : column
          ),
          rows: [...table.rows, { key: 1, values: [1, 1, 1.5] }],
          outOfRange: 'clamp',
        },
      ],
    });

    const refusals = coreDialRefusals(before, after);

    expect(refusals).toEqual([]);
  });
});
