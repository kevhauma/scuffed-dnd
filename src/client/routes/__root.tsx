/**
 * Root Layout
 *
 * The app shell and the only hydration point: restores both persisted stores once per page load.
 *
 * **The landing page is the one route with no frame** (TICKET-NAV-03, v4.1 D5). `/` is the only
 * screen with no work on it — its own comment calls it *purely atmosphere* — so it should not carry
 * the beam, the rail and the footer that exist to move between work. Everything else renders inside
 * `AppShell` exactly as before.
 *
 * **Validates: Requirements 19.1, 19.2, 19.3, 19.6, 17.3, 17.4, 22.1-22.6**
 */

import { TanStackDevtools } from '@tanstack/react-devtools';
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState,
} from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { getGlobalStartContext } from '@tanstack/react-start';

import { AppShell } from '../components/shared/AppShell';
import { IncompatibleDataNotice } from '../components/shared/IncompatibleDataNotice';
import { SaveConflictBanner } from '../components/shared/SaveConflictBanner';
import { StorageFailureBanner } from '../components/shared/StorageFailureBanner';
import { StorageNotice } from '../components/shared/StorageNotice';
import { TavernBackdrop } from '../components/shared/TavernBackdrop';
import { useAppHydration } from '../components/shared/useAppHydration';

import appCss from '../styles.css?url';

export const Route = createRootRoute({
  // jacket's address, from the request context the server entry hands the render (TICKET-POL-06).
  // Only the server's answer matters: the tag is in its HTML, and once hydrated TanStack drops head
  // scripts from the DOM anyway, so the browser's `undefined` on a later navigation changes nothing.
  loader: () => {
    // Untyped (`never`) unless a `Register` declares a request context; naming it here is smaller
    const requestContext = getGlobalStartContext() as { jacketUrl?: string } | undefined;
    return { jacketUrl: requestContext?.jacketUrl };
  },
  head: ({ loaderData }) => ({
    // Page views for jacket — only where JACKET_URL is set, i.e. production
    scripts: loaderData?.jacketUrl ? [{ src: `${loaderData.jacketUrl}/s.js`, defer: true }] : [],
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Scuffed DnD',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}

/** The one route that renders bare, and it is bare because it holds no work (TICKET-NAV-03) */
const FRAMELESS_PATH = '/';

/**
 * The frame, or the bare room
 *
 * Kept here rather than in `components/shared/` on purpose: which routes wear the shell is the
 * *root's* decision, and `__root.test.tsx` has to be able to prove both halves — a shared module
 * would be mocked away in exactly the test that pins it.
 *
 * **Bare means no beam, rail or footer — not no room.** The frame owns the scenery on both sides,
 * exactly as `AppShell` owns it for every other route, because `children` here is not always the
 * landing page: the two hydration branches below render a notice *instead of* the routes, and a
 * backdrop belonging to `routes/index.tsx` would leave those two floating on flat timber with
 * nothing behind them and nowhere to go.
 */
function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  if (pathname === FRAMELESS_PATH) {
    return (
      <div className="relative flex min-h-screen flex-col justify-center">
        <TavernBackdrop />
        {children}
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}

export function RootLayout() {
  // The single hydration point for the whole app — every route renders inside this layout
  const { storageAvailable, storageError, incompatibleData } = useAppHydration();

  if (!storageAvailable) {
    return (
      <AppFrame>
        <StorageNotice message={storageError ?? ''} />
      </AppFrame>
    );
  }

  // Instead of the routes, not alongside them: no route can render — and so no route can save a
  // fresh ruleset — while data the User has not decided about is still in LocalStorage
  if (incompatibleData) {
    return (
      <AppFrame>
        <IncompatibleDataNotice
          message={incompatibleData.message}
          onBackup={incompatibleData.downloadBackup}
          onStartFresh={incompatibleData.startFresh}
        />
      </AppFrame>
    );
  }

  return (
    <AppFrame>
      {storageError && <StorageNotice message={storageError} />}
      {/* Above the routes rather than instead of them (CR-11): a refused *write* leaves everything
          readable and exportable, so the app stays usable while the banner says what stopped */}
      <StorageFailureBanner />
      {/* Its server-side counterpart (TICKET-RUL-02). Beside rather than merged, because the two
          say opposite things about where the User's edit now is — see the banner's own header */}
      <SaveConflictBanner />
      <Outlet />
    </AppFrame>
  );
}
