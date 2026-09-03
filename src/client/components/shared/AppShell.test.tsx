/**
 * App Shell Tests
 *
 * The router is mocked at its boundary so the shell can be exercised without a router instance.
 *
 * **Validates: Requirements 19.3, 19.4, 19.5, 19.6, 22.1-22.6**
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigate = vi.fn();
let pathname = '/config';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  // `AccountBadge` asks for one to invalidate after signing out (TICKET-AUTH-01)
  useRouter: () => ({ invalidate: vi.fn() }),
  useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
    select({ location: { pathname } }),
  Link: ({ to, children, className }: { to: string; children: string; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

// The shell carries the account badge, which asks the server who is signed in. Signed out by
// default so these cases stay about the shell — `AccountBadge.test.tsx` owns the three auth states.
// It is a `vi.fn()` rather than a fixed object because the mode switcher's second button is now
// named after the Account (TICKET-NAV-04), so three of the cases below have to move it.
const useSession = vi.fn();

vi.mock('../auth/authClient', () => ({
  authClient: {
    useSession: () => useSession(),
    signOut: vi.fn(),
  },
}));

import type { Configuration } from '#shared/types/config';
import { useConfigStore } from '../../stores/configStore';
import { useUIStore } from '../../stores/uiStore';
import { AppShell } from './AppShell';
import { modeForPath } from './useAppMode';

/**
 * A ruleset being open is the only thing the rail asks about, so this is the smallest document
 * that answers it — the gate reads `config.name` and nothing else.
 */
const openRuleset = (name = 'Ashfall') => ({ name }) as Configuration;

/** What Better Auth's `useSession` hands back in each of the three states */
const SESSION = {
  unknown: { data: null, isPending: true },
  signedOut: { data: null, isPending: false },
  signedIn: { data: { user: { email: 'ada@example.com' } }, isPending: false },
} as const satisfies Record<
  string,
  { data: { user: { email: string } } | null; isPending: boolean }
>;

const linkNames = () =>
  screen
    .getAllByRole('link')
    .map((link) => link.textContent)
    .filter((text): text is string => text !== null);

describe('modeForPath', () => {
  it('should map play and config paths to their modes, and everything else to neither', () => {
    expect(modeForPath('/play')).toBe('play');
    expect(modeForPath('/play/create')).toBe('play');
    expect(modeForPath('/play/character/abc')).toBe('play');
    expect(modeForPath('/config')).toBe('config');
    expect(modeForPath('/config/skills')).toBe('config');
    expect(modeForPath('/')).toBeNull();
  });

  it('should treat the ruleset list as configuration mode (TICKET-RUL-01)', () => {
    // It is the mode's entry point, so it belongs to the mode — including under Requirement 19.6's
    // play-mode lock. Leaving it outside would be a door beside a locked door.
    expect(modeForPath('/rulesets')).toBe('config');
  });

  it('should not mistake a path that merely begins with the same letters', () => {
    expect(modeForPath('/playground')).toBeNull();
    expect(modeForPath('/configuration-notes')).toBeNull();
    expect(modeForPath('/rulesets-archive')).toBeNull();
  });
});

