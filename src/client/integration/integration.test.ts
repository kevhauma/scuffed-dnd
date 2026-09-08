/**
 * Integration Tests
 *
 * The flows that cross module boundaries, with **nothing mocked**: the real Zustand stores, the
 * real storage service, real `localStorage`, and the real calculation engine, together.
 *
 * That is the whole point. Every other test in the suite mocks the seam next to the thing it is
 * testing — the store tests mock storage, the component tests mock the store module. Those cannot
 * prove that state written by an action comes back intact after a reload, because the layer that
 * would lose it is the one they replaced.
 *
 * **Validates: Requirements 17.1, 17.2, 17.3, 17.4, 3.6, 4.4, 5.4**
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calculateCharacter } from '#shared/engine/calculator';
import { describeFormulaError, isFormulaError, numberOr } from '#shared/engine/formula/errors';
import { withCoreDials } from '#shared/services/coreDialBackfill.fixtures';
import type { Character } from '#shared/types/character';
import type { Configuration } from '#shared/types/config';
import type { FormulaError } from '#shared/types/formula';
import { LOCAL_SOURCE } from '../services/rulesetSync';
import { loadCharacters, loadConfiguration, saveCharacters } from '../services/storage';
import { useCharacterStore } from '../stores/characterStore';
import { useConfigStore } from '../stores/configStore';

function createConfig(overrides: Partial<Configuration> = {}): Configuration {
  return {
    id: 'config1',
    name: 'Integration Ruleset',
    version: '1.0',
    schemaVersion: 11,
    stats: [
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
        id: 'DEX',
        name: 'Dexterity',
        abbreviation: 'DEX',
        description: '',
        order: 1,
        countsTowardTotal: true,
        isResource: false,
        rounding: 'none',
      },
      {
        id: 'health',
        name: 'Health',
        abbreviation: 'HEA',
        description: '',
        order: 0,
        countsTowardTotal: true,
        isResource: true,
        rounding: 'none',
        formula: 'STR * 10',
      },
    ],
    skills: [
      {
        id: 'STL',
        name: 'Stealth',
        description: '',
        // The weighted equivalent of v1's `DEX` formula (TICKET-SKL-02)
        statWeights: [{ statId: 'DEX', weight: 1 }],
      },
    ],
    diceLadders: [
      {
        id: 'ladder',
        name: 'Standard',
        description: '',
        dieSizes: [20, 12, 6],
        showZeroTerms: true,
        remainder: 'flat',
      },
    ],
    // The combat skill's `bonusFormula` became a roll's `input` in TICKET-ROLL-06 — same
    // expression, but the number it produces is decomposed into dice rather than added after them
    rollDefinitions: [
      {
        id: 'MEL',
        name: 'Melee',
        description: '',
        input: 'STR + skills.stealth',
        ladderId: 'ladder',
        order: 0,
      },
    ],
    materials: [],
    materialCategories: [],
    items: [],
    equipmentSlots: [],
    races: [
      {
        id: 'elf',
        name: 'Elf',
        description: '',
        statValues: { DEX: 2 },
      },
      {
        id: 'human',
        name: 'Human',
        description: '',
        statValues: { DEX: 1 },
      },
    ],
    currencyTiers: [],
    // Creation is priced against the derived budget since TICKET-RES-02, so the ruleset has to be
    // able to say what a level is worth before a character can be minted on it
    constants: [
      {
        id: 'const-ppl',
        name: 'points_per_level',
        displayName: 'Points per level',
        description: '',
        value: 100,
      },
    ],
    curves: [
      {
        id: 'curve-xp',
        name: 'xp_thresholds',
        displayName: 'XP thresholds',
        description: '',
        keyName: 'level',
        columns: [{ id: 'curve-xp-col', name: 'xp_required' }],
        rows: [
          { key: 1, values: [0] },
          { key: 2, values: [300] },
        ],
        interpolation: 'step',
        outOfRange: 'extrapolate',
        lookupDirection: 'reverse',
      },
    ],
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    ...overrides,
  };
}

function createCharacter(overrides: Partial<Character> = {}): Character {
  return {
    id: 'char1',
    name: 'Aria',
    configurationId: 'config1',
    raceIds: [],
    investedStatPoints: { STR: 5, DEX: 4 },
    investedSkillPoints: { STL: 2 },
    currentResourceValues: {},
    experience: 0,
    inventory: { equippedItems: {}, composedItems: [] },
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    ...overrides,
  };
}

describe('persistence round trip', () => {
  beforeEach(() => {
    localStorage.clear();
    useConfigStore.setState({ config: null, isLoaded: false });
    useCharacterStore.setState({ characters: [], isLoaded: false });
  });

  it('should carry a configuration through the store, storage and back (Req 17.1, 17.3)', () => {
    useConfigStore.getState().initializeConfig('Round Trip');
    useConfigStore.getState().addStat({
      id: 'STR',
      name: 'Strength',
      abbreviation: 'STR',
      description: '',
      order: 0,
      countsTowardTotal: true,
      isResource: false,
      rounding: 'none',
    });

    // It really is in the browser's storage, not just in the store
    expect(localStorage.getItem('dnd_builder_config')).toContain('Round Trip');

    // A fresh load — what a page reload does — brings it back intact
    const saved = useConfigStore.getState().config;
    useConfigStore.setState({ config: null, isLoaded: false });
    useConfigStore.getState().loadConfig();

    const restored = useConfigStore.getState().config;
    expect(restored).toEqual(saved);
    expect(restored?.stats).toHaveLength(1);
    expect(useConfigStore.getState().isLoaded).toBe(true);
  });

  it('should carry characters through the store, storage and back (Req 17.2, 17.4)', () => {
    const config = createConfig();
    useConfigStore.getState().replaceConfig(config);

    // Both of the ruleset's slots, since a character carries exactly `const.race_count` of them
    // (TICKET-RACE-04) — absent here, so the reader's seeded 2
    const created = useCharacterStore.getState().createCharacter(
      {
        name: 'Aria',
        raceIds: ['elf', 'human'],
        investedStatPoints: { STR: 6, DEX: 4 },
        investedSkillPoints: { STL: 3 },
      },
      config
    );

    expect(localStorage.getItem('dnd_builder_characters')).toContain('Aria');

    useCharacterStore.setState({ characters: [], isLoaded: false });
    useCharacterStore.getState().loadCharacters();

    const [restored] = useCharacterStore.getState().characters;
    expect(restored).toEqual(created);
    // Seeded current stat values survive too — they are player state, not a derivation
    expect(restored.currentResourceValues.health).toBe(60);
  });

  it('should survive an edit made after a reload', () => {
    const config = createConfig();
    useConfigStore.getState().replaceConfig(config);
    useCharacterStore.getState().createCharacter(
      {
        name: 'Aria',
        raceIds: ['elf', 'human'],
        investedStatPoints: { STR: 5, DEX: 0 },
        investedSkillPoints: {},
      },
      config
    );

    // Reload, then change something
    useCharacterStore.setState({ characters: [], isLoaded: false });
    useCharacterStore.getState().loadCharacters();
    const id = useCharacterStore.getState().characters[0].id;
    useCharacterStore.getState().updateCurrentStatValue(id, 'health', 12, config);

    // Reload again — the edit is there
    useCharacterStore.setState({ characters: [], isLoaded: false });
    useCharacterStore.getState().loadCharacters();
    expect(useCharacterStore.getState().characters[0].currentResourceValues.health).toBe(12);
  });

  it('should read back what the service wrote, with no store involved', () => {
    const config = createConfig();
    useConfigStore.getState().replaceConfig(config);

    // The store's own tests mock this module out, so this is the only place it is proven
    expect(loadConfiguration()?.id).toBe('config1');
    expect(loadCharacters()).toEqual([]);
  });
});

describe('local mode, with the network unavailable (TICKET-CHAR-04, v3 Req 40.0)', () => {
  /**
   * The signed-out promise, asserted rather than assumed
   *
   * D6 says the app a visitor gets without an account is the whole v2.0 product, and CHAR-04 is the
   * ticket most able to break that: it gives a character a *second* home, and the way that goes
   * wrong is a creation path that reaches the network on the way to LocalStorage. So `fetch` is
   * replaced with something that throws — not a stub returning an error, which a `catch` could
   * swallow into a plausible-looking success, but a hard failure that would surface as a rejected
   * promise or a crash.
   *
   * **`createCharacterHere` is what the wizard's `handleConfirm` calls**, so that is what these
   * drive — the review caught this file exercising `createCharacter` beneath it, which is the path
   * a signed-out visitor no longer takes and therefore not the one criterion 6 is about.
   * `calculateCharacter` is what the sheet reads. Between them they are the loop the criterion
   * names, with nothing mocked underneath.
   */
  beforeEach(() => {
    localStorage.clear();
    useConfigStore.setState({ config: null, isLoaded: false });
    useCharacterStore.setState({ characters: [], isLoaded: false });
    vi.stubGlobal('fetch', () => {
      throw new Error('local mode must not reach the network');
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should create a character and read its sheet with no account anywhere', async () => {
    const config = createConfig();
    useConfigStore.setState({ config, isLoaded: true });

    const { created } = await useCharacterStore.getState().createCharacterHere(
      LOCAL_SOURCE,
      {
        name: 'Offline Ducklet',
        // A pure-blood: the same race in both of the ruleset's slots (TICKET-RACE-04)
        raceIds: ['elf', 'elf'],
        investedStatPoints: { STR: 1 },
        investedSkillPoints: {},
      },
      config
    );

    expect(created).not.toBeNull();
    if (!created) return;

    // In the browser's own storage, which is the only place it went
    expect(localStorage.getItem('dnd_builder_characters')).toContain('Offline Ducklet');

    // …and the sheet reads: the calculator is pure and needs no server to price a stat
    const calculated = calculateCharacter(created, config);
    expect(numberOr(calculated.statValues.STR, -1)).toBeGreaterThanOrEqual(0);

    // The Kernel builder the server also calls seeded the resource pool here too, with no request
    expect(created.currentResourceValues).toBeDefined();
    expect(created.experience).toBe(0);
  });

  it('should survive a reload without asking anything of the network', async () => {
    const config = createConfig();
    useConfigStore.setState({ config, isLoaded: true });
    await useCharacterStore.getState().createCharacterHere(
      LOCAL_SOURCE,
      {
        name: 'Offline Ducklet',
        raceIds: ['elf', 'elf'],
        investedStatPoints: {},
        investedSkillPoints: {},
      },
      config
    );

    useCharacterStore.setState({ characters: [], isLoaded: false });
    useCharacterStore.getState().loadCharacters();

    expect(useCharacterStore.getState().characters.map((one) => one.name)).toEqual([
      'Offline Ducklet',
    ]);
  });
});

