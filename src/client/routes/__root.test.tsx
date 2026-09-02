/**
 * Root Layout Tests
 *
 * The root layout is the app's single hydration point (TICKET-IO-01), so these assert that it
 * calls the hydration hook and that unavailable storage replaces the routed content with one
 * clear message.
 *
 * `useAppHydration` is mocked — it has its own test file, and mocking it keeps this test about
 * the layout's behaviour rather than about storage.
 *
 * **`AppFrame` is deliberately not mocked** (TICKET-NAV-03). Which routes wear the shell is the
 * root's own decision, so mocking it away would leave the criterion — `/` bare, everything else
 * framed — proven by nothing.
 *
 * **Validates: Requirements 17.3, 17.4, 17.5, 19.4, 22.1**
 */

import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppHydration } from '../components/shared/useAppHydration';

let pathname = '/config';

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
    Outlet: () => <div data-testid="outlet" />,
    useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
      select({ location: { pathname } }),
  };
});

// The shell needs a router to read the current route; it has its own test file. The marker is what
// lets the frameless landing page be asserted as an absence rather than hoped for.
vi.mock('../components/shared/AppShell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="app-shell">{children}</div>
  ),
}));

vi.mock('../components/shared/useAppHydration', () => ({
  useAppHydration: vi.fn(),
}));

import { useAppHydration } from '../components/shared/useAppHydration';
import { RootLayout } from './__root';

const hydration = (overrides: Partial<AppHydration> = {}): AppHydration => ({
  storageAvailable: true,
  isHydrated: true,
  storageError: null,
  incompatibleData: null,
  ...overrides,
});

describe('RootLayout', () => {
  beforeEach(() => {
    pathname = '/config';
    vi.mocked(useAppHydration).mockReturnValue(hydration());
  });

  it('should hydrate the app and render the routed content', () => {
    render(<RootLayout />);

    expect(useAppHydration).toHaveBeenCalled();
    expect(screen.getByTestId('outlet')).toBeDefined();
    expect(screen.queryByText('Storage Unavailable')).toBeNull();
  });

  it('should replace the routed content with one message when storage is unavailable', () => {
    vi.mocked(useAppHydration).mockReturnValue(
      hydration({ storageAvailable: false, storageError: 'Browser storage is unavailable.' })
    );

    render(<RootLayout />);

    expect(screen.getByText('Storage Unavailable')).toBeDefined();
    expect(screen.getByText('Browser storage is unavailable.')).toBeDefined();
    expect(screen.queryByTestId('outlet')).toBeNull();
  });

  it('should show a read failure above the routed content when storage still works', () => {
    vi.mocked(useAppHydration).mockReturnValue(
      hydration({ storageError: 'Saved data could not be read: corrupted' })
    );

    render(<RootLayout />);

    expect(screen.getByText(/Saved data could not be read/)).toBeDefined();
    expect(screen.getByTestId('outlet')).toBeDefined();
  });

  it('should replace the routed content when the stored data cannot be opened', () => {
    vi.mocked(useAppHydration).mockReturnValue(
      hydration({
        incompatibleData: {
          message: 'This browser holds a ruleset saved by an older version of the app.',
          downloadBackup: vi.fn(),
          startFresh: vi.fn(),
        },
      })
    );

    render(<RootLayout />);

    expect(screen.getByText('Saved Data Cannot Be Opened')).toBeDefined();
    // No route renders, so nothing downstream can create a ruleset and save it over the old one
    expect(screen.queryByTestId('outlet')).toBeNull();
  });

  it('should render the landing page with no app shell at all', () => {
    // No beam, no tab rail, no mode footer: `/` is the one screen with no work on it (TICKET-NAV-03,
    // v4.1 D5)
    pathname = '/';

    render(<RootLayout />);

    const shell = screen.queryByTestId('app-shell');
    const outlet = screen.getByTestId('outlet');
    expect(shell).toBeNull();
    expect(outlet).toBeDefined();
  });

  it('should give the bare landing page a room of its own', () => {
    // The frame owns the backdrop on both sides of the branch, the same way `AppShell` does for
    // every other route — a route is never asked to supply its own scenery
    pathname = '/';

    render(<RootLayout />);

    const backdrop = screen.getByTitle('Candlelit timber wall');
    expect(backdrop).toBeDefined();
  });

  it('should render every other route inside the app shell', () => {
    for (const route of ['/config', '/config/skills', '/rulesets', '/play', '/sessions']) {
      pathname = route;

      const view = render(<RootLayout />);

      const shell = screen.getByTestId('app-shell');
      expect(shell, route).toBeDefined();
      view.unmount();
    }
  });

  it('should keep the landing page bare even when storage is unavailable', () => {
    // The frame is the path's, not the branch's — otherwise one failure mode would put a beam
    // back on the one page that must not have one
    pathname = '/';
    const unavailable = hydration({
      storageAvailable: false,
      storageError: 'Browser storage is unavailable.',
    });
    vi.mocked(useAppHydration).mockReturnValue(unavailable);

    render(<RootLayout />);

    const shell = screen.queryByTestId('app-shell');
    const notice = screen.getByText('Storage Unavailable');
    const backdrop = screen.getByTitle('Candlelit timber wall');
    expect(shell).toBeNull();
    expect(notice).toBeDefined();
    // The branch that replaces the routes is exactly where a frameless page loses its room if the
    // room belongs to the route rather than to the frame
    expect(backdrop).toBeDefined();
  });

  it('should keep the landing page bare, and roomed, when the stored data cannot be opened', () => {
    pathname = '/';
    const refused = hydration({
      incompatibleData: {
        message: 'This browser holds a ruleset saved by an older version of the app.',
        downloadBackup: vi.fn(),
        startFresh: vi.fn(),
      },
    });
    vi.mocked(useAppHydration).mockReturnValue(refused);

    render(<RootLayout />);

    const shell = screen.queryByTestId('app-shell');
    const notice = screen.getByText('Saved Data Cannot Be Opened');
    const backdrop = screen.getByTitle('Candlelit timber wall');
    expect(shell).toBeNull();
    expect(notice).toBeDefined();
    expect(backdrop).toBeDefined();
  });
});
