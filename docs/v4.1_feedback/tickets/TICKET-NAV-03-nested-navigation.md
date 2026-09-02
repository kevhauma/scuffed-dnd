# TICKET-NAV-03 — Nested navigation, and a landing page with no frame

- **Area:** Routing, layout and mode switching
- **Type:** Feature (navigation)
- **Traceability:** Requirements 19.1, 19.2, 19.3, 19.4, 19.5, 21.4, 21.5;
  [D5](../overview.md#d5--navigation-is-nested-and-the-landing-page-is-bare-user);
  v3 Req 33 (ruleset ownership), 36 (local mode).

## User story

As a User, I want the navigation to show me only what I can actually use from where I am, so I am
never one click from a page that greets me with "no configuration loaded".

## Description

The top rail is flat: sixteen configuration tabs and three play tabs, all present all the time,
whether or not a ruleset is open. Three corrections, one ticket — the config rail becomes
**nested** under an open ruleset, *New Character* leaves the rail because it is an action rather
than a destination, and the landing page loses the frame entirely.

## Current situation (as-is)

- [`AppShell.tsx`](../../../src/client/components/shared/AppShell.tsx) holds two frozen arrays,
  `CONFIG_NAV` (16 entries) and `PLAY_NAV` (3), and renders whichever the current mode selects. It
  reads [`useAppMode`](../../../src/client/components/shared/useAppMode.ts) and **nothing else** —
  in particular it never asks `useConfigStore` whether a ruleset is open, so `/config/skills` is one
  click away from a cold start.
- The panel each of those tabs mounts already handles the cold case, and identically: every one
  early-returns [`NoConfigurationNotice`](../../../src/client/components/config/shared/ConfigPanelShell.tsx)
  — *"No configuration loaded. Please initialize a configuration first."* Fifteen tabs that lead to
  the same dead end are fifteen tabs the rail should not be offering.
- `Rulesets` is already first in `CONFIG_NAV` with a comment saying it *"is the mode's entry point
  since TICKET-RUL-01: which ruleset you are editing is a question that comes before every section
  below it"* — the intent is on record, the rail just does not enforce it.
- `PLAY_NAV` carries `{ to: '/play/create', label: 'New Character' }`. The Characters page
  ([`CharacterList.tsx`](../../../src/client/components/play/characters/CharacterList.tsx)) already
  offers its own create affordance, so the tab is a duplicate that also reads as a *place*.
- [`__root.tsx`](../../../src/client/routes/__root.tsx) wraps **every** route in `AppShell`,
  including `/`. So the landing page — the one screen with no work on it, whose own comment calls it
  *"purely atmosphere"* — renders beneath a beam of tabs into work.

## Desired result (to-be)

- **The configuration rail is nested under an open ruleset.** With none open, the rail offers
  `Rulesets` alone (and whatever else genuinely needs no ruleset); with one open, the full section
  list appears, headed by which ruleset it belongs to. Opening a ruleset is what unlocks the sections
  — a User cannot reach Skills without answering *whose skills* first.
- **`New Character` leaves the rail.** Creating a character is an action on the Characters page,
  reachable from there and from an empty-list call to action; `/play/create` stays a valid route.
- **The landing page renders bare.** No beam, no rail, no footer — `/` is its own frame, and
  `AppShell` wraps everything else exactly as it does today.

## Acceptance criteria

- [ ] With no ruleset open, the configuration rail shows no section tab that would render
      `NoConfigurationNotice`; opening a ruleset reveals them, and closing it hides them again —
      driven by `useConfigStore` state, never by the current URL.
- [ ] The rail names the open ruleset, so *which* ruleset these sections belong to is answerable
      without leaving the page.
- [ ] Reaching a config section by URL with no ruleset open still lands somewhere sensible (the
      existing notice, or a redirect to `/rulesets` — the ticket picks one and says which). **The
      server's refusal is unchanged**: this is client courtesy, exactly as
      [`protectedRoutes.ts`](../../../src/client/components/auth/protectedRoutes.ts) is
      ([D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
- [ ] `New Character` is gone from `PLAY_NAV`; `/play/create` still resolves, and the Characters
      page offers the create action both with characters present and with the list empty.
- [ ] `/` renders with no `AppShell` — no beam, no tab rail, no mode footer — and every other route
      still renders inside it. `__root.test.tsx` pins both halves.
- [ ] **Signed out, nothing degrades**: the browser-only path reaches every configuration section
      through the same nesting, because a LocalStorage ruleset is an open ruleset.
- [ ] `AppShell` gains no layout style on a base component; the rail's nesting is feature layout and
      lives here (Req 21.4, 21.5).
- [ ] Unit tests cover: the rail with no ruleset, the rail with one open, `/` rendering frameless,
      and a config route reached cold.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: cold start → `/rulesets` → open one → the sections appear; and
      `/` with no chrome (ask the User first).

## Notes

- **Three to-be items, at the ticket limit.** They are one ticket because they are one component's
  decision — `AppShell` renders the rail, and all three lines are about what it renders and when.
  Splitting would mean touching the same file three times.
- **Deliberately *not* in scope**: reorganising the sixteen config sections into sub-groups, or a
  breadcrumb. The feedback says *nested*, meaning gated by an open ruleset; a second level of
  grouping inside the rail is a separate call the User has not asked for.
- **[TICKET-NAV-04](./TICKET-NAV-04-account-menu-and-play-rail.md) is the rest of this line** — the
  account badge becoming an avatar with a menu, and the play rail settling at Characters and Games.
  It is a separate ticket only because this one is already at the three-item limit; build them in
  order.
- The mode switcher (`Configuration` / `Play`) stays exactly as it is — it is the one control that
  must work from anywhere.
- Watch the interaction with [D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only):
  the `Games` tab is the one play entry that asks for an account, and it must not be swept into the
  ruleset gate — a session is not a ruleset.
