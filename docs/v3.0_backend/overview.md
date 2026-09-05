# Scuffed DnD — v3.0 Backend & Multiplayer (Overview)

The third milestone: give the app a **server**. Accounts, server-owned rulesets, multi-player game
sessions with a Dungeon Master, and live updates over WebSockets, on SQLite.

v1.0 built the app browser-only. v2.0 replaced its remembered core with the source spreadsheet's
real one and closed clean. Both were single-browser by design. v3.0 is the first milestone whose
subject is not the ruleset but the *people* using it — and it is the first that has to answer
"who is allowed to do this?" at all.

**Requirement source for this version:** [`requirements.md`](./requirements.md) — Requirements
**30–49**, numbered from 30 so they never collide with v1.0's 1–22. Tickets cite them as
`v3 Req 37.2`. v1.0 requirement numbers appear only where a v1.0 behaviour is deliberately kept,
and Concept page citations carry over from v2.0 where a rule is the spreadsheet's.

## Decisions (2026-08-23)

Made when this milestone was scoped. Settled — don't re-open without a new decision here.

### D0 — "No backend" is reversed, deliberately

v2.0's overview records: *"The product concept is unchanged: browser-only, no backend, one
configuration… probably forever."* That is now wrong, and this line is why rather than drift. The
milestone exists because the product grew a requirement the browser cannot hold: **several people
around one table, seeing each other's state**. Everything v2.0 put out of scope on that basis —
multi-user roles in particular — comes back in.

What does *not* come back is the spec's draft/publish versioning and audit trails as such. A
`revision` integer and an append-only Event log are what this milestone needs and all it builds.

### D1 — The backend lives in this repo, on TanStack Start

`@tanstack/react-start` is already a dependency and `vite.config.ts` already runs `tanstackStart()`.
A `src/server/` layer built to a Nitro `node-server`. One repo, one build, one process, one router.
A separate backend service would fork the type definitions and the engine, which is precisely what
D5 exists to prevent.

> **Where API routes actually live, settled by TICKET-SRV-01.** This decision first said "server
> routes under `src/routes/api/`", which D14 then made untenable — a route file in the client's
> routes directory importing a `server/` module breaks the root boundary on day one. They live under
> `src/server/routes/` instead, reached from a configured **server entry** (`src/server/entry.ts`)
> that dispatches `/api/*` before falling through to the SSR handler. Nothing else in D1 changes:
> it is still one process, one router, one build.

**The server hosts the frontend's build, so there is only ever one web server to run.** This is an
operational decision before it is an architectural one. The audience for this app is one person on
a home box or a small VPS hosting a game for their friends; asking them to run a static host *and*
an API, keep both alive, and keep them pointed at each other is a second system to operate for no
feature. `yarn build` produces one artifact and one documented command starts it.

What follows from it:

- The client addresses the API by **relative path** (`/api/rulesets`), and the socket derives its
  URL from `window.location`. There is no `VITE_API_URL`, no configurable base, no environment
  variable naming the backend — the backend is *this* server, and a variable that could point
  elsewhere is a variable someone will eventually point elsewhere.
- Every request is therefore same-origin, and **no CORS layer is needed anywhere in this
  milestone**. Treat one appearing as a signal that something got split in two — the fix is to put
  it back on one origin, not to widen the set of origins allowed to drive D3's session cookie.
- `yarn dev` serves the API from the **same Vite origin** as the app rather than from a second port
  behind a proxy. Same reason: one thing to start, and dev and production differ in build speed
  rather than in shape.

> **One variable does name hosts, and it arrived with TICKET-AUTH-02.** `AUTH_ALLOWED_HOSTS` is a
> comma-separated list of the hostnames *this* deployment answers on, fed to Better Auth's dynamic
> `baseURL`. It is not the thing this decision rules out: it does not name a backend to talk to, it
> states which hosts this server is — the same kind of statement as a certificate's subject. It
> exists because an OAuth redirect URI has to be absolute and has to match what is registered with
> the provider, and an origin derived from an unbounded request `Host` header is one an attacker can
> steer. It is **optional and unset** with no provider configured, which keeps a plain
> email/password deployment exactly as D1 describes it; configure a provider without it and the
> server refuses to start.

**The Vitest config still omits `tanstackStart()`** (see [CLAUDE.md](../../CLAUDE.md) and
[TEST_STATUS.md](../../TEST_STATUS.md)) — that stays true. Server code is tested by calling
`src/server/` functions and route handlers directly, never by booting Nitro.

### D2 — SQLite through Drizzle, migrations through drizzle-kit

New runtime dependencies: **`better-sqlite3`**, **`drizzle-orm`**. New dev dependency:
**`drizzle-kit`**. One database file, path from `DATABASE_URL`, WAL mode, foreign keys on.
Synchronous `better-sqlite3` is the right shape for a single-process app of this size and makes
every repository function trivially testable against an in-memory database.

> **Pinned to `better-sqlite3@^12`, settled by TICKET-DB-01.** v13 ships its prebuilt binaries in
> the tarball, which is better in principle — but Yarn v1 auto-runs `node-gyp rebuild` for any
> package with a `binding.gyp` and no install script, which is v13's exact shape, so a fresh
> `yarn install` fails on any machine without a C++ toolchain. v12 keeps its
> `prebuild-install || node-gyp rebuild` script and installs cleanly. Verified both ways against a
> clean install. Revisit when the repo leaves Yarn v1.

### D3 — Authentication through Better Auth

New runtime dependency: **`better-auth`**. Email/password, the **Google and Discord** social
providers, session cookies, CSRF, and the account-linking rule in v3 Req 31.3 are all
security-sensitive code this milestone should not be writing by hand. It has a Drizzle/SQLite
adapter, so it shares D2's database file and D2's migration story — and both providers are built in,
so the second one costs a configuration block rather than a second integration.

**Two providers, both optional.** Discord is there because this is software for a group who play
together, and that group is usually already a Discord server; signing in as the person your table
knows is worth more than a generic second button. Either, both or neither may be configured, and the
identity rules run through **one** path so the providers cannot drift apart (v3 Req 31.7).

The one thing we do own is **authorization** — who may touch which ruleset, session and character.
That is v3 Req 32, it lives in `src/server/`, and no library decides it.

### D4 — A ruleset is stored as a JSON document, not normalised

A `Configuration` is fourteen interlinked entity kinds with id-resolved formula references, curve
override flags and stat ordering. Normalising it into tables would produce a second schema that has
to be kept in step with `src/shared/types/config.ts` by hand, and a second validator beside
`validateConfigurationShape`. Every query the app actually makes is *"give me the whole ruleset"*.

