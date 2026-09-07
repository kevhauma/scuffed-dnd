# TICKET-PLY-02 — A Player levels their own character

- **Area:** Player actions (session-scoped)
- **Type:** Feature
- **Traceability:** **v3 Requirement 42.1 (amended by this ticket)**; v3 Requirements 42.2, 42.6,
  42.7, 44.4, 45.1, 32.5;
  [v3 D5](../../v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative),
  [D8](../../v3.0_backend/overview.md#d8--websockets-notify-http-mutates),
  [D9](../../v3.0_backend/overview.md#d9--level-stays-derived-points-to-spend-becomes-a-grant);
  [TICKET-PLY-01](../../v3.0_backend/tickets/TICKET-PLY-01-player-actions-through-the-server.md),
  [TICKET-DM-01](../../v3.0_backend/tickets/TICKET-DM-01-dm-controls-progression.md);
  [v4.2 D7](../overview.md#d7--give-level-writes-experience-and-everyone-may-press-it-on-their-own-character-user)

## User story

As a Player, I want to level my own character at a table, so that I do not have to wait for the DM to
type a number I can already see I have earned.

## Description

Signed in, a Player cannot touch their own experience or level — every route that writes either is a
`dm-` action. The User has ruled that a Player may level themselves, so this ticket gives the Player
their own set-level action: a fifteenth `PLAYER_ACTION`, its route, its Event, and the amendment to
the requirement that currently forbids it. **No UI** — TICKET-DM-06 builds the button on top.

## Current situation (as-is)

- **`PLAYER_ACTION` has fourteen values and none is about experience or level.**
  [`api.ts:674`](../../../src/shared/types/api.ts) lists stat and skill investment, focus skills, the
  three resource verbs, the four inventory verbs and the three spell verbs. Experience and level live
  only in `DM_ACTION` — `dm-award-experience`, `dm-deduct-experience`, `dm-set-level`.
- **The namespaces are deliberately one flat space with a `dm-` prefix**, because "the Event log holds
  both kinds in one `type` column, and a DM's *set-resource* and a Player's have to be tellable apart
  by a reader six months later" ([`api.ts:855`](../../../src/shared/types/api.ts)). So the Player
  cannot simply be allowed to call `dm-set-level`; borrowing it would make the log lie about who
  acted.
- **The route pattern is settled.** Every module under
  [`src/server/routes/play/`](../../../src/server/routes/play/) does `requireAccount` →
  `context.json()` → `requireCharacterPlayer` → the Kernel function → persist
  ([`playPayloads.ts:18`](../../../src/server/routes/play/playPayloads.ts)), and
  [`investStatPoints.ts:8`](../../../src/server/routes/play/investStatPoints.ts) records why the guard
  is `requireCharacterPlayer` and not `requireCharacterWriter`.
- **The Kernel function already exists and is shared.**
  [`setLevelExperience()`](../../../src/shared/services/dmActions.ts) prices the level off
  `xp_thresholds`, writes `experience`, and refuses with the curve's own sentence. It lives in
  `dmActions.ts` **only because the DM was its only caller** — nothing in it is DM-specific.
- **v3 Requirement 42.1 grants experience to the DM**: *"THE Server SHALL allow a DM to award and
  deduct experience on any Character in their session, refusing a deduction below zero."* Read
  strictly it does not forbid a Player doing it to their own, but Requirement 42 is titled *Dungeon
  Master Controls* and every existing route reads it as exclusive. Leaving it unamended would make
  this ticket a route nothing in `docs/` authorises.

## Desired result (to-be)

- **A fifteenth player action, `set-level`**, with its own route under `requireCharacterPlayer`, so a
  Player may set **their own** character's level and nobody else's.
- **It runs the same Kernel function the DM's route runs**, unchanged — one rule, two callers,
  exactly as `dm-adjust-resource` and `adjust-resource` already share `adjustResourceValue`.
- **v3 Requirement 42.1 is amended in place** to say that a Player may award experience to their own
  Character, and that the DM's power is over *any* Character in their session — the distinction the
  requirement never had to draw before.

## Acceptance criteria

- [ ] `PLAYER_ACTION` gains `SET_LEVEL: 'set-level'`, documented with what it writes (experience) and
      why it is not `dm-set-level` (the Event log must name the actor).
- [ ] A route under `src/server/routes/play/` handles it, following the settled pattern exactly:
      `requireAccount` → payload → **`requireCharacterPlayer`** → Kernel → persist. It appears in
      `apiRouter`'s table like every other play route.
- [ ] **Authorization lives in `guards.ts` and nowhere else** — the route calls the existing
      `requireCharacterPlayer` and adds no new guard, no new rule, and no branch of its own.
      `routeGuards.test.ts` passes with the new handler enumerated.
- [ ] **A Player may level only their own character**: a DM calling this route on a player's character
      gets the same 404 every other play route gives them (v3 Req 32.5 — an unauthorized read and a
      missing record are indistinguishable). The DM keeps `dm-set-level` for that.
- [ ] The route runs **`setLevelExperience` unchanged** — no second implementation, no copied
      refusal text. If the function moves out of `dmActions.ts` because it now has two kinds of
      caller, it moves whole and its behaviour does not change; record on this ticket where it landed.
- [ ] **No writable level field is introduced** (v3 Req 42.2): the route writes `experience`, and the
      Event's before/after are experience totals.
- [ ] The Event is written through **`recordEvent()` and nowhere else** (v3 Req 44.4), naming the
      Account, the Character and the before/after experience, and is broadcast to the session's room
      in the same path.
- [ ] `client/services/liveEvents.ts`'s exhaustive `Record<SheetAction, …>` gains its row, answering
      **apply** rather than *ask again* — `experience` is one of the five sanctioned stored fields, so
      a table watching sees the change without a re-read (v3 Req 45.1).
- [ ] **v3 Requirement 42.1 is amended in place** in
      [v3 requirements.md](../../v3.0_backend/requirements.md), in the footnote style Requirement 42.7
      already uses, recording that the User widened it on 2026-09-06 and that the DM's power over *any*
      Character in the session is unchanged.
- [ ] The refusal paths are the DM route's: no curve, a curve that cannot price the next level, and a
      character with no readable experience each refuse with the curve's own sentence.
- [ ] Unit and route tests cover: a Player setting their own level; a Player refused on somebody
      else's (404); a DM refused on this route (404); each refusal sentence; the Event's type and
      before/after; and the `liveEvents` row applying rather than refetching.
- [ ] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
- [ ] No browser check is owed — this ticket ships no UI; TICKET-DM-06 carries the live pass for both
      halves. (Stated rather than omitted, so the missing criterion is a decision rather than a gap.)

## Notes

- **This is a widening of who may act, not of what may be done.** The action writes the acting
  Player's own experience and nothing else. It grants no access to another sheet, and every other
  `dm-` action stays the DM's — a Player still cannot grant themselves stat points, set their dream
  level, or edit their purse. Those were separate User rulings and none of them moved.
- **Why a new action value rather than relaxing the DM route's guard**: `api.ts`'s namespace docblock
  is explicit that the prefix exists so a reader can tell a DM's write from a Player's six months
  later. Relaxing `dm-set-level`'s guard would put Player writes in the log under a `dm-` type, which
  is the one thing that namespace was built to prevent.
- **Signed out there is no route and no guard** — the browser-only path writes through the store as it
  always has, and nothing about it degrades. TICKET-DM-06 covers that half.
- **Open question for the build**: whether `setLevelExperience` should move out of `dmActions.ts` now
  that it has two kinds of caller. It is a Kernel function in a file named for one of its callers,
  which was accurate until this ticket. Moving it is tidier; leaving it is smaller. Decide with the
  `coding-conventions` skill and record the reasoning rather than doing it silently either way.
- The DM's typed *Set level to* box and this route can both be live at once without conflict: they
  write the same field through the same function, and the Event says which of them did.
