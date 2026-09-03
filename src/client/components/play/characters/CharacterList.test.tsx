/**
 * Character List Tests
 *
 * Navigation is mocked at the router boundary; the stores are real, with storage mocked.
 *
 * **The signed-out claim is asserted with `fetch` stubbed to throw** (TICKET-CHAR-06), the way
 * `useRulesetManager.test.ts` asserts D6: a page that fetched and ignored the answer would satisfy a
 * call-count assertion, and *nothing about the browser-only path degrades* is the guarantee this
 * ticket is most able to break.
 *
 * **Validates: Requirements 11.1, 17.4, 21.1-21.5; v3 Req 36.1, 40.7**
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type CharacterDocument, type MyCharacterListing, SESSION_STATUS } from '#shared/types/api';
import type { Character } from '#shared/types/character';
import type { Configuration } from '#shared/types/config';

const navigate = vi.fn();
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
}));

const useAuth = vi.fn();
vi.mock('../../auth/useAuth', () => ({ useAuth: () => useAuth() }));

vi.mock('../../../services/storage', () => ({
  loadConfiguration: vi.fn(() => null),
  saveConfiguration: vi.fn(),
  loadCharacters: vi.fn(() => []),
  saveCharacters: vi.fn(),
  isStorageAvailable: vi.fn(() => true),
}));

import { useCharacterStore } from '../../../stores/characterStore';
import { useConfigStore } from '../../../stores/configStore';
import { CharacterList } from './CharacterList';

function createConfig(overrides: Partial<Configuration> = {}): Configuration {
  return {
    id: 'config1',
    name: 'Test Config',
    version: '1.0',
    schemaVersion: 10,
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
    ],
    skills: [],
    materials: [],
    materialCategories: [],
    items: [],
    equipmentSlots: [],
    races: [
      { id: 'elf', name: 'Elf', description: '', statValues: {} },
      { id: 'human', name: 'Human', description: '', statValues: {} },
    ],
    currencyTiers: [],
    // Level is read backwards out of this since TICKET-RES-01, so a list fixture needs one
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
          { key: 3, values: [900] },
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
    raceIds: ['elf'],
    investedStatPoints: { STR: 5 },
    investedSkillPoints: {},
    currentResourceValues: {},
    experience: 0,
    inventory: { equippedItems: {}, composedItems: [] },
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    ...overrides,
  };
}

/** One character on the Account, at a table or at none (TICKET-CHAR-06) */
function serverCharacter(id: string, name: string, sessionId: string | null): CharacterDocument {
  const character = createCharacter({ id, name });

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

/** A JSON response, as `apiRequest` reads one */
function jsonResponse(status: number, body: unknown): Response {
  const text = JSON.stringify(body);

  return new Response(text, { status, headers: { 'content-type': 'application/json' } });
}

/** What `GET /api/characters` answers, as a stubbed `fetch` hands it back */
function answering(listing: MyCharacterListing) {
  const answer = jsonResponse(200, listing);

  return vi.fn(async () => answer);
}

/** Sign in, with the server holding these */
function signedInWith(listing: MyCharacterListing) {
  useAuth.mockReturnValue({
    accountId: 'account-1',
    email: 'a@b.c',
    isPending: false,
    isSignedIn: true,
  });

  const fetchMock = answering(listing);
  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

describe('CharacterList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    useAuth.mockReturnValue({
      accountId: null,
      email: null,
      isPending: false,
      isSignedIn: false,
    });
    useConfigStore.setState({ config: createConfig(), isLoaded: true });
    useCharacterStore.setState({ characters: [], isLoaded: true });
  });

  it('should render one card per character, with race names and an XP-derived level', () => {
    // The level follows experience since TICKET-RES-01, not the points spent — Borin has the
    // larger allocation and the smaller level, which is the inversion stated as a test
    useCharacterStore.setState({
      characters: [
        createCharacter({ experience: 900 }),
        createCharacter({
          id: 'char2',
          name: 'Borin',
          raceIds: ['human'],
          investedStatPoints: { STR: 30 },
          experience: 0,
        }),
      ],
    });

    render(<CharacterList />);

    expect(screen.getByText('Aria')).toBeDefined();
    expect(screen.getByText('Borin')).toBeDefined();
    expect(screen.getByText(/Level 3/)).toBeDefined();
    expect(screen.getByText(/Level 1/)).toBeDefined();
  });

  it('should chip the level rather than claim 1 when the ruleset has no xp_thresholds curve', () => {
    useConfigStore.setState({ config: createConfig({ curves: [] }), isLoaded: true });
    useCharacterStore.setState({ characters: [createCharacter({ experience: 900 })] });

    render(<CharacterList />);

    expect(screen.getByRole('img', { name: /xp_thresholds/ })).toBeDefined();
    expect(screen.queryByText(/Level 1/)).toBeNull();
  });

  it('should show race names rather than ids, degrading gracefully for a deleted race', () => {
    useCharacterStore.setState({
      characters: [createCharacter({ raceIds: ['elf', 'gone'] })],
    });

    render(<CharacterList />);

    expect(screen.getByText(/Elf, Unknown race/)).toBeDefined();
    expect(screen.queryByText(/gone/)).toBeNull();
  });

  it('should offer creation with characters already present', () => {
    // The rail stopped carrying `New Character` in TICKET-NAV-03, so this page is now the only
    // way to one — with a list as well as without
    const character = createCharacter();
    useCharacterStore.setState({ characters: [character] });

    render(<CharacterList />);

    const emptyState = screen.queryByText('No Characters Yet');
    const createButton = screen.getByRole('button', { name: 'Create Character' });
    expect(emptyState).toBeNull();
    expect(createButton).toBeDefined();
  });

  it('should show an empty state offering creation when there are no characters', () => {
    render(<CharacterList />);

    expect(screen.getByText('No Characters Yet')).toBeDefined();
    expect(screen.getAllByRole('button', { name: 'Create Character' }).length).toBeGreaterThan(0);
  });

  it('should say there is no ruleset, and not offer creation, without a configuration', () => {
    useConfigStore.setState({ config: null, isLoaded: true });

    render(<CharacterList />);

    expect(screen.getByText('No Ruleset Yet')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Create Character' })).toBeNull();
  });

  it('should navigate to the creation wizard', () => {
    render(<CharacterList />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Create Character' })[0]);

    expect(navigate).toHaveBeenCalledWith({ to: '/play/create' });
  });

  it('should navigate to the character sheet when a character is opened', () => {
    useCharacterStore.setState({ characters: [createCharacter()] });

    render(<CharacterList />);

    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    expect(navigate).toHaveBeenCalledWith({
      to: '/play/character/$id',
      params: { id: 'char1' },
    });
  });

  it('should require confirmation before deleting, and delete the right character', () => {
    useCharacterStore.setState({
      characters: [createCharacter(), createCharacter({ id: 'char2', name: 'Borin' })],
    });

    render(<CharacterList />);

    // Nothing is deleted merely by asking
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[1]);
    expect(useCharacterStore.getState().characters).toHaveLength(2);
    expect(screen.getByText(/Delete Borin\?/)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Character' }));

    const remaining = useCharacterStore.getState().characters;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('char1');
  });

  it('should leave the character intact when the confirmation is cancelled', () => {
    useCharacterStore.setState({ characters: [createCharacter()] });

    render(<CharacterList />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(useCharacterStore.getState().characters).toHaveLength(1);
    expect(screen.queryByText(/This cannot be undone/)).toBeNull();
  });

  describe('the Account’s characters (TICKET-CHAR-06)', () => {
    it('should ask the server nothing at all while nobody is signed in (v3 D6)', () => {
      const throwing = vi.fn(() => {
        throw new Error('local mode must not reach the network');
      });
      vi.stubGlobal('fetch', throwing);
      useCharacterStore.setState({ characters: [createCharacter()] });

      render(<CharacterList />);

      // The browser's own roster, exactly as it was: no games section, no sign-in prompt, no request
      const local = screen.getByText('In this browser');
      const prompt = screen.queryByText(/sign in/i);

      expect(local).toBeDefined();
      expect(prompt).toBeNull();
      expect(throwing).not.toHaveBeenCalled();
    });

    it('should not decide the page is empty while the cookie is still resolving', () => {
      // `useAuth` answers `isSignedIn: false` *while* `isPending` is true, so a hook watching only
      // the first flag reports *the answer is in, and it is nothing* to somebody who is signed in —
      // the exact "No Characters Yet" flash the empty state is gated against
      useAuth.mockReturnValue({
        accountId: null,
        email: null,
        isPending: true,
        isSignedIn: false,
      });
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);

      render(<CharacterList />);

      const empty = screen.queryByText('No Characters Yet');

      expect(empty).toBeNull();
      // …and nothing is asked of the server until the cookie says there is somebody to ask about
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('should name the game each server character is in, and say so for one at no table', async () => {
      const listing: MyCharacterListing = {
        characters: [
          serverCharacter('seated-1', 'Quackers', 'session-1'),
          serverCharacter('uploaded-1', 'Featherstone', null),
        ],
        sessions: [{ id: 'session-1', name: 'Tuesday night', status: SESSION_STATUS.ACTIVE }],
      };
      signedInWith(listing);
      useCharacterStore.setState({ characters: [createCharacter()] });

      render(<CharacterList />);

      // All three homes, each said in words rather than left blank
      const seated = await screen.findByText('Tuesday night');
      const unseated = screen.getByText('Not in a game');
      const local = screen.getByText('In this browser');

      expect(seated).toBeDefined();
      expect(unseated).toBeDefined();
      expect(local).toBeDefined();
    });

    it('should open the right sheet in each of the three cases', async () => {
      const listing: MyCharacterListing = {
        characters: [
          serverCharacter('seated-1', 'Quackers', 'session-1'),
          serverCharacter('uploaded-1', 'Featherstone', null),
        ],
        sessions: [{ id: 'session-1', name: 'Tuesday night', status: SESSION_STATUS.ACTIVE }],
      };
      signedInWith(listing);
      useCharacterStore.setState({ characters: [createCharacter()] });

      render(<CharacterList />);
      await screen.findByText('Tuesday night');

      // Two rows offer a sheet and one does not: an Account character at no table has none to offer,
      // which is the divergence recorded on the ticket rather than a missing feature
      const openButtons = screen.getAllByRole('button', { name: 'Open' });
      expect(openButtons).toHaveLength(2);

      fireEvent.click(openButtons[0]);
      expect(navigate).toHaveBeenCalledWith({ to: '/play/character/$id', params: { id: 'char1' } });

      fireEvent.click(openButtons[1]);
      expect(navigate).toHaveBeenCalledWith({
        to: '/play/character/$id',
        params: { id: 'seated-1' },
      });
    });

    it('should offer no Delete on an Account character, whose home deletes it', async () => {
      const listing: MyCharacterListing = {
        characters: [serverCharacter('uploaded-1', 'Featherstone', null)],
        sessions: [],
      };
      signedInWith(listing);

      render(<CharacterList />);
      await screen.findByText('Not in a game');

      // A seated one the server refuses outright (409); an upload is deleted on `/rulesets`, beside
      // the ruleset whose deletion would take it anyway
      const deletes = screen.queryAllByRole('button', { name: 'Delete' });

      expect(deletes).toEqual([]);
    });

    it('should still list the Account’s characters with no ruleset open', async () => {
      const listing: MyCharacterListing = {
        characters: [serverCharacter('seated-1', 'Quackers', 'session-1')],
        sessions: [{ id: 'session-1', name: 'Tuesday night', status: SESSION_STATUS.ACTIVE }],
      };
      signedInWith(listing);
      useConfigStore.setState({ config: null, isLoaded: true });

      render(<CharacterList />);

      // The bug this ticket would otherwise have introduced: the no-ruleset early return swallowed
      // the whole page, and a character at a table does not need this browser's ruleset to be listed
      const row = await screen.findByText('Quackers');
      const notice = screen.getByText('No Ruleset Yet');

      expect(row).toBeDefined();
      expect(notice).toBeDefined();
    });

    it('should show the empty state when neither home holds anything, but not before', async () => {
      const listing: MyCharacterListing = { characters: [], sessions: [] };
      signedInWith(listing);

      render(<CharacterList />);

      // Not while the Account's half is still in flight: *No Characters Yet* over a roster that is
      // on its way is the one moment that card would be lying
      const tooEarly = screen.queryByText('No Characters Yet');
      const empty = await screen.findByText('No Characters Yet');

      expect(tooEarly).toBeNull();
      expect(empty).toBeDefined();
    });

    it('should report a refused read rather than showing an empty roster', async () => {
      useAuth.mockReturnValue({
        accountId: 'account-1',
        email: 'a@b.c',
        isPending: false,
        isSignedIn: true,
      });
      const refused = jsonResponse(500, {
        error: { code: 'internal', message: 'Something broke.' },
      });
      const refusing = vi.fn(async () => refused);
      vi.stubGlobal('fetch', refusing);

      render(<CharacterList />);

      const alert = await screen.findByRole('alert');

      expect(alert).toBeDefined();
    });
  });
});