So: `ruleset.data` is the `Configuration` as JSON text, with `schemaVersion` and `revision` as real
columns because those are the two things the server queries and gates on. Same for a Snapshot and
for a Character's player state. Accounts, memberships, invites and events **are** normalised — they
are the server's own model, and they are what the server joins on.

### D5 — The engine is the shared Kernel, and the server is authoritative

`src/shared/types/` and `src/shared/engine/` are pure — no React, no storage, no network. They
are the **Kernel**, and both sides import them. A rule is written once.

The server re-derives everything it needs and trusts no derived value in a request body. The client
keeps calculating for display, and treats its own answer as a prediction. This is v3 Req 45, and it
is the reason D1 chose one repo.

> **Amended by TICKET-ROLL-09 (2026-09-05).** This paragraph ended *"Dice are rolled on the server"*,
> which was v3 Req 45.2 and is now struck. It was a good rule for a good reason: a client-rolled die
> is a die the table cannot verify, so the one participant nobody has to trust should throw it.
> **What changed is the die, not the argument.** Nobody rolls in the app at all now
> ([v4.1 D2](../v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)):
> the sheet derives *which dice and how many* and a Player picks up real ones, which everybody at the
> table can see land. Verification moved out of the software and into the room.
>
> The rest of D5 is untouched and is the half that mattered: the server still re-derives every number
> and still refuses a derived value in a request body.

See **D14** for the tree this lands in and the boundary that enforces it.

### D6 — Local mode stays; sign-in gates connected play only

**Signing in is required to play at a table with other people, and for nothing else.** The app that
exists today keeps working signed out, unchanged:

| Signed out — **local mode** | Requires an Account |
|---|---|
| Build and edit a ruleset in this browser | Rulesets stored on the server |
| Export it, import one | Game sessions, invitations, membership |
| Create characters against the loaded ruleset, and play them | Live rooms, the DM's controls |

`dnd_builder_config` and `dnd_builder_characters` therefore **stay the source of truth for local
mode** — not a cache, not a staging area, not deprecated. A visitor who never signs in sees the
v2.0 app plus a sign-in button, and nothing about their experience degrades.

**Two homes, one app.** A signed-in Account sees both in the ruleset list: *this browser* and *their
account*. Which one an edit saves to follows from which one is open — a local ruleset persists to
LocalStorage through the existing store path, a server ruleset through RUL-02's. There is no sync
between them and no background copying in either direction.

**Uploading is an explicit, repeatable act** — "put this browser's ruleset on my account", available
whenever an Account is signed in, offered once on first sign-in as a convenience. A backup download
first, an explicit choice, no silent conversion — the discipline TICKET-IO-03 established, applied
here. Uploading **copies**; it does not move, and the local ruleset is untouched afterwards.

Offline *connected* play is still out: an Account with no network sees a disconnected table. What
they can always fall back to is local mode, which needs no server at all.

### D7 — A game session plays against a pinned Snapshot

Creating a Game_Session copies the Ruleset into it. The DM editing their ruleset afterwards does
not change a running game; pulling a new Snapshot is a deliberate act that is refused if it would
invalidate an existing character. Without this, a DM renaming a stat mid-session silently re-prices
every character at the table.

### D8 — WebSockets notify; HTTP mutates

Every state-changing action is an HTTP request. The socket is a **server → client** event feed plus
a subscribe/ack handshake, authenticated by the same cookie on the upgrade request. Two reasons:
every mutation stays testable without a socket, and authorization has exactly one implementation
rather than one per transport. Raw `ws` on the same HTTP listener; new runtime dependency: **`ws`**.

> **Settled by TICKET-LIVE-01, with one thing this decision did not anticipate: *which* listener.**
> `ws` and `@types/ws` are now declared in `package.json` (they had been resolvable transitively all
> along, which would have worked in dev and failed `yarn run arch` — the trap
> `no-undeclared-dependency` exists for). The socket is `noServer: true` plus an `upgrade` listener
> filtered to `/api/live`, so it shares a listener with Vite's own HMR socket without either
> claiming the other's connections. But **`src/server/entry.ts` is handed a `Request` and never sees
> a listener**, so it cannot do the attaching: under `yarn dev` a Vite plugin
> (`scripts/live-socket.mjs`) does it, and in a built artefact **nothing did** — a named obligation
> on TICKET-POL-03, which owned the start command.
> The rest of the decision held exactly: two inbound verbs, `requireMember` per subscribe, and no
> authorization written twice.

> **TICKET-POL-03 discharged that obligation, and *which listener* now has one answer in both
> environments.** `src/server/serve.ts` creates the production listener, serves `dist/client/` from
> it, bridges everything else to `entry.fetch`, and calls `attachLiveSocket(server)` on it — so a
> built artefact has the socket on the same port as the app and the API, proven signed out by a
> browser upgrade that opens and is closed **4401**. `entry.ts` still never sees a listener; it
> exports `start()`, and the runner (`scripts/serve.mjs`, reached by `yarn start`) is three lines.
> The Vite plugin remains the development half, unchanged.

> **TICKET-LIVE-02 put the traffic on it, and the decision needed no amendment to carry it.** The
> feed is one message type in one direction (`SERVER_MESSAGE_TYPE.EVENT`), and the *only* module
> that sends one is `server/events/recordEvent.ts` — which is also the only module that writes to
> the `event` table, so *nothing is broadcast that was not first committed* and *nothing is committed
> without being broadcast* are one property rather than two habits. The client half sends nothing
> new: `openLiveConnection` speaks the same two verbs LIVE-01 defined. What the decision **did**
> earn is a rule about the reverse direction that had not needed saying while the channel was empty:
> an Event carries the **stored values that changed** and never a derived one, so a reader re-derives
> through the Kernel exactly as it does after an HTTP write (v3 Req 45.1), and a client that cannot
> apply an Event asks over HTTP rather than being sent state.

