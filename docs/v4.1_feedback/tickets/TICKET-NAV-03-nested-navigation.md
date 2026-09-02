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

## Implementation notes (2026-09-02, taken while building)

Two open choices the criteria left to the ticket, settled before any code was written and approved
by the User:

1. **AC3 is answered with the existing notice, not a redirect.** The reason is hydration: the store
   is restored in an effect, so `config` is `null` on first paint **even when this browser holds a
   ruleset** — a redirect on that state would bounce a User off their own bookmark on every cold
   load of `/config/skills`. The notice is no longer a dead end either, because the rail beside it
   always carries `Rulesets`, which is the one destination that can fix the situation. The client
   check stays pure courtesy (D6); nothing about the server's refusal moves.
2. **The cold rail keeps `Dashboard` beside `Rulesets`** — the to-be's *"whatever else genuinely
   needs no ruleset"*. `ConfigDashboard` does **not** render `NoConfigurationNotice` with nothing
   open; it renders an *Initialize New Configuration* call to action, and it is where
   `switchMode('config')` lands. Gating it would have forced a change to the mode switcher, which
   this ticket's Notes rule out. Fourteen sections are gated, not fifteen.

**The `conventions-reviewer` pass found five things and all five are fixed**, two of which changed
the implementation rather than the tests and are worth recording here because the criteria read
differently in their light:

- **The split had silently switched the router's route-path check off.** The old `CONFIG_NAV` was
  `] as const`; the new arrays were annotated `readonly NavItem[]`, which widens `to` to `string`,
  and TanStack's `RelativeToPathAutoComplete` short-circuits on `string extends TTo` — so
  `<Link to={item.to}>` stopped being checked against the route tree and a typo'd `/config/curvs`
  would have compiled into a dead tab. `tsc` passing was not evidence of anything. Fixed with
  `as const satisfies readonly NavItem[]` plus an exported `NavEntry` return type that carries the
  literals to the call site, **proved by typo'ing a path and watching `tsc` fail** at
  `AppShell.tsx:150`, and guarded by a source scan in `appNav.test.ts` so a future annotation cannot
  turn it off again quietly.
- **AC5's frame had a hole the criterion did not describe.** On `/`, `RootLayout`'s two hydration
  branches render a notice **instead of** `routes/index.tsx` — so with the backdrop owned by the
  route, a storage failure on the landing page left a card on flat timber with no room, no beam and
  no way out. `AppFrame` now supplies the room on the bare path itself, the way `AppShell` does for
  every other route, and `routes/index.tsx` is content only. Two new cases cover both branches.

