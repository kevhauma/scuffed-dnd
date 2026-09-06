# Scuffed DnD — v4.1 Feedback (Overview)

The fifth milestone, and the first one that comes from **playing the thing rather than reading the
sheet**. v4.0 closed both its passes on 2026-09-01 — every shape built, every number sourced — and
the User then sat down with the finished app and wrote twelve lines of feedback. This version is
those twelve lines, one ticket each — **plus two more** the User added the same day extending the
navigation line, which is why the count below is fourteen.

Nothing here is parity work. There is no workbook to re-read and no formula to reverse-engineer:
every line is about the app **as an interface** — what it is called, how you move through it, how a
list of forty-eight rows is supposed to be found in, and two mechanics that turned out to sit in the
wrong place once somebody used them (a spell's cost, and rolling dice at a table where real dice are
on the table).

**Spec source for this version:** the User's feedback of 2026-09-02, reproduced in each ticket's
*Current situation* against the code it names. Where a line overturns something v4.0 settled, the
decision below says so explicitly rather than the ticket quietly disagreeing with its predecessor.

## Decisions (2026-09-02)

Made when this milestone was scoped. Settled — don't re-open without a new decision here.

### D1 — The app is called **Scuffed DnD**

*Custom DnD Builder* was the working title and it never was the name. TICKET-POL-04 renames every
surface once — the sign in the beam, the landing plaque, `package.json`, the README, ONBOARDING,
CLAUDE.md, the four subagent definitions and the four skill files — and **every ticket after it
writes the new name**. This is why the rename is first in the build order rather than last: twelve
tickets adding new strings under the old name would be twelve small renames afterwards.

The **repository directory is already `scuffed-dnd`** and so is the git remote; it is only the
app's own prose that lagged.

### D2 — Dice are physical, and the roll-resolution stack leaves the app (User)

*"Don't have the ability to roll in game, that's a physical action."* The sheet stops resolving
rolls: it shows **which dice, and how many**, and the Player picks them up. TICKET-ROLL-09 retires
the whole resolution path with it — `POST /api/rolls`, the roll Event kind and its history panel,
the client roller, and the dice simulator underneath them.

**This overturns three things and it is worth naming all three**, because each was built
deliberately:

- **v1 Requirement 15** (*Combat Skill Rolling*) — 15.1, 15.2, 15.4 and 15.5 describe an interface
  this decision deletes. It joins Requirement 9 as **retired**, and ROLL-09 marks it so in
  [requirements.md](../v1.0_foundation/requirements.md) rather than leaving criteria standing that
  the app deliberately fails.
- **v3 Requirement 45.2** and [TICKET-ROLL-07](../v3.0_backend/tickets/TICKET-ROLL-07-server-resolved-rolls.md)
  — *dice are rolled on the server* was CLAUDE.md's own line, and the reason was that a client-rolled
  die is a die the table cannot trust. That reason evaporates when the die is made of plastic.
  **Corrected while building (2026-09-05):** this bullet said *"v3 Requirement 41's roll clause"*.
  Req 41 has seven criteria and not one names a roll — its only roll reference is in its **user
  story**, as Req 44's is. The normative clause is **45.2** (*the Server SHALL resolve dice rolls
  server-side, and SHALL treat a client-submitted roll result as invalid input*), which is struck;
  the two user stories are amended, and every numbered criterion in 41, 44 and 45 other than 45.2
  stands. 45.2's *other* half survives in 45.1, which still refuses a derived value in a request body.