> **TICKET-LIVE-03 needed no amendment either, but it did something this decision had not covered
> and it is written down rather than glossed.** *The socket notifies; HTTP mutates* stands: nothing
> new writes, and `CLIENT_MESSAGE_TYPE` still has exactly two members. What changed is that
> `subscribe` grew a parameter — `afterSeq`, *where I got to* — and that parameter is **a
> client-supplied value that steers a server-side query**, which reads more like a read than like a
> notification. A later reader who wonders why there is a read on the notify channel should find the
> answer here rather than reconstruct it.
>
> **Three** things keep it inside the decision, and the third was added by the ticket's review.
>
> It is **validated**: a non-negative integer or absent, and anything else refuses the *whole frame*
> rather than admitting the client and quietly skipping its catch-up — which would leave a client
> that asked to be resumed with a silent gap, the precise failure the ticket exists to remove. Note
> what a refused frame is observably: **no reply at all**, which is a third outcome beside *you are
> in* and *refused*. That is deliberate — a bad `afterSeq` is a broken client rather than a question
> about membership, and answering it would tell an anonymous prober something the indistinguishable
> refusal is there to withhold.
>
> The query it steers is **scoped to the session `requireMember` has just approved**, never to an id
> the caller chose freely: the only thing the client picks is how far back to look inside its own
> table's log, bounded by a documented replay window.
>
> And it is **bounded in repetition** — at most one catch-up per room per connection
> (`ws/replay.ts`'s `caughtUp`). Validating the value said nothing about how often it may be sent,
> and a replay is not idempotent the way a join is: a ~60-byte frame repeated costs an index read
> plus up to two hundred row reads, parses and sends, synchronously, on the single process serving
> every other table. A reconnect is a new connection and therefore a new allowance, so the bound
> costs a legitimate client nothing.
>
> What comes back is rows out of `event` — the same claim the room was already sent, delivered late —
> projected by the same `liveEventFrame` the broadcast uses, so the two arrivals of one Event cannot
> differ. **Three** server → client message types were added in the same change: `PRESENCE`,
> `RESYNC`, and `ROOM_CLOSED` telling a connection which room it lost. `SubscribedMessage` also grew
> a `seq` — where the log stands — so that a client has somewhere to resume from before it has seen
> anything, which is what makes a reconnect at a *quiet* table ask a real question.

### D9 — Level stays derived; "points to spend" becomes a grant

The User asked for a DM who can edit a player's level and their points to spend. Neither is a
writable field, and making them one would break the rule the whole engine rests on.

- **Level** derives from experience through the `xp_thresholds` curve (TICKET-RES-01). A DM sets
  **experience**; the level follows. A "set level to 7" affordance is allowed as a convenience that
  computes and writes the threshold XP — never as a stored level.
- **Points to spend** derives as `level × const.points_per_level` (TICKET-RES-02). A DM handing out
  extra points is a **grant**: a new piece of stored player state, `Character.grantedStatPoints`,
  making the budget `derived pool + grants`. That is a **third** sanctioned exception to
  "derived values are never stored", alongside `currentResourceValues` and `experience`, and
  [CLAUDE.md](../../CLAUDE.md) is updated to say so when TICKET-DM-01 lands.

`Character.purse` (TICKET-CUR-02) is a fourth, and it is player state for the same reason
`currentResourceValues` is: money is spent at the table, not derived from anything.

> **Settled by TICKET-DM-01, and the convenience needed one rule this decision did not anticipate.**
> "Set level to N" computes the threshold XP off `xp_thresholds` read **forwards** — but a curve is
> User data, and CRV-03's seeded placeholder has a single row, which under `outOfRange: 'extrapolate'`
> answers *level 7 costs 0 XP* with complete confidence. Writing that would leave the character at
> level 1 with the DM told it worked. So the affordance **refuses** rather than guessing: the
> computed total is fed back through `calculateCharacterLevel`, and anything that does not read back
> as the level asked for is reported as an error carrying the curve's own sentence. *A level the
> ruleset cannot price is a level the DM cannot set* — which is the same shape as RES-02's "an
> unpriceable pool is not a licence to spend".

### D10 — Tickets stay small

v2.0's rule carries over: at most **three to-be items** per ticket. Server/UI splits follow the
ROLL-01/ROLL-02 precedent — the server half is its own ticket wherever the UI half is more than a
form.

### D11 — New dependencies, in full

Runtime: `better-sqlite3`, `drizzle-orm`, `better-auth`, `ws`. Dev: `drizzle-kit`, `@types/ws`,
`dependency-cruiser`. That is the complete list this milestone adds; anything beyond it is a new
decision here. Note the shape of it: **four runtime dependencies for a backend, and the only one
that is a matter of taste is the auth library** — the rest are a driver, a query builder and a
WebSocket server. `dependency-cruiser` is development-only and is what makes D14's boundary a
check rather than a promise.
"The app stays browser-only" in [CLAUDE.md](../../CLAUDE.md) is superseded by this line and is
rewritten by TICKET-SRV-01.

### D14 — Three roots: `client/`, `server/`, `shared/`

**The backend is not a folder beside the components.** `src/server/` sitting as a sibling of
`src/components/` and `src/stores/` says the two are the same kind of thing, and a boundary that is
only a naming convention is one a tired afternoon erases. So `src/` gets exactly three top-level
areas, and the frontend is *inside* one of them:

```
src/
  shared/    the Kernel — types/ + engine/. Pure. Imports neither sibling.
  client/    components/ ui/ config/ play/ shared/, routes/, stores/,
             and the browser half of services/ (LocalStorage, download blobs)
  server/    db/, repositories/, auth/, ws/, routes' handlers, env
```

**The rule is symmetric and mechanical**: `client/` and `server/` may each import `shared/` and
nothing of each other; `shared/` imports neither. A test walks the tree and fails on any edge that
breaks it, and the build proves separately that no server-only module reaches the client bundle —
because the consequence of getting that wrong is a leaked secret, not an untidy diagram.

**Three path aliases replace relative imports across roots**: `#shared/*`, `#client/*`, `#server/*`.
This reverses [CLAUDE.md](../../CLAUDE.md)'s "the `#/*` alias exists but is unused — don't
half-adopt it", and the reversal is the point — it is adopted *fully*, in the one change where every
import is being rewritten anyway, so it costs nothing extra. It also makes a violation visible at the
import line rather than only in a test, and lets the boundary be checked by alias rather than by
counting `../`s.

**The move surfaces a real split in `services/`**, and TICKET-DX-07 has to make it: shape validation,
retired-field refusal and the stored↔display formula translation are pure and are needed by the
*server* (RUL-01, RUL-02, IO-04), while LocalStorage, `Blob` and the download helpers are browser-only.
The first group goes to `shared/`, the second stays in `client/`. That split was always there — the
one-root tree just let it hide.

### D13 — Sessions are long-lived and rolling, not an access/refresh pair

The User asked for refresh tokens so that opening the page does not mean signing in again. The
property is right; the mechanism for this stack is a **persistent HTTP-only session cookie with
rolling renewal** — an idle window that a use extends, an absolute ceiling it cannot pass, and a
rotated identifier on each renewal (TICKET-AUTH-04, v3 Req 48).

Why not an access/refresh pair: it would put a long-lived credential somewhere client-side code can
reach, to buy a property the cookie already has. The browser is the thing that needs to remember,
and a cookie is how a browser remembers. Better Auth issues sessions this way, so this is also the
path where the library's own hardening applies rather than being worked around.

**Real refresh tokens do exist here — the Providers' — and we deliberately do not keep them.** They
authorise calls to Google and Discord APIs on the Account's behalf, and this application makes none.
Storing one would be a long-lived credential held for no feature (v3 Req 48.10).

### D12 — No outbound email, at all

The application sends nothing. No SMTP configuration, no provider account, no mail port. A first
draft of this milestone had one; the User threw it out, and the milestone is better for it.

**"Invite by email" survives intact, delivered on-platform** (TICKET-GAM-03). The DM types an
address, and the Account holding it sees a pending invitation in the app. The email address is an
address book, not a transport. This is *better* than mail would have been — it cannot land in spam,
it cannot be forwarded to the wrong person, and it stays revocable after the fact. An address nobody
has registered yet holds the Invite pending until someone does.

One thing genuinely does go, and it is accepted deliberately rather than discovered later:

- **A password-only Account is unrecoverable.** Password reset needs mail, so there is none: forget
  the password and the rulesets go with it. Sign-up says so in words and offers linking a Google or
  Discord identity as the recovery path (v3 Req 30.10) — the price stated to the person paying it,
  at the moment they can still avoid it. That is what makes TICKET-AUTH-02 the milestone's only
  account recovery rather than a convenience.

If outbound email is ever wanted, it arrives as its own ticket with a port and one provider — not
as a dependency smuggled in under something else.

## Not in this milestone (deliberately)

Offline editing and conflict-free merge. Real-time collaborative *ruleset* editing (two Owners in
one ruleset — the `revision` guard refuses the second write rather than merging it). Chat, voice,
maps, tokens, initiative tracking. A public ruleset gallery or marketplace. Per-entity permissions
finer than owner/DM/player. A mobile app. **Anything involving outbound email** — sign-up
verification, password reset, invitation delivery (D12). Horizontal scaling: one process, one
SQLite file, in-memory socket rooms.

## Open — in build order

Server foundation — nothing here is user-visible, and everything after it depends on all of it:

- [x] [TICKET-DX-07](./tickets/TICKET-DX-07-three-root-source-tree.md) — Three roots: `client/`, `server/`, `shared/` (v3 Req 50) — **first, before a line of server code exists**: a pure move of the existing tree, so nothing later has to be moved twice. Numbered 07 but built first, the DX-05-taken-early precedent. Also splits `services/` along the seam that was always there, and installs dependency-cruiser with the root boundary
- [x] [TICKET-SRV-01](./tickets/TICKET-SRV-01-server-layer-and-kernel-boundary.md) — The server layer and the Kernel boundary (v3 Req 45, 47) — fills DX-07's empty `server/` root: the env loader and the request pipeline that every later ticket plugs into
- [x] [TICKET-DB-01](./tickets/TICKET-DB-01-sqlite-drizzle-and-migrations.md) — SQLite, Drizzle and migrations (v3 Req 46) — the database file, the schema for the server's own model, and the migration runner
- [x] [TICKET-DX-08](./tickets/TICKET-DX-08-architecture-rules-as-checks.md) — The project's architecture rules, as dependency-cruiser rules (v3 Req 51) — **after DB-01**, because two of the rules are about a database layer that has to exist first. Encodes what CLAUDE.md has stated as prose since v1.0: store-owned persistence, repository-owned queries, a framework-free Kernel, UI primitives as leaves
- [x] [TICKET-DX-06](./tickets/TICKET-DX-06-server-test-harness.md) — Server test harness (v3 Req 45.3) — in-memory database per test, a request helper, and seeded fixtures; **before AUTH-01** so every server ticket after it is testable the same way

Accounts:

- [x] [TICKET-AUTH-01](./tickets/TICKET-AUTH-01-email-password-accounts.md) — Email/password accounts and Auth_Sessions (v3 Req 30) — Better Auth on D2's database
- [x] [TICKET-AUTH-02](./tickets/TICKET-AUTH-02-social-sign-in.md) — Social sign-in: Google **and Discord**, with identity linking (v3 Req 31) — needs AUTH-01's account table; each provider independently optional, and one shared rule path so the two cannot diverge. Under D12 this is the milestone's only account recovery, not a convenience
- [x] [TICKET-AUTH-03](./tickets/TICKET-AUTH-03-authorization-and-protected-routes.md) — Authorization primitives and protected routes (v3 Req 32) — **the ticket the rest of the milestone leans on**: `requireAccount`, the ownership guards, and the indistinguishable 404
- [x] [TICKET-AUTH-04](./tickets/TICKET-AUTH-04-persistent-sessions.md) — Persistent sessions with rolling renewal (v3 Req 48) — D13: closing the browser no longer signs you out. Last in this group because the expiry-mid-session surface reuses AUTH-03's return-to-destination redirect

Rulesets on the server:

- [x] [TICKET-RUL-01](./tickets/TICKET-RUL-01-ruleset-records.md) — Ruleset records: list, create, rename, delete (v3 Req 33) — the first owned resource, and the template for every guard after it
- [x] [TICKET-RUL-02](./tickets/TICKET-RUL-02-server-backed-ruleset-editing.md) — Server-backed ruleset editing (v3 Req 33.5–33.8) — the `revision` guard and the save pipeline; `useConfigStore` stops owning the truth
- [x] [TICKET-RUL-03](./tickets/TICKET-RUL-03-copy-a-ruleset.md) — Copy a ruleset (v3 Req 34) — small, and it proves the document round-trips without shared references
- [x] [TICKET-IO-04](./tickets/TICKET-IO-04-import-creates-a-ruleset.md) — Import creates a ruleset; upload this browser's to your account (v3 Req 35, 36) — reuses `importExport.ts` wholesale on both paths; D6's bridge between the two homes lands here, as a copy rather than a move

Game sessions:

- [x] [TICKET-GAM-01](./tickets/TICKET-GAM-01-game-sessions-and-snapshots.md) — Game sessions and pinned Snapshots (v3 Req 37) — D7; the second owned resource and the room every later ticket scopes to
- [x] [TICKET-GAM-02](./tickets/TICKET-GAM-02-join-by-invite-code.md) — Join by invite code (v3 Req 38.1, 38.2, 38.4, 38.7) — the path a table actually uses; brought a minimal `/sessions` surface with it, and the roster stays GAM-04's
- [x] [TICKET-GAM-03](./tickets/TICKET-GAM-03-invite-by-email.md) — Invite by email, delivered on-platform (v3 Req 38.3, 38.5–38.7) — D12: no mail is sent; the Account holding that address sees a pending invitation in the app, and one for an unregistered address waits for it
- [x] [TICKET-GAM-04](./tickets/TICKET-GAM-04-membership-roles-and-lobby.md) — Membership, roles and the session lobby (v3 Req 39) — remove, leave, transfer DM; the first surface that shows other people. **Remove and leave are one route** with two actors, so the retention rule has one home; `requireCharacterWriter` had to be *reordered* to ask about the character owner's membership before the caller's, or a removed player would have kept writing their own sheet. The one-DM rule is a database constraint, asserted by inserting past every route. Its browser criterion stays open on the half that needs a second person at the keyboard

Characters and play:

- [x] [TICKET-CHAR-04](./tickets/TICKET-CHAR-04-characters-per-session.md) — Characters are created per session (v3 Req 40) — the creation wizard runs against the Snapshot and posts to the server. Added **Req 40.7 and 40.8**: IO-04's uploaded characters had no requirement describing them and no surface listing them, and this is the ticket that owns closing that. A session character's **sheet** is deliberately not here — nothing can write to one until PLY-01
- [x] [TICKET-PLY-01](./tickets/TICKET-PLY-01-player-actions-through-the-server.md) — Player actions go through the server (v3 Req 41) — spend, resources, inventory; the Kernel checks run server-side. Landed **eleven** named intents rather than the to-be's seven: the sheet has four more controls, and shipping a surface whose skill-points and pack silently lost what they changed would have been worse than one more route each. The rules **moved** to `shared/services/playerActions.ts` rather than being copied, which is what makes "one rule, two callers" checkable
- [x] [TICKET-ROLL-07](./tickets/TICKET-ROLL-07-server-resolved-rolls.md) — Server-resolved rolls and the session roll log (v3 Req 41.6, 45.2) — the RNG moves; `useUIStore`'s history becomes a projection of Events. The roll's path names the **character** rather than the session, so a request cannot disagree with itself about which table it is at; the log stays session-scoped. `routes/rolls/` is its own folder because a roll's rule is the dice engine, which `routes/play/`'s scan forbids reaching
- [x] [TICKET-CUR-02](./tickets/TICKET-CUR-02-character-purse.md) — A character carries a purse (v3 Req 43) — a persisted-shape change with a `docs/imports/` fragment; **before DM-02**, which edits it. It turned out to be a **replacement**: an untickted per-tier `wallet` had landed in an unrelated commit and contradicted D9, and the User chose `purse` — one amount in the base tier — with a conversion that keeps the money. **No `schemaVersion` bump**, against this line's own expectation: a bump would refuse every stored roster and destroy the data the conversion exists to keep, so the two are mutually exclusive. Reasoned on the ticket
- [x] [TICKET-DM-01](./tickets/TICKET-DM-01-dm-controls-progression.md) — DM controls: experience, grants, resources (v3 Req 42.1–42.4) — D9; `grantedStatPoints` is the third sanctioned stored value. Landed **six** routes rather than the to-be's five: v3 Req 42.7 asks that a Player *read the Events that changed their own sheet*, and there was no surface for that without `GET /api/characters/:id/adjustments`. *"Set level to N"* refuses rather than guessing — the answer is fed back through `calculateCharacterLevel`, because a single-row placeholder curve will happily extrapolate a confident **0 XP** for level 7. The DM's view of a player's sheet is **not** read-only yet, and that gap is stated on the ticket: hiding the Player's own controls is placement, which is DM-03's
- [x] [TICKET-DM-02](./tickets/TICKET-DM-02-dm-controls-inventory-and-purse.md) — DM controls: inventory and purse (v3 Req 42.5–42.7) — needs CUR-02. Landed **six** routes rather than the to-be's four: the purse needs a total *and* a delta, and the pack needs all four of `PLAYER_ACTION`'s inventory intents because `discardBuild` refuses a **worn** build, so without an unequip a DM could do nothing about the sword in somebody's hand. **`shared/` gained nothing** — every one of the six calls a `playerActions.ts` function that already existed, which is *no DM bypass of the ruleset's own rules* enforced by there being no second implementation rather than by a rule saying there must not be. The purse and the pack are reached through the **Player's own cards**, with `usePurseControls` and `useInventoryActs` picking the actor, rather than through a second builder redrawn onto the DM panel; a Player at a table now reads their purse and cannot edit it, because a payment they cannot see is still a note. `fallow` forced two restructurings that stand on their own — `describeAdjustment` is a `Record` lookup and the DM's hooks split into *what a character is* and *what they have*
- [x] [TICKET-DM-03](./tickets/TICKET-DM-03-quick-actions-and-sheet-sidebar.md) — Quick actions derived from the ruleset, and the sheet sidebar (v3 Req 49.1–49.7, 49.10) — mechanism before placement, the ROLL-01/ROLL-02 split. **The action set comes from the Snapshot's `isResource` stats**, so a ruleset naming its pools *Vigor* and *Focus* gets *Damage Vigor* and *Restore Focus* with no code change; every action is a shortcut to a DM-01/DM-02 route. ~~and adds no server surface~~ **It added exactly one** (corrected 2026-09-01): `POST /api/characters/:id/dm-adjust-resource`, because Req 49.4 requires a resource change to apply as a **delta** and the DM had only `dm-set-resource`'s absolute setter — the Player's own `adjust-resource` is behind `requireCharacterPlayer`, which is the writer guard **minus the DM**, so it 404s for them. **The principle the line was protecting survives**: the route runs `playerActions.ts`'s `adjustResourceValue` unchanged, the identical function the Player's own route runs, so there is no second rule to drift — which is `dm-adjust-purse` beside `dm-set-purse` one collection over. **Req 49.3 is amended in the same change** to say *no route whose **rule** is reachable only by a Quick_Action*, since what it forbids is a private mechanism rather than a second caller
- [x] [TICKET-DM-05](./tickets/TICKET-DM-05-the-dms-view-of-a-sheet-is-read-only.md) — The DM's view of a player's sheet is read-only (v3 Req 42.7, 49.10) — **the gap DM-01 deferred and DM-02 half-closed**: the pack and the purse now answer *which actor is asking*, and the stat spends, the skill spends, the pool editors, the focus picker and the **roll buttons** do not — `rollDice.ts` is `requireCharacterPlayer` too, so a DM rolling for a player is refused. Five sections' worth of optional-handler work on the shape `usePurseControls` set, split out of DM-03 rather than made a ninth criterion of it. Placement work that owes nothing to the socket, hence here rather than after LIVE-03. **No server change at all** — every one of the six routes already refused correctly, and none was relaxed. The one shape decision: `usePlayerControls` answers with **absent fields** where the four hooks before it answer `null`, because it feeds *five* surfaces rather than one — which is what let `CharacterSheet.tsx` change in **comments only** and keep DM-03's first-ever recorded fall. `fallow` charged one complexity finding for the ticket and it was **split rather than suppressed**: `useSpellbook` shed `bindActs`, `choosePool` and `searchUnlearned`, and each stands on its own. Two gaps are recorded rather than closed: a DM's **roll history reads empty** (the log is narrowed to the reader's own Account), which is DM-04's and LIVE-02's, and criterion 8's **live half stays open** — the User declined interactive browser checks for the rest of the milestone on 2026-09-01

