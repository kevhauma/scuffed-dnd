/**
 * Who you are signed in as, on the beam (TICKET-AUTH-01)
 *
 * The signed-in Account's email in the application shell (v3 Req 30.8), and the sign-out that goes
 * with it. Signed out it is a sign-in link and nothing else — **not a wall**. A visitor who never
 * signs in gets the v2.0 app plus this one control
 * ([D6](../../../../docs/v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)),
 * and nothing about their experience degrades.
 *
 * **It renders nothing at all while the answer is unknown.** The first paint has not heard back
 * from the server yet, and showing *Sign in* during that moment makes the beam flicker for
 * everybody who is already signed in — which reads as having been signed out.
 *
 * **Signed in it is a circle, not an address** (TICKET-NAV-04,
 * [v4.1 D8](../../../../docs/v4.1_feedback/overview.md#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user)):
 * two letters opening [`Menu`](../ui/Menu/Menu.tsx), with the address, *My Characters* and sign-out
 * inside it. The address is still on the beam where it counts — in the trigger's accessible name, so
 * a reader can tell which Account is signed in on a shared machine without opening anything.
 *
 * **The menu is UI-02's and stays UI-02's.** No open/close, focus-restore or outside-click code
 * lives in this folder, which is the whole reason this ticket waited for that one.
 *
 * **Its items navigate rather than being links** (TICKET-NAV-04). `Menu` draws its items as buttons
 * and giving it a link-rendering prop for one caller is against the third-caller rule, so
 * `/account` and `/play` are reached through `useNavigate`. The cost is real and small: no
 * middle-click or open-in-new-tab on those two items. `/play` is in the play rail anyway, and
 * `/account` is a page you visit rather than one you open beside another.
 *
 * Layout lives here; the primitives supply the styling.
 *
 * **Validates: v3 Req 30.8**
 */

import { Link, useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { MENU_ITEM_TONE, Menu, type MenuItem } from '../ui/Menu/Menu';
import { avatarStyles, signInLinkStyles } from './AccountBadge.style';
import { accountInitials } from './accountInitials';
import { authClient } from './authClient';
import { useAuth } from './useAuth';

export function AccountBadge() {
  const { email, isPending, isSignedIn } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const router = useRouter();
  const navigate = useNavigate();

  if (isPending) return null;

  if (!isSignedIn) {
    return (
      <Link to="/signin" className={signInLinkStyles}>
        Sign in
      </Link>
    );
  }

  async function signOut() {
    // The menu closes on select and cannot disable an item — `Menu` has no disabled state by
    // design — so the guard is here: reopening the menu mid-flight must not sign out twice
    if (isSigningOut) return;

    setIsSigningOut(true);
    try {
      await authClient.signOut();
      // The cookie is gone and `useSession` will re-ask; the invalidate is what makes any route
      // currently showing account data re-decide what it can show
      await router.invalidate();
    } finally {
      setIsSigningOut(false);
    }
  }

  // Signed in, `useAuth` has an address; the fallback is for the type rather than for a real state
  const address = email ?? '';
  const initials = accountInitials(address);
  const signOutLabel = isSigningOut ? 'Signing out…' : 'Sign out';

  const items: MenuItem[] = [
    // The address *is* the way to `/account` (TICKET-AUTH-02), as it was on the beam before this
    // ticket: the linked-identities view is the only account surface there is, and naming the item
    // "Account" would drop the one fact a shared machine needs from the menu
    { label: address, onSelect: () => navigate({ to: '/account' }) },
    { label: 'My Characters', onSelect: () => navigate({ to: '/play' }) },
    { label: signOutLabel, onSelect: signOut, tone: MENU_ITEM_TONE.DANGER },
  ];

  return (
    <Menu
      label={`Account ${address}`}
      items={items}
      triggerContent={
        // `aria-hidden` because the trigger's name is the `label` above: a reader hears the address,
        // not "AD"
        <span className={avatarStyles} aria-hidden="true">
          {initials}
        </span>
      }
    />
  );
}
