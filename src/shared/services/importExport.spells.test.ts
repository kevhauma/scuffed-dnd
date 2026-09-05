/**
 * Import/Export — spells
 *
 * The compendium on the wire (v4 systems/13, TICKET-SPL-01), and the sixth per-entity file of the
 * split its own arrival triggered — see `importExport.test.ts`'s header.
 *
 * **What these cases are mostly about is what the gate does *not* refuse.** Three of the five fields
 * accept something that looks like an omission — an absent cost, an empty range, an empty effect —
 * and each of those is a row the source workbook genuinely has. A gate strict enough to feel tidy
 * would refuse the very compendium this entity exists to hold.
 *
 * **Validates: Requirements 1.4, 1.5, 1.6; v4 systems/13, TICKET-SPL-01, TICKET-SPL-04**
 */

import { beforeEach, describe, expect, it } from 'vitest';
import type { Configuration } from '../types/config';
import {
  importConfiguration,
  serializeConfiguration,
  ValidationError,
  validateConfigurationShape,
} from './importExport';
import { makeValidConfiguration } from './importExport.fixtures';

describe('Import/Export — spells (v4 systems/13, TICKET-SPL-01)', () => {
  let validConfig: Configuration;

  beforeEach(() => {
    validConfig = makeValidConfiguration();
  });

  /** A plain row of the sheet: priced, ranged, and with effect text */
  const acidSplash = {
    id: 'acid-splash',
    name: 'Acid Splash',
    costs: [{ resourceStatId: 'stat-mana', amount: 90 }],
    rangeTime: '60f',
    effectTemplate: 'lowers the endurance of creatures hit by 3',
  };

  const withSpells = (spells: unknown): Configuration =>
    ({ ...validConfig, spells }) as Configuration;

  it('should accept a file with no spells key — absent means none', () => {
    const noSpells: Record<string, unknown> = { ...validConfig };
    delete noSpells.spells;

    expect(validateConfigurationShape(noSpells).isValid).toBe(true);
    expect('spells' in noSpells).toBe(false);
  });

  it('should leave a ruleset with no spells without one after a round-trip', () => {
    const exported = serializeConfiguration(validConfig);
    const imported = importConfiguration(exported);

    expect(imported).not.toHaveProperty('spells');
  });

  it('should round-trip a spell unchanged', () => {
    const config = withSpells([acidSplash]);

    const exported = serializeConfiguration(config);
    const imported = importConfiguration(exported);

    expect(imported.spells).toEqual([acidSplash]);
  });

  it('should round-trip a spell with an empty effect and an empty range, normalising neither', () => {
    // The two absences the sheet actually has: six of its range cells are blank, and
    // `Summon Lesser Demons`'s effect is a live `#VERW!` error the corpus records as an empty
    // template rather than as invented text. Neither may grow a placeholder on the way through.
    const unstated = { ...acidSplash, id: 'summon', rangeTime: '', effectTemplate: '' };
    const config = withSpells([unstated]);

    const exported = serializeConfiguration(config);
    const imported = importConfiguration(exported);

    expect(imported.spells).toEqual([unstated]);
    expect(imported.spells?.[0].rangeTime).toBe('');
    expect(imported.spells?.[0].effectTemplate).toBe('');
  });

  it('should round-trip a free-text range verbatim, however the ruleset words it', () => {
    // The workbook spells one idea a dozen ways. Every one of these has to survive, because
    // deciding which of them mean the same thing is the User's edit and not the importer's.
    const spellings = ['60f', '60 Feet', '120', 'touch', 'Touch', 'self/focus', 'on hit', '/'];
    const spells = spellings.map((rangeTime, index) => ({
      ...acidSplash,
      id: `spell-${index}`,
      rangeTime,
    }));

    const config = withSpells(spells);
    const imported = importConfiguration(serializeConfiguration(config));

    expect(imported.spells?.map((spell) => spell.rangeTime)).toEqual(spellings);
  });

  it('should round-trip a spell the ruleset does not price, growing no cost', () => {
    // `mighty fortress` in the workbook: its mana and range columns are swapped, so its cost cell
    // holds a distance. Absent is how that is recorded — inventing a number would be worse (v4 D1).
    const { costs: _unpriced, ...unpricedSpell } = acidSplash;
    const config = withSpells([{ ...unpricedSpell, id: 'mighty-fortress', rangeTime: '270' }]);

    const imported = importConfiguration(serializeConfiguration(config));

    expect(validateConfigurationShape(config).isValid).toBe(true);
    expect(imported.spells?.[0]).not.toHaveProperty('costs');
  });

  it('should accept an empty cost list, which reads as unpriced (TICKET-SPL-04)', () => {
    // The editor writes `undefined`, so this arrives by hand or by another tool — and refusing one
    // shape of nothing while accepting the other would reject a file that plays identically
    const config = withSpells([{ ...acidSplash, costs: [] }]);

    expect(validateConfigurationShape(config).isValid).toBe(true);
  });

  it('should keep a cost of 0, which a falsy check would erase', () => {
    const free = { ...acidSplash, costs: [{ resourceStatId: 'stat-mana', amount: 0 }] };
    const config = withSpells([free]);

    const imported = importConfiguration(serializeConfiguration(config));

    expect(imported.spells?.[0].costs).toEqual([{ resourceStatId: 'stat-mana', amount: 0 }]);
  });

  it('should refuse a negative cost, which would raise the pool rather than spend it', () => {
    // A price, not a signed adjustment. Since TICKET-SPL-04 the spend is one spread rather than a
    // clamped `adjustResourceValue`, so nothing downstream would cap the result — a `-50` on a pool
    // at 30 writes 80, past a maximum of 30, against Requirement 14.3. Refused at the gate instead.
    const raise = { ...acidSplash, costs: [{ resourceStatId: 'stat-mana', amount: -50 }] };
    const config = withSpells([raise]);

    const result = validateConfigurationShape(config);

    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('must be zero or more');
  });

  it('should carry several costs through the round trip in the order authored', () => {
    const dual = {
      ...acidSplash,
      costs: [
        { resourceStatId: 'stat-mana', amount: 90 },
        { resourceStatId: 'stat-focus', amount: 2 },
      ],
    };

    const config = withSpells([dual]);
    const bytes = serializeConfiguration(config);
    const imported = importConfiguration(bytes);

    expect(imported.spells?.[0].costs).toEqual(dual.costs);
  });

  it('should refuse a file still carrying the retired manaCost, naming what replaced it', () => {
    // A v4.1 file never reaches this — the version gate refuses it first (D6's clean break) — so
    // what this catches is a hand-edited file claiming the current version with the old bare number
    const { costs: _replaced, ...old } = acidSplash;
    const config = withSpells([{ ...old, manaCost: 90 }]);

    const result = validateConfigurationShape(config);
    const reported = result.errors.join(' ');

    expect(result.isValid).toBe(false);
    // The criterion is *naming what replaced it*, so the replacement is asserted rather than only
    // the ticket id — otherwise the sentence could stop mentioning `costs` and this would stay green
    expect(reported).toContain('costs');
    expect(reported).toContain('TICKET-SPL-04');
  });

  it('should round-trip a spell with no description without growing one', () => {
    const config = withSpells([acidSplash]);

    const imported = importConfiguration(serializeConfiguration(config));

    expect(imported.spells?.[0]).not.toHaveProperty('description');
  });

  it('should reject spells that is not an array', () => {
    const result = validateConfigurationShape({ ...validConfig, spells: 'magic' });

    expect(result.isValid).toBe(false);
    expect(result.errors.join(' ')).toContain('spells');
  });

  it('should reject a spell with no id, which nothing could ever address', () => {
    const { id: _dropped, ...anonymous } = acidSplash;

    const config = withSpells([anonymous]);
    const result = validateConfigurationShape(config);

    expect(result.errors).toContain('spells[0].id must be a non-empty string');
  });

  it('should reject a cost amount that is not a finite number', () => {
    // This is the shape a `NaN` written by a number box serialises to, which is why the panel
    // filters on `Number.isFinite` before it stores one
    const nulledSpell = { ...acidSplash, costs: [{ resourceStatId: 'stat-mana', amount: null }] };
    const wordedSpell = { ...acidSplash, costs: [{ resourceStatId: 'stat-mana', amount: '90' }] };
    const nulledConfig = withSpells([nulledSpell]);
    const wordedConfig = withSpells([wordedSpell]);

    const nulled = validateConfigurationShape(nulledConfig);
    const worded = validateConfigurationShape(wordedConfig);

    // The phrase is the price rule's, not the number rule's — an amount must be zero or more, which
    // a `null` and a `'90'` both fail before the sign is ever considered (SPL-04 review)
    expect(nulled.errors).toContain('spells[0].costs[0].amount must be zero or more');
    expect(worded.errors).toContain('spells[0].costs[0].amount must be zero or more');
  });

  it('should reject a cost that names no pool, which nothing could ever spend', () => {
    const unpointed = { ...acidSplash, costs: [{ resourceStatId: '', amount: 90 }] };

    const config = withSpells([unpointed]);
    const result = validateConfigurationShape(config);

    expect(result.errors).toContain('spells[0].costs[0].resourceStatId must be a stat id');
  });

  it('should reject costs that are not a list of rows at all', () => {
    const scalarConfig = withSpells([{ ...acidSplash, costs: 90 }]);
    const scalarRowConfig = withSpells([{ ...acidSplash, costs: [90] }]);

    const notAList = validateConfigurationShape(scalarConfig);
    const notRows = validateConfigurationShape(scalarRowConfig);

    expect(notAList.errors).toContain('spells[0].costs must be an array when present');
    expect(notRows.errors).toContain('spells[0].costs[0] must be an object');
  });

  it('should reject a range or an effect that is not text at all', () => {
    const numbered = withSpells([{ ...acidSplash, rangeTime: 60, effectTemplate: 11 }]);

    const result = validateConfigurationShape(numbered);

    expect(result.errors).toContain('spells[0].rangeTime must be a string');
    expect(result.errors).toContain('spells[0].effectTemplate must be a string');
    expect(() => importConfiguration(JSON.stringify(numbered))).toThrow(ValidationError);
  });

  it('should carry effect text through untouched, since nothing parses it yet', () => {
    // TICKET-SPL-03 turns the numbers in here into formula placeholders (v4 D4). Until it does,
    // a brace or a bracket is prose, and the round trip has to leave it exactly as written.
    const braced = {
      ...acidSplash,
      effectTemplate: 'deals {damage} fire damage in a 55-foot-radius sphere [see p.12]',
    };

    const config = withSpells([braced]);
    const bytes = serializeConfiguration(config);
    const imported = importConfiguration(bytes);

    expect(imported.spells?.[0].effectTemplate).toBe(braced.effectTemplate);
  });

  it('should carry a compendium at the sheet’s own scale through the round trip', () => {
    // 418 rows is what the source workbook holds, and the wire is one of the two places a count
    // like that could quietly become a problem — the panel is the other
    const compendium = Array.from({ length: 418 }, (_, index) => ({
      ...acidSplash,
      id: `spell-${index}`,
      name: `Spell ${index}`,
      costs: [{ resourceStatId: 'stat-mana', amount: 60 + (index % 11) * 30 }],
    }));

    const config = withSpells(compendium);
    const imported = importConfiguration(serializeConfiguration(config));

    expect(validateConfigurationShape(config).isValid).toBe(true);
    expect(imported.spells).toEqual(compendium);
  });
});
