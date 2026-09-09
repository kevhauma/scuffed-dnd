/**
 * What the navigation rail offers, and when
 *
 * The rail's *contents* live here and its *appearance* lives in `AppShell` — one module for what is
 * reachable, one component for what it looks like. The split is what makes the gate below testable
 * without rendering a beam.
 *
 * **The configuration rail is nested under an open ruleset** (TICKET-NAV-03,
 * [D5](../../../../docs/v4.1_feedback/overview.md#d5--navigation-is-nested-and-the-landing-page-is-bare-user)).
 * Every entry in {@link RULESET_NAV} early-returns `NoConfigurationNotice` with nothing open, so
 * offering them from a cold start is offering fifteen ways to the same dead end. Opening a ruleset is
 * what unlocks them: a User cannot reach Skills without answering *whose skills* first.
 *
 * **Validates: Requirements 19.4, 19.5**
 */

import type { AuthState } from '../auth/useAuth';

/**
 * One tab in the rail
 *
 * Module-local: the arrays below are the only things shaped by it, and `NavEntry` is what leaves
 * this module. Exporting it as well would be supported API nothing consumes (the CR-39 rule).
 *
 * **It constrains through `satisfies`, never through an annotation**, and the difference is
 * load-bearing. `const X: readonly NavItem[] = [...]` widens `to` to `string`, and a widened `to`
 * silently switches TanStack's route-path check off: `RelativeToPathAutoComplete` short-circuits on
 * `string extends TTo`, so `<Link to={item.to}>` stops being checked against the route tree and a
 * typo'd `/config/curvs` compiles into a dead tab. `as const satisfies readonly NavItem[]` gets both
 * halves — the shape is enforced here, and the literal paths survive to the call site.
 */
interface NavItem {
  /** The route it goes to */
  to: string;
  /** What the tab reads */
  label: string;
}

/**
 * The configuration entries that work with nothing open
 *
 * `Rulesets` because it is the mode's entry point since TICKET-RUL-01 — which ruleset you are
 * editing is the question that comes before every section — and `Dashboard` because its cold state
 * is a call to action (*Initialize New Configuration*) rather than the notice, and because it is
 * where the mode switcher lands. Gating it would mean moving the switcher, which NAV-03 rules out.
 */
const RULESET_FREE_NAV = [
  { to: '/rulesets', label: 'Rulesets' },
  { to: '/config', label: 'Dashboard' },
] as const satisfies readonly NavItem[];

/**
 * The sections that need a ruleset to mean anything (Requirement 19.4)
 *
 * Every one of these renders `NoConfigurationNotice` with nothing open, which is the whole reason
 * the gate exists. Order is the one `CONFIG_NAV` carried before the split, plus `Progression` — the
 * one entry v4.2 minted, placed where it is for the reason stated at the line itself.
 */
const RULESET_NAV = [
  { to: '/config/skills', label: 'Skills' },
  { to: '/config/stats', label: 'Stats' },
  // After the two pages whose spends it funds: `points_per_level` pays for stat points and skill
  // points out of one budget (TICKET-RES-05), and `xp_thresholds` is what a level is read out of
  // (TICKET-RES-06, v4.2 D2)
  { to: '/config/progression', label: 'Progression' },
  { to: '/config/materials', label: 'Materials' },
  // Beside Materials, because they are the two ingredients a composed item is made of
  // (v4 systems/10, systems/12)
  { to: '/config/inlays', label: 'Inlays' },
  { to: '/config/items', label: 'Items' },
  { to: '/config/equipment', label: 'Equipment' },
  { to: '/config/races', label: 'Races' },
  { to: '/config/archetypes', label: 'Archetypes' },
  { to: '/config/rolls', label: 'Rolls' },
  // After Rolls rather than beside Items: a spell is what a caster *does*, not something carried
  // (v4 systems/13)
  { to: '/config/spells', label: 'Spells' },
  // Beside Spells because it is the other catalog of *things a character has rather than carries*
  // — and, like Spells, nothing about it is wired into races or items yet (v4 systems/14, D5)
  { to: '/config/passives', label: 'Passives' },
  { to: '/config/currency', label: 'Currency' },
  { to: '/config/constants', label: 'Constants' },
  { to: '/config/curves', label: 'Curves' },
] as const satisfies readonly NavItem[];

/**
 * Screens reachable in play mode (Requirement 19.5)
 *
 * **No `New Character`** since TICKET-NAV-03: creating one is an action on the Characters page —
 * offered in its header and again from the empty list — rather than a destination of its own, and a
 * tab reads as a place. `/play/create` is still a route; it is simply not somewhere you *go*.
 *
 * **Not gated by anything.** `Games` asks for an account and stays visible either way (D6): a tab
 * that asks you to sign in is not a tab that hides, and a session is not a ruleset.
 */
export const PLAY_NAV = [
  { to: '/play', label: 'Characters' },
  // Play mode rather than configuration mode, because a game session is where you *play* — and it
  // sits after the local entry deliberately: signed out that one still works completely and this
  // one asks for an account (D6, TICKET-GAM-02)
  { to: '/sessions', label: 'Games' },
] as const satisfies readonly NavItem[];

/**
 * Any tab the rail can hold, with its route path still a literal
 *
 * The type `AppShell` names, rather than `NavItem`: it is the union of the three arrays' elements,
 * so `item.to` reaches `<Link to={…}>` as a union of real paths and TanStack checks it against the
 * route tree. Annotating the rail `readonly NavItem[]` anywhere between here and there widens `to`
 * back to `string` and switches that check off silently — see `NavItem`'s own note.
 */
export type NavEntry = (typeof RULESET_FREE_NAV | typeof RULESET_NAV | typeof PLAY_NAV)[number];

/**
 * Which configuration tabs the rail offers
 *
 * @param hasRuleset Whether a ruleset is open, whichever home it lives in
 * @returns The ruleset-free entries alone, or those followed by every section
 */
export function configNavFor(hasRuleset: boolean): readonly NavEntry[] {
  if (!hasRuleset) return RULESET_FREE_NAV;

  return [...RULESET_FREE_NAV, ...RULESET_NAV];
}

/**
 * What the mode switcher calls play mode (TICKET-NAV-04,
 * [D8](../../../../docs/v4.1_feedback/overview.md#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user))
 *
 * **Signed out it reads *My Characters***. The phrase lives in the avatar's menu, and signed out
 * there is no avatar to open it from — so it would never reach a visitor at all. It is also the
 * accurate name for what the mode holds without an account: `Games` asks for one, so play mode
 * signed out *is* your characters. Signed in it is *Play* again, because then the mode really does
 * hold two things.
 *
 * **The label follows the Account, never the route**, and both labels go to the same mode: this
 * renames a destination, it does not add one. `Games` stays in the rail either way — a tab that asks
 * for an account is not a tab that hides
 * ([v3 D6](../../../../docs/v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
 *
 * **While the Account is unknown it reads *Play***, on `AccountBadge`'s reasoning: the first paint
 * has not heard back from the server, and painting the signed-out label first makes the beam change
 * its wording under everybody who is already signed in — which reads as having been signed out.
 *
 * @param auth Who is signed in, and whether that is known yet
 * @returns The word on the switcher's second button
 */
export function playModeLabel(auth: AuthState): string {
  if (auth.isPending) return 'Play';
  if (auth.isSignedIn) return 'Play';

  return 'My Characters';
}
