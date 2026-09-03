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

> **Implementation notes, 2026-09-03.** Three decisions taken while building, each approved before it
> was written:
>
> 1. **Criterion 3 is amended** (struck through below). *The right sheet* has only two destinations,
>    not three: an **Account character at no table has no sheet to open**, and giving it one is a
>    feature rather than a line in this ticket. `characterStore.openTableCharacter` refuses a
>    character with no table deliberately (v3 Req 36.5) — its rules would be the browser's rather than
>    a Snapshot, and every write on the sheet would meet the routes' refusal. So the third case's
>    right answer is an honest *Not in a game* and **no Open button**, which is what the test asserts.
> 2. **The wire shape is a sidecar on a listing type of its own** — `MyCharacterListing { characters,
>    sessions }` in [`api.ts`](../../../src/shared/types/api.ts), answered by `GET /api/characters`
>    only. Several characters can sit at one table, so the sidecar names it once; a name on
>    `CharacterDocument` would have spread the question to three routes that cannot answer it, and
>    `CharacterListing` is left exactly as the session route had it (criterion 5's *record why*).
> 3. **The page heading reads *My Characters***, D8's own name for it and what the account menu's item
>    promises. Criterion 4's *"exactly what it is today"* is read as being about data and requests —
>    no fetch, no empty games section, no sign-in prompt — rather than about the `h1`.
>
> 4. **A `conventions-reviewer` pass landed nine fixes**, and one was a real defect rather than a
>    tidy-up: `useCharacterListManager` read only `useAuth().isSignedIn`, which is `false` *while*
>    the cookie is still resolving — so a signed-in Player with no browser characters saw
>    *No Characters Yet* flash before their roster arrived, which is the very state the empty-state
>    gate exists to prevent. `isAccountPending` is now `isAuthPending || account.isPending`
>    (`useRulesetManager`'s shape), with a case that fails against the pre-fix hook. The other eight:
>    the sidecar now goes through a `toMyCharacterSession` mapper rather than reaching the wire as a
>    repository row; the rewritten note named the wrong guards (`requireCharacterWriter` and
>    `requireMember`, not `requireCharacterPlayer`); the `Validates:` lines were over-cited and are
>    now what each module actually implements; the pure helpers gained colocated tests; a duplicated
>    docblock paragraph, a nested call, two spellings of `new Response`, and a `document` that
>    shadowed the DOM global all went.
>
> Two things the ticket did not foresee, both fixed here rather than left: `/rulesets`' *Characters at
> no table* panel reads the very endpoint that widened, so it would have started listing seated rows
> beside a Delete the server answers with a 409 (it now filters, with a test naming the regression);
> and `/play`'s no-ruleset early return would have hidden the Account's characters entirely from
> anybody with no ruleset open (the notice now replaces the *Create Character* button, not the page).

- [x] `/play` lists LocalStorage characters and, when signed in, the Account's server characters —
      seated and unseated — with no duplicate row for a character that exists in both places (or a
      stated rule for what happens if one does).
      (`useCharacterListManager.ts` concatenates `browserEntries` and `accountEntries` from
      [`characterListEntries.ts`](../../../src/client/components/play/characters/characterListEntries.ts),
      browser rows first; `CharacterList.test.tsx` → *should name the game each server character is in*
      renders all three homes at once. **The stated rule on duplicates**: there are none to collapse —
      `importRuleset.ts` gives every uploaded character a fresh `crypto.randomUUID()`, so the browser
      original and the Account copy are two documents from the moment of upload and diverge from then
      on; each row says where it lives, which is truthful rather than duplicated.)
- [x] Each server character's row names its game; an unseated one says so in words rather than
      showing a blank; a local one says it lives in this browser.
      (`whereItPlays` in `characterListEntries.ts` — the table's name, `Not in a game`, or
      `In this browser`; asserted by *should name the game each server character is in, and say so for
      one at no table*, and seen in the browser as `In this browser` under Quackers of the Pond.)
- [x] ~~Opening a row lands on the right sheet in each of the three cases, and a test covers all
      three.~~ — **AMENDED 2026-09-03 (note 1 above)**: opening a row lands on the right sheet in the
      two cases that have one — the local sheet for a browser character, the table's sheet for a
      seated one — and the third case, an Account character at no table, **offers no Open at all**,
      because there is no sheet for it to reach. A test covers all three.
      (`CharacterList.test.tsx` → *should open the right sheet in each of the three cases*: exactly two
      Open buttons for three rows, and each navigates to `/play/character/$id` with its own id — the
      local one straight from the store, the seated one through `useOpenTableCharacter`.)
- [x] **Signed out the page is exactly what it is today** — the browser's characters, no request
      made, no empty *your games* section, no sign-in prompt. Nothing about the browser-only path
      degrades (CLAUDE.md; [v3 D6](../../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only)).
      (`useMyServerCharacters(isSignedIn)` does nothing while disabled; *should ask the server nothing
      at all while nobody is signed in* stubs `fetch` to **throw** and asserts it was never called.
      **Verified live**: signed out at `http://localhost:3000/play`, the network panel shows only
      `GET /api/auth/get-session` — no `GET /api/characters` — and the page shows one row saying
      *In this browser*, no games section and no sign-in prompt. The `h1` reads *My Characters* by
      note 3 above.)
- [x] `GET /api/characters` returns seated and unseated characters of the caller, with the session
      name available for each — the ticket picks the shape (a sidecar `sessions` list on
      `CharacterListing`, or a name on the row) and records why.
      (`MyCharacterListing` in [`api.ts`](../../../src/shared/types/api.ts) — a sidecar on a listing
      type of its own; the *why* is note 2 above and the type's own docblock. Asserted by *should
      include a character that is at a table, and name the table* and *should name each table once,
      however many of my characters sit at it* in `characters.test.ts`.)
- [x] Authorization is unchanged in substance: `requireAccount` scopes the read, the repository
      filters `owner_account_id` in the query rather than after a broader read
      (`listRulesets` / `listSessions`' precedent), and **`routeGuards.test.ts` still passes** —
      if widening trips its session-id detector, the fix is the route's shape, never an exception in
      the detector.
      (`listCharactersForAccount` and `listTablesOfAccountCharacters` both filter `owner_account_id`
      in SQL; the grouping is the second query's `selectDistinct` **so the handler never spells a
      session id** — the detector is satisfied by shape, and it was not touched.
      `npx vitest run src/server/routes/routeGuards.test.ts` → 14 passed. Owner scoping asserted by
      *should never return another Account's character, seated or not*.)
- [x] A character in an archived session still appears, labelled as such, or is excluded by a stated
      rule — not silently missing.
      (`whereItPlays` renders `<name> (archived)`; server side *should list a character at an archived
      table, saying that it is archived*, client side *should list a character at an archived game,
      labelled rather than missing*.)
- [x] `listMyCharacters.ts`'s *deliberately only the unseated ones* paragraph is **rewritten**, not
      deleted: it must state what the route answers now, and why one owner-scoped query is one
      visibility rule rather than a fourth.
      ([`listMyCharacters.ts`](../../../src/server/routes/characters/listMyCharacters.ts), section
      *It used to answer only the unseated ones, and here is why it no longer does* — the old
      objection is quoted in full before it is answered, so a reader inherits the argument rather than
      the conclusion, and the limit that keeps the answer true is written down beside it.)
- [x] Persistence and reads go through the store action / `characterSync` / `api` as they do today; no
      component calls `api` or `localStorage` directly.
      (The page's only write is still `characterStore.deleteCharacter`; the new read lives in the
      `useMyServerCharacters` hook over `services/api`, the shape `useSessions` and
      `useUnseatedCharacters` already use. `CharacterList.tsx` and `CharacterCard.tsx` import neither
      `api` nor `localStorage`.)
- [x] The page composes `components/ui` primitives; `CharacterCard` gains its game label without
      any base component gaining a layout style (Req 21.4, 21.5). Theme tokens only.
      (`Card`, `Text`, `Button`, `Dialog` only; the label is a `Text` the card positions with its own
      `mt-1`, and `border-crimson` on the error card is a theme token. No file under `components/ui/`
      is touched by this ticket — `git diff --stat` names none. `yarn run check` clean.)
- [x] Unit tests cover: signed out (local only), signed in with seated and unseated characters, a
      character whose session was archived, the empty case, and the widened endpoint's owner scoping
      (another Account's character is never returned).
      (Seven new cases in `CharacterList.test.tsx` for the render-level claims, six in the colocated
      `characterListEntries.test.ts` for the wording and affordance of a row, three in
      `useMyServerCharacters.test.ts` for the fetch gate, four in `characters.test.ts`, and two in
      `useUnseatedCharacters.test.ts` — which names the `/rulesets` regression so it cannot return
      silently. Suite 4408 → 4433, +3 files.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than through the subagent, as the `work-ticket` procedure requires:
      `npx vitest run` → 4433 passed / 269 files, 0 failing, 0 skipped; `npx tsc --noEmit` → the
      documented 2-error baseline exactly; `yarn run lint` → clean; `yarn run arch` → no violations;
      `yarn run check` → clean. `fallow dead-code` reported two exports this ticket orphaned —
      `CHARACTER_HOME` and `listUnseatedCharacters` — **both deleted in this same change**, leaving
      one inherited finding (`RulesetHomeKind`, pre-existing) and the `fallow` dependency itself;
      `fallow audit --base main` → no issues in 23 changed files, complexity 0, duplication 0;
      `fallow health --hotspots` tags `CharacterList.test.tsx` **Accelerating** at 5.4 after the
      helper tests were split out of it, recorded in TEST_STATUS.md's hotspot table naming this
      ticket. The `conventions-reviewer` pass is note 4 below.)
- [ ] Verified live in the browser: a signed-in Account with a character at a table and one at none,
      **two cookie jars if a second Account is needed** (CLAUDE.md's *Verifying* section). Ask the
      User first.
      **Open, and honestly so**: the agent can neither create an Account nor type a password, so the
      signed-in half cannot be checked by it — the signed-out half was, and is evidenced on criterion 4
      above. The User's walk-through, once signed in with a character at a table and one at none:
      1. Go to `http://localhost:3000/play` (or the avatar menu's *My Characters*). The heading reads
         **My Characters**.
      2. **Three kinds of row, each saying where it plays**: a browser character says *In this
         browser*; the character at your table says the **game's name**; the uploaded one says *Not in
         a game*. No row is blank.
      3. **Only two of those three offer Open.** The *Not in a game* row has no Open button and no
         Delete — that is note 1's amendment, not a missing button.
      4. Open the browser row → its local sheet. Open the table row → the same URL, and the sheet
         loads that table's Snapshot (the *Opening this character…* moment is `useOpenTableCharacter`
         doing its two reads).
      5. Archive that game on `/sessions` and come back: the row is **still there**, now reading
         *&lt;name&gt; (archived)*.
      6. On `/rulesets`, *Characters at no table* still lists **only** the uploads — no seated
         character has appeared there beside a Delete button.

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
