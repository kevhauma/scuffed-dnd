# TICKET-DM-06 — Give a level in one click

- **Area:** DM controls / player actions
- **Type:** Feature
- **Traceability:** v3 Requirements 42.2, 42.6, 42.7, 49.1 (42.1 is amended by
  [TICKET-PLY-02](./TICKET-PLY-02-a-player-levels-themselves.md), not here);
  [v3 D9](../../v3.0_backend/overview.md#d9--level-stays-derived-points-to-spend-becomes-a-grant);
  [TICKET-DM-01](../../v3.0_backend/tickets/TICKET-DM-01-dm-controls-progression.md),
  [TICKET-RES-01](../../v2.0_sheet_core/tickets/TICKET-RES-01-xp-and-derived-level.md);
  Concept [06 · Curve](../../excel%20export%20summary/concepts/06-curve.md);
  [v4.2 D7](../overview.md#d7--give-level-writes-experience-and-everyone-may-press-it-on-their-own-character-user)

## User story

As a DM **or a Player**, I want to give a character their next level in one click, so that levelling
at the table takes a button instead of working out which number to type.

## Description

Levelling a character today means typing a level into a box, and only a DM can do it. The action
underneath already does the right thing — it prices the level off `xp_thresholds` and writes the
*experience*. This ticket puts a one-click *Give level* on it and renders it for **everyone who may
level the character in front of them**: the DM on any sheet at their table, and the Player on their
own, signed in and signed out alike.

## Current situation (as-is)

- **The action exists and is correct.**
  [`setLevelExperience()`](../../../src/shared/services/dmActions.ts) takes a level, asks
  `experienceForLevel` what the ruleset's `xp_thresholds` curve prices it at, writes `experience`, and
  **refuses with the curve's own sentence** when the curve cannot price it — no curve, no rows, out of
  range. It also refuses a character with no readable experience total.
- **Its only surface is a typed box.**
  [`DmControlsPanel.tsx:95`](../../../src/client/components/play/dm/DmControlsPanel.tsx) renders
  *"Set level to"* / *"Set level"*, with the help line *"writes the experience this ruleset prices
  that level at"*. Its docblock already states what this is and is not: *"No level is stored
  anywhere"*.
- **The Player has no level control at all.** Their only lever is
  [`addExperience`](../../../src/client/stores/characterStore.ts) — raw XP. And
  [`dmActions.ts:11`](../../../src/shared/services/dmActions.ts) records the signed-out position:
  *"Signed out there is no DM, and the Player awards their own experience from the sheet."*
- **Signed in, the Player's half is TICKET-PLY-02's**, which lands first: it adds the `set-level`
  player action, its route under `requireCharacterPlayer`, and the amendment to v3 Req 42.1 that
  permits it. By the time this ticket builds the button, all three callers exist — so the button is
  built once rather than built DM-only and widened afterwards.
- **Against today's seed the button would be useless**, which is why this ticket is last:
  `xp_thresholds` shipped one row when this was written, so every level but 1 refused.
  **TICKET-RES-06 has since landed** and a fresh ruleset now prices thirty levels and extrapolates
  past them, so this ticket's dependency is met.
- **v3 Req 42.2 is the constraint**: *"THE Application SHALL keep level derived from experience — a DM
  sets experience, and the level follows; there SHALL be no writable level field."*

## Desired result (to-be)

- **A one-click *Give level*** beside the existing box, setting the character to their current derived
  level **+ 1** by writing the experience the curve prices it at. It reuses `setLevelExperience` and
  its refusal path exactly; the typed box stays.
- **The Player gets the same button on their own sheet, signed in and signed out** — signed out
  through the store as they already award XP, signed in through TICKET-PLY-02's `set-level` route.
- **One button, three callers, one refusal path.** The component decides *which action to send* from
  who is reading; it does not carry three copies of the behaviour or three refusal messages.

## Acceptance criteria

- [ ] The DM controls show a **Give level** button beside *Set level to*, which sets the character to
      their current derived level + 1. The typed box is unchanged.
- [ ] It **writes experience, never a level** (v3 Req 42.2): the button routes through
      `setLevelExperience`, no stored level is introduced, and a test asserts the persisted character
      gains only an `experience` change.
- [ ] The current level is read through `characterSummary` at click time, so a character whose XP moved
      since the panel rendered levels from where they actually are.
- [ ] **A refusal is shown, not swallowed** — a curve that cannot price the next level surfaces the
      curve's own sentence, the same way the typed box already does. Tests cover: no curve, a curve
      whose rows stop below the next level with `outOfRange: 'error'`, and a character with no readable
      experience.
- [ ] A character already **above** the next threshold with surplus experience is handled the way
      `setLevelExperience` already defines for *"set them to 7 when they are at 7 with surplus"* — read
      that behaviour and match it rather than inventing a second rule; state on this ticket what it
      turned out to be.
- [ ] **Signed out**, the Player's own sheet offers the button on their own character, persisted
      through a **store action** — no component touches `localStorage` or a persistence service.
- [ ] **Signed in, the Player's own sheet offers it too**, sending TICKET-PLY-02's `set-level`; the DM
      sees it on every sheet at their table, sending `dm-set-level`. A Player still never sees a
      control for **somebody else's** character, and a DM's view of a player's sheet keeps
      TICKET-DM-05's rule — a Player's own controls stay absent for any other reader, *absent* rather
      than present and disabled (v3 Req 42.7).
- [ ] **The client check is a courtesy**: the server refuses the wrong caller whatever the browser did,
      through the existing guards. No new guard and no authorization rule outside `guards.ts`.
- [ ] Each path records its own Event through `recordEvent()` and nowhere else (v3 Req 42.6), with the
      before/after experience — the DM's under `dm-set-level`, the Player's under `set-level`, so the
      log says who levelled the character.
- [ ] Buttons compose `components/ui` primitives; no base component gains a layout style
      (Req 21.4, 21.5, 21.7); medieval theme tokens only.
- [ ] Unit tests cover: the button levelling by exactly one; the refusal cases above; each path's
      Event type and before/after; the button's presence for the DM, for the Player on their own sheet
      signed in, and signed out; and its **absence** on another reader's view of a sheet.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser (ask the User first): signed out, a character at 0 XP clicking
      *Give level* twice and reading as level 3 against RES-06's seeded curve (0 → 100 → 215); and
      signed in, the Player levelling their own character at a table with the DM's tab seeing the
      change arrive live. **The signed-in half needs two cookie jars, not two sign-ins** — see
      CLAUDE.md's note and [.claude/launch.json](../../../.claude/launch.json)'s `dev-second-account`.

## Notes

- **[D7](../overview.md#d7--give-level-writes-experience-and-everyone-may-press-it-on-their-own-character-user)
  was widened by the User on 2026-09-06**: this ticket first assumed the button stayed DM-only at a
  table. It does not — a Player may level their own character signed in as well as signed out, which
  is why TICKET-PLY-02 exists and lands first. Recorded rather than quietly rewritten, because the
  server work under the button is the whole reason the milestone gained an eighth ticket.
- **Why *+1* rather than a *Give N levels* box**: the typed box already is that box. A one-click
  button whose meaning is "the usual case" is the whole request; a second numeric input would be a
  third way to do one thing.
- **This is a Quick_Action in v3 Req 49.1's sense** (*award experience* / *deduct experience* are
  listed there), so if the roster's quick actions are the natural second home, that is a presentation
  of the same Requirement 42 control — never a second implementation.
- **Deliberately last in the milestone.** Nothing about it is hard; it is simply not demonstrable until
  TICKET-RES-06's curve can price a second level.
