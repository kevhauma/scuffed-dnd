/**
 * What one row of *My Characters* says (TICKET-CHAR-06)
 *
 * Colocated with the pure functions rather than left to a rendered page, which is the house pattern
 * for an extracted helper (`accountInitials`, `presenceState`, `derivedValue`, `pointBudgetView`).
 * The claims here are about **wording and affordance** — which sentence a row prints, and whether it
 * can be opened or deleted — and none of them needs a DOM to be true.
 *
 * `CharacterList.test.tsx` keeps the render-level half: that the page draws both homes in one list
 * and wires the buttons up.
 *
 * **Validates: v3 Req 40.7**
 */

import { describe, expect, it } from 'vitest';
import { createFreshConfiguration } from '#shared/services/freshConfiguration';
import { type CharacterDocument, type MyCharacterSession, SESSION_STATUS } from '#shared/types/api';
import type { Character } from '#shared/types/character';
import type { Configuration } from '#shared/types/config';
import { accountEntries, browserEntries } from './characterListEntries';

/** A ruleset with one race, so a resolved name and an unresolvable one can both be asserted */
function aRuleset(): Configuration {
  const fresh = createFreshConfiguration('Test ruleset');
  const elf = { id: 'elf', name: 'Elf', description: '', statValues: {} };

  return { ...fresh, races: [elf] };
}

/** A character in this browser */
function aCharacter(overrides: Partial<Character> = {}): Character {
  const base: Character = {
    id: 'char-1',
    name: 'Quackers',
    configurationId: 'config-1',
    raceIds: [],
    investedStatPoints: {},
    investedSkillPoints: {},
    currentResourceValues: {},
    experience: 0,
    inventory: { equippedItems: {}, composedItems: [] },
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  };

  return { ...base, ...overrides };
}

/** One character on the Account, at a table or at none */
function aDocument(id: string, name: string, sessionId: string | null): CharacterDocument {
  const character = aCharacter({ id, name });

  return {
    id,
    sessionId,
    rulesetId: sessionId === null ? 'ruleset-1' : null,
    ownerAccountId: 'account-1',
    name,
    revision: 1,
    createdAt: 1,
    updatedAt: 1,
    character,
  };
}

/** One table as the listing named it */
function aTable(name: string, status: MyCharacterSession['status']): MyCharacterSession {
  return { id: 'session-1', name, status };
}

describe('browserEntries', () => {
  it('should say a character lives in this browser, and offer both actions on it', () => {
    const config = aRuleset();
    const character = aCharacter();

    const [entry] = browserEntries([character], config);

    expect(entry.where).toBe('In this browser');
    expect(entry.canOpen).toBe(true);
    expect(entry.canDelete).toBe(true);
  });

  it('should name every race the character holds, degrading a deleted one rather than dropping it', () => {
    const config = aRuleset();
    const character = aCharacter({ raceIds: ['elf', 'gone'] });

    // Deliberately not `resolveRaces`, which drops an unknown pick — a roster is the one place a
    // Player finds out that a character has gone stale
    const [entry] = browserEntries([character], config);

    expect(entry.summary?.raceNames).toEqual(['Elf', 'Unknown race']);
  });

  it('should still carry a summary with no ruleset open, reading absence as zero', () => {
    const character = aCharacter();

    // A level nothing could derive is absence rather than breakage — `toDerivedValue`'s rule, and
    // the reason this reads 0 with no error rather than chipping
    const [entry] = browserEntries([character], null);

    expect(entry.summary?.level).toEqual({ value: 0, error: null });
  });
});

describe('accountEntries', () => {
  it('should name the game a seated character plays in', () => {
    const seated = aDocument('seated-1', 'Quackers', 'session-1');
    const table = aTable('Tuesday night', SESSION_STATUS.ACTIVE);

    const [entry] = accountEntries([seated], [table]);

    expect(entry.where).toBe('Tuesday night');
    expect(entry.canOpen).toBe(true);
  });

  it('should say so in words for one at no table, and offer no sheet to open', () => {
    const uploaded = aDocument('uploaded-1', 'Featherstone', null);

    // The amended third case: there is no sheet for it to reach, so an honest sentence beats a page
    // whose every control would meet a refusal
    const [entry] = accountEntries([uploaded], []);

    expect(entry.where).toBe('Not in a game');
    expect(entry.canOpen).toBe(false);
  });

  it('should label an archived game rather than hiding the character in it', () => {
    const seated = aDocument('seated-1', 'Quackers', 'session-1');
    const table = aTable('Last winter', SESSION_STATUS.ARCHIVED);

    const [entry] = accountEntries([seated], [table]);

    expect(entry.where).toBe('Last winter (archived)');
  });

  it('should fall back to a sentence when the listing named no table for a seated row', () => {
    const seated = aDocument('seated-1', 'Quackers', 'session-1');

    // Belt and braces: the sidecar is built from the same rows, so this should be unreachable — and
    // a blank is not an answer if it ever is reached
    const [entry] = accountEntries([seated], []);

    expect(entry.where).toBe('In a game');
  });

  it('should never offer delete, and never a summary derived against the wrong ruleset', () => {
    const seated = aDocument('seated-1', 'Quackers', 'session-1');
    const uploaded = aDocument('uploaded-1', 'Featherstone', null);
    const table = aTable('Tuesday night', SESSION_STATUS.ACTIVE);

    const entries = accountEntries([seated, uploaded], [table]);
    const deletable = entries.filter((entry) => entry.canDelete);
    const summaries = entries.map((entry) => entry.summary);

    expect(deletable).toEqual([]);
    expect(summaries).toEqual([null, null]);
  });
});
