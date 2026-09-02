# TICKET-CHAR-06 — My Characters, and the game each one is in

- **Area:** Characters (list)
- **Type:** Feature
- **Traceability:** Requirements 11.1, 17.4, 19.5, 21.1–21.5;
  v3 Requirements 32.1, 36.5, 40.7;
  [D8](../overview.md#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user);
  supersedes the *deliberately only the unseated ones* note in
  [`listMyCharacters.ts`](../../../src/server/routes/characters/listMyCharacters.ts).

## User story

As a Player, I want one page listing every character of mine and which game each one plays in, so I
can get to the right sheet without remembering which table it sits at.

## Description

`/play` lists the characters in **this browser** and nothing else. A character seated at a table is
reachable only by going to that table first, and the one endpoint that could answer *what are all my
characters* returns just the unseated ones, by an explicit decision. The page becomes the real
answer: every character, local and server, each saying where it plays.

## Current situation (as-is)

- [`CharacterList`](../../../src/client/components/play/characters/CharacterList.tsx) renders
  `entries` from
  [`useCharacterListManager`](../../../src/client/components/play/characters/useCharacterListManager.ts),
  which reads `useCharacterStore` — **LocalStorage only**. Nothing on the page knows a session
  exists, and the heading is *Characters*.
- A seated character is read through its table:
  [`GET /api/sessions/:id/characters`](../../../src/server/routes/sessions/listCharacters.ts), whose
  answer includes the other players'.
- [`GET /api/characters`](../../../src/server/routes/characters/listMyCharacters.ts) is owner-scoped
  and returns `listUnseatedCharacters(account.id)` only. Its JSDoc states the decision plainly:
  *"Deliberately only the unseated ones … a combined everything-of-mine-everywhere list would be a
  fourth way to reach a session character with a fourth set of visibility rules to keep in step."*
  **This ticket is that combined list**, so the note is answered, not ignored — see *Notes*.
- [`CharacterDocument`](../../../src/shared/types/api.ts) already carries
  `sessionId: string | null`, so *which table* is in the row. **The session's name is not** —
  `CharacterListing` is a bare `characters: CharacterDocument[]`.
- [`routeGuards.test.ts`](../../../src/server/routes/routeGuards.test.ts) fails any handler that
  reads an owned identifier without calling a guard. `listMyCharacters` passes today because it
  names no session id and scopes by `requireAccount`; widening it must keep that true.

## Desired result (to-be)

- **`/play` is My Characters**: every character of the signed-in Account — seated and unseated —
  plus every character in this browser, in one list, with the local ones distinguishable from the
  server ones.
- **Each row says which game it is in**, by name, and opening it goes to the right sheet — the
  session's sheet for a seated character, the local sheet for a browser one.
- **`GET /api/characters` widens to answer it**: seated rows included, each resolvable to its
  session's name, still owner-scoped by `requireAccount` and still naming no session id it did not
  read off a row it owns. The overturned note is **rewritten** to say what the route does now and why
  the fourth-visibility-rule worry does not apply.

## Acceptance criteria

- [ ] `/play` lists LocalStorage characters and, when signed in, the Account's server characters —
      seated and unseated — with no duplicate row for a character that exists in both places (or a
      stated rule for what happens if one does).
- [ ] Each server character's row names its game; an unseated one says so in words rather than
      showing a blank; a local one says it lives in this browser.
- [ ] Opening a row lands on the right sheet in each of the three cases, and a test covers all three.
- [ ] **Signed out the page is exactly what it is today** — the browser's characters, no request
      made, no empty *your games* section, no sign-in prompt. Nothing about the browser-only path
      degrades (CLAUDE.md; [v3 D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
- [ ] `GET /api/characters` returns seated and unseated characters of the caller, with the session
      name available for each — the ticket picks the shape (a sidecar `sessions` list on
      `CharacterListing`, or a name on the row) and records why.
- [ ] Authorization is unchanged in substance: `requireAccount` scopes the read, the repository
      filters `owner_account_id` in the query rather than after a broader read
      (`listRulesets` / `listSessions`' precedent), and **`routeGuards.test.ts` still passes** —
      if widening trips its session-id detector, the fix is the route's shape, never an exception in
      the detector.
- [ ] A character in an archived session still appears, labelled as such, or is excluded by a stated
      rule — not silently missing.
- [ ] `listMyCharacters.ts`'s *deliberately only the unseated ones* paragraph is **rewritten**, not
      deleted: it must state what the route answers now, and why one owner-scoped query is one
      visibility rule rather than a fourth.
- [ ] Persistence and reads go through the store action / `characterSync` / `api` as they do today; no
      component calls `api` or `localStorage` directly.
- [ ] The page composes `components/ui` primitives; `CharacterCard` gains its game label without
      any base component gaining a layout style (Req 21.4, 21.5). Theme tokens only.
- [ ] Unit tests cover: signed out (local only), signed in with seated and unseated characters, a
      character whose session was archived, the empty case, and the widened endpoint's owner scoping
      (another Account's character is never returned).
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] Verified live in the browser: a signed-in Account with a character at a table and one at none,
      **two cookie jars if a second Account is needed** (CLAUDE.md's *Verifying* section). Ask the
      User first.

## Notes

- **The overturned note was right about the risk and wrong about the conclusion.** Its worry was
  *four ways to reach a session character with four sets of visibility rules*. Widening one
  owner-scoped route adds a way to **list** characters, not a way to **read** one: the sheet is still
  fetched through its session, and the guard on that has not moved. Say that in the rewritten JSDoc
  so the next reader inherits the reasoning rather than the contradiction.
- **This does not make `/api/characters` a session-character read.** It answers *which characters are
  mine and where do they play*; it must not become the route that returns another Member's character
  or a fuller document than the list needs.
- **Ships beside [TICKET-NAV-04](./TICKET-NAV-04-account-menu-and-play-rail.md)** — that ticket's
  account menu links here — but the two are independent: `/play` already exists, and this page is
  worth having whether or not the menu points at it.
- No persisted shape moves; `CharacterListing` is a wire type, not a stored document, so no
  `SUPPORTED_SCHEMA_VERSION` bump and no fragment is owed.