Live:

- [x] [TICKET-LIVE-01](./tickets/TICKET-LIVE-01-websocket-transport-and-rooms.md) — WebSocket transport and authenticated rooms (v3 Req 44.1–44.3) — D8; cookie auth on upgrade, room per session. **The pipe, and deliberately none of the traffic.** Authorization is the existing rule applied to a new entry point rather than a second scheme: *who is this* is settled **once, on the upgrade**, by the same `accountFromRequest` every HTTP request uses, and *may they* is `requireMember` per subscribe — with **no `findSessionMember` call anywhere under `ws/`**. `guards.ts`'s `Asking` interface, written for this caller back in AUTH-03, needed no change. Req 32.5 holds on the socket too: *no such session* and *not a Member* produce the same payload, asserted **equal to each other** rather than each against a literal. `routeGuards.test.ts` gained a second corpus — not a second detector — keyed on `CLIENT_MESSAGE_TYPE.` and scoped to the message-decoding module, since the room registry is handed session ids rather than reading them. `rooms.ts` imports `ws` **not at all**, which is what makes the interface load-bearing and the room tests deterministic; the socket itself is proven end to end against a bare `node:http` listener with real Better Auth cookies, which is how a socket is tested with `tanstackStart()` omitted from the Vitest config. `fallow` charged three unused types and all three were **fixed rather than suppressed** — two deleted, and `SocketCloseCode` put to work as `LiveConnection.close`'s parameter type. Two things are recorded rather than closed: **the production attachment is POL-03's**, which gained a line naming `attachLiveSocket` (until then the socket is in development and the tests and nowhere else), and criterion 8's **live half stays open** — the User declined interactive browser checks for the rest of the milestone on 2026-09-01
- [x] [TICKET-LIVE-02](./tickets/TICKET-LIVE-02-event-fan-out-and-reconciliation.md) — Event fan-out and client reconciliation (v3 Req 44.4, 44.5, 44.7) — every Event written since PLY-01 finally goes somewhere. **The write and the broadcast are one path**, and that is provable rather than asserted: `recordEvent` **injects** the appender into the two repositories that compose an Event with another write, so `appendEvent(` and `appendEventWithin(` have exactly **one call site** in `src/server/` and `events/eventFanOut.test.ts` walks the tree to say so — an equality, not an allow-list. It cannot own the transaction (`queries-belong-to-repositories` keeps `server/events/` away from Drizzle), which turned out to be the right shape: the repository writes and returns both rows, the publish happens after commit, and a write that wrote nothing publishes nothing. A failed fan-out never fails a committed write. On the client, **what may be applied is drawn from CLAUDE.md's five sanctioned stored fields** rather than from a list somebody maintains — an Event is applicable exactly when its `after` is player state — with an exhaustive `Record<SheetAction, …>` making a future action a compile error instead of a silent non-apply; `cast-spell` is the case that proves the table must be explicit, since its values are a pool's and its `target` is a spell's. An applied patch also carries the Event's `at` into `updatedAt`, which reproduces the server's own string **because `applyPlayerAction` reads the clock once** — an invariant `play.test.ts` now asserts at both writers rather than leaving inferred. Anything structural falls back to **one** coalesced re-read, and that re-read is `useOpenTableCharacter`'s own pair of calls rather than a second spelling of them. `fallow` charged three findings across the build and the review round and all were **fixed rather than suppressed**: a dead `setLiveConnection` deleted, `useRoller` — at exactly 15 cognitive before this ticket — split into `useTableRollLog`, which is where the log's three sources, its `seq` ordering and its deduplication by Event id now live, and `logRoomFor` hoisted out when one more conjunct took the hook over again. **The review round found eleven things and the three worth remembering are each a class rather than a slip**: the feature was built against the very outcome its own note rejected (a DM's roll log filled live, right-looking and missing everything before socket-open — now `logRoomFor`, with a mutation-verified test), the one-writer guard was name-based and blind to a third append added inside the repository itself (now a scan for `.insert(event)` plus an assertion on what that module exports), and the `updatedAt` invariant test **passed by coincidence** against a real clock that returns the same millisecond twice (now driven, so one reading passes and two differ by a second). Three things are recorded rather than closed: **GAM-04's membership Events are DM-04's** (that ticket replaces the lobby outright, so a member-list applier built here is built twice), the **DM's roll history still reads empty** for the reason DM-05 recorded — narrowing it by character needs a second `json_extract` or a `character_id` column, which is a schema decision — and criterion 3's **live half stays open**, the User having declined interactive browser checks for the rest of the milestone on 2026-09-01
- [x] [TICKET-LIVE-03](./tickets/TICKET-LIVE-03-presence-reconnect-and-replay.md) — Presence, reconnect and replay (v3 Req 44.6, 44.8, 44.9) — the ticket that makes a flaky connection survivable rather than confusing. **Gaplessness is a consequence of the whole subscribe being one synchronous turn**, not of a lock: `requireMember`, `rooms.join`, `latestEventSeq` and `eventsSince` all run with nothing awaited between them, and every broadcast originates in a later turn — so a resuming client cannot be admitted-then-missed or replayed-then-sent-again. The property would die silently the day one of those four became `async`, which is why the test asserts the *shape* (the join and the replay have both happened by the time `handleClientMessage` returns) and why `ws/replay.ts` says so where somebody adding an `await` would read it. **Resuming is a parameter on `subscribe`, not a third verb** — `CLIENT_MESSAGE_TYPE` still has two members — and D8 gained a note admitting plainly that `afterSeq` is a client-supplied value steering a server-side query, then saying what keeps it safe: validated as a non-negative integer or absent (an unusable one refuses the **whole frame** and is answered with nothing at all, because admitting a client and silently skipping its catch-up is the gap this ticket exists to remove), scoped to the session the guard just approved, and **bounded to one catch-up per room per connection** — a replay is not idempotent the way a join is, and validating the value said nothing about how often it may be sent. **The acknowledgement carries where the log stands**, which is what the review found missing: keyed on *the last `seq` it had seen*, a client at a **quiet** table had no resume point, so its reconnect asked for nothing, was told nothing, and a change made while it was away was neither replayed nor refetched — the synchronous-turn property guarantees no gap *between* the join and the query and says nothing about a subscribe that asks for no query. **The client's frame queue was deleted rather than taught to survive a close**: the rooms map is already the record of what a connection wants, so every open reconciles — one subscribe per held room, each carrying its own resume point — and a room let go while offline needs no unsubscribe frame at all. **Presence is announced by the thing that changes it**, `rooms.ts` itself, on a change of **Account** rather than of connection: a second tab adds nobody and closing it announces no departure, which is the difference between presence and counting sockets. It is not persisted and legitimately ends with the process. **GAM-04's *unknown* was kept rather than retired** — the lobby now says *Connected* and *Away* when there is a live feed to say it from and goes straight back to *unknown* when there is not, because *Away* is a claim about another person that a dead socket cannot support; the judgement is `live/presenceState.ts`, a module TICKET-DM-04 inherits rather than markup it would have to copy. **The eviction message LIVE-02 declined to invent was built**, closing the one case where the server *knows* a surface is stale and said nothing. LIVE-02's own prose claim that *nothing else may send a frame* was **replaced by a narrower one that is checked**: an `event` frame is composed in exactly one module, asserted by `eventFanOut.test.ts` and verified by mutation in both directions. `fallow` charged two complexity findings and both were **split rather than suppressed** (`decodeSubscribe` out of `decodeFrame`, `MemberList` out of `SessionLobby`), leaving `useCharacterSheet` at 17/21 as the milestone's one genuinely-owed refactor. Three things are recorded rather than closed: **the two-browser presence observation** was not made live, **criterion 7's live half stays open** — the User declined interactive browser checks for the rest of the milestone on 2026-09-01 — and the `conventions-reviewer` is the caller's to run

