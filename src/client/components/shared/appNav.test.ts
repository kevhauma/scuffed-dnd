/**
 * Navigation Contents Tests
 *
 * What the rail offers, held apart from how it looks: these need no DOM, no router and no store,
 * which is the point of splitting the decision out of `AppShell` (TICKET-NAV-03).
 *
 * **Validates: Requirements 19.4, 19.5**
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AuthState } from '../auth/useAuth';
import { configNavFor, PLAY_NAV, playModeLabel } from './appNav';

const labelsOf = (items: readonly { label: string }[]) => items.map((item) => item.label);

describe('configNavFor', () => {
  it('should offer only the entries that work without a ruleset when none is open', () => {
    const cold = configNavFor(false);

    const labels = labelsOf(cold);
    expect(labels).toEqual(['Rulesets', 'Dashboard']);
  });

  it('should offer no section that would render the no-configuration notice when none is open', () => {
    const cold = configNavFor(false);

    // The gated sections all early-return `NoConfigurationNotice`; naming three of them
    // keeps this readable while `should reveal every section` below pins the whole list
    const labels = labelsOf(cold);
    expect(labels).not.toContain('Skills');
    expect(labels).not.toContain('Materials');
    expect(labels).not.toContain('Curves');
  });

  it('should reveal every configuration section once a ruleset is open', () => {
    const warm = configNavFor(true);

    const labels = labelsOf(warm);
    expect(labels).toEqual([
      'Rulesets',
      'Dashboard',
      'Skills',
      'Stats',
      // Minted by TICKET-RES-06, and the only navigation entry v4.2 adds: `points_per_level` and
      // `xp_thresholds` govern both of the pages above it and belong to neither
      'Progression',
      'Materials',
      'Inlays',
      'Items',
      'Equipment',
      'Races',
      'Archetypes',
      'Rolls',
      'Spells',
      'Passives',
      'Currency',
      'Constants',
      'Curves',
    ]);
  });

  it('should keep Rulesets first either way, since it is the mode entry point', () => {
    const cold = configNavFor(false);
    const warm = configNavFor(true);

    const coldFirst = cold[0].to;
    const warmFirst = warm[0].to;
    expect(coldFirst).toBe('/rulesets');
    expect(warmFirst).toBe('/rulesets');
  });
});

describe('the route paths', () => {
  it('should stay literal, so the router keeps checking them against the route tree', () => {
    // A source scan, because the thing being protected is a *type* and the failure mode is silence:
    // annotating an array `readonly NavItem[]` widens `to` to `string`, and TanStack's
    // `RelativeToPathAutoComplete` short-circuits on `string extends TTo` — `<Link to={item.to}>`
    // stops being checked and a typo'd path becomes a dead tab that `tsc` is happy with. Verified
    // by hand at NAV-03: with `as const satisfies`, `/config/curvs` is a compile error at the Link.
    const path = resolve(process.cwd(), 'src/client/components/shared/appNav.ts');
    const source = readFileSync(path, 'utf8');

    const constrained = source.match(/\] as const satisfies readonly NavItem\[\];/g);
    expect(constrained).toHaveLength(3);
    // Anchored to the start of a line so it reads declarations rather than the header comment,
    // which quotes the widening form in order to warn about it
    expect(source).not.toMatch(/^(export )?const \w+: readonly NavItem\[\]/m);
  });
});

describe('PLAY_NAV', () => {
  it('should offer the two destinations and not the creation route', () => {
    // Creating a character is an action on the Characters page, not a place (TICKET-NAV-03)
    const labels = labelsOf(PLAY_NAV);
    const destinations = PLAY_NAV.map((item) => item.to);
    expect(labels).toEqual(['Characters', 'Games']);
    expect(destinations).not.toContain('/play/create');
  });

  it('should keep Games in the rail, since a session is not a ruleset', () => {
    // It asks for an account (D6) and is deliberately outside the ruleset gate — a tab that asks
    // you to sign in is not a tab that hides
    const destinations = PLAY_NAV.map((item) => item.to);
    expect(destinations).toContain('/sessions');
  });

  it('should hang no sub-rail off either destination', () => {
    // Two entries, both leaves: a game session is a route under `/sessions`, not a rail entry and
    // not a second row of tabs (TICKET-NAV-04, D8)
    const entries = PLAY_NAV.map((item) => Object.keys(item));
    expect(PLAY_NAV).toHaveLength(2);
    for (const keys of entries) {
      expect(keys).toEqual(['to', 'label']);
    }
  });
});

describe('playModeLabel', () => {
  /** The three answers `useAuth` can give, as the shape the label reads */
  const AUTH = {
    unknown: { accountId: null, email: null, isPending: true, isSignedIn: false },
    signedOut: { accountId: null, email: null, isPending: false, isSignedIn: false },
    signedIn: {
      accountId: 'acc_1',
      email: 'ada@example.com',
      isPending: false,
      isSignedIn: true,
    },
  } as const satisfies Record<string, AuthState>;

  it('should name the mode after its two destinations when signed in', () => {
    const label = playModeLabel(AUTH.signedIn);

    expect(label).toBe('Play');
  });

  it('should name the mode after the only destination that works signed out', () => {
    // The phrase lives in the avatar's menu, and signed out there is no avatar to open — so this
    // is the only way *My Characters* reaches a visitor at all (D8)
    const label = playModeLabel(AUTH.signedOut);

    expect(label).toBe('My Characters');
  });

  it('should not paint the signed-out wording before the answer arrives', () => {
    // `AccountBadge`'s reasoning, applied to a word rather than to a control: a first paint that
    // says *My Characters* and then changes its mind reads to somebody already signed in as having
    // been signed out
    const label = playModeLabel(AUTH.unknown);

    expect(label).toBe('Play');
  });
});
