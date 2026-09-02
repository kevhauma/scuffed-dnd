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

- [ ] Signed in, the beam shows a circular avatar with exactly two uppercase letters taken from the
      start of the email address, and no address text beside it.
- [ ] A one-character local part, an address starting with a digit or a non-Latin character, and a
      very long address all produce a sensible two-glyph avatar — the initials helper is pure,
      lives in `shared/` or beside the badge, and is unit-tested on those cases directly.
- [ ] The avatar is a real button with an accessible name that includes the full address, so the
      account is identifiable to a screen reader without opening the menu.
- [ ] The menu is **UI-02's `Menu`**, not a second popover: no new open/close, focus-restore or
      outside-click implementation appears in `components/auth/`.
- [ ] The menu holds the account link, **My Characters** → `/play`, and **Sign out**; sign-out keeps
      its disabled-while-signing-out state and still calls `router.invalidate()` afterwards.
- [ ] **Signed out, nothing degrades and no account control appears**: still one *Sign in* link, no
      avatar, no menu — and `/play` is still reached from the rail, so a browser-only visitor's
      characters are exactly as reachable as they are today (CLAUDE.md's browser-only rule; v3 D6).
      The mode label is the one thing that differs, and it differs by naming the destination more
      plainly rather than by removing anything.
- [ ] The `isPending` first paint still renders nothing; a signed-in reload must not flash an avatar
      into a *Sign in* link or the reverse.
- [ ] `PLAY_NAV` is `Characters` and `Games`, in that order, and neither has a sub-rail.
- [ ] The mode switcher's second button reads **My Characters** signed out and **Play** signed in;
      it switches to the same mode either way, `aria-pressed` still says which mode is current, and
      the label follows `useAuth` rather than the current route. While `isPending`, it must not
      flicker between the two — pick one and state which, on `AccountBadge`'s reasoning that a
      first-paint flash reads as having been signed out.
- [ ] **`Games` stays in the rail signed out**, still asking for an account when used
      ([v3 D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)
      — *not a wall*). If the ticket finds that a mode called *My Characters* containing a `Games`
      tab reads as a contradiction, that is a finding to report, **not** a licence to hide the tab.
- [ ] `AppShell` and `AccountBadge` own their layout; the avatar's circle, ring and type are
      intrinsic to the primitive it composes, and no base component gains a margin (Req 21.3–21.5).
      Medieval theme tokens only — no raw hex.
- [ ] Unit tests cover: the avatar's letters, the menu's three items, sign-out firing once, the
      signed-out branch, and the pending branch.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser, signed in and signed out — **two cookie jars if the check needs
      two Accounts** (`http://localhost:3000` and `http://[::1]:3000`, CLAUDE.md's *Verifying*
      section). Ask the User first.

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