The DM's cockpit, then closing:

- [x] [TICKET-DM-04](./tickets/TICKET-DM-04-session-roster-with-quick-actions.md) — The session roster with quick actions (v3 Req 49.7–49.10) — **the last feature ticket, and deliberately after LIVE-03**: a roster is the surface that most obviously has to be live, and a DM reads it and acts without checking, so building it before the event feed and presence existed would mean building it twice. **It replaced two surfaces rather than one**: GAM-04's lobby *and* CHAR-04's `SessionCharacters`, because a roster with one row per Character **is** the character list and criterion 8 asks for exactly one member list — leaving the second would be the two-lists-that-disagree failure one aggregate over. That claim is enforced rather than written down: `oneMemberList.test.ts` walks the whole client tree and fails on any module outside `roster/` naming the listing types, **verified by mutation**. **One definition across both placements** is the ticket's centre and it needed an extraction to become checkable: the *source* derivation left `useCharacterSheet` for `characterQuickActions.ts`, so the sheet and the roster now pass through one function and the test compares the two **real surfaces' output** rather than one function called twice — and the hook *shrank* by two module functions while under a do-not-grow order. **Four things earlier tickets deferred here were settled**, two of them by declining: membership Events moved to TICKET-LIVE-04 on an argument nobody had made — `applyEventToCharacter` answers `stale` for a type it cannot apply, so shipping them without deciding that would refetch every open sheet on every join — and the **DM's empty roll history defers to the roster** rather than widening the sheet's panel, which needed neither the second `json_extract` nor the `character_id` column the fan-out ticket had flagged, because `listRolls` already answers the table's whole log unnarrowed. The roster reads it that way and is therefore complete from the first roll rather than from socket-open, which is the failure LIVE-02 refused to ship; `logRoomFor`'s DM branch and its mutation-verified test are untouched. Presence and staleness are LIVE-03's four `components/live/` modules **imported**, and the live feed is the sheet's own `applyEventToCharacter` applied to a list rather than a second applier. `fallow` charged one complexity finding and it was **split rather than suppressed** (`useCoalescedReads` out of `useRosterFeed`, 17 cognitive against a 15 limit). Two things are recorded rather than closed: criterion 9's **live half stays open** — the User declined interactive browser checks for the rest of the milestone on 2026-09-01 — and the `conventions-reviewer` is the caller's to run
- [x] [TICKET-LIVE-04](./tickets/TICKET-LIVE-04-membership-events-and-the-member-list-applier.md) — Membership Events and the member-list applier (v3 Req 44.3, 44.4, 44.7; 39.3–39.5) — the scope two tickets each measured and correctly declined, built here: GAM-04's four membership writes reached no Event, so every other Member's roster was stale about who is at the table until they reloaded. **The hazard DM-04 named is the ticket's centre and it was closed first**: `applyEventToCharacter` answered `stale` for any type it could not apply, so shipping four Event types without deciding that would have refetched every open sheet and every open roster on every join and leave — nothing failing, the table just getting slower. It is now a **second exhaustive table**, `Record<SessionEvent, …>` beside the `Record<SheetAction, …>`, so a fifth thing that can happen to a table is a compile error asked of its author; all four membership values are `elsewhere` **including the join**, and only the Snapshot refresh is still `stale`. **Four Event types over four routes, and not one each** — seating has two paths writing the same `member_joined`, and `removeMember` writes `member_removed` or `member_left` depending on who gave the seat up, because *the DM removed Bob* and *Bob left* are one write and two stories and the log is read by a person months later. **What a membership Event does to a member list is a second pure applier** (`roster/membershipEvents.ts`), not an arm of the first: the two answer about different things, and folding them together would give one module two exhaustiveness obligations and no way to check either. Three of the four are patched in place with **no request at all**; **the join asks**, because criterion 6 forbids the name in the payload (a name in an append-only log is a copy a rename makes wrong) and a member list is a list of names — so it re-reads the **member list alone**, never the characters and never the Snapshot, and that exemption is pinned by a test rather than described. The departed group needed no code: `rosterView` already derives it from *owns a character here and holds no seat here*, so dropping the row moves the sheets. **`eventFanOut.test.ts`'s count was re-derived rather than bumped** — `sheetActions + NON_SHEET_WRITERS.length` over a list naming every non-sheet writer, because `+ 2` becoming `+ 6` is a diff no reviewer can check — and the append is still one call site, with the three membership writes taking an injected appender as `refreshSessionSnapshot` does. **`routeGuards.test.ts` caught a real one mid-build**: an Event literal in `redeemInvite` spelled `sessionId`, and that route is the one in the milestone that legitimately calls no resource guard, so the literal moved to `sessionPayloads.joinedTheTable(session, …)` rather than the route being exempted — a structural check outranks the third-caller rule when the two disagree. No migration: `SESSION_EVENT.SNAPSHOT_REFRESHED` was the precedent, and this is JSON in a column that already held one. `fallow` charged **nothing** — pass, zero introduced findings, no complexity finding on any touched file and no accelerating hotspot. Two things are recorded rather than closed: criterion 11's **live half stays open** — the User declined interactive browser checks for the rest of the milestone on 2026-09-01 — and the `conventions-reviewer` is the caller's to run
- [x] [TICKET-POL-03](./tickets/TICKET-POL-03-deployment-shape.md) — Deployment shape: build, environment, data directory, backup (v3 Req 47) — **last**: the milestone is not done until someone other than the author can run it. **One process serves the client bundle, the API and the socket** (D1) — the operator runs one web server, not a static host beside an API
- [x] Final checkpoint — full suite green, mirroring v1.0's §18 and v2.0's final line: `npx vitest run` 0 failing / 0 skipped, `npx tsc --noEmit` at the documented baseline, `yarn run check` clean, `fallow audit --base HEAD` with zero introduced findings, and a live browser check of **both** loops — (a) signed out: build a ruleset, export it, create a character on it, spend points and roll, with no account anywhere; and (b) signed in: build a ruleset, start a session, invite a second account by email and have it appear in that account's invitations, create a character, spend points, roll, watch the DM's adjustment reach the other browser without a refresh, and **take damage off that character from the DM's roster and see it land in the player's browser** (Req 49) — then close both browsers, reopen them, and still be signed in (Req 48) — **run 2026-09-02, and
  ticked on what was proven rather than on what was attempted.** The mechanical half is complete and
  unqualified: `npx vitest run` **4348 passing across 263 files, 0 failing, 0 skipped**;
  `npx tsc --noEmit` at exactly the documented 2-error baseline; `yarn run check` clean (844 files
  formatted, 870 modules and 4,528 dependencies cruised, no violations); `fallow` **pass with zero
  introduced findings** on both closing tickets, `maintainability 90.9`, dead files 0.0%, and only
  the two inherited findings TEST_STATUS.md already names. **`fallow audit --base HEAD` is recorded
  here as the vacuous check it is** — on a committed tree it audits an empty diff and passes
  trivially, so the line means nothing on its own and the substantive runs are the per-ticket
  `--base main` audits plus `dead-code` and `health --hotspots`; a later milestone should write the
  check it meant. **Loop (a) was run live against the production build**, not the dev server:
  `yarn build` then `yarn start`, one process on one port, signed out with no account anywhere — a
  ruleset created in this browser, a `Strength` stat added, a `Melee` roll rewired to `STR * 3` and
  accepted by the formula engine, the dashboard reporting *this ruleset is valid*, an export, a
  character created through all five wizard steps, 3 points spent and the derived stat and roll
  input following (`STR 1`, `Melee input 3`, `0D20 + 0D12 + 0D6 + 3`), two rolls landing in the
  history, a spend and an unspend on the sheet moving `3/3` to `2/3` and back, and all of it still
  there after a full page reload — which is D6's promise that nothing about the signed-out path
  degrades, observed rather than asserted. Every request in the network log landed on that one
  server: the page, both hashed assets, and `/api/auth/get-session`. **Loop (b) is the one thing
  this checkpoint does not close**: the User declined the two-account signed-in loop on 2026-09-02,
  as they had for the five tickets before it, and it needs two people at two keyboards — the agent
  can create neither Account nor type either password. What stands in for it is per-ticket evidence
  rather than a substitute claim: the fan-out, the appliers, presence, replay, the roster and the DM's
  controls each have their own tests, and the socket is proven attached **in the production build**
  by a `ws://…/api/live` upgrade that completed the handshake and closed **4401**, a frame only
  `refuse()` produces. Two further things are recorded rather than glossed: the **export file itself
  could not be observed**, because the preview browser does not surface a page-initiated download —
  the click raised no error and the round-trip has test coverage, but *a JSON file appeared on disk*
  is not a claim this run can make; and one `GET /api/auth/get-session` failed
  `ERR_CONNECTION_REFUSED` in the server's first seconds and never recurred across the eleven
  requests that followed, so it is logged as an unexplained transient rather than filed as a defect
  or swept

