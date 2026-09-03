# TICKET-NAV-04 — The account badge becomes an avatar with a menu

- **Area:** Routing, layout and mode switching
- **Type:** Feature (navigation)
- **Traceability:** Requirements 19.3, 19.5, 21.1–21.5, 22.1–22.4; v3 Req 30.8;
  [D5](../overview.md#d5--navigation-is-nested-and-the-landing-page-is-bare-user);
  [D8](../overview.md#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user);
  needs [TICKET-NAV-03](./TICKET-NAV-03-nested-navigation.md) and
  [TICKET-UI-02](./TICKET-UI-02-row-action-menu.md).

## User story

As a Player, I want my account to be one small circle on the beam that opens a menu, so the shell
carries my identity in the space it deserves and my characters are one click from anywhere.

## Description

Signed in, the beam spells out the whole email address next to a full-width *Sign out* button —
two controls and a long string for something consulted rarely. It becomes a circle showing the
first two letters of the address, opening [UI-02](./TICKET-UI-02-row-action-menu.md)'s menu with
the account link, **My Characters** and sign-out inside it. With characters reachable from there,
play mode's rail settles at its two real destinations — and signed out, where there is no avatar to
open, the mode switcher itself takes the name **My Characters**.

## Current situation (as-is)

- [`AccountBadge`](../../../src/client/components/auth/AccountBadge.tsx) renders, signed in, a
  `Link` to `/account` labelled with the **full email address**, plus a `plaque` *Sign out* button
  that owns its own `isSigningOut` state and calls `authClient.signOut()` then `router.invalidate()`.
  Signed out it is a single *Sign in* link — *"not a wall"*
  ([v3 D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)) —
  and while `isPending` it renders **nothing at all**, deliberately, because showing *Sign in*
  during the first paint reads as having been signed out.
- [`AppShell`](../../../src/client/components/shared/AppShell.tsx) places it beside the mode
  switcher, *"because signing in is smaller than choosing a mode"*. That reasoning is exactly what
  this ticket finishes: a badge that spells out an address is not smaller than the mode switcher, it
  is wider than it.
- `PLAY_NAV` is `Characters` / `New Character` / `Games`. NAV-03 removes *New Character*; this
  ticket settles what is left.
- There is no menu primitive yet — UI-02 mints it, which is why this ticket sits after it rather
  than hand-rolling a second popover on the beam.

## Desired result (to-be)

- **A circular avatar showing the first two letters of the email**, uppercased, as the signed-in
  account control — the address itself still available inside the menu, since a shared machine needs
  *which* account answerable without opening `/account`.
- **The avatar opens UI-02's menu**, holding: the link to `/account`, **My Characters** (→ `/play`),
  and **Sign out** with its existing signing-out state and `router.invalidate()` behaviour intact.
- **Play mode's rail settles at two destinations** — `Characters` and `Games` — with no third tab and
  no sub-navigation under either; a game session is a route under `/sessions`, not a rail entry.
  **And signed out, the mode switcher's *Play* reads *My Characters*** (User): the phrase never
  appears for a visitor with no avatar to open, and it is the accurate name for what the mode is
  signed out, since `Games` is the one play entry that asks for an account
  ([v3 D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
  Signed in it is *Play* again, because then the mode really does hold two things.

## Acceptance criteria

> **Implementation notes, 2026-09-03 — two criteria were built differently from their wording, and
> both times the alternative was a prop on `ui/Menu` written for a single caller.**
>
> 1. **The menu's items navigate; they are not `<a>` elements.** `Menu` draws its items as buttons,
>    and a link-rendering prop for one caller is against the third-caller rule and against UI-02's
>    own list of what it deliberately does not do. `/account` and *My Characters* are reached with
>    `useNavigate`. **The cost is real**: no middle-click and no open-in-new-tab on those two items.
>    It is small because `/play` is still in the play rail and `/account` is a page you visit rather
>    than one you open beside another.
> 2. **Sign-out guards rather than disables.** `Menu` has no disabled item by design and closes on
>    select, so "disabled while signing out" could not be an attribute. The item's label reads
>    *Signing out…* while the request is in flight and the handler early-returns, which is the same
>    guarantee: `AccountBadge.test.tsx`'s *should not sign out twice while the first one is in
>    flight* reopens the menu mid-request and asserts one call.

- [x] Signed in, the beam shows a circular avatar with exactly two uppercase letters taken from the
      start of the email address, and no address text beside it.
      (`AccountBadge.tsx` renders `avatarStyles` — `rounded-full h-8 w-8` in `AccountBadge.style.ts`
      — as `Menu`'s `triggerContent`; `AccountBadge.test.tsx` *should draw the Account as two letters
      rather than an address* asserts `AD` is on screen and `ada@example.com` is not. The circle's
      **appearance** is confirmed only by the style constant — the live look belongs to the open
      browser box below.)
- [x] A one-character local part, an address starting with a digit or a non-Latin character, and a
      very long address all produce a sensible two-glyph avatar — the initials helper is pure,
      lives in `shared/` or beside the badge, and is unit-tested on those cases directly.
      (`components/auth/accountInitials.ts` — beside the badge, since nothing on the server draws an
      avatar; nine cases in `accountInitials.test.ts`. **Every edge case is a mutant-killer**: the
      helper was temporarily replaced with the naive `email.slice(0, 2).toUpperCase()` and six of the
      nine failed, including the one-character local part, the long address, the surrogate pair and
      the `ß` case. Only the three cases that are *meant* to agree with slicing stayed green.)
- [x] The avatar is a real button with an accessible name that includes the full address, so the
      account is identifiable to a screen reader without opening the menu.
      (`Menu`'s trigger is a `Button`; `label={`Account ${address}`}` becomes its `aria-label`.
      `AccountBadge.test.tsx` *should name the Account for a reader without opening anything*
      queries `getByRole('button', { name: 'Account ada@example.com' })`.)
- [x] The menu is **UI-02's `Menu`**, not a second popover: no new open/close, focus-restore or
      outside-click implementation appears in `components/auth/`.
      (`AccountBadge.tsx` holds no `useState` but `isSigningOut` and no listener at all; the badge's
      tests exercise the **real** `Menu` rather than a mock, so they would fail against a component
      that no longer opens. `libraryConventions.test.ts` *should leave the menu pattern to ui/Menu*
      scans every feature file — it caught this ticket's own doc comment quoting `role="menuitem"`,
      which is the check working.)
- [x] The menu holds the account link, **My Characters** → `/play`, and **Sign out**; sign-out keeps
      its disabled-while-signing-out state and still calls `router.invalidate()` afterwards.
      (Three tests in `AccountBadge.test.tsx`: the item list equals
      `['ada@example.com', 'My Characters', 'Sign out']`, each destination is asserted against
      `navigate`, and sign-out still awaits `authClient.signOut()` then `router.invalidate()`. See
      implementation note 1 for *link* and note 2 for *disabled*.)
- [x] **Signed out, nothing degrades and no account control appears**: still one *Sign in* link, no
      avatar, no menu — and `/play` is still reached from the rail, so a browser-only visitor's
      characters are exactly as reachable as they are today (CLAUDE.md's browser-only rule; v3 D6).
      The mode label is the one thing that differs, and it differs by naming the destination more
      plainly rather than by removing anything.
      (`AccountBadge.test.tsx` *should show no account control at all when nobody is signed in*
      asserts `queryByRole('button')` is null beside the `/signin` link. **Verified live signed out**
      on `http://localhost:3000`: the beam carries *Sign in* and no avatar, and the rail's
      *Characters* tab still opens `/play`.)
- [x] The `isPending` first paint still renders nothing; a signed-in reload must not flash an avatar
      into a *Sign in* link or the reverse.
      (`AccountBadge.tsx` still early-returns `null`; the two unchanged pending tests assert an empty
      container and no button of any kind — the second now also covers the avatar, since the avatar
      *is* a button. The **live** reload-with-a-session half is in the open browser box below.)
- [x] `PLAY_NAV` is `Characters` and `Games`, in that order, and neither has a sub-rail.
      (Already true from TICKET-NAV-03 and unchanged here; `appNav.test.ts` *should offer the two
      destinations and not the creation route* pins the order, the new *should hang no sub-rail off
      either destination* pins that an entry is still nothing but `to` + `label`, and
      `AppShell.test.tsx` *should hang no second rail under the play destinations* asserts the page
      renders exactly two navigation landmarks — `Mode` and `Play navigation`.)
- [x] The mode switcher's second button reads **My Characters** signed out and **Play** signed in;
      it switches to the same mode either way, `aria-pressed` still says which mode is current, and
      the label follows `useAuth` rather than the current route. While `isPending`, it must not
      flicker between the two — pick one and state which, on `AccountBadge`'s reasoning that a
      first-paint flash reads as having been signed out.
      (`appNav.playModeLabel(auth)`, three cases in `appNav.test.ts`; `AppShell.tsx` reads `useAuth`
      and nothing else for the word. **While `isPending` it says *Play***, the signed-in wording —
      painting *My Characters* first and changing it is what would read as having been signed out.
      Four `AppShell.test.tsx` cases cover the three states and that both labels still switch to the
      same mode with `aria-pressed` intact. **Verified live signed out**: the beam reads
      *Configuration | My Characters*.)
- [x] **`Games` stays in the rail signed out**, still asking for an account when used
      ([v3 D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)
      — *not a wall*). If the ticket finds that a mode called *My Characters* containing a `Games`
      tab reads as a contradiction, that is a finding to report, **not** a licence to hide the tab.
      (`PLAY_NAV` is ungated and untouched; `appNav.test.ts` *should keep Games in the rail* and
      `AppShell.test.tsx` *should keep the play rail whole with no ruleset open* both hold.
      **Verified live signed out**: `Games` is in the rail and pressing it asks for an account rather
      than 404-ing or hiding. **No contradiction found** — the mode is named after where a visitor
      can already go, and `Games` is the invitation to go further.)
- [x] `AppShell` and `AccountBadge` own their layout; the avatar's circle, ring and type are
      intrinsic to the primitive it composes, and no base component gains a margin (Req 21.3–21.5).
      Medieval theme tokens only — no raw hex.
      (`ui/Menu` and `ui/Button` are unchanged — `git diff` touches no file under `components/ui/`.
      `avatarStyles` is size, shape, ground, ring and type with no margin and no positioning, on the
      caller's own `<span>` inside `Menu`'s `triggerContent`, which is the prop UI-02 wrote for it.
      Tokens: `oak-700`, `parchment-50`, `brass-dark`, `font-heading`. `libraryConventions.test.ts`
      and `AppShell.test.tsx`'s stock-palette scan both pass.)
- [x] Unit tests cover: the avatar's letters, the menu's three items, sign-out firing once, the
      signed-out branch, and the pending branch.
      (`AccountBadge.test.tsx`, 11 cases, all five named plus the two navigation destinations;
      `accountInitials.test.ts`, 9; `appNav.test.ts` +4; `AppShell.test.tsx` +5. +22 tests overall,
      4386 → 4408.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run here rather than delegated — a `work-ticket` agent is the leaf and spawns nothing.
      `npx vitest run` 4408 passed / 0 failed / 0 skipped; `npx tsc --noEmit` the documented 2
      baseline errors and nothing else; `yarn run lint --max-diagnostics=1000` clean over 853 files;
      `yarn run arch` no violations over 879 modules. `fallow audit --base main` → **pass**, 0 dead
      code / 0 complexity / 0 duplication *introduced*, the single inherited finding being the
      `fallow` dependency itself. `fallow dead-code --unused-exports` → 0.
      `fallow health --hotspots --since 6m`: `AppShell.tsx` is a hotspot at score 12.1 but its trend
      is **stable**, not accelerating, so no row is owed in TEST_STATUS.md's hotspot table; the other
      three touched files are not hotspots.)
- [ ] Verified live in the browser, signed in and signed out — **two cookie jars if the check needs
      two Accounts** (`http://localhost:3000` and `http://[::1]:3000`, CLAUDE.md's *Verifying*
      section). Ask the User first.
      **Half done, and the box stays open until the other half is.** **One cookie jar is enough** —
      nothing here compares two Accounts, so no `[::1]:3000`.
      **Verified live, signed out** (`http://localhost:3000`, no console errors): *Sign in* on the
      beam with no avatar; the switcher reading *Configuration | My Characters*; `Characters` and
      `Games` both in the rail; `Characters` opening `/play`; `Games` asking for an account.
      **Not verified — needs a session, and the agent can neither create an Account nor type a
      password.** For the User, once signed in on `localhost:3000`:
      1. the beam shows a **circle with two letters**, ringed in brass on the oak — not an address;
      2. pressing it opens the menu, and the sheet paints **over the tab rail** rather than under it
         (it is `z-20` inside the beam's `z-30`, which is the one thing no unit test can answer);
      3. the menu holds the address, *My Characters* and *Sign out*, and the first two land on
         `/account` and `/play`;
      4. `Escape` closes it and focus returns to the circle; `ArrowDown` from the circle enters the
         list (send `"ArrowDown"`, never `"Down"` — CLAUDE.md's *Verifying* note);
      5. **reload while signed in**: the beam must not flash *Sign in*, and the switcher must not
         flash *My Characters*, before settling on the avatar and *Play*;
      6. *Sign out* returns the beam to *Sign in* and the switcher to *My Characters*;
      7. a judgement call: `Menu`'s trigger is `Button`'s `ghost` variant, so **hovering the circle
         draws a pale parchment plate behind it** on the dark beam. If that reads wrong, it is a
         UI-02 follow-up (a trigger variant), **not** a prop added here for one caller.

## Review note (2026-09-03) — and one requirement amended

`conventions-reviewer` confirmed every claim against the code: `components/ui/` is untouched (so
`Menu` was reused, not modified), both approved divergences are implemented as described, the
sign-out guard's test genuinely kills the mutant — the second click targets the item whose label
*is* `Signing out…`, so `isSigningOut` is provably true when `signOut` runs — and the accessible
name really does carry the address while the glyphs are `aria-hidden`. The `accountInitials`
mutation check reproduced at 6 of 9, with the three survivors being the three that *should* agree
with slicing.

**The finding that mattered: [v3 Requirement 30.8](../../v3.0_backend/requirements.md) said the
shell SHALL *show* the signed-in Account's email, and after this ticket it shows two letters.**
D8 describes the circle but never said it narrowed 30.8, so the criterion and the code disagreed —
and worse, a grep for 30.8 returned `accountInitials.ts`, the module whose entire job is to *not*
show the address, as its validator. Resolved the way [NAV-03 resolved 19.4](./TICKET-NAV-03-nested-navigation.md):
**the requirement is amended**, dated and citing D8, to say the address is *available* in the shell —
as the account control's accessible name and as a labelled destination inside it — rather than
displayed. The stretched `Validates:` lines were dropped from `accountInitials.ts` and its test;
`AccountBadge` is the module that answers 30.8.

Four smaller corrections in the same pass: `AccountBadge.style.ts`'s header still said "One string"
over two exports; TEST_STATUS.md claimed "the other three touched files are not hotspots at all",
which a re-run contradicts (`AccountBadge.test.tsx` enters at 6.4 accelerating, though fallow counts
0 churn hotspots overall, so no row is owed); `AppShell.test.tsx`'s `SESSION` fixture lacked the
`as const satisfies` its sibling in `appNav.test.ts` has; and `openMenu()` was renamed
`renderSignedInAndOpenMenu()`, since its own docblock said "render **and** open".

The reviewer also **endorsed rewording the prose rather than narrowing the `role="menu"` scan**, on
a stronger ground than the original reasoning: any refinement that skips comments buys an evasion
path on the real thing, because a `role="menu"` inside a multi-line JSX attribute list is trivially
made to look like the excluded shape. That reasoning now lives in
[`libraryConventions.test.ts`](../../../src/client/components/ui/libraryConventions.test.ts) beside
the check itself, where the failure message points, rather than only in the skill.

## Notes

- **This is NAV-03 continued, cut as its own ticket only because NAV-03 is already at the
  three-item limit.** Build them in order; the two together are the navigation the User described.
- **The avatar is initials, not an uploaded image.** There is no profile picture in the data model
  and this ticket does not add one — `Account` carries an email and that is what the circle is made
  of.
- **Do not put *New Character* in the menu.** NAV-03 removed it from the rail because creating a
  character is an action on the characters page; the account menu is not a second home for it.
- What *My Characters* actually shows — every character and the game it is in — is
  [TICKET-CHAR-06](./TICKET-CHAR-06-my-characters.md). This ticket only needs `/play` to exist,
  which it already does, so the two can land in either order.