describe('recalculation flows', () => {
  const config = createConfig();

  it('should move stats when main skill levels change (Req 3.6)', () => {
    // Every main skill is allocated, even at 0 — an omitted one makes any formula naming it throw
    const before = calculateCharacter(
      createCharacter({ investedStatPoints: { STR: 5, DEX: 4 } }),
      config
    );
    const after = calculateCharacter(
      createCharacter({ investedStatPoints: { STR: 9, DEX: 4 } }),
      config
    );

    // Health is STR * 10 — derived at read time, so there is no stale value to go looking for
    expect(before.statValues.health).toBe(50);
    expect(after.statValues.health).toBe(90);
  });

  it('should move a speciality skill when its formula inputs change (Req 4.4)', () => {
    // Stealth is base + DEX
    const before = calculateCharacter(
      createCharacter({ investedStatPoints: { STR: 5, DEX: 4 } }),
      config
    );
    const after = calculateCharacter(
      createCharacter({ investedStatPoints: { STR: 5, DEX: 10 } }),
      config
    );

    expect(numberOr(after.skillLevels.STL, 0) - numberOr(before.skillLevels.STL, 0)).toBe(6);
  });

  it('should move a roll input when the skills it names change (Req 5.4)', () => {
    // Melee is STR + STL, and STL itself depends on DEX — so this proves the chain, not one hop
    const before = calculateCharacter(
      createCharacter({ investedStatPoints: { STR: 5, DEX: 4 } }),
      config
    );
    const after = calculateCharacter(
      createCharacter({ investedStatPoints: { STR: 7, DEX: 4 } }),
      config
    );

    expect(numberOr(after.rollInputs.MEL, 0) - numberOr(before.rollInputs.MEL, 0)).toBe(2);
  });

  it('should blend two races through the whole chain rather than stacking them (Req 8.3, 8.4)', () => {
    const oneRace = calculateCharacter(createCharacter({ raceIds: ['elf'] }), config);
    const twoRaces = calculateCharacter(createCharacter({ raceIds: ['elf', 'human'] }), config);

    // Elf's DEX 2 and Human's DEX 1 average to roundup(3 / 2) = 2 — the second race pulls the
    // base toward its own value instead of adding to it (TICKET-RACE-02), so nothing downstream
    // moves either
    expect(oneRace.statValues.DEX).toBe(6); // 4 invested + elf's 2
    expect(twoRaces.statValues.DEX).toBe(6);
    expect(numberOr(twoRaces.skillLevels.STL, 0) - numberOr(oneRace.skillLevels.STL, 0)).toBe(0);

    // A race that says nothing about DEX halves what the elf alone supplied: roundup(2 / 2) = 1
    const withRaceless = calculateCharacter(createCharacter({ raceIds: ['elf', 'raceless'] }), {
      ...config,
      races: [...config.races, { id: 'raceless', name: 'Empty', description: '', statValues: {} }],
    });
    expect(withRaceless.statValues.DEX).toBe(5);
  });
  it('keeps a character computing the same numbers after a skill is renamed (TICKET-REF-01)', () => {
    // Completed first, because this one compares a ruleset against *itself* after a storage round
    // trip: `loadConfiguration` gives a document its missing core dials (TICKET-CORE-02), and an
    // incomplete fixture would come back with a `point_buy` table it did not go in with — which is
    // a real change to what a point buys, and not the rename this test is about
    const authored = createConfig();
    const config = withCoreDials(authored);
    const character = createCharacter();
    useConfigStore.getState().replaceConfig(config);
    useCharacterStore.setState({ characters: [character], isLoaded: true });
    // The character is put in storage directly: nothing on its side needs re-keying any more, so
    // no store action would otherwise write it, and this test reads both back from storage.
    saveCharacters([character]);

    const before = calculateCharacter(character, config);

    // Exactly what the stat manager does on a save that changed the abbreviation. The character
    // needs no re-keying at all now: investment is keyed by stat id (TICKET-STAT-01), so a
    // rename cannot orphan it — which is the point of storing ids everywhere.
    useConfigStore.getState().updateStat('STR', { abbreviation: 'STG', name: 'Might' });

    // Reload from real storage, so the assertion covers the persisted form too
    const reloadedConfig = loadConfiguration() as Configuration;
    const reloadedCharacter = loadCharacters()[0];
    const after = calculateCharacter(reloadedCharacter, reloadedConfig);

    expect(reloadedConfig.stats.find((candidate) => candidate.formula)?.formula).toBe('STG * 10');
    // A race's stat block holds stat ids, so a rename passes straight through it (TICKET-RACE-01)
    expect(Object.keys(reloadedConfig.races[0].statValues)).toEqual(['DEX']);
    expect(after.statValues).toEqual(before.statValues);
    expect(after.skillLevels).toEqual(before.skillLevels);
    expect(after.rollInputs).toEqual(before.rollInputs);
  });
  it('turns a force-deleted skill into error values, never silent zeros (TICKET-REF-02)', () => {
    const config = createConfig();
    const character = createCharacter();
    useConfigStore.getState().replaceConfig(config);
    useCharacterStore.setState({ characters: [character], isLoaded: true });

    // Refused while the stat formula still names it
    const blocked = useConfigStore.getState().deleteStat('STR');
    expect(blocked.map((reference) => reference.holderName)).toContain('Health');
    expect(useConfigStore.getState().config?.stats.some((stat) => stat.id === 'STR')).toBe(true);

    // Forced through, the dependent values become errors rather than zeros
    expect(useConfigStore.getState().deleteStat('STR', { force: true })).toEqual([]);

    const after = calculateCharacter(character, useConfigStore.getState().config as Configuration);
    const health = after.statValues.health;
    expect(isFormulaError(health)).toBe(true);
    expect(describeFormulaError(health as FormulaError)).toContain('Undefined variable: STR');

    // The roll input reading STR fails the same way, and nothing threw on the way here
    expect(isFormulaError(after.rollInputs.MEL)).toBe(true);
    // Everything that did not name it still computes
    expect(numberOr(after.skillLevels.STL, -1)).toBe(6);
  });
  it('moves every dependent value when a constant is retuned (TICKET-CST-01)', () => {
    const constant = {
      id: 'id-apt',
      name: 'apt_value',
      displayName: 'APT value',
      description: 'Speed per attack',
      value: 30,
    };
    const config = createConfig({
      constants: [constant],
      stats: [
        ...createConfig().stats.filter((stat) => stat.formula === undefined),
        {
          id: 'health',
          name: 'Health',
          abbreviation: 'HEA',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: true,
          rounding: 'none',
          formula: 'STR * 10',
        },
        {
          id: 'apt',
          name: 'APT',
          abbreviation: 'APT',
          description: '',
          order: 0,
          countsTowardTotal: true,
          isResource: false,
          rounding: 'none',
          formula: 'max(1, round(60 / const.apt_value))',
        },
      ],
    });
    const character = createCharacter();

    expect(numberOr(calculateCharacter(character, config).statValues.apt, -1)).toBe(2);

    // Retuning the one number moves the derived value on the next read — nothing is stored
    const retuned = { ...config, constants: [{ ...constant, value: 20 }] };
    expect(numberOr(calculateCharacter(character, retuned).statValues.apt, -1)).toBe(3);

    // A stat naming no constant is untouched
    expect(calculateCharacter(character, retuned).statValues.health).toBe(50);
  });
});