## Definition of Done (applies to every ticket)

Per [../../CLAUDE.md](../../CLAUDE.md): `npx vitest run` green — 0 failures, 0 skips —
`npx tsc --noEmit` with no errors beyond the documented baseline in
[TEST_STATUS.md](../../TEST_STATUS.md), `yarn run check` clean (the pre-commit hook enforces it),
verification via the `verifier` subagent plus the `fallow` and `coding-conventions` skills, and a
live browser check for anything UI-visible (ask the User first; if declined, the criterion stays
open with a note). A ticket that adds or reshapes a persisted entity also lands that feature's
fragment in [`docs/imports/`](../imports/README.md) and reruns `yarn run sheet:import`.

Four rules this milestone adds, on top of those:

1. **The Kernel stays pure**, and after DX-07 that is a check rather than a claim: `shared/` imports
   neither sibling, and `client/` and `server/` never reach each other. A rule that both sides need
   lives in `shared/`. A ticket does not get to add a dependency-cruiser exception to land.
2. **Authorization is proven, not asserted.** Every ticket adding a server route adds a test that
   the route refuses a non-owner, a non-member and an anonymous caller. A route without those three
   tests is not done. This one is a *test*, not a rule — dependency-cruiser sees imports, and a
   handler that imports a guard without calling it satisfies every import rule there is.
3. **No derived value crosses the wire as input.** A request body carrying a stat value, a level, a
   point budget or a roll result is rejected, and there is a test saying so.
4. **A schema migration is forward-only and tested.** Each migration ships with a test that applies
   it to the previous schema and asserts the resulting shape.
5. **Local mode never regresses.** A ticket touching a shared surface proves the signed-out path
   still works, and the cheapest proof is that the existing `configStore`, `characterStore` and
   component tests pass **unchanged**. A ticket that has to edit them to make local mode fit has
   probably put the branch in the wrong place (D6).