describe('AppShell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSession.mockReturnValue(SESSION.signedOut);
    pathname = '/config';
    useUIStore.setState({ mode: 'config' });
    // Open by default: the interesting cold cases say so themselves
    const ruleset = openRuleset();
    useConfigStore.setState({ config: ruleset, isLoaded: true });
  });

  it('should carry the app name on the beam', () => {
    render(<AppShell>content</AppShell>);

    // The most visible surface of the rename (TICKET-POL-04), and the marker the frameless landing
    // page is checked against in `__root.test.tsx`
    const sign = screen.getByText('Scuffed DnD');
    expect(sign).toBeDefined();
  });

  it('should show the configuration navigation in configuration mode, and not the play links', () => {
    render(<AppShell>content</AppShell>);

    const names = linkNames();
    expect(names).toContain('Skills');
    expect(names).toContain('Materials');
    expect(names).toContain('Archetypes');
    expect(names).toContain('Curves');
    // Split off Items by TICKET-INV-02 — the slots and the figure they sit on are their own page
    expect(names).toContain('Equipment');
    // Retired by TICKET-ARC-03 — the archetype replaced it
    expect(names).not.toContain('Focus Stat');
    expect(names).not.toContain('Characters');
  });

  it('should offer only the ruleset-free entries when no ruleset is open', () => {
    useConfigStore.setState({ config: null, isLoaded: true });

    render(<AppShell>content</AppShell>);

    const names = linkNames();
    // Rulesets is the way out of the cold start, and the dashboard's cold state is an
    // initialize call to action rather than the no-configuration notice (TICKET-NAV-03)
    expect(names).toContain('Rulesets');
    expect(names).toContain('Dashboard');
    expect(names).not.toContain('Skills');
    expect(names).not.toContain('Materials');
    expect(names).not.toContain('Curves');
  });

  it('should reveal the sections when a ruleset opens and hide them again when it closes', () => {
    useConfigStore.setState({ config: null, isLoaded: true });

    const view = render(<AppShell>content</AppShell>);

    const cold = linkNames();
    expect(cold).not.toContain('Skills');

    // `act` because the store update is what re-renders the shell — outside it React warns, and a
    // warning on a green suite is noise the next reader has to re-diagnose
    const ruleset = openRuleset();
    act(() => useConfigStore.setState({ config: ruleset }));
    view.rerender(<AppShell>content</AppShell>);

    const warm = linkNames();
    expect(warm).toContain('Skills');

    act(() => useConfigStore.setState({ config: null }));
    view.rerender(<AppShell>content</AppShell>);

    const closed = linkNames();
    expect(closed).not.toContain('Skills');
  });

  it('should follow the store rather than the URL, so a config path alone unlocks nothing', () => {
    // Standing on `/config/skills` with nothing open is exactly the cold start the gate is for
    pathname = '/config/skills';
    useConfigStore.setState({ config: null, isLoaded: true });

    render(<AppShell>content</AppShell>);

    const names = linkNames();
    expect(names).not.toContain('Skills');
  });

  it('should name the open ruleset, so the sections have an answerable owner', () => {
    const ruleset = openRuleset('Ashfall');
    useConfigStore.setState({ config: ruleset, isLoaded: true });

    render(<AppShell>content</AppShell>);

    const label = screen.getByText('Editing Ashfall');
    expect(label).toBeDefined();
  });

  it('should not name a ruleset in play mode, where the rail belongs to no ruleset', () => {
    pathname = '/play';
    useUIStore.setState({ mode: 'play' });

    render(<AppShell>content</AppShell>);

    const label = screen.queryByText(/^Editing /);
    expect(label).toBeNull();
  });

  it('should show the play navigation in play mode, and not the config links', () => {
    pathname = '/play';
    useUIStore.setState({ mode: 'play' });

    render(<AppShell>content</AppShell>);

    const names = linkNames();
    expect(names).toContain('Characters');
    // A session asks for an account and is deliberately outside the ruleset gate (D6)
    expect(names).toContain('Games');
    // Left the rail in TICKET-NAV-03: creating a character is an action on the Characters page
    expect(names).not.toContain('New Character');
    expect(names).not.toContain('Skills');
    expect(names).not.toContain('Materials');
  });

  it('should keep the play rail whole with no ruleset open, since a session is not a ruleset', () => {
    pathname = '/play';
    useUIStore.setState({ mode: 'play' });
    useConfigStore.setState({ config: null, isLoaded: true });

    render(<AppShell>content</AppShell>);

    const names = linkNames();
    expect(names).toContain('Characters');
    expect(names).toContain('Games');
  });

  it('should set the mode and navigate when the switcher is used', () => {
    render(<AppShell>content</AppShell>);

    // *My Characters* rather than *Play*, because the default mock is signed out (TICKET-NAV-04)
    const switcher = screen.getByRole('button', { name: 'My Characters' });
    fireEvent.click(switcher);

    const { mode } = useUIStore.getState();
    expect(mode).toBe('play');
    expect(navigate).toHaveBeenCalledWith({ to: '/play' });
  });

  it('should name play mode after the characters page when signed out (TICKET-NAV-04)', () => {
    render(<AppShell>content</AppShell>);

    // The one difference the signed-out beam carries, and it *names* a destination rather than
    // removing one — `Games` is still in the rail below (D8, v3 D6)
    const switcher = screen.getByRole('button', { name: 'My Characters' });
    const pressed = switcher.getAttribute('aria-pressed');
    expect(pressed).toBe('false');
  });

  it('should call play mode Play once an Account is signed in', () => {
    useSession.mockReturnValue(SESSION.signedIn);

    render(<AppShell>content</AppShell>);

    // Signed in the mode really does hold two things, and the avatar's menu carries the phrase
    const switcher = screen.getByRole('button', { name: 'Play' });
    expect(switcher).toBeDefined();
  });

  it('should not paint the signed-out wording before the answer arrives', () => {
    useSession.mockReturnValue(SESSION.unknown);

    render(<AppShell>content</AppShell>);

    // `AccountBadge`'s reasoning applied to a word: a label that changes on the first paint reads
    // to somebody already signed in as having been signed out
    const switcher = screen.getByRole('button', { name: 'Play' });
    const signedOutWording = screen.queryByRole('button', { name: 'My Characters' });
    expect(switcher).toBeDefined();
    expect(signedOutWording).toBeNull();
  });

  it('should keep the mode switcher pointed at the same mode under either name', () => {
    useSession.mockReturnValue(SESSION.signedIn);
    render(<AppShell>content</AppShell>);

    const switcher = screen.getByRole('button', { name: 'Play' });
    fireEvent.click(switcher);

    // Renaming a destination is not adding one: both labels switch to the same mode
    const { mode } = useUIStore.getState();
    expect(mode).toBe('play');
    expect(navigate).toHaveBeenCalledWith({ to: '/play' });
  });

  it('should hang no second rail under the play destinations', () => {
    pathname = '/play';
    useUIStore.setState({ mode: 'play' });

    render(<AppShell>content</AppShell>);

    // Two landmarks and no more: the mode switcher and the one rail. A game session is a route
    // under `/sessions`, not a sub-rail (TICKET-NAV-04, D8)
    const landmarks = screen.getAllByRole('navigation');
    const names = landmarks.map((landmark) => landmark.getAttribute('aria-label'));
    expect(names).toEqual(['Mode', 'Play navigation']);
  });

  it('should adopt the mode of the route it was entered on, so store and route agree', () => {
    pathname = '/play/create';
    useUIStore.setState({ mode: 'config' });

    render(<AppShell>content</AppShell>);

    expect(useUIStore.getState().mode).toBe('play');
  });

  it('should redirect a config route away while in play mode', () => {
    pathname = '/config/skills';
    useUIStore.setState({ mode: 'play' });

    render(<AppShell>content</AppShell>);

    expect(navigate).toHaveBeenCalledWith({ to: '/play', replace: true });
    // The lock wins over the route-to-mode sync — it does not quietly switch to config instead
    expect(useUIStore.getState().mode).toBe('play');
  });

  it('should leave the mode alone on a route that belongs to neither mode', () => {
    pathname = '/';
    useUIStore.setState({ mode: 'play' });

    render(<AppShell>content</AppShell>);

    expect(useUIStore.getState().mode).toBe('play');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('should render the routed content', () => {
    render(
      <AppShell>
        <p>routed content</p>
      </AppShell>
    );

    expect(screen.getByText('routed content')).toBeDefined();
  });

  it('should give every interactive element a visible focus ring', () => {
    render(<AppShell>content</AppShell>);

    for (const link of screen.getAllByRole('link')) {
      expect(link.className).toMatch(/focus-visible:ring/);
    }
  });

  it('should carry no stock Tailwind palette classes in the shell or the root layout', () => {
    const stockPalette =
      /\b(text|bg|border|ring)-(gray|slate|zinc|neutral|blue|green|red)-\d{2,3}\b/;

    for (const file of [
      'src/client/components/shared/AppShell.tsx',
      'src/client/routes/__root.tsx',
    ]) {
      const source = readFileSync(resolve(process.cwd(), file), 'utf8');
      expect(source, file).not.toMatch(stockPalette);
      expect(source, file).not.toMatch(/\bbg-white\b/);
    }
  });
});