**Requirement 19.4 was amended by this ticket** (*"WHEN in configuration mode, THE Application SHALL
display all configuration tools"*) — nesting contradicts it as written, so
[requirements.md](../../v1.0_foundation/requirements.md) now conditions it on an open ruleset. A
requirement change outranks a ticket, which is why it is recorded here rather than left implicit.

## Acceptance criteria

- [x] With no ruleset open, the configuration rail shows no section tab that would render
      `NoConfigurationNotice`; opening a ruleset reveals them, and closing it hides them again —
      driven by `useConfigStore` state, never by the current URL.
      (`components/shared/appNav.ts` splits the sixteen entries into `RULESET_FREE_NAV` and the
      fourteen gated `RULESET_NAV`, both `as const satisfies readonly NavItem[]` so the route paths
      stay literal; `AppShell` reads `useConfigStore((state) => state.config?.name)`
      and nothing else. Tests: `appNav.test.ts` *"should offer only the entries that work without a
      ruleset"* / *"should reveal every configuration section once a ruleset is open"* / *"should
      stay literal, so the router keeps checking them against the route tree"*;
      `AppShell.test.tsx` *"should reveal the sections when a ruleset opens and hide them again when
      it closes"* and *"should follow the store rather than the URL, so a config path alone unlocks
      nothing"*. Observed live: on a cold origin the rail carried Rulesets and Dashboard alone, and
      the fourteen appeared the instant a ruleset was created, with no navigation.)
- [x] The rail names the open ruleset, so *which* ruleset these sections belong to is answerable
      without leaving the page. (`AppShell.tsx` renders `Editing {openRulesetName}` above the tab
      row in configuration mode. Test: `AppShell.test.tsx` *"should name the open ruleset, so the
      sections have an answerable owner"*, plus its play-mode counterpart. Observed live as
      *"Editing Ducklets (sheet import)"* and *"Editing My Custom Game System"*.)
- [x] Reaching a config section by URL with no ruleset open still lands somewhere sensible (the
      existing notice, or a redirect to `/rulesets` — the ticket picks one and says which). **The
      server's refusal is unchanged**: this is client courtesy, exactly as
      [`protectedRoutes.ts`](../../../src/client/components/auth/protectedRoutes.ts) is
      ([D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
      (**The notice** — see implementation note 1 above for why, and note that no panel changed.
      Observed live: `/config/skills` on a storage-empty origin rendered *"No configuration loaded.
      Please initialize a configuration first."* with `Rulesets` in the rail beside it.)
- [x] `New Character` is gone from `PLAY_NAV`; `/play/create` still resolves, and the Characters
      page offers the create action both with characters present and with the list empty.
      (`appNav.ts`'s `PLAY_NAV` is Characters and Games. Tests: `appNav.test.ts` *"should offer the
      two destinations and not the creation route"*; `AppShell.test.tsx` *"should show the play
      navigation in play mode"* now asserts the absence; `playRoutes.test.tsx` still pins
      `/play/create` mounting the wizard; `CharacterList.test.tsx` gained *"should offer creation
      with characters already present"* beside the existing empty-state case. Observed live: the
      play rail read Characters · Games, and `/play/create` resolved by URL.)
- [x] `/` renders with no `AppShell` — no beam, no tab rail, no mode footer — and every other route
      still renders inside it. `__root.test.tsx` pins both halves. (`AppFrame` in `routes/__root.tsx`
      renders `children` on the bare path inside a full-height centred `TavernBackdrop`, and wraps
      everything else in `AppShell`, in all three hydration branches; `routes/index.tsx` is content
      only. **Bare means no beam, rail or footer — not no room**, which the review corrected: the two
      notice branches render *instead of* the landing route, so a route-owned backdrop left them on
      flat timber. Tests: `__root.test.tsx` *"should render the landing page with no app shell at
      all"*, *"should give the bare landing page a room of its own"*, *"should render every other
      route inside the app shell"* over five paths, *"should keep the landing page bare even when
      storage is unavailable"* and *"…when the stored data cannot be opened"*; `index.test.tsx`
      *"should be content only, leaving the room to the frame"*. Observed live at
      `http://localhost:3000/` — plaque centred on the timber wall, no beam, no rail, no footer.)
- [x] **Signed out, nothing degrades**: the browser-only path reaches every configuration section
      through the same nesting, because a LocalStorage ruleset is an open ruleset. (Nothing in
      `appNav.ts` or `AppShell.tsx` reads `source`/`RULESET_HOME` — the gate is `config !== null`,
      which a LocalStorage ruleset satisfies identically. Verified live **signed out throughout**:
      every screenshot above was taken with the beam reading *Sign in*.)
- [x] `AppShell` gains no layout style on a base component; the rail's nesting is feature layout and
      lives here (Req 21.4, 21.5). (`git diff` touches no file under `components/ui/`; the one new
      element is a `Text variant="caption" inverse` with `mb-1` passed at the call site, which is the
      established way a feature component spaces a primitive.)
- [x] Unit tests cover: the rail with no ruleset, the rail with one open, `/` rendering frameless,
      and a config route reached cold. (+21 tests across five files, one new — `appNav.test.ts`.
      4348 → 4369, 263 → 264 files, recorded in [TEST_STATUS.md](../../../TEST_STATUS.md). No
      `act()` warnings: the reveal/hide case wraps its two `setState` calls, so the suite stays
      silent as well as green.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent, which is the same four commands: `npx vitest
      run` 4369 passed / 0 failed / 0 skipped; `npx tsc --noEmit` exactly the 2 documented baseline
      errors; `yarn run check` — lint, format and arch — clean over 846 files and 872 modules.
      `fallow audit --base main` verdict **pass** over 17 changed files — `dead_code_introduced: 0`,
      `complexity_introduced: 0`, `duplication_introduced: 0`, the single inherited finding being
      the pre-existing `fallow` dependency. `NavItem` is module-local since nothing imports it;
      `NavEntry` is exported because `AppShell` names it — CR-39 both ways. Two touched test files
      came back **Accelerating** and have rows in TEST_STATUS.md naming this ticket.
      **`conventions-reviewer` ran on the diff and found five things, all fixed** — see the
      implementation notes above for the two that changed behaviour; the other three were the
      no-nested-calls rule in the new test code, the `act()` warnings, and a wrong requirement
      citation in `__root.test.tsx`'s header.)
- [x] Verified live in the browser: cold start → `/rulesets` → open one → the sections appear; and
      `/` with no chrome (ask the User first). (The User approved the live check for the milestone.
      Run on `yarn dev` :3000, signed out, with `http://[::1]:3000` used as the cold origin — a
      distinct LocalStorage home, so the check needed no clearing of the browser's own ruleset. Four
      scenarios: `/` frameless; cold `/rulesets` offering two tabs; creating a ruleset revealing the
      fourteen sections plus *Editing My Custom Game System*; cold `/config/skills` on the notice
      with `Rulesets` beside it. No console errors. The test origin's storage was emptied again
      afterwards, leaving it as found.)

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
