/**
 * The account badge on the beam (TICKET-AUTH-01, TICKET-NAV-04)
 *
 * Three states, and the third is the one worth having a test for: **unknown**. The first paint has
 * not heard back from the server, and rendering *Sign in* during that moment makes the beam flicker
 * for everybody who is already signed in — which reads as having been signed out.
 *
 * **`Menu` is the real one here, deliberately.** Mocking it would leave every case below passing
 * over a component that no longer opens, and the criterion this file answers is precisely that the
 * badge reuses UI-02's menu rather than growing a second one. The cost is that the items only exist
 * once the trigger has been pressed, which is what a User does anyway.
 *
 * **Validates: v3 Req 30.8**
 */

import { fireEvent } from '@testing-library/dom';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const useSession = vi.fn();
const signOut = vi.fn();
const invalidate = vi.fn();
const navigate = vi.fn();

vi.mock('./authClient', () => ({
  authClient: {
    useSession: () => useSession(),
    signOut: () => signOut(),
  },
}));

vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate }),
  useNavigate: () => navigate,
  Link: ({ to, children, className }: { to: string; children: string; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

import { AccountBadge } from './AccountBadge';

/** What Better Auth's `useSession` hands back in each of the three states */
const SESSION = {
  unknown: { data: null, isPending: true },
  signedOut: { data: null, isPending: false },
  signedIn: { data: { user: { email: 'ada@example.com' } }, isPending: false },
};

/** The trigger's accessible name carries the address; its visible content is two letters */
const AVATAR_NAME = 'Account ada@example.com';

/**
 * Render signed in and open the menu, which is where every item lives
 *
 * @returns The avatar button, so a case can press it again to close
 */
function renderSignedInAndOpenMenu() {
  useSession.mockReturnValue(SESSION.signedIn);
  render(<AccountBadge />);

  const trigger = screen.getByRole('button', { name: AVATAR_NAME });
  fireEvent.click(trigger);

  return trigger;
}

beforeEach(() => {
  useSession.mockReset();
  signOut.mockReset().mockResolvedValue(undefined);
  invalidate.mockReset().mockResolvedValue(undefined);
  navigate.mockReset();
});

describe('AccountBadge', () => {
  it('should render nothing while nobody knows yet', () => {
    useSession.mockReturnValue(SESSION.unknown);

    const { container } = render(<AccountBadge />);

    // Not "Sign in", and not a spinner either — the beam simply has one fewer thing on it for a
    // moment, which nobody notices, where a flash of the wrong state is noticed every time
    expect(container.textContent).toBe('');
  });

  it('should offer a way in when nobody is signed in', () => {
    useSession.mockReturnValue(SESSION.signedOut);

    render(<AccountBadge />);

    // A link, not a wall: local mode is the whole app signed out (D6)
    const link = screen.getByRole('link', { name: /sign in/i });
    const destination = link.getAttribute('href');
    expect(destination).toBe('/signin');
  });

  it('should show no account control at all when nobody is signed in (TICKET-NAV-04)', () => {
    useSession.mockReturnValue(SESSION.signedOut);

    render(<AccountBadge />);

    // No avatar and nothing to open: the signed-out beam is exactly what it was before this ticket
    const avatar = screen.queryByRole('button');
    expect(avatar).toBeNull();
  });

  it('should show no sign-in link at all before the answer arrives (v3 Req 48.8)', () => {
    // **Asserted on the rendered output rather than by timing**, which is what the requirement
    // asks for: a page load carrying a valid session must never paint a signed-out state first.
    // *Sign in* appearing for one frame reads to an Account that is signed in as having been
    // signed out — and it is the frame they see on every single page load.
    useSession.mockReturnValue(SESSION.unknown);

    render(<AccountBadge />);

    const link = screen.queryByRole('link', { name: /sign in/i });
    const button = screen.queryByRole('button');
    expect(link).toBeNull();
    expect(button).toBeNull();
  });

  it('should draw the Account as two letters rather than an address (TICKET-NAV-04)', () => {
    useSession.mockReturnValue(SESSION.signedIn);

    render(<AccountBadge />);

    const initials = screen.getByText('AD');
    // The address is *in* the menu and in the trigger's name, but not spelled out on the beam —
    // which is the whole change: one small circle in place of a long string and a wide button
    const spelledOut = screen.queryByText('ada@example.com');
    expect(initials).toBeDefined();
    expect(spelledOut).toBeNull();
  });

  it('should name the Account for a reader without opening anything (TICKET-NAV-04)', () => {
    useSession.mockReturnValue(SESSION.signedIn);

    render(<AccountBadge />);

    // A shared machine has to be able to answer *which* account is signed in, and two letters
    // cannot. The trigger is a real button carrying the full address as its accessible name.
    const trigger = screen.getByRole('button', { name: AVATAR_NAME });
    const popup = trigger.getAttribute('aria-haspopup');
    expect(popup).toBe('menu');
  });

  it('should hold the address, My Characters and sign-out, and nothing else', () => {
    renderSignedInAndOpenMenu();

    const items = screen.getAllByRole('menuitem');
    const labels = items.map((item) => item.textContent);
    // *New Character* is deliberately absent: creating one is an action on the characters page,
    // and the account menu is not a second home for it (TICKET-NAV-03, TICKET-NAV-04)
    expect(labels).toEqual(['ada@example.com', 'My Characters', 'Sign out']);
  });

  it('should make the address the way to the account page (TICKET-AUTH-02)', () => {
    renderSignedInAndOpenMenu();

    // This is the app's **only** navigation to `/account`, so the destination is asserted rather
    // than left to the label check above, which passes for any destination
    const item = screen.getByRole('menuitem', { name: 'ada@example.com' });
    fireEvent.click(item);

    expect(navigate).toHaveBeenCalledWith({ to: '/account' });
  });

  it('should put the characters page one click from anywhere', () => {
    renderSignedInAndOpenMenu();

    const item = screen.getByRole('menuitem', { name: 'My Characters' });
    fireEvent.click(item);

    // The same `/play` the rail offers — a shortcut to a destination that never left it (D8)
    expect(navigate).toHaveBeenCalledWith({ to: '/play' });
  });

  it('should sign out and let the router re-decide what it can show', async () => {
    renderSignedInAndOpenMenu();

    const item = screen.getByRole('menuitem', { name: 'Sign out' });
    fireEvent.click(item);

    await waitFor(() => expect(signOut).toHaveBeenCalled());
    // The invalidate is what makes a route currently showing account data stop showing it
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
  });

  it('should not sign out twice while the first one is in flight', async () => {
    // `Menu` closes on select and has no disabled item by design, so the state has to be visible
    // in the label and enforced in the handler — a reopened menu must not fire a second sign-out
    let finish = () => {};
    const inFlight = new Promise<void>((resolve) => {
      finish = resolve;
    });
    signOut.mockReturnValue(inFlight);

    const trigger = renderSignedInAndOpenMenu();
    const first = screen.getByRole('menuitem', { name: 'Sign out' });
    fireEvent.click(first);

    fireEvent.click(trigger);
    const second = screen.getByRole('menuitem', { name: 'Signing out…' });
    fireEvent.click(second);

    expect(signOut).toHaveBeenCalledTimes(1);

    finish();
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
  });
});
