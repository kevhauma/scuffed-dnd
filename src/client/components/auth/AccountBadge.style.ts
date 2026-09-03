/**
 * Class strings for the account badge (TICKET-AUTH-01)
 *
 * Both strings sit on the **beam** — oak, not parchment — which is why they are
 * `parchment-300 → parchment-50` and `oak-700 / parchment-50` rather than
 * `authSurfaces.style.ts`'s `ink-900`. The two look alike and read on opposite grounds; see that
 * file for why they are not shared yet.
 */

/**
 * The signed-in Account, as a circle on the beam (TICKET-NAV-04, v4.1 D8)
 *
 * Intrinsic only — a size, a shape, a ground, a ring and a type scale. It sits *inside* `Menu`'s
 * trigger, so the placement on the beam belongs to `AppShell`'s flex row and nothing here reaches
 * for a margin.
 *
 * Oak with a brass ring, because the circle sits on the beam rather than on the page: the same
 * reasoning that gives `Button` its `plaque` variant. `leading-none` because two capitals in a
 * circle centre by their box, not by their baseline.
 */
export const avatarStyles = [
  'inline-flex h-8 w-8 items-center justify-center',
  'rounded-full',
  'bg-oak-700 text-parchment-50',
  'ring-1 ring-brass-dark',
  'font-heading text-xs font-semibold tracking-wide leading-none',
].join(' ');

/** *Sign in*, sitting on the dark beam beside the mode switcher */
export const signInLinkStyles = [
  'rounded font-heading text-sm tracking-wide',
  'text-parchment-300 underline decoration-brass-dark underline-offset-4',
  'hover:text-parchment-50',
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber',
].join(' ');