- **What survives, and this is the point of the ticket**: the ruleset's roll definitions, the dice
  ladder engine, and `rollCalculator`'s derivation of a pool from a character. `Melee 1D20 + 1D12 +
  1D6 + 1` is still derived and still re-derives when a stat moves — [TICKET-ROLL-06](../v2.0_sheet_core/tickets/TICKET-ROLL-06-sheet-rolls-and-combat-skill-removal.md)'s
  whole achievement — the sheet simply stops offering to throw it.

**Two things the decision did not anticipate, recorded when ROLL-09 landed:**

- **The roster's roll log went too.** TICKET-DM-04's *"Rolls at this table"* card read the same
  deleted route, and this decision never named it. Left standing it would have been a card
  permanently reading *"No rolls at this table yet"* — the exact kind of honest-looking lie the
  decision exists to remove — so `useSessionRollLog`, `RosterRollLog` and their wiring went with the
  resolver.
- **Deleting the whole path would have cost something, and one branch was kept.**
  `client/services/liveEvents.ts` answered *nothing to do* for a `roll` Event; deleting that branch
  outright would have dropped a **stored** roll through to `stale`, and TICKET-LIVE-03 replays missed
  Events on reconnect — so any database that ever held roll history would have spent one coalesced
  re-read per replayed historical roll, on every reconnect, forever. It survives as a named
  `RETIRED_EVENT_TYPES = ['roll']`. Worth stating as a *decision* because nothing would have caught
  it: `ROLL_EVENT` was never a row in the exhaustive `Record<SheetAction, …>`, it was a hand-written
  branch beside it, so removing it was a compile error nowhere. Stored rows need no migration —
  `event.type` is free `TEXT` (v3 D4), so old rows stay readable and become inert.

### D3 — A spell carries its own costs (User)

*"Spells: 'resources' should be assigned to the spell, not selected on cast."* A spell gains a list
of `{resourceStatId, amount}` pairs, and casting spends **all of them**. This **overturns the
2026-08-31 ruling** recorded in [v4.0's rulings table](../v4.0_sheet_parity/overview.md#rulings-user-2026-08-29)
— *"The Player names it at cast time"* — which was taken because the sheet named no pool and no
stat was spelled *Mana*. The answer to that was a ruleset field all along; the sheet simply has not
got one, so the seeded compendium fills it with the ruleset's Mana pool and the anomalies stay
anomalies (v4.0 D1: the sheet wins).

Several costs per spell rather than one, by the User's own choice, even though nothing in the
workbook needs the second row yet.

### D4 — Configuration pages converge on one shape

Five of the twelve lines are the same complaint in five places: a configuration page is a wall of
cards you cannot search, whose actions are two buttons per card, and whose repeated rows (material
levels, inlay tiers, item templates, creature words) are lists pretending not to be tables. The
target shape, built once and adopted everywhere:

| Piece | Ticket |
|---|---|
| A search box on every configuration page | TICKET-POL-05 |
| Row and card actions behind a **⋮** menu | TICKET-UI-02 |
| Repeated rows as a **table**, one column per fact | TICKET-MAT-04 · TICKET-ITEM-03 · TICKET-RACE-05 |
| Every dropdown searchable | TICKET-UI-03 |

The two base components this needs (**Menu**, **Combobox**) are minted in `components/ui/` under
Requirement 21's rules — intrinsic styling only, no layout — and the panels compose them. A table is
**not** a base component: it is feature layout, and each panel owns its own columns.

### D5 — Navigation is nested, and the landing page is bare (User)

A section that cannot work without a ruleset is not reachable without one. Today every config tab is
in the rail whether or not `useConfigStore` holds anything, so *Skills* is one click away from a
cold start and shows the no-configuration notice when you get there. TICKET-NAV-03 makes the rail
follow what is actually open, drops *New Character* out of it (it is an action on the Characters
page, not a destination), and hides the whole beam on `/` — the landing page is the one screen with
no work on it and it should not carry the frame for work.

**[D8](#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user) is the rest of this
line**, added by the User the same day: the account badge becomes an avatar with a menu, and play
mode's rail settles at Characters and Games. It is a separate ticket only because NAV-03 is already
at the three-item limit.

### D6 — The clean break continues: one version bump, no conversions

Two document shapes move in this milestone — `Spell.manaCost` becomes `Spell.costs` (SPL-04) and the
race reference lists become entity rows (RACE-05) — so the `data-model` skill's standing rule
applies. v4.1 follows [v4.0 D6](../v4.0_sheet_parity/overview.md#d6--no-backwards-compatibility-v40-is-a-clean-break-user-2026-08-29)
exactly: **bump `SUPPORTED_SCHEMA_VERSION` once for the milestone, ship no conversion**, and let the
old shape meet `IncompatibleDataNotice`. It rests on the same fact — the corpus in
[`docs/imports/`](../imports/README.md) regenerates the seed ruleset, so nothing unique is lost —
and whichever of SPL-04 / RACE-05 lands first raises the number; the other inherits it.
**RACE-05 landed it — `SUPPORTED_SCHEMA_VERSION` is 11**, and SPL-04 inherits it rather than raising
its own.

**`RETIRED_FIELDS` still earns its keep**: `manaCost` and the two `string[]` lists are named there,
so a stale file says *"`manaCost` was replaced by `costs`"* rather than erroring on a shape.

**And RACE-05 found the case that table could not express, so the table grew a column rather than a
sibling.** `manaCost` is a **key** that goes away, which presence answers; `creatureTypes` and
`creatureSizes` **keep their keys** and change what is inside them, so a presence-only entry would
refuse every valid file. The entry now carries an optional `retiredShape` predicate — absent means
presence is the whole test, present means only the old form is refused — and a shape refusal skips
that collection's `ENTITY_SPECS` walk so the User gets the sentence naming the replacement rather
than one complaint per stranded word. A second `RESHAPED_FIELDS` table was rejected as a second
place to forget one.

### D7 — Every feature ships its sheet data, in full

[D7's suspension is over](../v4.0_sheet_parity/overview.md#d7--seeded-values-and-formula-text-are-a-separate-issue-user-2026-08-29)
and CLAUDE.md's rule binds again. Only two tickets here touch a persisted shape, and each owes its
fragment in the same change: **SPL-04** re-emits [`spells.json`](../imports/spells.json) with the
cost pointed at the Mana pool, and **RACE-05** re-emits [`races.json`](../imports/races.json) with
`creatureTypes` / `creatureSizes` as rows. Both go through
[`scripts/build-fragments.mjs`](../../scripts/build-fragments.mjs) against the checked-in workbook —
never by hand-editing the JSON — and rerun `yarn run sheet:source` + `yarn run sheet:import`. The
other ten tickets are presentation and touch no fragment at all.

### D8 — The account badge is a menu, and play mode has two destinations (User)

The navigation line's second half, added the same day. Signed in, the beam spells out the whole
email address beside a full-width *Sign out* button; it becomes **a circle carrying the first two
letters of the address**, opening a menu with the account link, **My Characters** and sign-out
inside it (TICKET-NAV-04). With that shortcut in place, play mode's rail settles at its two real
destinations — **Characters** and **Games** — and a game session is a route under `/sessions` rather
than a rail entry or a sub-menu.

**Signed out, the mode switcher's *Play* reads *My Characters*** (User). The phrase would otherwise
never reach a visitor with no avatar to open, and it is the accurate name for what the mode holds
signed out: `Games` is the one play entry that asks for an account, so play mode signed out *is*
your characters. Signed in the button says *Play* again, because then the mode really does hold two
things. `Games` stays visible either way — v3 D6's *not a wall* is unchanged, and a tab that asks
for an account is not a tab that hides.

**`/play` stays the characters page for everyone** (User's choice), which is what keeps the
browser-only path whole: the avatar menu is a shortcut to a destination that is still in the rail,
so a signed-out visitor loses nothing. It is the same principle as
[v3 D6](../v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only) — an
account adds a way in, never a gate.

**What that page shows is widened, and it overturns a note on record.** *My Characters* means every
character and the game it plays in, and
[`listMyCharacters.ts`](../../src/server/routes/characters/listMyCharacters.ts) currently answers
*only the unseated ones*, arguing a combined list would be *"a fourth way to reach a session
character with a fourth set of visibility rules to keep in step."* TICKET-CHAR-06 widens that one
owner-scoped route and **rewrites the note**: listing a character is not reading one, the sheet is
still fetched through its session, and one query under `requireAccount` is one visibility rule
rather than a fourth.

## Build order

Fourteen tickets, in the order that makes each one cheaper than it would be alone. The two base
components (UI-02, UI-03) come before the three tables and the account menu that hang off them, and
the rename comes before everything so no ticket below is born writing the old name.

- [x] [TICKET-POL-04](./tickets/TICKET-POL-04-rename-to-scuffed-dnd.md) — The app is called Scuffed DnD (D1) — **first**, and only because it is first: twelve tickets adding strings under the old name would each owe a small rename afterwards. Mechanical, and independent of everything below
- [x] [TICKET-NAV-03](./tickets/TICKET-NAV-03-nested-navigation.md) — Nested navigation, and a landing page with no frame (D5, Req 19.1–19.5) — second because it changes how every page below is *reached*; a ticket that adds a panel should already know whether its tab exists
- [x] [TICKET-UI-02](./tickets/TICKET-UI-02-row-action-menu.md) — Card and row actions behind a ⋮ menu (D4, Req 21.1–21.7) — the first of the two base components; MAT-04, ITEM-03 and RACE-05 all hang their row actions off it, so it lands before any of them
- [ ] [TICKET-NAV-04](./tickets/TICKET-NAV-04-account-menu-and-play-rail.md) — The account badge becomes an avatar with a menu (D5, D8, v3 Req 30.8) — needs NAV-03 and UI-02: it is NAV-03 continued, cut separately only because that ticket is already at the three-item limit, and it reuses UI-02's menu rather than hand-rolling a second popover on the beam. **Built and verified 2026-09-03 except the signed-in browser pass** — every other criterion is ticked; the ticket's last box carries the checklist for the User to walk once they are signed in, and this line ticks when they have
- [ ] [TICKET-CHAR-06](./tickets/TICKET-CHAR-06-my-characters.md) — My Characters, and the game each one is in (D8; v3 Req 32.1, 36.5, 40.7) — ships beside NAV-04, which links to it, but independent of it: `/play` already exists. The milestone's second reach into `src/server/`, and the second overturned decision on record. **Built and verified 2026-09-03 except the signed-in browser pass** — every other criterion is ticked, including the signed-out half of the live check (no `GET /api/characters` is made signed out, proven in the network panel); the ticket's last box carries the six-step checklist for the User to walk once they are signed in with a character at a table and one at none, and this line ticks when they have. One criterion was **amended** while building: an Account character at no table offers no *Open*, because it has no sheet to reach — the ticket's implementation note has the reasoning
- [x] [TICKET-UI-03](./tickets/TICKET-UI-03-searchable-dropdowns.md) — Every dropdown is searchable (D4, Req 21.1–21.7) — the second base component; independent of UI-02 but the same pass over `components/ui/`, and ITEM-03's slot and skill pickers are among its callers. Adopted at **18 of 27** picker call sites on a stated provenance rule (ruleset options → `Combobox`, code enums → `Select`), with `EquipmentSlotTile` the one named exception. Two things the browser check found and the plan had not: the sheet must **flip upward** inside a scrolling `Dialog`, and `Escape` needs `stopImmediatePropagation` because this app's React root container is `document` itself
- [x] [TICKET-POL-05](./tickets/TICKET-POL-05-config-page-search.md) — A search box on every configuration page (D4, Req 21.4, 21.7) — before the three table tickets, so each table is built against a list that is already filtered rather than growing a second filter of its own. **Built and verified 2026-09-04, including the live browser pass** on the User's own 830-template corpus, and closed after a review round that found the `matchRanges` property test **vacuous** — its generator alphabet was entirely length-preserving under folding, so the source-index bug it exists to catch was unreachable from it (a combining mark is now in the alphabet, and the fix was mutation-proved). Two things the plan had not: the highlighter's home is `components/ui/Highlight/` rather than `src/shared/` (React is barred from the Kernel — the ticket's implementation note has the reasoning, and the criterion is amended), and **the debounce question is settled as *no*** with numbers on the ticket — the predicate costs 0.3 ms, the render costs 300, and the render is TICKET-ITEM-03's to fix
- [x] [TICKET-MAT-04](./tickets/TICKET-MAT-04-level-tables.md) — Material levels and inlay tiers as tables (D4, Req 6.4–6.6, 10.4) — needs UI-02 and POL-05; the smallest of the three tables and the one that sets the column idiom the other two follow, now written down in [`config/shared/configTable.style.ts`](../../src/client/components/config/shared/configTable.style.ts) along with the two extensions it deliberately left to ITEM-03
- [x] [TICKET-ITEM-03](./tickets/TICKET-ITEM-03-item-table.md) — The item catalog as a table, one column per skill (D4, Req 7.1–7.4) — needs UI-02, UI-03 and POL-05, and follows MAT-04's idiom; 830 templates over 48 columns is the milestone's one real scrolling problem. **Built and verified live 2026-09-05** on the User's own corpus: **277 ms** to draw all 830 × 52 in the production build against the card grid's 896 ms, so it shipped **uncapped and with no new dependency**. It paid both debts MAT-04 named (`ColumnHeader`, `drawnRowHeaders()`) and **corrected one of MAT-04's predictions**: no `ItemTable.head.tsx`, because the columns are `config.skills` rather than a developer-written list. Three things the plan had not: the shop is a *section* rather than a column, `React.memo` on the row was **built, measured at zero and removed** (with the `useCallback`s it needed), and the table found a latent `min-w-0` bug in `AppShell` that let any wide surface scroll the whole page sideways. `ItemCard` and `SkillBonusBadges` are gone
- [x] [TICKET-RACE-05](./tickets/TICKET-RACE-05-structured-creature-lists.md) — Creature types and sizes become rows, not words (D4, D6, Req 8.1, 18.5, 21.4, 21.5) — needs UI-02; the third table, and the one that moves a persisted shape (`string[]` → rows), so it carries a fragment and may carry the milestone's version bump
- [x] [TICKET-SPL-04](./tickets/TICKET-SPL-04-spell-resource-costs.md) — A spell names what it costs (D3, D6, D7; v3 Req 41.2, 41.7) — independent of everything above; overturns v4.0's cast-time pool pick, carries a fragment, and may carry the version bump if it lands before RACE-05 — **RACE-05 landed it: 10 → 11**, so this ticket inherits the number
- [x] [TICKET-ROLL-09](./tickets/TICKET-ROLL-09-dice-are-physical.md) — The sheet shows the dice, the table rolls them (D2; retires v1 Req 15, **strikes v3 Req 45.2**, amends the v3 Req 41 and Req 44 user stories) — independent, and the milestone's largest change by lines removed; one of the two tickets here that reach into `src/server/`, and the only one that does so by deleting. **Landed 2026-09-05, and it corrected D2 twice.** (i) The normative clause the deletion falsifies is **v3 Req 45.2** (*the Server SHALL resolve dice rolls server-side*), not Req 41 — Req 41's only roll reference is in its *user story*, and all seven of its criteria stand. (ii) The resolution path reached one surface D2 never named: TICKET-DM-04's **roster roll log**, which read the same deleted route and would otherwise have been left reading *"No rolls at this table yet"* forever. Its own best catch was a **non**-deletion: `liveEvents.ts` keeps an answer for a stored `roll` as a named `RETIRED_EVENT_TYPES`, because LIVE-03 replays missed Events and a fall-through to `stale` would have cost a coalesced re-read per historical roll on every reconnect — a silent permanent tax that the exhaustive `Record<SheetAction, …>` could never have caught, since `ROLL_EVENT` was a branch beside that table rather than a row in it. **4625 → 4556 tests**; `fallow audit` **pass**, nothing introduced
- [x] [TICKET-CHAR-05](./tickets/TICKET-CHAR-05-sheet-skill-search.md) — Search the sheet's skills, with the match highlighted (Req 21.4, 21.5) — independent; reuses POL-05's highlight rather than minting a second one, which is the only reason it sits after it. **Built and verified live 2026-09-05** on the 48-skill Ducklets corpus, and it minted nothing: `ui/Highlight`, `useSearch` and `Highlight.match` are imported as they stand, exactly as POL-05's JSDoc predicted this ticket would. Three things the line above had not. The **search box is `SkillsSection`'s own**, because `ConfigPanelShell` owns the box on the configuration pages and the sheet composes no shell — what is shared is the term, the fold, the mark and the sentence, and what is duplicated is eleven lines of layout, which Req 21.5 says belongs to the feature component anyway. **`noMatchesMessage` moved to `components/shared/`**, beside `useSearch`, rather than being reached for across modes or copied a sixteenth time. And the citation was **wrong**: Req 13.4 is *equipment bonuses displayed separately from base values*, so the ticket strikes it and cites 21.4/21.5 alone — searching a list has no numbered requirement, which `useSearch` and `Highlight.match` already say in their own headers
- [x] [TICKET-STAT-05](./tickets/TICKET-STAT-05-vertical-stat-groups.md) — Stat groups stack, never sit side by side (~~Req 13.4~~, Req 21.4, 21.5) — last because it is the smallest thing in the milestone: one layout decision in one component, dependent on nothing. **Built and verified live 2026-09-05**, and it was as small as advertised: one `className` (`grid gap-x-8 md:grid-flow-col md:auto-cols-fr` → `flex flex-col gap-4`), a rename to `StatGroupStack` across three importers, and four tests. **Req 13.4 is struck** — it is *equipment bonuses shown separately from base values*, which is `CountRow`'s job and not a group frame's, the same citation CHAR-05 struck one ticket earlier. Two things the line above had not. **The browser is the only thing that can prove this ticket**, and the mutation run says so precisely: restoring the old classes fails **one** of the 234 tests under `play/sheet/` — the block-order case passes against the bug, because a grid keeps the same DOM order — so the jsdom guard reads a declaration and the live pass measures the pixels (four blocks sharing one `x` and `width` at 1440, 768 and 375, and all eight stat rows now sharing one value-column edge at `x = 178`, which was the complaint). And **the height cost is real and is recorded rather than designed around**: the Stats card is **624 px stacked against 384 px as columns**, +63%, measured by swapping the two class strings on the live frame

**Where the milestone stands (2026-09-05, STAT-05's closeout):** all fourteen tickets are **built**,
and twelve of the fourteen lines are ticked. **NAV-04 and CHAR-06 stay open on the User's own
signed-in browser pass** — every other criterion on both is ticked, and each ticket's last box holds
the checklist to walk. Nothing about them is unbuilt or unverified in code; they are waiting on a
person with an account, which an agent cannot supply. The milestone closes when those two boxes do.

Prefixes: every one is reused. `POL` (integration and polish), `NAV`, `UI`, `MAT`, `ITEM`, `RACE`,
`SPL`, `ROLL`, `CHAR`, `STAT` — this milestone mints nothing, which is itself a signal that it is
feedback on built work rather than new ground.
