---
name: project-map
description: Map of the Scuffed DnD codebase — which route, store, engine module, service, or component lives where. Use to locate code before searching the codebase manually.
---

# Project Map

`src/` has exactly **three roots** (TICKET-DX-07, v3.0 D14). `client/` and `server/` may each
import `shared/` and nothing of each other; `shared/` imports neither:

```
src/
  shared/    the Kernel — types/, engine/, and the pure half of services/. Pure.
  client/    components/, routes/, stores/, the browser half of services/, styles.css
  server/    the backend — entry.ts, env.ts, http/, routes/. See its README.
```

A crossing is spelled with its alias — `#shared/…`, `#client/…`, `#server/…`, never `../../` —
and `.dependency-cruiser.mjs` refuses the rest in `yarn run check` and the pre-commit hook.
`architecture/boundaries.test.ts` proves each rule against a module that breaks it.

**Within** a root the layering is unchanged and still bottom-up — each layer may import from the
ones above it in this list, never below:

```
shared/types/       pure type definitions, no runtime code — including `api.ts`, the HTTP wire
                    contract (`ERROR_CODE`, `ErrorBody`, `RulesetSummary`) both roots name, and
                    `validation.ts`, where `ValidationReport` moved when IO-04 put one on the wire
                    (`engine/validator.ts` still re-exports it, and still builds one)
shared/engine/      formula parser/evaluator/validator + the derived-value calculators
shared/services/    shape validation, import semantics, serialisation — no browser APIs
client/services/    LocalStorage persistence, Blob/File download and upload, the socket's address
client/stores/      Zustand: configStore, characterStore, uiStore
client/components/  ui/ (base primitives) → config/, play/, shared/ (feature components)
client/routes/      TanStack Router file-based routes
server/env.ts       the only reader of process.env
server/db/          the SQLite connection, the Drizzle schema, the migration runner, the backup
server/repositories/ the only code that issues queries — one module per aggregate
server/http/        AppError, the request pipeline, the API route table, the Node↔Web bridge
server/routes/      one module per API route — plain handlers, no framework coupling
server/ws/          the live socket: rooms, the subscribe surface, the `ws` attachment
server/events/      the one writer of the `event` table, which broadcasts what it writes
server/entry.ts     the server entry: /api/* to the router, everything else to SSR
server/serve.ts     the production listener: bundle + API + socket on one port
```

This file is hand-maintained and describes a moving codebase. Where it points at a barrel or a
folder rather than listing contents, follow the pointer — the barrel is the source of truth,
this map is the index.

## Routes

File-based via TanStack Router; `src/client/routeTree.gen.ts` is **generated — never edit it**.
`src/client/router.tsx` creates the router, `src/client/routes/__root.tsx` is the shell (nav + mode switcher).
`RootLayout` there is **the app's only hydration point** — it calls `useAppHydration()`
(`components/shared/`), which restores both persisted stores once per page load. It renders
**instead of** the `<Outlet />` in two cases: `StorageNotice` when LocalStorage is unavailable,
and `IncompatibleDataNotice` when the stored data predates the current `schemaVersion`
(TICKET-IO-03) — the second replaces the routes so nothing downstream can save a fresh ruleset
over data the User has not agreed to lose. Route components never call
`loadConfig`/`loadCharacters` themselves. It renders everything inside
**`AppShell`** (`components/shared/`), which owns the medieval frame, the mode switcher, and the
per-mode navigation; `useAppMode` keeps `useUIStore.mode` in step with the route and **redirects
`/config/*` to `/play` while in play mode** (Req 19.6 — see TICKET-NAV-01 for why a redirect
rather than a read-only config UI).

**Everything except `/`** (TICKET-NAV-03). `AppFrame`, a local component in `__root.tsx`, reads the
pathname and renders the landing page **bare** — no beam, no rail, no footer — because it is the one
screen with no work on it. **Bare is not roomless**: `AppFrame` still supplies `TavernBackdrop` and
the full-height centring on that path, the way `AppShell` does everywhere else, because the two
hydration branches render a notice *instead of* the route and a route-owned backdrop would leave them
on flat timber. The choice sits above those branches, so a storage failure on `/` does not put the
beam back either.

**What the rail offers lives in `components/shared/appNav.ts`, not in `AppShell`** (TICKET-NAV-03):
`configNavFor(hasRuleset)` returns `Rulesets` + `Dashboard` alone with nothing open, and those plus
the fourteen gated sections once a ruleset is. `AppShell` supplies the answer from
`useConfigStore((state) => state.config?.name ?? null)` — **store state, never the URL** — and names
the open ruleset above the tabs. `PLAY_NAV` is Characters + Games and is **not** gated: a session is
not a ruleset (D6), and creating a character is an action on the Characters page rather than a tab.
The three arrays are `as const satisfies readonly NavItem[]` and the rail is typed `NavEntry`, never
`NavItem`: annotating them `readonly NavItem[]` widens `to` to `string`, which silently switches off
TanStack's route-path check at `<Link to={item.to}>` — `appNav.test.ts` scans the source for it.

**The mode switcher's second button is named by `playModeLabel(auth)` in the same module**
(TICKET-NAV-04, D8): *Play* signed in, ***My Characters* signed out** — the phrase lives in the
avatar's menu, and signed out there is no avatar to open it from. It follows `useAuth`, never the
route, and while `isPending` it says *Play*, on `AccountBadge`'s reasoning that painting the
signed-out wording first reads as having been signed out. Both labels switch to the same mode: this
renames a destination rather than adding one, and `Games` stays in the rail either way.

| Route | File | State |
|---|---|---|
| `/` | `routes/index.tsx` | landing page, feature overview. **The one route outside `AppShell`** (TICKET-NAV-03) — no beam, rail or footer. The route is content only; `AppFrame` supplies the backdrop and the full-height centring, because the two hydration branches render *instead of* this route and need the same room |
| `/rulesets` | `routes/rulesets.tsx` | `RulesetsPanel` (components/rulesets/) — **Configuration mode's entry point** since TICKET-RUL-01: the two homes a ruleset can live in, *this browser* and *your account*, never merged (v3 Req 36.8). **Deliberately not protected** — signed out it is the local row plus a sign-in prompt (v3 Req 36.1) |
| `/config` | `routes/config/index.tsx` | `ConfigDashboard` (components/config/dashboard/) — validation status, the "Validate Configuration" action, the `ConfigTransferPanel` (rename/export/import), and a card index of the `/config/*` sections below |
| `/config/skills` | `routes/config/skills.tsx` | `SkillsPanel` alone (main skills merged into stats — TICKET-STAT-01; the speciality panel became the weighted `SkillsPanel` — TICKET-SKL-02; the combat panel moved to `/config/rolls` as roll definitions — TICKET-ROLL-06). Its `headerExtra` carries the **Skill rules** group (TICKET-SKL-06, v4.2 D2): `bonus_divider` as a `CoreDialField`, then a **Focus skills** sub-group holding `focus_chosen` and `focus_other` — the two dials that may legitimately be left empty, with the paragraph saying what empty means |
| `/config/stats` | `routes/config/stats.tsx` | `StatsConfigPanel` — the unified Stat: invested, resource and derived alike, every field in one editor with drag/arrow reordering (TICKET-STAT-02). The flat point-budget field is gone — TICKET-RES-02 derives it. **Below the stat list sits the `point_buy` grid** (TICKET-STAT-06, v4.2 D2): a `CoreCurveSection` over the registered curve dial, embedding the unchanged `CurveGrid`, with the archetype connection stated and linked — the three columns are affinity *names*, not a scale. It is in `children` rather than `headerExtra` because a table is not a field; `useStatManager` lends it `attemptDelete` so a refused affinity-column removal lands in the shell's one `blocked` slot |
| `/config/progression` | `routes/config/progression.tsx` | `ProgressionConfigPanel` (components/config/progression/) — **the section TICKET-RES-06 minted**, and v4.2's only new navigation entry. The two ends of the growth loop: `points_per_level` as a `CoreDialGroup` in `headerExtra`, and the `xp_thresholds` `CoreCurveSection` below it. **The one config section with no list of its own** — no `actions`, no `search`, and no `useXManager`: the two dials drive themselves through `useCoreDial`/`useCoreCurve`, so the panel reads `useConfigStore` directly for the no-ruleset check the way `AppShell` does, and owns a `useGuardedDelete` only so a refused curve-column removal has somewhere to land |
| `/config/materials` | `routes/config/materials.tsx` | `MaterialsConfigPanel` |
| `/config/inlays` | `routes/config/inlays.tsx` | `InlaysConfigPanel` (TICKET-INL-01) — the gem families a composed item can be socketed with, each a ladder of `{statId, modifier}` tiers. `MaterialsConfigPanel`'s shape over the other crafting ingredient, so it sits beside it in the nav; families are listed under the headings their own `group` names |
| `/config/items` | `routes/config/items.tsx` | `ItemsConfigPanel` + `EquipmentSlotsConfigPanel`. Since TICKET-ITEM-01 a template carries its own per-skill bonus vector and the shop that sells it, and the panel lists templates under the shop headings the ruleset's own words name — no `/config/shops` route, and a ruleset naming no shops keeps the flat list it always had. **A table since TICKET-ITEM-03**, one row per template and one column per skill, with the shops as `<tbody>` sections; `ItemCard` is gone |
| `/config/races` | `routes/config/races.tsx` | `RacesConfigPanel` — whose `headerExtra` opens with the **Race rules** group (TICKET-RACE-06): `race_count` and `race_blend_divisor` as two `CoreDialField`s, the first of v4.2 D2's four distributions, above the race list because they govern every race on it. Then the ruleset's two **creature vocabularies** (sizes and types) as two `CreatureTermTable`s, the milestone's third table (TICKET-RACE-05, which retired `ReferenceListEditor`'s chips). They live on this route rather than one of their own because they exist for the pickers on the race form; there is no `/config/creatures` and adding one would be a page with two small tables on it. **One guarded delete for the page**: `useRaceManager` owns the `useGuardedDelete` and lends its `attemptDelete` to both `useCreatureTerms` calls, so a refused race delete and a refused term delete land in the shell's one `blocked` slot |
| `/config/archetypes` | `routes/config/archetypes.tsx` | `ArchetypesConfigPanel` — what a character is good at growing: `main`/`sub`/`non` per stat, which selects a `point_buy` column (TICKET-ARC-01) |
| `/config/rolls` | `routes/config/rolls.tsx` | `RollsConfigPanel` + `DiceLaddersConfigPanel` (TICKET-ROLL-05) — a roll is an input formula fed down a ladder; the two are separate entities, so two panels, like `/config/items` and `/config/skills` |
| `/config/spells` | `routes/config/spells.tsx` | `SpellsConfigPanel` (TICKET-SPL-01) — the compendium: name, **what casting costs** (a `ValueRowsField` row list of `{ pool, amount }` since TICKET-SPL-04, this component's fifth caller), range/time and raw effect text per spell. **The only config panel that narrows before it draws**, because the source workbook has 418 of them: `useSpellManager` filters by a name search and then slices one page of 25, and the header counts the whole match rather than the page. Copy that pair rather than a bespoke list the day another entity arrives in the hundreds |
| `/config/passives` | `routes/config/passives.tsx` | `PassivesConfigPanel` (TICKET-PAS-01) — the passive-ability catalog: a name and an effect, and **nothing else**, because the source tab has two columns and nothing in the sheet grants a passive yet (v4 D5). Beside `/config/spells` in the nav as the other catalog of *what a character is* rather than what they carry, and **deliberately without that panel's search and pager**: 26 rows fit on a screen, and narrowing a list a User can already read is controls for their own sake |
| `/config/currency` | `routes/config/currency.tsx` | `CurrencyConfigPanel` (which renders `ConversionCalculator` once tiers exist) |
| `/config/constants` | `routes/config/constants.tsx` | `ConstantsConfigPanel` — named tunables (`const.*`), each card listing the formulas that name it |
| `/config/curves` | `routes/config/curves.tsx` | `CurvesConfigPanel` — progressions as editable tables (`curve.*(x)`), with per-cell override highlighting and a regenerate action (TICKET-CRV-03) |
| `/play` | `routes/play/index.tsx` | `CharacterList` — the play-mode entry point, and **My Characters** since TICKET-CHAR-06: every character in this browser *and*, signed in, every character on the Account, each row naming the game it plays in. Still **not** protected — signed out it is the browser's roster and makes no request at all (v3 D6) |
| `/play/create` | `routes/play/create.tsx` | `CharacterCreationWizard` — the five-step wizard. **Reached from the Characters page, not from the rail** (TICKET-NAV-03): creating is an action, not a destination, so it is offered in that page's header and from its empty state. The route itself is unchanged and still resolves by URL |
| `/play/character/$id` | `routes/play/character.$id.tsx` | `CharacterSheet` — takes the route param as `characterId`. **Serves both homes since TICKET-PLY-01**: a character in this browser, or one at a game session, which `useOpenTableCharacter` reads from the server along with its table's Snapshot. Deliberately **not** protected — the local half is play mode, and the server refuses the read anyway |
| `/signin` | `routes/signin.tsx` | `AuthForm` in sign-in mode (TICKET-AUTH-01). A page rather than a dialog because TICKET-AUTH-03 sends an unauthenticated visitor here and returns them |
| `/signup` | `routes/signup.tsx` | `AuthForm` in sign-up mode — carries the "there is no password reset" warning (v3 Req 30.10). **Honours `?redirect=` since TICKET-GAM-02**, which it never did: an invitee without an account is the common case for an invitation, and they used to create one and land on the home page with the invitation gone |
| `/account` | `routes/account.tsx` | `LinkedIdentities` (TICKET-AUTH-02) + `ActiveSessions` (AUTH-04) — how to get back into this Account, and who else is already in it. **The milestone's first protected route** (AUTH-03): it composes `RequireAccount` |
| `/sessions` | `routes/sessions.tsx` | `SessionsPanel` (components/sessions/, TICKET-GAM-02) — start a table from a ruleset you own, the games you are in, and for a DM the invitation. Since GAM-03 it also carries **the invitations waiting for *this Account*** (`PendingInvitations`), which is the only Account-scoped thing on the page. **Deliberately not the lobby**: nothing here shows other people, which is GAM-04's. Protected |
| `/join/$code` | `routes/join.$code.tsx` | `JoinSessionPanel` (TICKET-GAM-02) — what an invite link opens. Previews before it joins, so clicking a link seats nobody; joining is an explicit action. Protected, which is what routes a signed-out invitee through sign-in and back |

Route files stay thin: they render a feature component and pass route params down. Data fetching
is a no-op here — everything comes from the Zustand stores. **The three auth routes are the
exception and are meant to be**: they read a server fact, not a store (see `components/auth/`).

**Every route above except `/account`, `/sessions` and `/join/$code` is open to a signed-out
visitor**, which is D6 rather than an oversight — the whole configuration UI and the whole play
surface are local mode. Protection is an **explicit list** in `components/auth/protectedRoutes.ts`,
so a future route is open unless somebody says otherwise, and `protectedRoutes.test.ts` enumerates
`routeTree.gen.ts` to prove three things: that the protected subset is exactly that list, that each
listed route's module really composes `<RequireAccount>`, and — since GAM-02 — that **no listed
prefix protects nothing**, because a typo'd entry used to read as a route being guarded when no such
route existed.

**The whole configuration UI is mounted and browsable** as of TICKET-NAV-02 — all eight §11 panels
have a route. Play mode's three routes are all real: `/play` (TICKET-CHAR-01), `/play/create`
(TICKET-CHAR-02) and `/play/character/$id` (TICKET-CHAR-03).

Two things to know about route files here:

- Each page component is **exported by name** (`StatsConfig`, `ArchetypesConfig`, …) so tests can render
  it. Automatic code splitting rewrites `Route.options.component` into a lazy wrapper whose dynamic
  import Vitest cannot resolve, and TanStack Start omits `autoCodeSplitting` from its accepted
  router config, so importing the named export is the only way to test a route component. See
  `routes/config/configRoutes.test.tsx`.
- `vite.config.ts` passes
  `tanstackStart({ srcDirectory: 'src/client', router: { routeFileIgnorePattern: '\\.test\\.tsx?$' } })`.
  **`srcDirectory` is the client root, not `src/`** (TICKET-DX-07) — it is what moves the router
  entry, the routes directory and the generated tree together, and what keeps `src/server/` out of
  the generator's reach by construction. `routeFileIgnorePattern` is why colocated route tests
  work; without it the generator warns that the test file exports no `Route`.
- `.fallowrc.jsonc` re-declares the same three paths as fallow entry points, because fallow's
  TanStack Router plugin finds routes by the *default* convention and would otherwise call the
  whole route tree dead.

## Stores (`src/client/stores/`)

Three plain Zustand stores, each with a colocated `*.test.ts`. They are the only place that
persists; components and hooks never persist directly.

**Since TICKET-RUL-02 `useConfigStore` has two destinations**, and the branch is *not* in the store:
`source` says which home the open ruleset lives in and `services/rulesetSync.ts` decides where a
save goes. Every CRUD action kept its signature and still calls one `autoSave`. The local path is
byte-for-byte v2.0's; the account path is a debounced `PUT` guarded by `revision`, and a refusal
becomes `useUIStore.saveConflict` **without rolling the edit back** — the opposite of the
LocalStorage path, deliberately, because there the change cannot be kept and here somebody else's
change also exists (v3 Req 33.8).

| Store | Owns | Persists to |
|---|---|---|
| `useConfigStore` | the single `Configuration` — stats (the unified invested/resource/derived axis), skills, roll definitions, dice ladders, materials + categories, **inlays** (TICKET-INL-01 — gem families, whose tiers are written through `updateInlay` with the whole ladder, like a material's levels), **spells** (TICKET-SPL-01 — the compendium; `updateSpell` clears the optional `description` and `costs` through `mergeClearingAbsent`, so emptying the cost rows leaves no `[]` behind), **passives** (TICKET-PAS-01 — the catalog; `updatePassive` is a plain spread rather than `mergeClearingAbsent`, because a passive has no optional field for a save to be clearing), items, equipment slots, races, archetypes, currency tiers, constants, curves. CRUD action per entity (`addX`/`updateX`/`deleteX`), `reorderStats(orderedIds)` (TICKET-STAT-02 — rewrites the array *and* `order` from one sequence), plus the curve grid actions (`addCurveColumn`/`deleteCurveColumn`/`addCurveRow`/`deleteCurveRow`/`setCurveCell`/`clearCurveOverride`/`regenerateCurve`) | `saveConfiguration()` on every mutation |
| `useConfigStore` (cont.) | `discardStoredData()` — the **only** action that calls `clearAllData()`; the confirmed start-fresh behind `IncompatibleDataNotice` (TICKET-IO-03) | clears both keys, writes nothing |
| `useCharacterStore` (cont.) | `tableCharacter` + `tableSessionId` + `tableCharacterOwnerId` + `isActing` + `actionError`, and `openTableCharacter` / `closeTableCharacter` / `dismissActionError` (TICKET-PLY-01; `tableSessionId` is ROLL-07's, and outlived that ticket's roll log — `LiveStatusNotice` and `useTableCharacterFeed` read it; `tableCharacterOwnerId` is DM-01's, and is how the sheet tells the DM's view from the Player's without a second request) — **the one character open at a game session**, held apart from `characters` because that list is LocalStorage's and a session character must never land in it (v3 Req 36.2). Every existing write action keeps its signature and gains one line: `toTable(...)` sends the named intent to the server when the id is this one's, otherwise the Kernel rule runs locally. `selectCharacter(state, id)` is the exported reader both the sheet and the inventory panel use. **`applyTableEvent(event)`** (TICKET-LIVE-02) is the one way a *broadcast* reaches this state: `services/liveEvents.ts` decides what an Event does and this writes it, answering `applied` / `elsewhere` / `stale` so a caller can re-read rather than guess — the same split as every other action, where the rule is somebody else's and the state is the store's | server, via `services/characterSync.ts` |
| `useCharacterStore` | `Character[]`, plus inventory actions (`equipItem`, `unequipItem`, `buildItem`, `discardItem` — four since TICKET-INV-06, where the derived Backpack collapsed `addMiscItem`/`removeMiscItem`/`moveItemToMisc`/`moveItemToEquipment` into them), `updateCurrentStatValue(s)`, `adjustCurrentStatValue` / `resetCurrentStatValueToMax` (Concept 20's quick entry and "regain to full", TICKET-RES-03), `awardExperience`/`deductExperience` (the rule is the Kernel's `dmActions.ts` since TICKET-DM-01, not this store's), `setInvestedStatPoints(characterId, statId, points, config)` — the level-up spend, which **refuses** anything the derived budget cannot pay for rather than clamping (TICKET-RES-02) — `setFocusSkills(characterId, focusSkillIds, config)` (TICKET-SKL-05 — the whole list of picks at once, refusing more than three or a skill the ruleset has not got, and *reporting* the refusal because the picker has nothing standing in front of it) — `learnSpell(characterId, spellId, config)` / `unlearnSpell(characterId, spellId)` / `castSpell(characterId, spellId, statId, config)` (TICKET-SPL-02 — all three *report* their refusals, `unlearnSpell` takes no ruleset so a force-deleted spell stays clearable, and a cast is a mana spend that ends in the ordinary resource action) — `grantPassive(characterId, passiveId, config)` / `revokePassive(characterId, passiveId)` (TICKET-PAS-01 — the **local** half of the passive handout, refused at a table because there is no player route to the field; `revokePassive` takes no ruleset, so a force-deleted passive stays clearable) — and the DM's fifteen, `dmAwardExperience` / `dmDeductExperience` / `dmSetLevel` / `dmSetGrantedPoints` / `dmSetResource` / `dmSetDreamLevel` / `dmGrantPassive` / `dmRevokePassive` (TICKET-DM-01, TICKET-RES-04, TICKET-PAS-01) plus `dmSetPurse` / `dmAdjustPurse` / `dmBuildItem` / `dmDiscardItem` / `dmEquipItem` / `dmUnequipItem` (TICKET-DM-02 — none of them takes a `Configuration`, because the server runs the rule against the Snapshot), plus `dmAdjustResource` (TICKET-DM-03 — `dmSetResource`'s delta counterpart, so a quick action takes seven off what is **stored** rather than off a reading a surface had), which are **table-only** and named apart from the Player's own so no call site has to decide which act it is — the *client* decides, once, in `usePurseControls`, `useInventoryActs` and `useQuickActions` — `updateDreamLevel` and `grantPassive`/`revokePassive` are the local halves, refused at a table exactly as `awardExperience` and `setPurse` are. `createCharacter` applies the same affordability refusal | `saveCharacters()` on every mutation |
| `useConfigStore` (cont.) | `source` + `openAccountRuleset(id)` / `openLocalRuleset()` (TICKET-RUL-02) — which home is open, and the two ways to change it. Opening one home reads nothing from the other | via `services/rulesetSync.ts` |
| `useUIStore` | app mode (`config`/`play`), dialog registry, last validation report, `storageFailure` and `saveConflict` (TICKET-RUL-02 — a *server* refusal, with the edit still on screen). It also held a **session roll history** until TICKET-ROLL-09 took the resolver away | not persisted |

Read the store's own type block (`ConfigState`, `CharacterState`, `UIState`) for the exact action
list — it changes more often than this table.

## Engine (`src/shared/engine/`)

Pure functions, no React, no storage. Every user-authored number in the app resolves here.

- `coreDials.ts` (TICKET-CORE-01) — **the eight constants and curves the engine reads by name**, and
  the answer to *is this dial core?* Each entry carries its `name`, its seed, its usability predicate
  and a docblock naming its reader: `BONUS_DIVIDER`, `POINTS_PER_LEVEL`, `RACE_BLEND_DIVISOR`,
  `RACE_COUNT`, `FOCUS_CHOSEN`, `FOCUS_OTHER`, `POINT_BUY_CURVE`, `XP_THRESHOLDS_CURVE`, plus
  `CORE_DIALS` and `SEEDED_CONSTANT_DIALS`. **No dial's name is *resolved* anywhere else in `src/`** —
  two modules still quote one as prose rather than reading it: `services/importExport.ts` names
  `points_per_level` in a retired-field message shown to a person, and
  `components/sessions/roster/roster.fixtures.ts` spells `points_per_level` and `xp_thresholds` as
  test-fixture literals —
  the readers below take theirs from here, `POINT_BUY_CURVE_NAME` moved out of `types/config.ts`, and
  `createSeedConstants()` derives the seeded set rather than restating it. `DIAL_READER` is the
  discriminant and the seeding rule follows from it: a dial read through `namedConstant` is seeded,
  one read through `optionalConstant` is **not** (v4.2 D4 — the two focus dials, where *unset* is a
  real answer their reader can tell from *set*). `apt_value` is **not** registered and is still
  seeded: no calculator reads it, only the User's own APT formula (v4.2 D1). `coreDials.test.ts`
  walks this whole directory for `namedConstant(` / `optionalConstant(` call sites and curve-name
  lookups and **fails on one naming an unregistered dial** — the `routeGuards.test.ts` idiom, because
  the obligation is a call site rather than an import. Since TICKET-CORE-02 it also answers
  `isCoreDialName(name)` — which the Constants and Curves panels filter their lists with (v4.2 D3) —
  and `isConstantDial(dial)`, the discriminant read the other way round.
- `coreDialProtection.ts` (TICKET-CORE-02) — **what may not happen to a core dial**, as one predicate
  over two documents: `coreDialRefusals(before, after)` answers *what would this edit take away* and
  returns a `CoreDialRefusal` per dial or `point_buy` column lost, carrying a `CORE_DIAL_LOSS` and a
  whole sentence the caller renders unedited. **Two callers, deliberately**: `configStore`'s
  `protectedDelete` / `updateConstant` / `updateCurve` / `setCoreDialValue` ask it about their
  candidate, and `routes/rulesets/rulesetPayloads.assertCoreDialsIntact` asks it about a submitted
  `PUT` — one implementation, so the rule cannot be routed around (v3 Req 35.2). It is a rule about a
  **loss, not about presence**, which is what lets the two unseeded focus dials be legitimately
  absent; and its refusal deliberately carries **no override**, unlike `useGuardedDelete`'s
  reference list, because nothing *points* at a dial for an override to be informed by.
  **A dial read through `optionalConstant` may be deleted** (TICKET-SKL-06), because unset is where
  it started — a rename of one is still refused. The carve-out is keyed on `DIAL_READER`, so it reads
  as a rule rather than as two named exceptions.
- `formula/parser.ts` — tokenizer + an internal `FormulaParser` class behind
  `parseFormula(src): FormulaAST`, the module's whole surface (CR-39 un-exported the class).
  Supports `+ - * / ^` (`^` binds tighter than `*` and looser than unary minus, so `-2 ^ 2` is 4
  as in Excel; it is **right**-associative, so `2 ^ 3 ^ 2` is 512, where Excel would say 64 —
  a deliberate split, TICKET-FORM-07), parentheses, unary negation, numeric literals,
  function calls `name(arg, …)`, dotted namespaced references (`stats.speed`, `skills.healing.level`,
  `curve.cr(x)`), bracketed id references (`[b1f0…]`, `stats.[b1f0…]` — the persisted form,
  TICKET-REF-01), and bare variable refs (**deprecated** — the flat space holds stat
  abbreviations and **nothing else** since TICKET-ROLL-06 — SKL-02 took the speciality half out and the combat codes went with the entity; a roll is in no namespace at all).
  Identifiers are `[A-Za-z][A-Za-z0-9_]*`. **Full grammar lives in the module JSDoc** — read it
  there rather than restating it. Also exports `tokenizeFormula(src)` — the lexer alone, for
  rewriting reference tokens in place.
- `formula/references.ts` — **the display↔stored translation** (TICKET-REF-01):
  `buildReferenceIndex`, `toStoredFormula`/`toDisplayFormula`,
  `toStoredConfiguration`/`toDisplayConfiguration`, `ensureReferenceIds`, `statMemberName`, plus
  `buildReferenceResolver(config)` — the same spelling→id lookup for callers that want the *entity*
  rather than the rewritten text, which is how the cycle detector keys its graph. A
  formula is written and validated in *display* form (codes and name-slugs) and persisted in
  *stored* form (ids), which is what makes a rename harmless. Only `services/storage.ts` and
  `services/importExport.ts` cross that boundary; `configStore`'s `applyRenameSafely` uses the
  same pair to make an edit rename-safe. The index is derived, never persisted.
- `formula/functions.ts` — the closed function library (`round`/`roundup`/`rounddown`/`floor`/
  `ceil`/`min`/`max`/`clamp`/`abs`), lowercase reserved names matched case-sensitively; `round` is
  Excel half-away-from-zero (TICKET-FORM-02). Two are **exported for system arithmetic to share**
  rather than re-spell — `roundHalfAwayFromZero` (`ROUND`) and `roundAwayFromZero` (`ROUNDUP`) — so a
  calculator and a User formula cannot answer differently; `roundAwayFromZero` **settles binary noise
  to 15 significant digits before rounding**, Excel's own rule (TICKET-SKL-04), and its JSDoc records
  why `rounddown`/`floor`/`ceil` are deliberately left literal.
- `formula/errors.ts` — **error values** (TICKET-FORM-05): `formulaError`, `isFormulaError`,
  `asNumber`, `numberOr`, `withSource`, `describeFormulaError`, `rootCause`. Evaluation returns
  `number | FormulaError` and never throws for a ruleset problem, so a broken formula poisons only
  its own value. Use `numberOr`/`asNumber` to read a derived map — never `?? 0`.
- `formula/evaluator.ts` — `evaluateFormula(ast, context)` and `evaluateFormulaString(src, context)`
  (parse + evaluate, syntax errors included as values — **this is what calculators call**). Context is
  `{ variables: Record<code, FormulaResult>; namespaces?: Record<string, NamespaceResolver> }` —
  the flat map serves legacy bare codes, the resolvers serve dotted references. **Callers build
  that map with `namespacesFor(config, owner)`** (TICKET-CRV-01) rather than by hand, so
  `const.*`, `curve.*(x)` and `stats.*` resolve wherever `scoping.ts` allows them. `stats.*` needs
  composed values passed in (`{ stats, statValues }`), since a stat's worth is a property of a
  character rather than of the ruleset; without them the namespace is simply absent. `skills.*`
  resolves at the `roll-input` owner (TICKET-SKL-02) and **nowhere else** — a derived stat is
  computed before any skill has a value, so it is out of scope there rather than merely
  unresolved (CR-02).
- `formula/constants.ts` — `constantsNamespace(constants)` → the `const.*` resolver
  (TICKET-CST-01). **The exemplar `NamespaceResolver` to copy**: resolution is by
  display name, the stored formula holds the id, and an unknown member or a property access comes
  back as a distinct error value rather than a zero. Also `namedConstant(constants, name, fallback,
  accepts)` (CR-26) — **the one way the engine reads its own numbers** (`race_blend_divisor`,
  `bonus_divider`, `points_per_level`): it routes through the resolver above, so a duplicate name
  means the same constant here as in a formula, and falls back to the seed when the value is
  absent or unusable. Never a bare `constants.find(...)`. Since TICKET-SKL-05 it is
  `optionalConstant(constants, name, accepts) ?? fallback` — reach for the optional one when *unset*
  has to be told from *set to what the fallback would have been* (the focus dials, where absent means
  the ruleset does not play with focus at all).
- `formula/stats.ts` — `statsNamespace(stats, values)` → the `stats.*` resolver (TICKET-STAT-01).
  Resolution is by the stat's **name slug**, not its abbreviation; a stat with no value *yet* comes
  back as a `not-evaluable` error rather than as absent, which is what lets the composition decide
  whether another pass is worth running.
- `formula/curves.ts` — `lookupCurve(curve, input, column?)` and `curvesNamespace(curves)` → the
  `curve.*(x)` resolver (TICKET-CRV-01). The **callable** resolver exemplar: `NamespaceResolver`
  has an optional `call(member, args, property)`, and a curve is callable-only (reading one
  without parentheses is its own error). Every lookup mode reduces to `(input, output)` pairs, so
  `reverse` is `step` over the inverted table rather than a second code path.
- `formula/namespaces.ts` — `namespacesFor(source, owner)`: the resolvers a formula at that
  attachment point may use, driven by `scoping.ts`'s table so what a formula *may* reference and
  what it *can* resolve cannot drift apart. Every evaluation site calls this — three calculators
  and `StatCard`'s preview.
- `formula/scoping.ts` — **the reference-scope tables as data** (TICKET-FORM-04):
  `NAMESPACE_SCOPES` and `LEGACY_CODE_SCOPES` keyed by `FormulaOwner` (the attachment point),
  `KNOWN_NAMESPACES`, and `scopeFor(config, owner)`. A new attachment point is a **new row here**,
  never a branch — there is no `switch` on owner kind in the engine, and a test enforces that
  every owner has a row. `curve`'s members are the ruleset's curve names (TICKET-CRV-01); a
  column is a property segment, checked at evaluation rather than here. The owners are `stat`,
  `curve-generator` and `roll-input` (TICKET-ROLL-05 — a roll sees what a derived stat sees
  **plus `skills`**, because it is computed after them). **A `stat` may not name `skills.*`**
  (CR-02): skills are computed *from* the finished stat values, so `calculateStatValues` has no
  skill resolver and a stat reading one is a cycle across the pipeline, not a wiring gap. A row
  only lists what its calculator can actually resolve — anything else produces formulas that
  validate, preview and save, and then error on every sheet.
- `formula/validator.ts` — `validateFormula(formula, availableCodes?, scope?)`,
  `validateFormulaCollection`, `detectCircularDependencies`, `dependencyKeysOf`,
  `toFormulaDependency`, plus a private `walkFormula(ast, visit)` that is the single place knowing
  the AST union's shape — **extend that when adding a node type**, not each analysis pass.
  Passing a `scope` turns on the three scoping errors (unknown namespace / not available here /
  unknown member). **Use `toFormulaDependency(node, resolve)` to build cycle-graph entries** — it is
  what makes `stats.health` and bare `HEALTH` land on the same node. The graph is keyed by **entity
  id**, so both take a `ReferenceResolver` from `buildReferenceResolver(config)`
  (`formula/references.ts`) that turns a display spelling into the id it names; keying edges by
  spelling is what made the detector dead in production before CR-01. A node carries a `label`
  (the entity's name) because a chain of UUIDs is unreadable.
- `formula/formulaChange.ts` — `validateFormulaChange(config, change)`, the **save-time guard** the
  formula-owning `useXManager` hooks call before writing to the store. It validates the
  configuration *as it would be after the save* (syntax → cycles → undefined codes) and reuses the
  validator's detector rather than adding a second one. Reference scope per attachment point is
  the table in `scoping.ts`, not a branch here. **A `Skill` is neither an attachment point nor a
  graph node** (TICKET-SKL-02): it holds weight rows rather than a formula, so it cannot be part
  of a cycle, and `skills.*` is a leaf. A stat may name another stat, so that graph is no longer a
  DAG by construction — `calculateStatValues` resolves in passes and reports a cycle as error values.
- `calculators/statCalculator.ts` — **the composition calculator** (TICKET-STAT-01):
  `calculateStatValues(stats, character, options)` answers "what is this stat worth" for all three
  kinds — invested (`race stat block + points + equipment`), resource (the same sum, read as a
  maximum) and derived (its formula) — then clamps to `min`/`max`, rounds, and clamps again so a
  **fractional** bound cannot be rounded past (CR-41). Plus
  `calculateStatTotal`, `statVariables` (the flat map keyed by abbreviation, for the downstream
  formulas), `calculateRaceStatBases` (the races' **blended** stat block on its own, keyed by stat
  **id**, for display — TICKET-RACE-01/02, plus TICKET-RACE-03's `withBlendFloor`: the sheet's
  `MAX(1, …)`, so a pairing that supplies nothing supplies 1). It blends the ruleset's own
  `const.race_count` blocks and divides by `const.race_blend_divisor`, which **defaults to that
  count** (TICKET-RACE-04) — the number itself lives in `engine/races.ts`, not here.
- `races.ts` — **how many races a character has, and which** (TICKET-RACE-04). `raceCount(constants)`
  reads `const.race_count` (absent means the sheet's 2, which a fresh ruleset now **states** —
  TICKET-CORE-01 seeded it, and the name and seed come from `coreDials.ts`);
  `racesRequired(config)` is the creation
  rule's number, which is that count except that a ruleset offering no races requires none;
  `resolveRaces(config, raceIds)` turns picks into blocks in **pick order, duplicates kept, capped at
  the count**, so a pure-blood picked twice is two blocks and a character stored at a higher count is
  named and blended over one list. `MAX_RACE_COUNT` is gone, and `races.test.ts` fails if a former
  call site spells the number again — or if `'race_count'` the **string** appears anywhere but
  `coreDials.ts`, which is where TICKET-CORE-01 moved the one spelling of it.
- `calculators/skillCalculator.ts` — `calculateSkills(config, statValues, character, gearBonuses)` → `{ levels, bonuses, contributions }`, all keyed by skill id (TICKET-SKL-02; `contributions` added by TICKET-SKL-03 — one `SkillStatContribution` per weight row with `weight × statValue` **already multiplied**, so the sheet labels terms it never recomputes; empty for a level that failed). `level = ceil(Σ(weight × stat)) + invested`, `bonus = ceil(level / const.bonus_divider) + Σ gear` — **both halves round up** since TICKET-SKL-04, through `roundAwayFromZero` — the formula library's Excel `ROUNDUP`, which settles binary noise to 15 significant digits before rounding so a duo skill's `3.0000000000000004` cannot buy a whole level (the settle lives in that shared function, so a User formula spelling the same arithmetic agrees). Invested points are added **after** the level's round-up, so a bought point stays whole; the rounding is an engine rule rather than a ruleset dial (the ticket records why), while the divider is still read **by name** and falls back to Concept 05's seeded 5. TICKET-SKL-05's focus multiplier multiplies the weighted sum *inside* the round-up. A weight naming a stat that no longer exists contributes nothing; a stat whose own formula failed yields an `upstream` error naming it, with the original as `cause`. The invested term is 1:1 and **provisional** — TICKET-ARC-02 routes it through the point-buy curve. **`gearBonuses` is a required fourth parameter** (TICKET-ITEM-01, on `statGain`'s precedent): the equipped templates' per-skill vector, already totalled by `equipmentBonusCalculator`, added to the **bonus** *outside* the round-up — put inside the divide it would be worth a fifth of itself, and put on the level it would be multiplied by focus picks it has nothing to do with. A caller with no gear passes a named empty map rather than relying on a default.
- `calculators/rollCalculator.ts` — `calculateRollInputs(config, statValues, skills)` → `Record<rollId, FormulaResult>` (TICKET-ROLL-06). Each roll definition's input expression over the composed numbers — the value fed to the ladder. Replaced `combatSkillCalculator`, and the swap is the entity's argument: that produced a *bonus* added to a hand-typed pool, this produces the *input* a pool is derived from. Keyed by roll **id**; no equipment term (TICKET-MAT-02).
- `calculators/equipmentBonusCalculator.ts` — what equipped gear is worth, on **both** axes. `calculateEquipmentBonuses` aggregates each worn build's **material tier row plus its inlay tier row** into one `StatModifier[]`, keyed by stat **id** (TICKET-INV-05 added the inlay half; the workbook puts Mana and Speed on the gem table alone, though nothing here knows that — it adds whatever rows each tier has); `indexStatModifiers(modifiers)` → `Record<statId, number>` turns any `StatModifier[]` into a per-stat lookup, for showing a stat's equipment contribution on its own. Since TICKET-ITEM-01 `calculateEquipmentSkillBonuses` does the same for the *template's own* per-skill vector → `Record<skillId, number>`, walking **`config.equipmentSlots`** so the slot count is the ruleset's (TICKET-INV-04). **The two terms cannot double-count**: a tier names a stat and a template names a skill, so no shape lets one modifier be both. **Both read one private `equippedCompositions` walk over `config.equipmentSlots`** (`equippedTemplates` until INV-05), which is what stops them disagreeing about what is worn: the stat term walked `Object.values(equippedItems)` until ITEM-01, and a slot force-deleted through `useGuardedDelete`'s *Delete anyway* left the same item granting its material's stats and none of its skill vector. A retired slot equips nothing on either axis now, and neither does a build whose *template* the ruleset has dropped — a build whose **tier** is missing keeps its skill vector and loses only that tier's stat rows. `materialTierOf` / `inlayTierOf` look a rung up by its **number**, never by array position: `Inlay.tiers` is insertion-ordered and a family may skip a rung.
- `calculator.ts` — re-exports the calculators, plus **`calculateCharacter(character, config):
  CalculatedCharacter`**, the single composed entry point (equipment → stats → skills →
  roll inputs, in that order). Call it for any derived number; don't compose the calculators by hand.
  `calculateCharacterStats()` remains as a thin documented wrapper returning just `.statValues`.
  **Equipment applies exactly once, at the stat composition** (TICKET-MAT-02): a tier modifier
  names a stat, so the skill steps have no equipment term to claim a second share with — they read
  stats the bonus has already moved, which makes double-counting structurally impossible rather
  than merely avoided.
- `dependencies.ts` — **the reference walker** (TICKET-REF-02): `findReferences(target, config,
  characters)` → `EntityReference[]`. **A `Record<ReferenceTargetKind, walker>` since
  TICKET-SPL-01**, keyed by the **`REFERENCE_TARGET_KIND` const object** since TICKET-PAS-01 (the
  no-bare-string-unions rule, converted when touched — every `guardedDelete` and `findReferences`
  call site names the constant, and `referenceArms.test.ts`' source scan knows the computed spelling).
  It was a fifteen-arm `switch` with a `never` default before that: each arm is a
  named module-level function taking `(id, config, characters)`, `REFERENCE_WALKERS` maps the kind to
  it, and `findReferences` is a lookup and a call. **Add a kind by adding a row** — the `Record` makes
  a missing one *and* an invented one a compile error naming the key, where the `never` default caught
  only the first and only at the bottom of a function. Pure over
  both stores' data; `configStore`'s delete actions call it. Answers "what points at this?"; the
  formula half goes through `validateFormula`, never substring matching. Since TICKET-INL-01 the
  `stat` arm also walks **inlay tier grants** (`inlayBonusReferences`, beside
  `materialBonusReferences`), and since TICKET-SPL-04 **spells priced in it**
  (`spellCostReferences`, one row per spell however many of its costs name the stat). Since TICKET-INV-05 the `item`, `material` and `inlay` arms are one
  walk — `composedItemReferences(characters, field, names)` — because all three are pointed at from
  the same place by the same kind of reference: a `ComposedItem` in somebody's inventory naming its
  parts by id. That arm also filled the `inlay` kind INL-01 shipped deliberately empty, and
  `shared/engine/referenceArms.test.ts` is what makes leaving one empty a **failure**: the table's
  exhaustiveness catches a missing *kind* and says nothing about a new *referrer* to an existing one,
  so that file scans the source per (kind, field) pair and asserts the implication. **Its `spell` row
  is the first that has ever fired**: SPL-01 wrote it vacuous against `learnedSpellIds`, a spelling
  read out of `systems/13-spells.md` rather than off a type, and SPL-02 adding the field turned the
  file red on that same run — before the arm was written. Both rows are load-bearing now.
  **Two kinds are deliberately *not* rows there and the file says so at length**: RACE-05's
  `creature-type`/`creature-size` (whose field names are the bare words `type` and `size`, which
  `config.ts` contains hundreds of times, so a row would pass whatever the arm did), and
  SPL-04's `Spell.costs` (which points at the **`stat`** kind, whose arm delegates to seven helpers
  and names no field in its own body, so a row would fail whatever the arm did). Both get a
  **behavioural** guard in `dependencies.test.ts` instead. Since TICKET-ITEM-01 the `skill` arm walks **item
  templates' bonus vectors**
  (`itemSkillBonusReferences`) — a config→config reference, so deleting a skill that templates grant
  is refused and names them. **A new field on
  `Character` that names a config entity by id belongs in a case here**, beside `raceIds`,
  `archetypeId` and (since TICKET-SKL-05) `focusSkillIds` — and so does a new **config** field naming
  another config entity. The walker is what makes a delete
  *guarded* rather than merely survivable, and a reference it cannot see is one a User is never
  warned about.
- `validator.ts` — `validateConfiguration(config): ValidationReport` (cross-entity referential
  integrity: formula refs, equipment slot types, material categories, circular formulas). It is
  the *after the fact* report — `dependencies.ts` is the *before the fact* guard, and both stay:
  the validator still catches what an import brings in. **Three severities since TICKET-SKL-03**:
  `error` (fails `isValid`), `warning`, and `information` for an observation that is not a defect —
  Concept 02's weight-sum balance rule is the first. A new rule picks `information` when the User
  may well have meant it; anything reported as a warning should be something they would want to
  change. The report has one array per severity, and a consumer flattening it for the
  `ui/ValidationReport` primitive must include all three.
- `curveGenerator.ts` — **generate, overlay overrides, show both** (TICKET-CRV-02):
  `regenerateCurve(curve, source)` → `{ curve, report }`, plus `setCurveCell` and
  `clearCurveOverride`. A column may carry a `generator` formula evaluated per row with the row's
  key bound as `key`; a cell flagged `overridden` is kept and counted rather than refilled, which
  is what stops a regeneration from quietly rebalancing the ruleset. Pure — `configStore`'s
  `regenerateCurve(id)` action is what persists the result. `flagColumnAsOverridden(curve,
  columnId)` is what "give a hand-entered column a generator" calls first, so the numbers already
  in it are kept rather than overwritten on the next regeneration.
- `curveTable.ts` — a curve's **structure**: `addCurveColumn` / `removeCurveColumn` /
  `addCurveRow` / `removeCurveRow` (TICKET-CRV-03). They exist because `columns`, `rows[].values`
  and `rows[].overridden` are three arrays on one index; splicing one alone moves every override
  flag onto the wrong cell. The store's column and row actions are the only callers.
- `currency.ts` — `convertCurrency(value, toTierId, tiers)`, `normalizeCurrency(value, tiers)` (the
  highest tier where the amount is still ≥ 1 — what Req 10.4's "appropriate tier" means here),
  `formatCurrency(value, tiers)`, and TICKET-CUR-02's pair: `baseTier(tiers)` (the least valuable —
  what a `Character.purse` is measured in) and `formatPurse(purse, tiers)`, which is base →
  normalize → format and falls back to a bare number for a ruleset with no currency at all. Conversion is arithmetic over a configured rate, **not** a
  user-authored expression, so it does not go through the formula engine. Unknown tiers and
  non-positive rates degrade rather than producing `NaN`/`Infinity`.
- `dreamLevel.ts` (TICKET-RES-04) — `dreamLevelOf(character)` and `DEFAULT_DREAM_LEVEL`. **The one
  reader of `Character.dreamLevel`**, which is optional and **absent means 1**: the neutral default
  belongs here rather than to a backfill or to a `?? 1` at a call site, so the sheet's identity
  block, the DM's before/after and TICKET-ARC-04's gain term (main × dream, sub + dream) cannot
  disagree about what an untouched character is. A stored number comes back as it stands — only
  `dmActions.setDreamLevel` writes the field, and it refuses below the floor rather than clamping.
- `focusSkills.ts` (TICKET-SKL-05) — the three **focus picks** that multiply a skill's growth.
  `focusDials(constants)` reads `const.focus_chosen` / `const.focus_other` and reports whether either
  was `stated`; `focusMultiplier(skillId, picks, dials)` sums one factor per slot (0.9 unchosen, 2.1
  chosen once, **3.3 chosen twice** at the sheet's 1.5 / 0.3 — duplicates stack, which is why the
  picks are a list); `focusPicksOf(character)` is **the one reader of `Character.focusSkillIds`**
  (absent means none, `dreamLevel.ts`'s pattern); `toFocusSlots(picks)` pads to `FOCUS_SLOT_COUNT`
  for a picker; `focusPickRefusal(picks, config)` is **the one rule both writes share** — at most
  three, every one a skill the ruleset has — and `focusPicksField(picks)` is the one spelling of
  *none*, returning `{}` for an empty list so a character who cleared their last pick and one who
  never made any are the same document (a caller **replacing** picks drops the old key first).
  **Absent dials are neutral by arithmetic rather than by a
  branch**: each defaults to `1 / FOCUS_SLOT_COUNT`, so a ruleset that states neither multiplies by
  exactly 1. Three slots is an engine constant, not yet a dial (the ticket says when it becomes one).
- `formula/template.ts` (TICKET-SPL-03) — **prose with formulas in it**, which is what a spell
  effect is (v4 D4). The grammar is the whole module: `{` opens a placeholder, the next `}` closes
  it, everything else is text kept byte-for-byte, and **three states are text rather than syntax** —
  no braces, an unclosed `{`, an empty `{}` (braces kept). `parseTemplate` splits;
  `templateFormulas` lists the sources (for the validator and the delete guard);
  `mapTemplateFormulas` rewrites the placeholders and leaves the prose alone (which is how
  `references.ts` translates a template without learning the grammar); `resolveTemplate` evaluates
  each one against a `FormulaContext`. **There is no arithmetic in it** — not a `+`, not a
  `Number()` — and its one engine call is `evaluateFormulaString`, which is what makes *no second
  evaluator* checkable rather than intended. `parseTemplate` carries **two cursors**, one for where
  the prose run began and one for where to search: a single cursor silently deleted everything
  before a `{}`, which is why that function has a test rather than an obvious implementation. The
  transcriber's page is
  [`docs/v4.0_sheet_parity/spell-template-grammar.md`](../../../docs/v4.0_sheet_parity/spell-template-grammar.md).
- `spellbook.ts` (TICKET-SPL-02) — the **read side of `Character.learnedSpellIds`**:
  `learnedSpellIdsOf(character)` is the one reader of the optional field (absent means none,
  `focusPicksOf`'s and `dreamLevelOf`'s pattern, and it never de-duplicates or trims — every write
  refuses a duplicate, so a repeat came from a hand-edited file), and `spellbookOf(character, config)`
  is the **sheet's own `FILTER`**: the learned subset in **compendium order** (so a book reads the
  same way down every page and a spell does not move when another is learned), with any id the
  ruleset has lost appended after it as a `SpellbookEntry` whose `spell` is `null`. **Nothing is
  pruned on read** — the guard in `dependencies.ts` refuses the delete that would create such an id,
  and drawing the leftover is what lets a Player clear one that was forced through. There is no
  `learnedSpellsField` counterpart to `focusPicksField`: only `removeLearnedSpell` can empty the
  list, so *none has one spelling* is stated at that one write.
- `spellCosts.ts` (TICKET-SPL-04) — the **read side of `Spell.costs`**, and deliberately not a corner
  of `spellbook.ts`: that module's subject is *which spells a character has*, and this one's is *what
  one spell is priced at*, which is a fact about the **ruleset** and is read by a configuration
  surface with no character at all. `spellCostsOf(spell)` is the one reader of the optional field
  (absent **and** an empty list both mean none); `resolveSpellCosts(spell, config)` pairs each cost
  with the `Stat` it names, keeping a row whose stat the ruleset has lost rather than dropping it —
  because dropping it would make an unpayable spell look free; `spellCostLabel(resolved)` is the one
  place a price becomes a sentence — `90 Mana`, `90 Mana · 2 Stamina`, `unpriced`, or
  `90 (a pool this ruleset no longer has)`. Three callers: `useSpellbook`, `useSpellManager` and
  `playerActions.spendSpellCost`. **Nothing here knows the word *mana*** (v3 Req 49.2).
- `passives.ts` (TICKET-PAS-01) — `spellbook.ts`'s shape over the **passive-ability catalog**:
  `heldPassiveIdsOf(character)` is the one reader of `Character.passiveIds` (absent means none, never
  de-duplicated), `passivesOf(character, config)` resolves the held ids against the catalog **in
  catalog order** with any id the ruleset has lost appended as a `PassiveEntry` whose `passive` is
  `null`, and `grantablePassives` is that list's **complement** — which is what makes a handout put a
  row on the sheet and take it out of the picker with neither control saying so. Nothing is pruned on
  read, for `spellbookOf`'s reason: the walker refuses the delete, and drawing the leftover is what
  lets it be revoked.
- `creatureTerms.ts` (TICKET-RACE-05) — `passives.ts`' shape over the two **creature vocabularies**:
  `creatureTermsOf(config, list)` is the one reader of `Configuration.creatureTypes` /
  `creatureSizes` (absent means none, and **nothing sorts** — a size list is an axis the User
  arranged), and `creatureTermName(terms, id)` resolves the id a `Race.type`/`Race.size` holds.
  **There is deliberately no `?? id` fallback**: the three callers want three different things from
  a dangling id — `RaceCard` shows nothing, `engine/validator.ts` quotes it, `RaceFormDialog` offers
  it as an option labelled *not in this ruleset's list* — so baking one in would make the other two
  unpick it. The store keeps its own two-line `creatureTermsIn` beside the write actions, because
  they need a mutable copy where this returns a `readonly` view.
- `templateContext.ts` (TICKET-PAS-01) — **the one place a character's own template context is
  built**: `templateContextFor(character, config, owner)` composes `calculateCharacter` +
  `namespacesFor` + **`statVariables`**, and that third call is the reason the module exists. It was
  a line inside `useSpellbook` until passives resolved the same text at the same attachment point;
  the flat stat space is CR-02's fix, and copying three calls by hand into a second hook is how a
  subtlety gets lost. **Not** the preview's context — `config/shared/formulaSamples.ts` builds one
  from editable samples, because an author has no character.
- `composedItems.ts` (TICKET-INV-06) — the **read side of a `ComposedItem`**: `materialTierOf` /
  `inlayTierOf` (a rung is found **by its number**, never by array position — neither ladder is kept
  dense or sorted), `composedItemLabel` (the derived display phrase, the sheet's own
  `material & " " & item & " with " & inlay & " inlay"`, minus its double-space quirk),
  `wornBuildIds` and **`backpackOf`** — everything built and not worn, which is the whole of what the
  Backpack is. Nothing here is stored: rename a material and every build made of it is relabelled on
  the next render, and there is no carried list to keep in step with the slots.
  `equipmentBonusCalculator.ts` walks `wornBuildIds` too, so what the sheet counts and what the bag
  shows cannot disagree.
- `characterSummary.ts` — `calculateCharacterLevel(character, config)` and
  `toCharacterSummary(character, config)`. **The single definition of "level"**, and since
  TICKET-RES-01 it is a **reverse lookup on the `xp_thresholds` curve** — accumulated XP in, level
  out — not the sum of `investedStatPoints` that v1.0 used. Returns a `FormulaResult`: the curve is
  User data that can be deleted or set to refuse out-of-range input, so a level that cannot be read
  chips rather than claiming 1. The curve is found **by name**, like `const.bonus_divider` and
  `const.race_blend_divisor`, so renaming it breaks the link rather than following it. Every screen
  showing a level reads it from here.
- `calculators/pointBuy.ts` — `statGain(pointsSpent, affinity, curve, dreamLevel)` → what a spent
  point *buys* (TICKET-ARC-02, TICKET-ARC-04), plus `archetypeOf` / `affinityFor` / `pointBuyCurve`.
  The character's archetype tags a stat `main`/`sub`/`non`; that names a **column** of the
  `point_buy` curve, and the points are the key — 15 points buy 12/7/5 off the table. The tag then
  names how **Dream level** enters: `main × dreamLevel`, `sub + dreamLevel`, `non` untouched. The
  shape is hard-wired (the sheet hard-wires it) and the level is a **required fourth parameter**, so
  this module adds no second absent-means-1 rule — callers read `dreamLevelOf(character)` and pass
  the number. Three rules live here rather than in the table: a **negative** spend gains zero (zero
  itself does not — `main(0)` is the seed generator's fractional 0.75, and a sub stat gains the dream
  level flat with nothing spent, which is what superseded ARC-02's *spending nothing gains nothing*),
  a missing curve falls back to 1:1 (amplified all the same, since the term is the formula and not
  the table), and a lookup the table refuses is an **error value** — never a 1:1 fallback, which
  would out-buy the main column, and never amplified. Read by the composition and by
  `skillAllocation.ts`; never re-derive a gain.
- `skillAllocation.ts` — `validateStatAllocation(character, config)` → points spent/remaining,
  per-stat violations (`negative-points`, `derived-stat`), per-skill `skillViolations`, verdict.
  Keyed by stat id and by skill id. The pool is **derived** since TICKET-RES-02:
  `level × const.points_per_level`, so it takes the whole character (the level comes from their
  experience) and both money numbers are `FormulaResult`s that carry the level's error rather than
  substituting a number. An unpriceable pool is `isValid: false`, not unlimited. **`pointsSpent` sums
  the stat boxes *and* the skill boxes since TICKET-RES-05** — the sheet's one `Points Spend`
  (`level × 3 − Points to Use`), so skill investment is no longer free; only skills the ruleset
  actually defines are charged, and a negative one is a `skillViolation` rather than a refund. The
  three collectors behind it (`collectStatSpend`, `collectSkillSpend`, `derivePointBudget`) are
  module-private; the validator is the orchestrator. The creation wizard, the sheet, both
  `characterStore.setInvested*Points` actions, `dmActions.setGrantedPoints` and the server's two
  invest routes all read this; none of them re-sums anything. **The name is inherited** — it prices
  both spends and is on TICKET-DX-09's list to rename. Since TICKET-ARC-02 it also returns `gains` — one row per
  investable stat with its affinity, its points and what they bought — so a surface renders
  "7 points in Char → +9" without touching the curve, and refuses an `unpriceable-gain` rather than
  letting a spend the table cannot value be saved.

- `dice/diceLadder.ts` — `decomposeValue(value, ladder)` → `{ counts: [{ size, count }], flat }`
  (TICKET-ROLL-03): Concept 07's signature mechanic, turning one number into a dice pool by walking
  a configured `DiceLadder`'s `dieSizes` greedily, largest first, with the leftover flat —
  `39` over `[20, 12, 6]` is `1D20 + 1D12 + 1D6 + 1`. **Total**: a negative value, a `NaN` or an
  infinity out of a broken formula, a rungless ladder and a nonsensical `maxPerDie` all come back
  flat-only rather than throwing, with `engine/validator.ts` reporting the ruleset problem. A
  **fractional** value walks like any other and its fraction lands in the flat, which is
  `ROUND`ed the sheet's way — `roundHalfAwayFromZero`, so `.5` breaks away from zero on both sides
  (TICKET-ROLL-08): `22.4 → 1D20 + 0D12 + 0D6 + 2`. Rounding is the last step and nothing re-walks
  after it, so `5.6` is a flat `6` rather than a D6. `flat + Σ(size × count)` is therefore the input
  for a whole value and the **rounded** input for a fractional one. Every
  rung is an entry even at zero — `showZeroTerms` is a *display* choice, so the walk never makes it.
  Also `formatLadderNotation(decomposition, ladder)` (TICKET-ROLL-04) — the single notation
  definition for ladder pools: `0D20 + 0D12 + 1D6 + 4`, descending, uppercase `D`, flat always
  rendered. It never sorts: a misordered ladder is the validator's error to report.
- `dice/rollDefinition.ts` — `rollPool(roll, input, config)` → `{ decomposition, notation } |
  FormulaError`. **The one place a pool is derived**, and the sheet reads *both* halves of the answer
  — the counts become the row's dice icons and the string becomes its notation — so the two cannot
  disagree. A definition whose ladder is gone comes back as a `FormulaError` naming the roll rather
  than as an empty pool. Barrelled by `dice/index.ts`.

**Nothing in `src/` rolls a die** (TICKET-ROLL-09,
[v4.1 D2](../../../docs/v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)).
`dice/diceSimulator.ts` (`rollDie`, `RandomSource`), `rollDecomposition`, `LadderRollResult`,
`rollRollDefinition`, `RollOutcome` and `DieRollResult` were all deleted with the resolver: the dice
are thrown on the table, and the app's job ends at *which dice, and how many*. `dice/` is therefore
pure **and deterministic** — there is no randomness in it to be a parameter of. What a pool is made
of is `DieCount` / `LadderDecomposition` in `diceLadder.ts`, which live beside the walk that produces
them because nothing persists or transmits them.

### The parity gate (TICKET-DX-04), across two roots since DX-07

Every ✅-confirmed derivation from the concept pages, as citation-carrying data, run through the
real engine over the real `docs/imports/` corpus. Read
[its README](../../../src/shared/engine/golden/README.md) before touching it — especially the rule
that a failing fixture is never fixed by editing the fixture.

- `shared/engine/golden/fixtures.ts` — the rows (`GoldenFixture` + one interface per group,
  `describeCitation`). **Imports types only**, deliberately, so it stays inside the layering and
  inside the Kernel.
- `client/integration/golden.test.ts` — the suite, **plus the sample ruleset/character builder**.
  It lives in `client/` because it drives both Zustand stores, and the Kernel may not import its
  callers; before DX-07 the same fact was a comment in its header. Adding a coverage group is a new
  array in `fixtures.ts` and one `describe`.
- `client/integration/integration.test.ts` — the other nothing-mocked suite: real stores, real
  storage, real `localStorage`, real engine.
- `client/integration/cleanBreak.test.tsx` (TICKET-DX-09) — the third: old-shape bytes in
  `localStorage`, driven through the real service and stores to `IncompatibleDataNotice` and its
  backup offer, plus the current-shape case that stops the refusals passing vacuously. This is where
  v4.0's [D6](../../../docs/v4.0_sheet_parity/overview.md#d6--no-backwards-compatibility-v40-is-a-clean-break-user-2026-08-29)
  is asserted rather than assumed; `useAppHydration.test.tsx` proves only that the *hook* routes a
  thrown `StorageSchemaError`, because it mocks the loaders that throw it.

## Services — split across two roots (TICKET-DX-07)

All three modules are the **reference-form boundary** (TICKET-REF-01): what they write holds
id-resolved references, what they hand back holds the ruleset's current spellings. The seam
between the roots is exactly *"does this touch a browser API"*.

**`src/shared/services/` — pure, and the server reuses it verbatim:**

- `importExport.ts` — `serializeConfiguration` (Configuration → JSON text),
  `validateConfigurationShape` (shape check on untrusted JSON, returns `ValidationResult`),
  `importConfiguration` (parse → version gate → validate → display form), plus the
  `ImportExportError` / `ValidationError` / `SchemaVersionError` classes and the retired-field
  table. The `Shape` suffix (CR-21) separates it from `engine/validator.ts`'s
  `validateConfiguration`, which checks *referential integrity of a loaded config*. Complementary,
  both run on an import.
  `importExport.ts` also exports `assertSupportedSchemaVersion` (TICKET-RUL-01) — the version gate
  pulled out of `importConfiguration` so the server refuses a stale document with the *same*
  sentence the Import button produces, rather than a second copy of it — and
  **`importParsedConfiguration`** (TICKET-IO-04), which is the whole import chain with the
  `JSON.parse` taken off the front, so `POST /api/rulesets/import` runs the browser's three gates in
  the browser's order rather than a second chain beside it.
- `characterShape.ts` — `isReadableCharacter` (moved out of `client/services/storage.ts`, which now
  imports it) and `uploadedCharacterErrors` (TICKET-IO-04). *Can this build read this stored
  character?* is a question both roots ask about the same records — the browser on load, the server
  on upload — and two answers to it is how a browser that refuses a roster and a server that happily
  stores it end up in one app. Deliberately **not** `validateConfigurationShape`'s counterpart: it
  checks the three strings a row is stored under plus the four sanctioned pieces of player state,
  and nothing derived, because nothing derived is accepted.
  **Two functions, not three, since TICKET-DX-09**: `purseFromStoredWallet` — the `wallet` → `purse`
  adapter and the tree's last conversion path — is gone, because `isReadableCharacter`'s
  `composedItems` requirement made it unreachable. Nothing rewrites an old record on the way in
  anywhere in this codebase; the version gate refuses it and `IncompatibleDataNotice` offers a backup.
- `copyConfiguration.ts` — `copyConfiguration(source, options)` and `copyName(name)`
  (TICKET-RUL-03). The **only** deep copy of a `Configuration` in the tree, and deliberately so:
  GAM-01's Snapshot is the same operation with a different destination and must not reach for its
  own. Entity ids are **kept** — they only have to be unique within a document, and regenerating
  them would mean re-implementing `references.ts`; what is replaced is the ruleset's own id, which
  is the one identity that leaves the document.
- `formula/scoping.ts` — which references a formula may use, as data. **`FormulaOwner` is a const
  object since TICKET-SPL-03** (`FORMULA_OWNER.STAT` / `.CURVE_GENERATOR` / `.ROLL_INPUT` /
  `.SPELL_EFFECT`) — the *no bare string-union types* rule paid on a union this ticket added a member
  to. `spell-effect` sees exactly what `roll-input` sees (`stats`, `skills` including `.bonus`,
  `const`, `curve`, plus stat abbreviations), read off the xlsx's own effect formulas; `skills` is
  safe there where it is a cycle on `stat`, because an effect is read at **display** time after both
  calculator passes and nothing in a ruleset can reference a spell.
- `playerActions.ts` — **every rule behind a write a Player makes to their own sheet**
  (TICKET-PLY-01): `investInStat`, `investInSkill` (both budgeted against the one pool since
  TICKET-RES-05, through one shared `affordabilityRefusal` that **names the overspend** and lets any
  change *lowering* the total spend through, so an over-budget sheet can always be refunded),
  `chooseFocusSkills` (TICKET-SKL-05 — the **whole list** of picks rather than one slot, because the
  multiplier is a sum over the slots and a slot-addressed write would need an empty-slot sentinel
  stored on the character; what may be in it is `focusSkills.focusPickRefusal`, the same call
  `characterCreationErrors` makes), `setResourceValue`, `adjustResourceValue`,
  `resetResourceToMax`, `equipToSlot`, `unequipSlot`, `composeBuild`, `discardBuild`,
  `addLearnedSpell` / `removeLearnedSpell` / `spendSpellCost` (TICKET-SPL-02, reshaped by
  TICKET-SPL-04 — the last is a **resource spend, not a roll**, and takes `(character, config,
  spellId)`: **the pool left the signature**, because the *spell* now carries `{ resourceStatId,
  amount }` costs and the caller names nothing (v4.1 D3). It refuses four things, each with its own
  sentence — a spell the ruleset has not got, one not in the book, one the ruleset does not **price**
  (`mighty fortress`'s swapped columns: a 0 would be an invented number), and one the pools cannot
  pay for, with **every** shortfall named. Rows are aggregated by pool before anything is compared,
  and the accepted write is **one spread over `currentResourceValues`** rather than a chain of
  `adjustResourceValue` calls — that helper clamps to the derived maximum, which would let a cast
  quietly over-spend a pool standing above a fallen one (v3 Req 41.2). The refusal deliberately parts
  from `setResourceValue`, which stays open at the bottom for Req 14.4;
  `removeLearnedSpell` takes no ruleset at all, so a force-deleted spell is still clearable).
  `poolFor(config, statId)` is the shared *is this a pool* lookup behind the three resource actions
  and the cast, returning the `Stat` or the sentence — a `Stat | string` union `typeof` narrows,
  which is what lets a refusal name the pool without looking it up twice. **The four
  inventory actions speak `ComposedItem.id`s since TICKET-INV-05**, `composeBuild` excepted — it takes
  the whole record to make, identity included, and checks all three picks (a template the ruleset
  has, a material at a rung its family actually holds, and a gem the same or no gem at all), refusing
  rather than clamping. **They went from six to four in TICKET-INV-06**: with the Backpack derived
  (`backpackOf`), *wear* and *equip* are one act and *stow* and *unequip* are one act, so
  `moveItemToMisc` / `moveItemToEquipment` / `emptySlot` / `addToPack` / `removeFromPack` collapse
  into these. Taking a thing off keeps it (it is in the bag by not being worn); `discardBuild` is the
  only one that destroys, and it refuses a build being worn. Each takes a `Character` (and the ruleset where the rule needs
  one) and answers `PlayerActionResult` — either the new character **plus what the value was and
  became**, or a `refusal` sentence. Moved out of `characterStore` so the server could call the same
  rules rather than a second copy (D5); the store's actions are now three lines each. **The names
  here describe the document and `PLAYER_ACTION`'s describe the act** — `equipToSlot` is the rule,
  `equip-item` is the route, and keeping them apart is what stopped `fallow` reporting six duplicate
  exports. Before/after is produced here because only this module knows what each action moved.
- `dmActions.ts` — **every rule behind a write the *Dungeon Master* makes to a character**
  (TICKET-DM-01): `addExperience`, `removeExperience`, `setLevelExperience`, `setGrantedPoints`, and
  `setDreamLevel` (TICKET-RES-04 — the User ruled that the DM raises the dream level, on the surface
  that already awards experience; below 1 is refused with the floor named, and the before comes from
  `dreamLevelOf` so a character who never had one reports 1).
  `playerActions.ts`'s counterpart, with the same `PlayerActionResult` shape and the same
  names-describe-the-document rule (`DM_ACTION`'s values describe the act). **The local sheet calls
  it too** — signed out there is no DM, and the person awarding their own experience is the same act
  with one person playing both parts, so `characterStore.awardExperience` runs
  `addExperience` rather than the arithmetic it used to own. A DM *setting a pool* is deliberately
  **not** here: that obeys the Player's own rule, so `routes/dm/dmSetResource.ts` imports
  `setResourceValue` from `playerActions.ts` unchanged — and `routes/dm/dmAdjustResource.ts`
  (TICKET-DM-03) imports `adjustResourceValue` the same way, which is the whole argument for adding
  that route rather than having a quick action compute `current − 7` in the browser.
  **TICKET-DM-02's six routes are all on that side too** — the purse pair and the four pack acts call `setPurseAmount`, `adjustPurseBy`,
  `composeBuild`, `discardBuild`, `equipToSlot` and `unequipSlot` from `playerActions.ts`, so this
  module gained nothing and *no DM bypass of the ruleset's own rules* is enforced by there being no
  second implementation. `dmRules.test.ts` is what keeps it that way.
- `freshConfiguration.ts` — `createFreshConfiguration(name)` (TICKET-RUL-01). What a brand-new
  ruleset arrives holding: Concept 05's seed constants, Concept 06's seed curves and Concept 07/08's
  ladder and four rolls. **Moved here from `configStore` rather than copied**, because v3 Req 33.3
  asks that a server-created ruleset and a browser-created one be the same ruleset — so
  `useConfigStore.initializeConfig` and `POST /api/rulesets` call one function. It exports
  `createCoreDialConstants()` and `createCoreDialCurves()` too (TICKET-CORE-02), so the backfill
  seeds from the same builders a fresh ruleset does rather than from a second table — plus
  `coreDialConstant(dial, value)` (TICKET-SKL-06), one dial as a fresh entry, which is how the store
  states a dial the ruleset has never held (the two focus ones) at a number the User typed.
- `coreDialBackfill.ts` (TICKET-CORE-02) — `backfillCoreDials(config)`: a ruleset missing a core dial
  gains it at its seed, **on read and nowhere else**. Three boundaries call it —
  `client/services/storage.ts`, `importParsedConfiguration`, and the server's `displayDocumentOf` —
  so a document reaches a store, a route or a calculator with the set complete however it arrived. It
  **adds only** (a stated dial keeps the User's value even when it equals the seed; an unusable one
  is `validateConfiguration`'s to report, never rewritten), seeds neither focus dial (v4.2 D4) nor
  `apt_value` (D1), and **returns the identical object** when nothing is missing. A Game_Session's
  pinned Snapshot is deliberately not a read path — quietly completing it would change what a table
  computes without the DM asking (v3 D7).
- `importExport.fixtures.ts` — `makeValidConfiguration()`, the one ruleset both halves' tests are
  written against; complete through `withCoreDials` since TICKET-CORE-02, so a round trip is an
  identity.
- `coreDialBackfill.fixtures.ts` — `withCoreDials(config)`, which fills a test ruleset's missing
  dials at **stable, dial-named ids**. Eight suites across both roots use it: a fixture that
  round-trips a whole document has to state all eight, or the comparison is against a completed copy
  of itself.

**`src/client/services/` — browser-only:**

- `storage.ts` — LocalStorage keys `dnd_builder_config` and `dnd_builder_characters` (the
  never-written `dnd_builder_ui_state` went in CR-39);
  `saveConfiguration`/`loadConfiguration`/`saveCharacters`/`loadCharacters`/
  `clearAllData`/`isStorageAvailable`/`getStorageSize`, plus `readStoredSnapshot()` — the one read
  that works on data this build cannot open (TICKET-IO-03) — and the `StorageError` /
  `StorageQuotaError` / `StorageParseError` / `StorageSchemaError` classes.
  See the **data-model** skill.
- `api.ts` — `apiRequest` / `apiSend` / `ApiError` (TICKET-RUL-01), the client's way of calling
  `/api/*`. **A relative path with no configurable base**, because the backend is this server (D1).
  `ApiError.code` is typed against `#shared/types/api`'s `ERROR_CODE`, so a caller branching on a
  refusal writes `ERROR_CODE.CONFLICT` and a renamed code breaks both roots at once; `ApiError.body`
  carries the details a route attached (a conflict's `currentRevision`, a shape refusal's `fields`).
  Better Auth keeps its own client for `/api/auth/*`; local mode never calls this at all.
- `liveSocket.ts` — `liveSocketUrl(location)` (TICKET-LIVE-01) **and the connection that uses it**
  (TICKET-LIVE-02). `ws:`/`wss:` chosen from the page's own protocol, host and port taken verbatim,
  path from `#shared/types/liveSocket`'s `LIVE_SOCKET_PATH`. No environment variable, no
  configurable base and no host literal anywhere in the module — asserted against its **own source
  text**, since that property decays the first time somebody adds a fallback.
  `openLiveConnection({ url, open?, random? })` is one socket, several rooms and a list of listeners,
  over a structural `LiveSocketLike` so a test drives it with no `WebSocket`; `liveConnection()` is
  the page's singleton, `liveRooms()`'s counterpart at the other end. **Rooms are
  reference-counted**, because two hooks on one sheet subscribe to the same table and the second
  unmounting must not take the first one's feed. **TICKET-LIVE-03 added the three things LIVE-02
  named and deleted the frame queue.** It reconnects on a jittered backoff (`random` is injected so
  fifty clients can be asserted exactly rather than statistically); on every open it **reconciles**
  — one `subscribe` per room it still holds, each carrying that room's `resumeFrom`, so the server
  replays what was missed — and it drops any Event whose `seq` is not greater than that, which is
  duplicate suppression and never a gap because frames arrive in `seq` order. **`resumeFrom` comes
  from the acknowledgement's `seq` and `null` means *first subscribe*, not *seen nothing***: keyed on
  the last Event it had seen, a client at a quiet table asked for nothing on reconnect and stayed
  stale, which is the gap LIVE-03's review closed. A room the server refused or took away is **not**
  re-asked for on reconnect — that would provoke a refusal per backoff and meanwhile read as
  *reconnecting* about a feed that is not coming back. Two refusals to retry are load-bearing:
  a deliberate `close()` and a `4401`. `roomView(sessionId)` is what a surface
  reads — `{ status, presentAccountIds, resyncAt }`, five statuses, with presence handed out **only**
  alongside a live status; `addViewListener` is how it hears that any of it moved.
- `liveBackoff.ts` — **how long to wait before trying again** (TICKET-LIVE-03). Pure, and separate
  from the connection because the property is about a *population*: `backoffDelay(attempt, random)`
  is half fixed and half random (`ceiling / 2 + random × ceiling / 2`), the ceiling doubling from
  `RECONNECT_BASE_MS` to `RECONNECT_CAP_MS`. Equal jitter rather than none (the stampede) or full
  (the client that retries after almost no wait). `CONNECTION_STABLE_MS` is the other half of the
  defence: the attempt counter resets only after a connection that *lasted*, so a shutting-down
  server accepting and immediately closing cannot peg every client at the base delay together.
- `liveEvents.ts` — **what a broadcast Event does to the sheet a browser is holding**
  (TICKET-LIVE-02). Pure. `applyEventToCharacter(character, event)` answers `applied` (with the
  patched character), `elsewhere` (another character, or a **retired** Event type — see
  `RETIRED_EVENT_TYPES`, which keeps a stored `roll` answerable so LIVE-03's replay does not cost a
  re-read per historical row) or `stale`
  (only a re-read can say). **An Event is applicable exactly when its `after` is one of CLAUDE.md's
  five sanctioned stored fields** — pools, experience, purse, granted points, dream level — which is
  a principle rather than a list: everything else an action changes is *structure*. The table is an
  exhaustive `Record<SheetAction, …>`, so a new action is a compile error here — and since
  TICKET-LIVE-04 there is a **second** exhaustive table, `Record<SessionEvent, LiveEventEffect>`, for
  the things that happen to a *table*: the Snapshot refresh is `stale` (the rules under this sheet
  moved) and all four membership Events are `elsewhere`, **the join included**. That arm is what
  stops a join or a leave refetching every open sheet at the table; what a membership Event does to a
  *member list* is `roster/membershipEvents.ts`'s, not this module's. `cast-spell` is the
  case that proves it must be explicit — its before/after are a **pool's** and its `target` is a
  **spell's**, so anything inferring *resource* from shape would corrupt the sheet. An applied patch
  also carries the Event's `at` into `updatedAt`, reproducing the string the server stored (one
  `Date.now()` in `applyPlayerAction`, asserted by `play.test.ts`), which is what lets the adjustment
  log follow a live change without a second mechanism.
- `rulesetSync.ts` — **the one place a ruleset edit's destination is decided** (TICKET-RUL-02).
  `persistRuleset(source, config)`: the browser home writes LocalStorage synchronously, exactly as
  v2.0 did down to letting `storage.ts`'s throw out; the account home debounces (800 ms), coalesces
  a burst into one `PUT` carrying the last state, and keeps at most one write in flight per ruleset.
  It also owns `RULESET_HOME` and `RulesetSource` — which home is open is a *destination* before it
  is a badge, so the set is declared here and `RulesetCard` renders it.
- `configFiles.ts` — `exportConfiguration` (Blob), `downloadConfiguration`,
  `downloadStoredBackup` (the raw-bytes backup behind `IncompatibleDataNotice`),
  `importConfigurationFromFile` and `readConfigurationDocument` (IO-04 — the same read stopping one
  step short of the gates, for the path where the *server* runs them). Thin: every one of them calls
  the shared half for the actual reasoning and only owns the `Blob`, the anchor and the `File`.
- `rulesetUpload.ts` — **D6's bridge between the two homes, and it only ever goes one way**
  (TICKET-IO-04). `readBrowserUpload()` reads LocalStorage through `loadConfiguration` /
  `loadCharacters` — so unreadable stored data throws the *same* `StorageSchemaError`
  `IncompatibleDataNotice` is built around rather than getting a second message (v3 Req 36.7) — and
  hands back the document in **stored** form beside the characters built on it. `importToAccount()`
  posts it; `claimUploadPrompt()` takes the once-per-Account offer. **Nothing here writes**: the
  module imports only the loading half of `storage.ts`, which is what makes "an upload copies"
  structural rather than careful.

## Server (`src/server/`)

The backend, filled by TICKET-SRV-01. Read
[its README](../../../src/server/README.md) for the rule it is filled under and the table of what
each later ticket adds.

- `entry.ts` — **every request arrives here.** `/api/*` goes to `http/apiRouter.ts`; everything
  else falls through to TanStack Start's SSR handler. `vite.config.ts` points
  `tanstackStart({ server: { entry } })` at it, and the dev server and the production build call
  the same module — one process, one origin, in both (D1). It is also *why* API route files are not
  in `client/routes/`: they never have to be, so D14's boundary needs no exception.
  **It is also the built artefact's only door** (TICKET-POL-03): the build emits one server file, so
  `start()` and `backupDatabase` are re-exported here for `scripts/serve.mjs` and
  `scripts/backup.mjs` to reach.
- `serve.ts` (TICKET-POL-03) — **the production listener.** One `node:http` server doing three jobs:
  serves `dist/client/`, bridges everything else to `entry.fetch`, and calls
  `attachLiveSocket(server)` on itself — which is LIVE-01's named debt discharged, and the reason a
  built artefact has a socket at all. Static first, then the app: the SSR handler answers
  *everything*, so a bundle file looked for after it would never be reached. Takes the fetch handler
  as a parameter, so it and `entry.ts` are not a cycle. `stopOnSignals` is separate and registered
  only by the runner, so a test starting a server leaves no process-wide listener behind.
- `http/nodeBridge.ts` (TICKET-POL-03) — `IncomingMessage`/`ServerResponse` ⇄ `Request`/`Response`,
  hand-written against Node built-ins rather than depended on. **The load-bearing detail is
  `getSetCookie()`**: iterating `Headers` combines `Set-Cookie` into one comma-joined value that no
  browser splits back, which would break every sign-in silently. `toWebRequest` is also what
  `ws/liveSocketServer.ts` upgrades through, so the translation exists once.
- `http/staticFiles.ts` (TICKET-POL-03) — finds and sends a file from the built bundle, or answers
  *miss* and lets SSR have it. Path safety is checked on the **resolved** path, so every spelling of
  `..` is already gone; `/assets/*` is immutable (content-hashed names), everything else
  revalidates.
- `env.ts` — the **only** reader of `process.env` in `src/`, asserted by a test that walks the
  tree (a *test* may assign to it to arrange an environment; nothing may read one). `ENV_VARIABLES`
  is the table; `.env.example` is checked against it; required variables are eager and a missing one
  names *every* missing key at once. `DATABASE_URL` and `BETTER_AUTH_SECRET` are the two required
  ones. **Two refusals are conditional rather than table-driven** (TICKET-AUTH-02), both failing
  closed: half an OAuth credential pair names the missing half, and a configured provider with no
  `AUTH_ALLOWED_HOSTS` refuses to start.
- `http/jacket.ts` (TICKET-POL-06) — a copy of jacket's fetch-handler snippet (its README is the
  source), wrapped around the API in `apiRouter.ts`. `JACKET_URL` switches it on, and `entry.ts`
  hands the same address to the render, where `__root.tsx` draws jacket's `s.js` tag.
- `http/AppError.ts` — the one error a handler throws on purpose: status + `ERROR_CODE` + a
  sentence. `notFound()` is deliberately the answer to both "missing" and "not yours" (v3 Req 32.5).
- `http/pipeline.ts` — `defineHandler`. A handler **returns data and throws refusals**; it never
  builds a `Response`, picks a status, or catches its own errors. An `AppError` becomes its status
  and code; anything else is a bug, logged server-side and answered with a bare 500.
  `RequestContext.account` is `null` until TICKET-AUTH-03 resolves it.
- `http/apiRouter.ts` — the route tables, keyed `METHOD /path`, and the prefix test that decides
  whether a request is API traffic at all. **Two tables since TICKET-RUL-01**: `ROUTES` is exact and
  is a map lookup; `PATTERN_ROUTES` holds the paths carrying a `:parameter` and is matched by
  segment shape, only when the exact table misses. A matched parameter is **not** handed to the
  handler — the handler reads it off `context.url`, because the alternative was widening
  `RequestScope`, which `pipeline.test.ts` guards as the *who is asking* seam.
- `routes/health.ts` — `GET /api/health`. The dullest route on purpose: every later one copies it.
  Reports database reachability and the applied migration hash (v3 Req 47.5) by asking
  `db/health.ts` — a route never opens a connection. **Unhealthy is a 503 since TICKET-POL-03**,
  because every probe branches on the status line; the report survives the refusal by riding
  `ErrorDetails`, flat and spelled as the healthy body spells it, so no handler had to gain the
  ability to pick a status.
- `routes/authProviders.ts` — `GET /api/auth-providers` (TICKET-AUTH-02). Which social providers the
  operator configured, **names only**, so the client knows which buttons it can draw. Public: the
  person who needs the answer is by definition not signed in. Spelled with a hyphen because
  `/api/auth` is delegated to Better Auth *whole*, before the route table is consulted.
- `routes/rulesets/` (TICKET-RUL-01) — `/api/rulesets`: `listRulesets` (GET, scoped by
  `requireAccount`, and the payload carries **no `data` document**), `createRuleset` (POST, seeded
  through the Kernel's `createFreshConfiguration`), `renameRuleset` (PATCH — writes the column *and*
  the document, so an export cannot carry a stale name) and `deleteRuleset` (DELETE — refused with a
  409 while a Game_Session was created from it, `?confirm=true` to go ahead, and the session stays
  playable on its Snapshot), plus `getRuleset` / `saveRuleset` (RUL-02 — the document in display
  form, and the revision-guarded `PUT`) and `copyRuleset` (RUL-03 — `POST /api/rulesets/:id/copy`,
  the first path with an *action* segment after the id). `rulesetPayloads.ts` holds what they share:
  the wire summary, the name check, the `:id` reader and the two schema-version gates — a **409**
  for a stored row this build cannot read, a **400** for a submitted document that says the wrong
  version, because those have different remedies. **One module per route on purpose** —
  `routeGuards.test.ts` scans a *module* for a guard call, so several handlers in one file would let
  one `requireOwner` stand for all of them.
  **IO-04 adds `importRuleset` — `POST /api/rulesets/import`, and it is one route serving two client
  paths.** *Import a file* and *upload this browser's ruleset* differ only in where the bytes came
  from; the server runs the Kernel's own `importParsedConfiguration` gates, mints a fresh ruleset id
  through `copyConfiguration`, and creates one character per entry in the request's optional
  `characters` array — each with a new id, a rewritten `configurationId`, and **no session**. The
  referential report rides back on the response rather than refusing the write (v3 Req 35.3). Its
  path is a **literal** in `ROUTES` rather than a pattern, because `POST /api/rulesets/:id` is not a
  route and a pattern-only lookup would answer it 405.
- `routes/uploadPrompt.ts` (TICKET-IO-04) — `POST /api/account/upload-prompt`. The one unprompted
  offer to upload, **claimed rather than read**: an `INSERT … ON CONFLICT DO NOTHING` whose answer is
  whether it inserted, so two tabs restoring one session cannot both be told yes (v3 Req 36.6).
- `routes/sessions/` (TICKET-GAM-01) — `/api/sessions`, the **second owned resource** and the room
  everything after it is scoped to: `createSession` (POST — copies the Ruleset into a **Snapshot**,
  which is D7, and seats the creator as DM in the same transaction), `listSessions` (GET, joined on
  membership and carrying no Snapshot), `readSession` (GET one — **named `readSession`, not
  `getSession`**, because `pipeline.test.ts` asserts exactly one module names that word and it is
  `auth/currentAccount.ts`), `archiveSession` and `refreshSnapshot`. `sessionPayloads.ts` holds the
  shared translation plus **`requireActive`**, which is the whole of *an archived session accepts no
  writes* — a **409**, called by every write and by none of the reads. `snapshotConflicts.ts` is the
  ticket's real content: which characters a refresh would invalidate, decided by
  `validateStatAllocation` rather than by a second notion of validity, and named from the **old**
  Snapshot because a removed stat has no name in the new one.
- `routes/entityName.ts` (TICKET-GAM-01) — `requiredName(body, subject)`. The name rule every
  aggregate's `nameFrom` wraps; extracted at the **second** caller because `fallow` measured the
  ruleset and session copies as a 25-line clone.
- `routes/invites/` (TICKET-GAM-02) — `GET`/`POST /api/invites/:code`, **the only two routes in the
  milestone reached without a membership**: you are not a Member yet, which is the point. What
  stands in for a guard is the code itself, the limiter, and four distinguishable refusals.
  `inviteCode.ts` mints one — `crypto.getRandomValues` over ten characters of Crockford's Base32
  (≈50 bits), and `normalizeInviteCode` reads `O` as `0` and `I`/`L` as `1` so hearing a code wrong
  is not a failure. `redemptionLimit.ts` is a per-Account **and** per-code bucket, in memory.
  `invitePayloads.ts` is the module to read first: **`resolveInviteFor` is the only door**, and the
  `resolveInvite` beneath it is deliberately not exported — the GAM-02 review found `GET` bypassing
  the limiter, which made an unmetered oracle of the preview route and the whole "fifty bits is
  expensive to guess" argument false. `previewInvite` answers an archived table **200 with
  `isJoinable: false`** while `redeemInvite` refuses it 409, which is the one asymmetry: *this game
  has ended* is a sentence to read, not an error to decode.
  **`redeemInvite` never spells `sessionId`** — `seatSessionMember` takes the loaded session row —
  because `routeGuards.test.ts` reads a handler naming one as *this route had better call a resource
  guard*, and this is the act that cannot. Same trade as IO-04's `insertUnseatedCharacter`.
  Beside them, `routes/sessions/issueInvite.ts` and `revokeInvite.ts` are the DM's half; **archived
  refuses issuing but allows revoking**, because a DM who archived first must still be able to
  invalidate a link they posted publicly.
  **GAM-04 closed the membership half**: `GET /api/sessions/:id/members` is the lobby (every Member
  reads it, not just the DM); `DELETE /api/sessions/:id/members/:accountId` is **remove and leave in
  one route**, because they are one act with two actors and who may ask is three comparisons rather
  than a second file; `POST /api/sessions/:id/dm` transfers the role, in one transaction that
  demotes before it promotes because `session_member_one_dm` is a partial unique index. The DM's own
  seat is refused (v3 Req 39.6) and the refusal names the way out.
  **CHAR-04 added the characters half**: `POST /api/sessions/:id/characters` builds one against the
  **Snapshot** through the Kernel's `buildCharacter` and `characterCreationErrors` — the same two
  functions the browser's store calls — and `GET /api/sessions/:id/characters` is every Member's,
  because a game is played out loud. `routes/characters/characterPayloads.ts` holds the rule the
  ticket exists for: a body carrying a **derived** field is refused *by name* rather than stripped.
- `routes/characters/` (TICKET-CHAR-04) — the Account-scoped half of a character: `GET /api/characters`
  is **every character of the caller's, seated and unseated, each resolvable to the game it plays in**
  (TICKET-CHAR-06 widened it from *only the ones at no table*; the route's own docblock states the
  overturned objection and answers it, and `MyCharacterListing` carries the tables as a sidecar so no
  other route grows a session name). `DELETE /api/characters/:id` removes one. A character *at* a
  table is refused with a 409 — GAM-04 settled that a departing player's are retained, so deleting one
  is its own ticket. The two queries behind the listing are `listCharactersForAccount` and
  `listTablesOfAccountCharacters`, and the **grouping is SQL's on purpose**: it leaves the handler
  naming no session id, which is how it satisfies `routeGuards.test.ts` by shape rather than by
  exemption.
  **PLY-01 added `readCharacter`** — `GET /api/characters/:id`, which is what makes a session
  character's sheet a page rather than a moment: the document carries its `sessionId`, so a reload or
  a pasted link can open the right Snapshot before calculating anything.
- `routes/rolls/` — **gone** (TICKET-ROLL-09). TICKET-ROLL-07 moved the dice to the server on a
  trust argument that stopped having a subject when the dice became physical
  ([D2](../../../docs/v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)):
  `POST /api/characters/:id/roll` and `GET /api/sessions/:id/rolls` both answer 404 now, and
  `apiRouter.test.ts` asserts that so a table entry cannot outlive its handler. The `event` table's
  first *read* was that log; `routes/dm/listAdjustments.ts` is the surviving example of the same
  shape — a projection of the log, narrowed in the query rather than after the cap.
- `routes/play/` (TICKET-PLY-01) — **the writes a Player makes at a table**, thirteen of them since
  TICKET-SPL-02's `learn-spell` / `unlearn-spell` / `cast-spell`,
  one module each, all `POST /api/characters/:id/<action>` where `<action>` **is** the `PLAYER_ACTION`
  value. That one string is the path, the Event's `type` and the client's call, which is what keeps
  a route, a log entry and a store action from drifting into three names for one act. Each module is
  a guard, a body read and one Kernel call; everything they share is `playPayloads.ts` —
  `applyPlayerAction`, which reads the rules from the session's **Snapshot** (never a Ruleset),
  refuses a character at no table and an archived one with a **409**, and on acceptance writes the
  character and its Event in **one transaction** (`characterRepository.recordPlayerAction`). The
  guard is **`requireCharacterPlayer`**, not `requireCharacterWriter`: a DM editing a player's sheet
  is `routes/dm/`'s, with its own Event types. `playerRules.test.ts` is the provenance check — every
  handler here imports the Kernel's rules and **none** imports `#shared/engine/` directly, because
  that is where a second implementation starts.
- `routes/dm/` (TICKET-DM-01) — **what the DM does to a character they do not own**, fifteen writes
  and one read. Same shape as `routes/play/` with a different guard: `POST /api/characters/:id/<action>`
  where `<action>` is a `DM_ACTION` value — `dm-award-experience`, `dm-deduct-experience`,
  `dm-set-level`, `dm-grant-points`, `dm-set-resource`, **`dm-adjust-resource`** (TICKET-DM-03, the
  fifteenth and the only route a quick action needed that did not exist: `dm-set-resource`'s **delta**
  counterpart, exactly as `dm-adjust-purse` is `dm-set-purse`'s, running `adjustResourceValue`
  unchanged — the Player has had the pair since PLY-01 and the DM had only the setter, because
  `routes/play/adjustResource.ts` is behind `requireCharacterPlayer` and 404s for a DM. **v3 Req 49.3
  was amended for it**: what that requirement forbids is a route with a *rule* only a quick action can
  reach, not a second caller of a shared one), `dm-set-dream-level` (TICKET-RES-04, the
  sixth: the one `dm-set-*` whose body *is* what gets stored, because nothing derives a dream level),
  and **`dm-grant-passive` / `dm-revoke-passive`** (TICKET-PAS-01 — a **pair** rather than one
  whole-list `dm-set-passives`, because the revoke deliberately consults no ruleset and so can clear
  an id the catalog has lost; a list write validating every id would refuse that very edit). Those two
  are also the only door: there is **no player route** to `Character.passiveIds`, which is what *a
  Player cannot self-grant* means at a table. **TICKET-DM-02 added the last six** and finished v3 Req
  42.5: `dm-set-purse` / `dm-adjust-purse` (a total and a delta, spelled `amount` and `delta` so a
  mis-routed body cannot be silently — and expensively — valid), and `dm-build-item` /
  `dm-drop-item` / `dm-equip-item` / `dm-unequip-item`. **Not one of the six adds a rule**: each calls
  the `playerActions.ts` function its player counterpart calls, so a mismatched slot is refused for
  the DM in the Player's own sentence. Four inventory routes rather than two because `discardBuild`
  refuses a build the character is **wearing** — without the unequip a DM could not remove one at all.
  The purse pair is the only one of the six with **no player counterpart**: money at a table is the
  DM's, as experience is. The **`dm-` prefix is load-bearing**: both
  kinds of Event share the `type` column, so a DM's *set-resource* and a Player's have to be tellable
  apart by a reader six months later. They reuse `playPayloads.applyPlayerAction` whole rather than
  growing a second pipeline — it is the same operation, and the guard is the difference. The guard is
  **`requireCharacterDM`**, which is `requireCharacterWriter` minus the *owner* exactly as
  `requireCharacterPlayer` is that guard minus the DM. `dm-set-level` is the one route whose body
  names a level and it stores **none**: the server prices it off the Snapshot's `xp_thresholds` curve
  and writes *experience* (D9). `GET /api/characters/:id/adjustments` reads the history back for the
  owner and the DM alike (v3 Req 42.7), narrowed to that character **in the query** so a busy table
  cannot drop somebody's own log off the cap. `dmRules.test.ts` is the provenance check, plus the one
  `routeGuards.test.ts` cannot make: that every write is behind the *DM* guard rather than the writer
  guard a Player also passes.
- `routes/invitations/` (TICKET-GAM-03) — the **addressed** invitation, and the first collection in
  the app scoped to an **Account** rather than to a ruleset or a session: an invitee is not a Member
  of the table that wrote to them, so there is no session id they could put in the path.
  `GET /api/invitations` is what is waiting for you, `POST /api/invitations/:id/accept` and
  `/decline`, `DELETE /api/invitations/:id` is the DM taking one back. `invitationPayloads.ts` holds
  `inviteStateOf` — the five states are **derived from four timestamps** rather than stored, and
  `settledRefusal` turns each into its own sentence (v3 Req 38.4). The DM's half lives next door as
  `routes/sessions/inviteByEmail.ts` and `listSessionInvites.ts`, because that half really is about
  *this table*. **No mail is sent, ever** (D12), and since GAM-03 that is a dependency-cruiser rule
  — `the-server-sends-no-mail` — rather than a paragraph.
- `auth/` (TICKET-AUTH-01, TICKET-AUTH-02) — identity, and **only** identity; authorization is
  AUTH-03's and lives outside it. `authServer.ts` configures Better Auth (what is switched off and
  why is in its header); `authRoutes.ts` delegates the `/api/auth` subtree and adds the per-address
  sign-in limit `signInRateLimit.ts` owns; `currentAccount.ts` resolves the cookie to an Account or
  to nobody, once per request. AUTH-02 adds `socialProviders.ts` (env credentials → the library's
  config block, each provider independently optional) and **`identityRules.ts`** — the one
  provider-agnostic rule path v3 Req 31.7 asks for, reached through Better Auth's single
  `user.validateUserInfo` gate, refusing a provider profile with no email or an unverified one.
  **AUTH-03 adds [`guards.ts`](../../../src/server/auth/guards.ts), and it is the only module that
  decides *may they*** — `requireAccount`, `requireOwner`, `requireMember`, `requireDM`,
  `requireCharacterWriter`, and GAM-03's **`requireInvitee`**, the odd one: an invitee owns nothing
  and sits at no table, so what stands in for ownership is that the invitation's `email` matches the
  one their Account registered. **GAM-04 changed `requireCharacterWriter`**: it asks whether the
  **owner** still holds a seat before it asks anything about the caller, so a departed Member's
  Characters are read-only for everybody — the DM included — which is what retention means
  (v3 Req 39.3). Two refusals and the line between them is the design: **401 before any
  lookup** (so it says nothing about the resource, and the client can offer sign-in), **404 for
  everything after** — wrong Account, non-member, player-asking-for-DM and missing id are one
  answer, which is v3 Req 32.5. Each guard returns the loaded row so a handler does not fetch
  twice. `routes/routeGuards.test.ts` walks every module containing `defineHandler(` and fails on
  one that reads an owned identifier without calling a guard.
  **AUTH-04 adds `sessionLifetime.ts`** — the idle window, the absolute ceiling and identifier
  rotation, as pure functions so they can be tested by driving a clock. The trick the whole design
  rests on: renewal writes `min(now + idle, createdAt + absolute)`, which makes the ceiling an
  *ordinary expiry* the library already refuses everywhere.
- `db/` (TICKET-DB-01) — `client.ts` owns the `better-sqlite3` connection (`foreign_keys = ON`,
  WAL) and `createDatabase(':memory:')` is what every test opens; `schema.ts` is the Drizzle schema
  and the place the document-vs-table decision (D4) and each cascade rule are written down;
  `migrate.ts` applies `migrations/` at start-up, forward-only, each file in a transaction.
  `yarn run db:generate` writes a new migration after a schema edit.
  **`authAdapter.ts` is a wrapper, not a pass-through, since AUTH-04.** It applies the session rules
  `authServer.ts` hands it to four adapter operations — `create`, `findOne`, `findMany`, `update`
  and `delete` — because the adapter is the only seam with the stored row and the pending write in
  hand at once. `findMany` and `delete` are both needed for one thing: Better Auth signs out by the
  token the **cookie** carried, and looks the row up with `findMany` before deleting it.
- `repositories/` — **the only code that issues queries.** Handlers call repositories; they never
  build SQL or touch Drizzle, and TICKET-DX-08 makes that a dependency-cruiser rule. DB-01 landed
  `rulesetRepository` (including the revision guard: the check and the increment are one statement,
  so the loser of a race updates zero rows) and `eventRepository` (append-only, `seq` unique per
  session by constraint); AUTH-03 added `gameSessionRepository` (membership by session + account)
  and `characterRepository`, both read-only until GAM-01 and CHAR-04. Each later ticket adds its own
  aggregate. **RUL-01 added the four a handler actually calls**: `listRulesetsByOwner` (which does
  not select `data`), `renameRuleset`, `deleteRuleset`, and `countSessionsFromRuleset` on the
  session side, which is the whole of Req 33.7's delete guard.
  **IO-04 added `insertUnseatedCharacter`** (a character owned by an Account and at **no** table —
  `session_id` became nullable in migration 0003) and `accountPromptRepository.claimUploadPrompt`.
  **GAM-01 filled out `gameSessionRepository`**, which had held one read since AUTH-03:
  `insertGameSession` (the session and its DM's `session_member` row in **one transaction** — a
  session whose membership row failed is a table its own DM is locked out of, because `requireDM`
  reads that table and not `dm_account_id`), `findGameSession`, `listSessionsForAccount` (joined on
  membership, `snapshot` deliberately unselected), `updateSessionSnapshot`, `archiveGameSession` and
  `charactersInSession`.
  **GAM-02 added `sessionInviteRepository`** (`issueSessionInvite` — revoke-then-insert in one
  transaction, so reissuing is what retires the previous code; `findInviteByCode`;
  `activeInviteForSession`; `revokeSessionInvites`) and `gameSessionRepository.seatSessionMember`,
  which is **idempotent by constraint**: `ON CONFLICT DO NOTHING` plus a read-back returning
  `{ membership, joined }`, so a double-clicked invite link cannot race itself into a second row.
  **GAM-03 split `session_invite` into two kinds of row and every query says which it means**:
  a *shared door* has a `code` and `email IS NULL`; an *addressed letter* has an `email` and
  `code IS NULL` (nullable since migration 0004), so there is no second way to redeem one. The two
  places `email IS NULL` is load-bearing are `activeInviteForSession` and `revokeSessionInvites` —
  reissuing the code must not withdraw four letters, and the DM's code panel must not show one.
  `findInviteByCode` needs no such clause: an addressed row's `code` is `NULL` and `= ?` never
  matches it. It also added `insertAddressedInvite`, `findSessionInvite`,
  `pendingInviteFor`, `listAddressedInvites`, `listPendingInvitationsFor` (keyed on the **address**,
  which is what makes an invitation sent before the Account existed surface the moment it does) and
  the three settle writes, plus **`accountRepository`** — an address book over Better Auth's `user`
  table, read-only, because identity is the library's to write.
  **GAM-04 added the membership writes**: `listSessionMembers` (left-joined on the Account, so a
  seat outlives a missing profile), `departedCharactersInSession`, `removeSessionMember` — which
  touches **only** `session_member`, and that *is* the retention rule rather than a `WHERE` somebody
  has to remember — and `transferDungeonMaster`, one transaction over three rows, demoting before
  promoting because the partial unique index allows one `dm` per session.
  **Every function takes its connection as a defaulted *last* parameter** — `findRuleset(id)` in
  production, `findRuleset(id, database)` in a test. That is not style: the same rule that keeps
  queries here forbids a handler from importing `db/client`, so a connection-first signature is one
  no route can call. AUTH-03 converted DB-01's two to match.

- `ws/` (TICKET-LIVE-01) — **the live socket**, and the transport only. It carries traffic since
  TICKET-LIVE-02, but nothing here decides what an Event *is*: `events/liveEventFrame.ts` is the one
  module that composes one. Four modules and the split between them is the design:
  - `rooms.ts` — one room per Game_Session, `Map<sessionId, Set<LiveConnection>>`, with `join`,
    `leave`, `forget`, `broadcast`, `evictMember`, `closeAll` and `roomCount`. **It imports `ws` not
    at all** — and that is a **dependency-cruiser rule**, `the-socket-library-has-one-importer`, not
    a promise: a `LiveConnection` is three members (`accountId`, `send`, `close`), which is what
    makes every room property assertable against plain objects, and a single type-only `WebSocket`
    import would end that silently. An empty room is *deleted*, so a long-running server holds no
    Set per table ever played. `evictMember` **leaves the room and closes the socket only if that was
    its last room** — one browser holds one socket across every table it watches, so closing outright
    would darken table B because a seat at table A was removed — and since TICKET-LIVE-03 it **tells
    that connection which room it lost** (`ROOM_CLOSED`) before removing it. **Presence is announced
    by the mutators themselves** (LIVE-03): every `join` / `leave` / `forget` / `evictMember`
    broadcasts the room's membership when the **Account** set changed, so a membership change and its
    announcement are one path and a second tab of one person announces nothing. There is deliberately
    no `membersOf` on the interface — a registry that hands its state out is one somebody reads
    instead of broadcasting to, and presence read *at* a moment is the stale number the whole ticket
    is against. `closeAll` announces nothing. `liveRooms()` is the process singleton (`setLiveRooms`
    mirrors `db/client`'s `setProcessDatabase` for tests).
  - `subscription.ts` — the socket's **whole inbound surface**. Two verbs, `subscribe` and
    `unsubscribe`; anything else is dropped and logged before it can reach a repository (D8). The
    subscribe calls **`requireMember` from `auth/guards.ts`, unmodified** — there is no
    `findSessionMember` call anywhere under `ws/` — and maps every `AppError` onto one refusal
    payload carrying no reason, so *no such session* and *not a Member* are the same answer
    (v3 Req 32.5). A refusal is a **message**, not a close: one socket may hold several rooms, and
    closing on a bad id would let a caller read the outcome off the connection state. Since
    TICKET-LIVE-03 a subscribe may carry `afterSeq`; `decodeSubscribe` validates it as a non-negative
    integer and **refuses the whole frame** otherwise, because admitting a client and silently
    skipping its catch-up is a gap nobody can notice.
  - `replay.ts` — **what a reconnecting client missed, or the instruction to stop asking**
    (TICKET-LIVE-03, v3 Req 44.6). `replayTo(connection, sessionId, afterSeq, latest?)` is bounded to
    **one catch-up per room per connection** (`caughtUp`, a `WeakMap` keyed on the connection so an
    entry goes when the socket does) — validating `afterSeq` as a value said nothing about how often
    it may be sent, and a replay is not idempotent the way a join is. It asks
    `latestEventSeq` — or takes the head its caller already read — sends a `RESYNC` carrying it when the gap exceeds
    `REPLAY_WINDOW_EVENTS` (200, a documented constant — TICKET-POL-03 owns deployment knobs), and
    otherwise sends `eventsSince` through `liveEventFrame`. **Gapless because the whole subscribe is
    one synchronous turn**: nothing on the path from `requireMember` to the last frame is awaited, so
    no broadcast can interleave — a property that would die silently if any of it became `async`,
    which is why the module says so and `subscription.test.ts` asserts the shape.
  - `liveSocketServer.ts` — `attachLiveSocket(httpServer, rooms?)`, the **only** module importing
    `ws`. `noServer: true`, a 4 KiB `maxPayload`, and an `upgrade` listener filtered to
    `LIVE_SOCKET_PATH` so Vite's own HMR socket on the same listener is untouched. Identity is
    resolved **on the upgrade** by the same `accountFromRequest` the pipeline uses; a connection
    that fails gets close code `4401` with **no message listener and no room joined** — but it *does*
    get an `'error'` listener, which is not a concession: `handleUpgrade` wires the frame receiver
    before the close, and an `'error'` with no listener is a `throw` that ends the process. Keepalive
    is protocol `ping`/`pong`. Its header records the **`sameSite: lax` reliance** that is what
    actually stops a cross-site handshake, and why an `Origin` check reading `AUTH_ALLOWED_HOSTS`
    would be worse than useless on the default deployment.
  - The wire contract — path, close codes, message types — is `#shared/types/liveSocket.ts`, because
    both ends read it.
  - **Attached in both environments, by two callers** — `entry.ts` is handed a `Request` and never
    sees a listener, so neither is it: `scripts/live-socket.mjs` (a Vite plugin) under `yarn dev`,
    and `serve.ts` against the build (TICKET-POL-03). The upgrade becomes a `Request` through
    `http/nodeBridge.ts`'s `toWebRequest`, the same translator every HTTP request uses; it had its
    own copy until POL-03 needed one too.
- `events/` (TICKET-LIVE-02) — **`recordEvent.ts`, and the whole folder is that one function.** It
  is the only code path in `src/server/` that puts a row in `event`, and it broadcasts every row it
  writes to that session's room, so *an Event is written* and *the table is told* are one act. It
  **injects** the appender into the five repository writes that carry an Event alongside something
  else — `recordPlayerAction`, `refreshSessionSnapshot`, and TICKET-LIVE-04's `seatSessionMember`,
  `removeSessionMember` and `transferDungeonMaster` — rather than letting them import one, which is
  what makes `appendEvent(`/`appendEventWithin(` a **single call site** the tree-walk in
  `eventFanOut.test.ts` asserts as an equality. It cannot own the transaction
  (`queries-belong-to-repositories` keeps it away from Drizzle) and does not need to: the repository
  returns both rows and the publish happens after commit, wrapped, because a fan-out that threw
  would report a committed change as a failed one. **Six production callers**:
  `routes/play/playPayloads.ts` (which is all 28 sheet actions), `routes/sessions/refreshSnapshot.ts`,
  and LIVE-04's four membership routes — `routes/sessions/removeMember.ts`,
  `routes/sessions/transferDm.ts`, `routes/invites/redeemInvite.ts` and
  `routes/invitations/acceptInvitation.ts`. `eventFanOut.test.ts`'s count is derived from a
  `NON_SHEET_WRITERS` list naming each of the five that are not sheet actions, so a sixth has to be
  named there rather than absorbed into a number — and TICKET-ROLL-09 is the proof that was worth
  doing, since deleting the roll route shortened the list and the assertion re-derived itself.
  `eventAlone`, the writer for a caller with nothing else to record, went with that route: it had one
  consumer and no second.
  - `liveEventFrame.ts` (TICKET-LIVE-03) — the row → frame projection, hoisted out of `recordEvent`
    when replay became a second way an Event reaches a client. **The only module in `src/server/`
    that composes a `SERVER_MESSAGE_TYPE.EVENT` frame**, asserted by `eventFanOut.test.ts` as an
    equality: two projections that have to agree is a drift with a date on it. It replaces LIVE-02's
    prose claim that nothing but `recordEvent` may *send* a frame, which was the right instinct
    stated too widely and never checked.

Server tests call handlers directly with a `Request` and **never boot Nitro** —
`vitest.config.ts` still omits `tanstackStart()`, for the reason its own header records. **A socket
needs a listener, and a listener is not a framework** (TICKET-LIVE-01): `ws/liveSocketServer.test.ts`
creates a bare `node:http` server, hands it to `attachLiveSocket`, and drives real `ws` clients with
real Better Auth cookies over loopback. No route tree, no SSR handler, no Vite, no build.

## Scripts (`scripts/`)

Node-only tooling, outside the app bundle. Three files build the sheet-import corpus:

- **`xlsx.mjs`** — reads the checked-in `.xlsx` with no dependency: a ZIP walker over `node:zlib`
  and a scan of the sheet XML for `<c>` elements. Returns cached **values** and, where a fragment
  needs the source rather than the answer, **formulas** (`readSheetCells`).
- **`build-fragments.mjs`** — writes all fifteen fragments in `docs/imports/` from the workbook:
  `yarn run sheet:source`. **This is where a fragment's rows, provenance and notes are authored** —
  the JSON is output, and a hand-edit to it is lost on the next run.
- **`build-sheet-import.mjs`** (plus a hand-written `.d.mts` so the test can import it under `tsc`)
  — merges those fragments into `docs/imports/ducklets.json`: `yarn run sheet:import`.

`src/shared/services/sheetImport.test.ts` re-runs the merge in the suite, fails on drift, and runs
the referential report over the result. See
[docs/imports/README.md](../../../docs/imports/README.md).

Three more are Vite plugins loaded by `vite.config.ts` (each with a hand-written `.d.mts`, since they
are plain ESM):

- **`no-server-in-client-bundle.mjs`** (TICKET-DX-07) — fails the build if any `src/server/` module
  reached the emitted chunks, asserted against Rollup's module list rather than the source tree.
- **`live-socket.mjs`** (TICKET-LIVE-01) — `apply: 'serve'`. Loads `src/server/ws/` once the dev
  server is listening and calls `attachLiveSocket(server.httpServer)`, because Vite owns the HTTP
  listener in development and `src/server/entry.ts` never sees one. It contains the attachment and
  no rules; the production half is `src/server/serve.ts`.
- **`server-migrations.mjs`** (TICKET-POL-03) — `apply: 'build'`, scoped to the `ssr` environment.
  Emits `src/server/db/migrations/` beside the built server, which is where `db/migrate.ts` resolves
  it from; the set comes from drizzle's journal, so an unregistered `.sql` is not shipped as a
  migration and a journal entry with no file fails the **build** rather than an operator's first
  start-up.

And two are the operator's doors into the built artefact — plain runners, not plugins:

- **`serve.mjs`** (TICKET-POL-03) — `yarn start`. Defaults `NODE_ENV` to production when nothing set
  one (**blank counts as unset**: `--env-file` runs first, and a `.env` copied from the example
  would otherwise force development and silently drop `Secure` from the session cookie), imports
  `dist/server/entry.js` and calls `start()`. A named start-up refusal — a missing variable, a failed
  migration — is printed as its message rather than as a stack dump.
- **`backup.mjs`** (TICKET-POL-03) — `yarn run db:backup <file>`, calling the bundle's
  `backupDatabase`, so a backup and the server it copies can never disagree about which file they
  mean. **Importing the bundle migrates nothing**, which is what lets a backup be taken when
  start-up cannot succeed — the case an operator needs it most.
- **`refusals.mjs`** (TICKET-POL-03) — what both runners print when the artefact refuses: a named
  refusal is a sentence, an unnamed one keeps its stack, and a missing `dist/` says *run
  `yarn build`* rather than four frames of module resolution.

## Components (`src/client/components/`)

**`ui/` — base primitives.** One folder per component holding `Name.tsx`, `Name.style.ts`,
`Name.test.tsx`. Current set: Button, Input, Select, Textarea, Checkbox, Card, Label, Text,
FormField, Dialog, Menu, Combobox, Highlight, FormulaEditor, ValidationReport, ErrorChip — **read
`ui/index.ts` for the live list**. They carry intrinsic styling only (colors, typography, padding,
borders, states); margin, flex/grid, and positioning arrive from the caller's `className`.
`libraryConventions.test.ts` enforces all of that by walking the folder, so a new primitive is
covered without editing the test — **and since TICKET-UI-02 it also looks *outside* `ui/`**, failing
on any feature component that renders a raw `<button>`, a raw `<select>` (added by TICKET-UI-03) or
a hand-rolled `role="menu"` (Requirement 21.4, whose evidence can only live in the library's
consumers). **TICKET-POL-05 added a fourth outward-looking case**: nothing under `components/` or
`routes/` — the library included — may hand the DOM a string of markup, which was true with zero
exceptions the day it was written and is what keeps `Highlight` building React children.

**A component may be split into dotted parts.** `Name.tsx` is the component; `Name.<part>.tsx` or
`Name.<part>.ts` is a piece of it — `Combobox.sheet.tsx`, `Combobox.filter.ts`,
`Glyph.catalogue.ts`. A part owes **no** `.style.ts` (it draws with its component's) and **no barrel
entry** (the library's public surface is the component, not its innards), and
`libraryConventions.test.ts` encodes exactly that split, including a case asserting a part exists and
stays private. Reach for one when a component file grows past comfortably reading in one sitting.

**`popover.style.ts`** sits loose at the root of `ui/`, not in a component folder: it holds
`popoverSurfaceStyles`, the parchment sheet that `Menu`, `Combobox` and `FormulaEditor` are all
drawn on. Surface only — each of the three keeps its own `absolute`, `z-` and margin, because where
a sheet hangs and what it sits above genuinely differ per popover.

**`Menu`** (TICKET-UI-02) is the row-actions primitive: a ⋮ trigger — or whatever `triggerContent`
the caller supplies, because TICKET-NAV-04's is an avatar — over a list of `{label, onSelect, tone}`
items, one of which may be `MENU_ITEM_TONE.DANGER`. Eighteen call sites across sixteen configuration
cards, and the three table tickets (MAT-04, ITEM-03, RACE-05) hang their row actions off it rather
than inventing per-table buttons. Three things worth knowing before touching it:

- **It is the popover-anchoring exemplar**, and it resolves Requirement 21.3 without claiming a new
  exception: the root wears nothing but the caller's `className`, an inner anchor wears `relative`,
  and every `absolute`/`z-`/margin lives on the popover — `FormulaEditor`'s shape, copied
  deliberately. `Menu.test.tsx` asserts that split against `Menu.style.ts`'s own source.
- **The ⋮ is a literal character, not a `Glyph`.** `GLYPH_NAMES` is *persisted* vocabulary
  (`EquipmentSlotPlacement`, validated on import), so a decorative menu icon has no business in it.
- **Its keyboard contract is deliberately bounded**: arrow traversal with wrap, Escape closing and
  restoring focus, outside-press closing without stealing focus, Tab leaving. No Home/End, no
  typeahead, no `aria-activedescendant`, no submenus — nothing needs them yet.

**`Combobox`** (TICKET-UI-03) is the searchable picker: a trigger showing the current choice, a
filter box, and the filtered options. It takes the same `{value, label}[]` `Select` takes, but
reports **a value rather than an event** (`onChange: (value: string) => void`), so a
react-hook-form field registers it through `Controller` rather than `register`. Eighteen call sites
across configuration, creation and play. Four things worth knowing:

- **Which pickers are this and which stay `Select` is a stated rule, not a per-site judgement**: *a
  picker whose options come from the ruleset is a `Combobox`; a picker whose options come from the
  code is a `Select`.* Provenance, checkable by reading the `options` expression. Nine `Select`s
  survive on that rule, one of them — `EquipmentSlotTile`'s `opacity-0` overlay across a 110px tile —
  as a **named exception**, since a rule about provenance cannot see an invisible control.
- **It is not `Menu` with a text box, and the divergence is structural.** `Menu` moves DOM focus
  between items; a `Combobox` must keep focus in the filter box or typing stops working, so the
  highlight moves by **`aria-activedescendant`** instead. That is why nothing was extracted between
  them beyond the shared surface.
- **The sheet flips upward when it would be clipped**
  ([`Combobox.placement.ts`](../../../src/client/components/ui/Combobox/Combobox.placement.ts)),
  measured against the nearest clipping ancestor at open time. `Dialog` is `overflow-hidden` around
  an `overflow-y-auto` body, and a field low in a long form had two thirds of its list below the
  fold. It does **not** portal to `document.body`.
- **Escape uses `stopImmediatePropagation`** so a form dialog around it survives being dismissed.
  See the `coding-conventions` skill and CLAUDE.md's *Verifying* section for why the obvious
  `stopPropagation` does nothing in this app.
- **A smaller control is `size="sm"`, never a `className`.** `className` reaches the wrapper, and
  the trigger sets its own type and padding, so typography or padding sent through `className`
  silently does nothing — the same trap `Button`'s `xs` documents. `EquipmentLayoutCell`'s board
  tile is the caller that needed it.

Its parts: `Combobox.sheet.tsx` (the open popover, which holds no state), `Combobox.filter.ts`
(which options a term leaves standing — it **imports** its fold from `Highlight.match.ts` since
TICKET-POL-05 rather than owning one), `Combobox.placement.ts` (which way it opens), and
`Combobox.fixtures.ts` (the open-filter-press driver the panel suites use to pick from one).

**`Highlight`** (TICKET-POL-05) marks every occurrence of a search term inside a piece of text —
`<Highlight text={skill.name} term={term} />` — and is **the only `<mark>`-producing module in the
tree**. TICKET-CHAR-05 did import it as it stands for the sheet's skill rows, through `CountRow`'s
optional `searchTerm`, and minted nothing. Four things worth knowing:

- **It takes the field you searched, not the row**, so it is indifferent to what kind of entity the
  string came from. A row that matched on two fields renders two of these.
- **An empty term, or one that matches nothing, renders the bare string with no elements at all**,
  which is what let fourteen cards adopt it without a single existing test changing.
- **A plain-string `getByText` stops finding a marked row.** Testing Library's default matcher reads
  an element's own text nodes rather than its `textContent`, so a filtered assertion must ask for the
  concatenation — `Highlight.fixtures.ts` exports `isShown(text)` and `markedText()` for exactly
  that, and four panel suites use them.
- **It has no root element and so no `className`**, which is how it satisfies Requirement 21.3 by
  construction; its style file exports `markStyles` rather than `baseStyles` and says why.

Its parts: `Highlight.match.ts` (`foldForSearch`, moved here from `Combobox.filter.ts` so a page
search and a dropdown filter cannot disagree; plus `matchesTerm` and `matchRanges`, which map folded
offsets back through accents to the text as written) and `Highlight.fixtures.ts`.

**`shared/useSearch.ts`** is the other half: the term a search box holds, plus
`matches(...fields)` — *does the term appear in any of these strings*. Every configuration section
calls it in its `useXManager`, hands the state to `ConfigPanelShell` (which draws the box) and names
its own fields. **There is deliberately no shared predicate**: a skill matches on its name, an item
on its name and category, a constant on its name and its *value*. The term is `useState` and is
never persisted.

**`shared/searchEmptyMessage.ts`** is the sentence for a term that matched nothing —
`noMatchesMessage('skills', term)` → `No skills match "xyz".` It lived under `config/shared/` until
TICKET-CHAR-05 and moved here beside `useSearch`, because the sheet's skills grid needed the same
words and a play component reaching into `components/config/` would have been the tree's first
cross-mode import. It owns the words only; where they are drawn is `ConfigEmptyState` on a
configuration page and a plain `Text` on the sheet.

**The sheet's skills grid is the one searched surface outside configuration mode**
(`play/sheet/SkillsSection.tsx`, TICKET-CHAR-05). It calls `useSearch` itself — there is no manager
hook and no `ConfigPanelShell` on the sheet — draws its own `Input` in its heading row, and passes
`search.term` down to `CountRow`'s optional `searchTerm`, which is where the `Highlight` goes. The
filter is local to that card: `FocusSkillsSection` is handed the ruleset's skills by `CharacterSheet`
and still offers all 48 while the grid below shows two.

**`config/shared/rowActionItems.ts`** is the pair every card's menu ends with — `editAndDelete({
onEdit, onDelete })`. Extracted on arrival rather than after the fact, because sixteen identical
two-item arrays is well past the third caller; what it actually buys is that **no card can spell
*Delete* without the danger tone**. A card with a third action composes
(`[{ label: 'Add Level', … }, ...editAndDelete(…)]`) rather than configuring — there is no
`onAddLevel` prop on the menu.

**`config/shared/configTable.style.ts`** (TICKET-MAT-04) is where a configuration table's shell
lives — the scroll box, the `<table>`, an `sr-only` caption, the two kinds of header cell, an
ordinary cell and the right-aligned actions cell. It names **no column**, deliberately: a style
module that knows what a column means has become a `Table` primitive under the wrong folder, which
[D4](../../../docs/v4.1_feedback/overview.md#d4--configuration-pages-converge-on-one-shape) rules
out. **Six modules take its class strings; four follow the whole idiom** — and the distinction
matters, because a reader who assumes all six are in the scheme will find two that are not.
[`MaterialLevelTable`](../../../src/client/components/config/materials/MaterialLevelTable.tsx),
[`InlayTierTable`](../../../src/client/components/config/inlays/InlayTierTable.tsx),
[`ItemTable`](../../../src/client/components/config/items/ItemTable.tsx) and
[`CreatureTermTable`](../../../src/client/components/config/races/CreatureTermTable.tsx) follow it;
`CurveGrid` and `FormulaPreview` predate it and take the shell only (`CurveGrid` has no `<caption>`,
`FormulaPreview`'s is deliberately visible with its own tighter padding). **Its docblock is the
idiom**, eight rules long
(columns written out literally as JSX, an absent fact is an empty cell, rows sorted for display but
carrying the *stored* index, cell text through `ui/Text`), and TICKET-ITEM-03 has since answered
every question MAT-04 left in it — including **correcting one prediction that rested on a wrong
premise**. Read it before writing the next table; the *What ITEM-03 answered* section is the part
that saves the most time.

Two pieces of the idiom now live beside it, both debts MAT-04 named and ITEM-03 paid:
**`config/shared/ColumnHeader.tsx`** is the one `<th scope="col">` every configuration table draws
(`children` plus a placement-only `className`; it knows nothing about which column it is drawing, so
*which* columns a table has stays literal at the call site), and
**`config/shared/configTable.fixtures.ts`** is how a panel suite reads one back — `drawnRowHeaders()`
for the rows and `drawnColumnHeaders()` for the header row, the latter scoped to `<thead>` because a
sectioned table's spanning `<th scope="colgroup">` is a `columnheader` to the accessibility tree too.

**`items/ItemTable.tsx`** is the widest of them and the only one with sections, a sticky column and
a focusable scroll box: 830 templates × 48 skill columns, one `<tbody>` per shop headed by a spanning
`<th scope="colgroup">`, the Name column pinned with `sticky left-0` and an **inset `box-shadow`**
rather than a `border-r` (a collapsed-border table paints its cells' borders in its own layer, so a
border on a sticky cell can scroll away). `ItemTable.style.ts` holds those three strings and
`ItemTable.row.tsx` is a dotted part on the reading seam. It is **not memoized** — that was built,
measured at zero on the real corpus, and removed; the numbers are on TICKET-ITEM-03.

**`races/CreatureTermTable.tsx`** (TICKET-RACE-05) is the narrowest of them and the only one drawn
**twice on one page** — the creature types and the creature sizes are the same
`{ id, name, description? }` row about two axes, so one component draws both, which is not the
column-config array rule 1 forbids. It is where two readings of the idiom are recorded: its actions
cell carries **loose ↑ ↓ before the ⋮** (a stated extension to rule 3, `StatCard`'s precedent, for a
list whose order is an axis), and it **declines ITEM-03's `Unassigned` carve-out** — a term with no
description gets an empty cell, because that is a complete row rather than unfinished work. No
`ui/Highlight` either: the panel's search predicate matches *races*, so marking a word here would
claim a match that never happened.

`ErrorChip` (TICKET-FORM-06) is the standard stand-in for a value that could not be calculated.
It takes plain `label`/`detail` strings, never a `FormulaError` — the caller turns an error into
words with `describeFormulaError`. That interpreting happens once, in
**`play/derivedValue.ts`** (`DerivedValue` = `{ value, error }`, `toDerivedValue(result)` —
TICKET-STAT-03), so both the sheet and the creation wizard hand their components a rendered
value and neither imports the engine to decide what to draw. Use it rather than reading a
`FormulaResult` in a component.

**`config/` — configuration-mode features**, one folder per domain
(`skills/{skill,shared}`, `stats/`, `materials/`, `items/`, `races/`,
`currency/`, `constants/`, `curves/`, `archetypes/`, `rolls/`). Each domain repeats the same
four-part shape:

- `XConfigPanel.tsx` — layout + composition only
- `XCard.tsx` — one row/entity
- `XFormDialog.tsx` — add/edit form in a `Dialog`
- `useXManager.ts` — the hook holding store selectors, `react-hook-form` state, and handlers

**A panel's frame comes from `ConfigPanelShell`** (`config/shared/`, TICKET-DX-05) — the header
card with its title, description, `actions` and, since TICKET-POL-05, its **search box**; the amber
`prerequisites` notes; and the `BlockedDeleteDialog`. All sixteen config components compose it, so a
new section is
`if (!config) return <NoConfigurationNotice />` plus one `<ConfigPanelShell>` — never a
hand-written header. **Two entities on one route means two panels composed at the route**
(`/config/items`, `/config/skills`, `/config/rolls`), each with its own shell and its own
blocked-delete dialog — not one panel with two managers, which forces the second entity's header to
be hand-written at a different heading level than the shell emits. **And one entity means one
manager**: `useItemManager` carried a whole second copy of slot CRUD beside
`useEquipmentSlotManager` while the route mounted both panels, so the page showed two Add buttons,
two dialogs and two lists for one entity (CR-20). A panel that only *reads* another entity — an
item names a slot — reads it from the config and points at the panel that owns it. Its siblings are
`ConfigEmptyState` (the "No X configured yet" card, next to
a list rather than a shell prop, because a section can have more than one list) and
`NoConfigurationNotice`. Panel-specific content goes in `headerExtra` or `children`; **don't add a
prop per panel.**

**`search` is the one prop that went the other way, and the distinction is the rule rather than an
exception to it** (TICKET-POL-05). The ban is on a prop named after *one* caller; fifteen of the
sixteen sections want the identical control in the identical place, and the sixteenth
(`EquipmentLayoutPanel`) is a figure rather than a list and says so in its own header. Left to
`headerExtra` it would have been fifteen hand-written boxes and a sixteenth that drifted — the
`BaseSkillPanel` divergence the shell exists to end. It takes the term and the setter as one object
(`Pick<SearchState, 'term' | 'setTerm'>`, so a panel writes `search={search}`), derives the
placeholder and `aria-label` from `title`, and is passed **only when there is something to search,
judged on the unfiltered list** — judging on the filtered one makes the box vanish under the User's
cursor.

`config/index.ts` re-exports all of it. **`skills/shared/` is gone** (CR-37): there is one kind of
skill left, so `BaseSkillPanel.tsx` — a one-caller render-prop wrapper over `ConfigPanelShell` —
was inlined into `SkillsPanel.tsx`, and `SkillFormFields.tsx`, unreachable since TICKET-SKL-02
retired the `code` field it still registered, was deleted with it. `skills/skill/` is the whole
folder now.

**`config/shared/` also holds `FormulaPreview`** (TICKET-FORM-08) — the one preview for any
User-authored formula field: editable sample values plus a fixed 1–50 level ladder, taking the
formula, its `FormulaOwner` and the `Configuration` so it scopes and resolves exactly as the saved
formula will. Every formula field renders it; never a bare `FormulaEditor` (CLAUDE.md).

**And `TemplatePreview` beside it** (TICKET-SPL-03), for a field that is prose with `{placeholders}`
in it rather than one formula — it shows one resolved **sentence** instead of one number and a
ladder, validates **per placeholder**, and is what the spells panel's *Effect* box renders. The two
are siblings rather than one component with a flag, because they draw different things; what they
share lives in **`formulaSamples.ts`** (`previewInputs`, `useFormulaSamples` — the boxes, the skill
derivation and the one evaluation) and **`SampleInputs.tsx`** (the boxes themselves), so neither can
disagree with the other or with the value at play time. The resolved sentence is drawn by
`components/shared/ResolvedTemplate`, which a Player's Spellbook renders too.

**`config/shared/StatRowsField`** (TICKET-ARC-01) is the "one row per configured stat" block, with
the empty state for a ruleset that has none. A race's stat block and an archetype's affinity table
both render it, passing their own control as a render prop — the shape exists because the ruleset's
stats decide what an entity has an opinion about, so there is no add/remove control anywhere.

**`components/shared/` holds `affinityGroups.ts`** (TICKET-ARC-03) — an archetype's stats grouped by
affinity, most favoured first, with the words each group is listed under. Both surfaces that show an
archetype render it (the config card and the wizard step), and it calls the engine's `affinityFor`
rather than re-deriving "absent means `non`".

**…and `readableMoment.ts`** (TICKET-GAM-03, moved here by DM-01) — the **only** way this app writes
a moment down: epoch milliseconds in, the reader's own locale out. It lived in `sessions/` while
every caller was a session surface; the adjustment log is the first one that is not, and a shared
rule parked in a folder its callers should not import from is a rule the next component quietly
re-implements — which is exactly what the DM-01 review caught. Six callers.

**`config/shared/` also holds `StatRowsField`** (TICKET-ARC-01) — a titled "one row per configured
stat" block with the no-stats empty state, taking the row's control as a render prop. Both the race
stat block and the archetype affinity table are that shape, because the ruleset's stats decide what
an entity has an opinion about. Reuse it for any future per-stat editor rather than copying the rows.

**…and `ValueRowsField`** (CR-23, generalised by TICKET-ITEM-01) — its **sparse** sibling: rows the
User adds, each naming something and a number. Five callers — a skill's governing weights, a material
tier's modifiers, an inlay tier's grants, an item template's per-skill vector, and a spell's resource
costs (TICKET-SPL-04) — so it takes plain `options: RowOption[]` plus a `targetLabel` rather than
`Stat[]`, with `statRowOptions(stats)` exported beside it so the four stat callers spell a stat one
way (the spell dialog narrows its list to `isResource` stats first, because only a pool can be spent). The two `register` calls belong to
the caller, because the field-array path is part of the caller's form type. Reach for this for any
future "add a row naming an entity and a number" editor.

**`config/shared/CoreDialField.tsx` + `useCoreDial.ts`** (TICKET-RACE-06) are the labelled box for one
of the eight numbers the engine reads by name. The component's whole parameter is a registered
`ConstantDial` from [`shared/engine/coreDials.ts`](../../../src/shared/engine/coreDials.ts) — label,
guidance sentence, unit and refusal wording all come off the registry — so a panel writes
`<CoreDialField dial={RACE_COUNT} />` and owns only the titled group around it. v4.2 D2 distributes
the dials onto the panels they govern rather than gathering them onto a *Core rules* page;
`/config/races` was the first (`race_count`, `race_blend_divisor`), `/config/skills` the second
(`bonus_divider`, `focus_chosen`, `focus_other` — TICKET-SKL-06) and `/config/progression` the third
(`points_per_level` — TICKET-RES-06). The hook writes through `useConfigStore.setCoreDialValue` and
**refuses rather than persists** when `dial.accepts` says no, showing the typed text with
`dial.requires` beneath it.

**The titled group around the boxes is `config/shared/CoreDialGroup.tsx`** (TICKET-RES-06, the third
scalar caller SKL-06 forecast). It owns the rule, the heading, the sentence and the two-column grid,
and takes `heading`, `guidance`, `dials` and `nested`; a panel writes
`<CoreDialGroup heading="Race rules" guidance="…" dials={[RACE_COUNT, RACE_BLEND_DIVISOR]} />` and
names *which* dials rather than handing over the registry. `nested` is a sub-group a heading level
down with no rule of its own — Skills' **Focus skills** pair, which stays under the *Skill rules*
rule rather than drawing a second one. **Compose this rather than re-writing the classes**; the
copies it replaced had already drifted in heading level elsewhere in the folder.

**An unstated dial draws an empty box, and clearing one is read off `DIAL_READER`** (TICKET-SKL-06).
A `namedConstant` dial emptied is refused (*"… needs a value"*); an `optionalConstant` one emptied
**removes the constant**, because its reader tells *unset* from *set* and a `0` would be a different
ruleset (v4.2 D4). `useCoreDial` answers `null` only when there is no ruleset at all.

**The two dials that are *tables* get `config/curves/CoreCurveSection.tsx` + `useCoreCurve.ts`
instead** (TICKET-STAT-06) — the same shape one level up: the component's whole parameter is a
registered `CurveDial`, it embeds the **unchanged** `CurveGrid` plus Add Row / Add Column /
Regenerate and the `CurveColumnDialog`, and a panel writes
`<CoreCurveSection dial={POINT_BUY_CURVE} attemptDelete={…}>` with its own sentence as `children`.
`/config/stats` is the first caller and `/config/progression` (`xp_thresholds`, TICKET-RES-06) is the
second, so both dials now have one. Five things to know before writing a third:

- **It goes in the panel's `children`, below the list — not `headerExtra`**, which is where the scalar
  dial groups sit. A grid is a full-width table with buttons and a dialog; the header card is already
  full. The six-rule idiom is in `CoreCurveSection`'s docblock.
- **It lives in `config/curves/` rather than `config/shared/`** on `CoreDialField`'s own rule — a
  module goes where its vocabulary puts it — because it composes `CurveGrid` and `CurveColumnDialog`.
- **`attemptDelete` is the host panel's**, lent the way `RacesConfigPanel` lends its own to the
  creature vocabularies, so a refused column removal lands in the shell's one `blocked` slot.
- **A refused column *rename* is rendered on the dialog's name field.** `useCurveManager` drops
  `updateCurve`'s return value — harmless on `/config/curves`, where CORE-02 filters both dials off
  the list, and a silent failure on a page that draws one.
- **The three read modes are stated, never offered** (TICKET-RES-06,
  [v4.2 D8](../../../docs/v4.2_core_dials/overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered)).
  `curveEditing.ts`'s `readModeSentence` builds one sentence off the curve; `CurveCard`'s three
  selects stay off an embedded section, because `xp_thresholds` read `forward` would stop deriving
  every level in the ruleset and nothing protects those fields the way CORE-02 protects a name.

**The curve-editing rules and writes are shared between the two hosts** (TICKET-STAT-06):
`config/curves/curveEditing.ts` is the pure half — the identifier rule, `ColumnFormData`,
`reviewColumnSubmission`, `columnRenamePatch`, and the two sentences both hosts show
(`regenerationSentence`, `readModeSentence`) — and `config/curves/useCurveTableActions.ts` is the
store half, the eight table actions both `useCurveManager` and `useCoreCurve` subscribe to. It
deliberately excludes `addCurve` / `deleteCurve`, which a core dial's host must never reach.

**`config/shared/` is cross-domain** (TICKET-REF-02): `useGuardedDelete` holds a delete the store
refused, and `BlockedDeleteDialog` renders the reference list with a "Delete Anyway" force button.
**Every config panel's delete goes through that pair** — a panel never derives references or
decides whether a delete is safe; `configStore`'s delete actions return the reference list
(empty = deleted) and take `{ force: true }`. The advisory `useSkillDependencies` hook and the
`alert()`/`confirm()` guards it sat beside are gone.

**The pair carries two refusals since TICKET-CORE-02, and they are told apart by shape.** A delete
action answers `DeleteResult` — an `EntityReference[]` (REF-02's *something points at this*, with
the list and the override) or a `CoreDialRefusal` object (*the engine reads this by name*, with a
sentence and nothing else). `useGuardedDelete` branches on `Array.isArray` and holds a
`BlockedDelete` discriminated by `DELETE_BLOCK`; `BlockedDeleteDialog` draws *Still In Use* or *Read
By The Engine*, and the protected arm **has no `force` field at all** rather than an unused one — a
shape that cannot express an override is one no later edit quietly grows one on. Every other panel's
call site is unchanged, because an empty array still means *it was deleted*.

**`play/`** — barrelled by `play/index.ts`, mirroring `config/`'s domain-folder shape.
`shared/` is play mode's cross-domain folder, the counterpart to `config/shared/`: `derivedValue.ts`
(above) and `SkillBreakdownRow.tsx`, the "total plus its labelled contributions" row that both the
sheet and the wizard's derived-stat preview render — reuse it rather than re-deriving a breakdown
layout. Its optional `secondary` prop carries a **second** labelled number before the total, for a
row that has two (a skill's level beside its bonus); it is dropped when it carries an error, leaving
the total's chip to explain the one cause once. `pointBudgetView.ts` +
`PointBudgetSummary.tsx` (TICKET-RES-02) are the third: `toPointBudgetView(allocation)` turns the
engine's verdict into display numbers — a pure mapper in its own module, like `derivedValue.ts`, so a
hook does not import a component to get a function — and the component states the source sheet's own
pair, `13/15 Points spent · 2 Points to use` (`Character Sheet` K1:L3, named on both halves since
TICKET-RES-05), chipping instead when the pool cannot be priced. The wizard and the sheet both render
it, so they cannot drift on what "remaining" means — and since RES-05 that one pool covers the skill
boxes too, which is why the wizard states it once on the Stats card rather than a second time over
the Skills one. `useNumericDraft.ts` (TICKET-RES-03) is the
fourth: hold a half-typed number, **commit on blur or Enter**, never per keystroke, with opt-in
`allowRelative` for Concept 20's `+12` / `-7` quick entry. Every editable number on a play surface
goes through it — reach for it rather than re-rolling a draft `useState`.
**`useLiveSession(sessionId, onEvent)`** (TICKET-LIVE-02) is the fifth, and the one place a play
surface joins a table's room: it subscribes while mounted, hands over the Events of *its own* room
and no other, and asks for no socket at all while nobody is signed in (D6). The listener is held in
a **ref** rather than depended on — every caller passes a fresh closure, so a dependency on it would
leave and rejoin the room on each render. The connection beneath it **counts its rooms** because the
sheet and the roster both join, and one surface unmounting must not take the other's feed with it —
a property worth keeping whatever the current caller count is (it was two on the sheet alone until
TICKET-ROLL-09 removed the roll log).

**`components/live/`** (TICKET-LIVE-03) is the cross-feature folder for *is this still live* — the
lobby renders it today and TICKET-DM-04's roster renders the same modules rather than copying their
markup. Four of them. **`useLiveRoom(sessionId)`** is `useLiveSession`'s reading half: it holds the
room while the surface is mounted and answers a `LiveRoomView` — or **`null`**, which is a real
answer meaning *there is no feed here at all* (a local character, a signed-out reader) rather than
*the feed is down*. **`presenceState.ts`** is where the ticket's central judgement lives:
`presenceStateOf(view, accountId)` answers `present` / `away` / **`unknown`**, and every status but
`live` is `unknown` even when a list of who was last seen is still in hand — *away* is a claim about
another person, and a dead socket cannot support one. It keeps GAM-04's *Connection unknown* in the
vocabulary rather than retiring it. **`PresenceBadge`** draws a decided state (presentational, so one
feed serves twenty rows), and **`LiveStatusNotice`** is the sentence a stale surface shows: drawn
**unconditionally** by its callers and silent for a healthy feed *and* for a first connection —
nothing is stale on a first load — so `CharacterSheet` and the session roster each gained a surface and
no branch. `live.style.ts` is the folder's tone table.

`characters/` holds `CharacterList` + `CharacterCard` + `useCharacterListManager`, and since
TICKET-CHAR-06 two modules more: **`characterListEntries.ts`** — the pure `browserEntries` /
`accountEntries` pair that turns each home into one row shape (`where`, `canOpen`, `canDelete`, and a
`summary` only a browser row has, because a level derived against the wrong ruleset is worse than a
missing one) — and **`useMyServerCharacters.ts`**, the `enabled`-gated read of `GET /api/characters`
that does nothing at all signed out.
`creation/` holds the five-step wizard: `CharacterCreationWizard` dispatches on a step index and
the five step components (`IdentityStep`, `ArchetypeStep`, `SkillAllocationStep`, `FocusStep`,
`ReviewStep` — the archetype before allocation since TICKET-ARC-03 because it decides what a point
buys, and `FocusStep` after it since TICKET-SKL-05 because what a focus pick multiplies is the
weighted stat total the Player has just arranged)
are pure props — all state, validation and the submit live in `useCharacterCreation`. That is the
multi-step pattern to copy. `IdentityStep` renders **one `Select` per race slot** since
TICKET-RACE-04 — as many as `racesRequired(config)` says, numbered rather than captioned, each
fillable with a race another slot already holds — because a checkbox list cannot express the
pure-blood that replaced `Empty`. `SkillAllocationStep` takes points for the **invested** stats and the
ruleset's skills — one budget over both cards since TICKET-RES-05 — and previews the derived stats
read-only off the same `calculateCharacter` result the review step uses. `FocusStep` renders **one
`Select` per focus slot** (TICKET-SKL-05), `IdentityStep`'s shape and for its reason — the same skill
may fill every slot, and duplicates are what stack. It keeps `Select`'s disabled placeholder, where
the sheet's own picker offers an explicit *No focus*: an empty slot is a step error during creation
and a choice afterwards.
`sheet/` holds the character sheet: `CharacterSheet` (composition only since **DM-01**, which moved
the six dead-end notices to **`SheetStatusNotice`** and the refusal banner to
**`SheetRefusalBanner`** — `fallow` measured the DM panel and the adjustment log pushing that
component past the complexity threshold, and neither of those subjects is laying a sheet out) and
`useCharacterSheet` (status resolution and the one `calculateCharacter` call), with two hooks beside
it since **PLY-01**: **`useSheetActions`** — the handlers the sheet's controls call whose **actor is
not in question**, split out because *what the sheet shows* and *what a Player can do to it* are two
subjects (the `useCharacterSubmit` precedent, and the split that took the hook back under the
complexity threshold); it is down to experience, the dream level and *back* since **TICKET-DM-05**,
and takes no `Configuration` — and **`useOpenTableCharacter`**, which reads a character that lives on the server and
then its table's Snapshot, in that order, reporting while it does so the sheet waits rather than
rendering *Different Ruleset Loaded* in between. **It asks the server nothing while nobody is signed
in** (D6). **Since TICKET-LIVE-02 it also mounts the live feed** — `useTableCharacterFeed`, its
sibling — for two reasons: the fallback re-read has to be *these* two calls rather than a second
spelling of them, and `CharacterSheet` sits at the complexity threshold (`fallow` measured it at 15
cognitive against a limit of 15, and a second hook call took it to 16), so composing here keeps that
component's diff comments-only, as DM-05 did. **`useTableCharacterFeed`** routes each Event through
`characterStore.applyTableEvent` and, for one it cannot apply, schedules **one** coalesced re-read —
a burst of four costs one request, and an Event that lands *during* a read earns exactly one
trailing pass. The sheet renders a dismissible refusal banner from `actionError`, and at a table it draws
**neither** the experience controls nor the dream-level box, and **no way to edit the purse** —
those are the DM's (D9, v3 Req 42.5 and the v4 ruling), and an absent control says *not yours* where
a disabled one says *not now*. The purse **card** is drawn there since TICKET-DM-02, read-only, so a
Player can see the coin the DM handed them; the pair that would edit it left this hook for
`usePurseControls`, on the rule the PAS-01 review set — *if a returned key needs a JSDoc paragraph to
explain itself, it wants a module*.

**Since TICKET-DM-05 the DM's view of a player's sheet is read-only**, and
**`sheet/usePlayerControls`** is where that is decided: the six writes behind
`requireCharacterPlayer` — the stat spend, the skill spend, the three pool writes and the focus pick —
left `useSheetActions` for it, on DM-02's grounds. It sits on `useIsDungeonMaster` and **returns an
interface whose fields are each optional**, empty for the DM, where the four hooks before it return
`X | null`. That is the precedent extended rather than broken: those four each feed *one* surface, so
`null` is the whole answer; this feeds *five*, and optional fields let `useCharacterSheet` spread it
beside `...actions` so **`CharacterSheet` gains no conditional at all** — its DM-05 diff is comments
only. A hook feeding one surface should still answer `null`. Each surface then takes its handlers as
optional and draws a **display** when it has none: `ResourcesSection` and `StatsSection` and
`SkillsSection` keep every value *and what is invested in it* (`CountRow` draws the points with no
buttons when `invested !== 0`), `StatEditor` draws where a pool stands through its module-level
`PoolReading`, and `FocusSkillsSection` reads the three picks as text. (`RollsSection` was the sixth
and is not any more: TICKET-ROLL-09 took its button away from **every** reader, so a Player and a DM
see the identical card and it has no branch to be on either side of.)
**Each also says who acts instead, through `play/shared/NoControlsNotice`** — that one line
stated once, with six callers on the day it landed and five since ROLL-09;
`POINTS_ARE_THE_PLAYERS` is the sentence
`StatsSection` and `SkillsSection` share, because since TICKET-RES-05 they spend one pool and a reader
told two different things about one budget is being told something false about one of them. The
predicate reaches the last surface through its own hook rather than a wrapper:
**`useSpellbook`** answers all three of
learn/unlearn/cast that way **plus an explicit `isReadOnly`** — the panel must not infer *not yours*
from an absent handler, because an absent handler there also means *no character or ruleset resolved
yet*, and a Player would be told their own book is somebody else's. In `usePlayerControls` absence
*does* mean exactly *the DM*, its six handlers being bound whatever the character and ruleset are;
that property is worth keeping true.
`SheetHeader` is the identity block the workbook's `Character Sheet` A1:B6 prints: name, level,
**dream level**, XP, races and archetype through `CharacterSummaryLine`, plus the two write controls
above.

**The sections `CharacterSheet` composes, in the order it draws them**, begin
with `SheetHeader`, `RaceStatBlockSection` (the races' combined block, stated in absolutes —
TICKET-RACE-01), `StatsSection` (one `SkillBreakdownRow` per stat in
`order`, **plus** a `StatEditor` for each `isResource` stat and an `InvestedPointsEditor` for each
non-derived one — the breakdown row owns the value and its error chip, the editor owns the current
value, the points editor spends the level-derived pool; TICKET-STAT-03, TICKET-RES-02),
**`shared/labelledGroups.ts` + `StatGroupStack`** (TICKET-STAT-04, shared by TICKET-ITEM-01,
**renamed and re-laid-out by TICKET-STAT-05** — the sheet's *Physical* / *Mental* / *Vitals*
headings: the pure mapper decides what the groups **are** from the distinct `Stat.group` values
present, in the stats' own order, and the render-prop container **draws** them, **stacked one under
the next at every width**. It was `StatGroupColumns` and drew `md:grid-flow-col` columns until
STAT-05 found the axis wrong — the groups have unequal row counts, so the columns ended ragged and a
stat's value column stopped lining up with the one above it. The frame's only class is now
`flex flex-col gap-4`, and **the ungrouped case still carries no class at all**. Both `StatsSection`
and `ResourcesSection` use the pair, so a group spanning the pool/stat split draws a heading on each
side; a ruleset naming no groups is one unlabelled group, which is the flat list the sheet has always
shown. The mapper itself moved to `components/shared/` when the items panel became its third caller —
reach for `groupByLabel` rather than re-deriving a group set, and `StatGroup` here is just
`LabelledGroup<StatBreakdown>`),
**`investedContribution.ts`** (TICKET-ARC-04 — the *"invested 6 → +5.25"* breakdown term, shared by
`StatsSection` and `ResourcesSection` for the same reason the pair above is. Since ARC-04 a gain is
**not** a function of the spend — a main-tagged stat gains `0.75 × dream` and a sub-tagged one
`+dream` with nothing invested — so the label branches: the arrow follows the *gain*, and the bare
`invested` is kept only for nothing-spent-and-nothing-gained. Never re-spell this row inline),
`SkillsSection` (one row per
skill carrying **both** of Concept 02's numbers since TICKET-SKL-03 — the bonus as the row's total,
the level in `SkillBreakdownRow`'s `secondary` slot — over a breakdown of `STR × 0.2 +2` terms plus
the points invested. It takes the sheet's `budget` since TICKET-RES-05 and carries `StatsSection`'s
`canSpend`, because the points spent here come out of the very same pool. There is no `canAdjust`
beside it any more: RES-05's refund rule means the Kernel honours a `−` in every state, so a
disabled one was the UI refusing what the rule allows. **It rounds nothing** — its `ceilLevel` helper
went with TICKET-SKL-04, which moved the level's ceiling into `skillCalculator`, so a level arrives
whole and a term keeps its fraction. Since TICKET-SKL-05 a breakdown can carry a `focus × 2.1 +5.7`
term — the multiplier **and what it contributed**, both from `CalculatedCharacter.skillFocus`, so the
terms still sum to the number the level rounds up from; omitted entirely for a ruleset with no focus
dials. **Since TICKET-CHAR-05 it also owns a search box** — `useSearch` called here rather than in a
manager hook, an `Input` in its heading row, and `search.term` handed to every `CountRow` so the
matched span is marked; the filter is this card's alone and never reaches the section above),
**`FocusSkillsSection`** (TICKET-SKL-05 — the sheet's half of the workbook's Setup form:
three `Select`s, each showing the multiplier its skill comes to, so two slots naming one skill both
read `× 3.3` and the stacking is visible rather than stated. Every write goes through
`characterStore.setFocusSkills`) and `RollsSection` as pure props. **`RollsSection`** (TICKET-ROLL-06,
TICKET-ROLL-09) groups by `category` and shows each roll's **pool** rather than a bonus —
`1D20 + 1D12 + 1D6 + 1` — which is the whole of ROLL-06 in one line: raise a stat and the row
changes, because the dice are derived from the character. **There is no roll button, for anybody**
(ROLL-09): the row draws `sheet/DicePool` — a die glyph and a count per rung that earned any, plus
the flat — beside the notation string, and stops. `useCharacterSheet.RollPool` carries `dice` and
`flat` straight off `rollPool`'s decomposition, so the icons and the phrase are one walk and the row
does no arithmetic. A rung with `count: 0` drops from the icons while `showZeroTerms` still governs
the string, which is why both are shown.
**`sheet/DicePool`** is a *feature* component with a sibling `DicePool.style.ts`, not a
`components/ui` primitive — one caller, and the house rule waits for the third. Its glyph is an
inline `<svg>` and deliberately **not** a `GlyphName`: that list is persisted inside
`EquipmentSlotPlacement`, so a `d20` in it would put sheet decoration into stored data. One drawing
serves every rung, because a ladder's sizes are ruleset data and a drawing per size is a set that
cannot be complete.
**`PurseSection`** (TICKET-CUR-02) sits in the same rail as the inventory, as the source sheet's
`Q18:S23` does. One box editing **one** stored amount in the base tier, with `formatPurse`'s reading
above it — so retuning the ruleset's rates relabels it and rewrites nothing. It replaced a per-tier
`WalletSection`/`CoinRow` pair, and that replacement is the ticket's whole argument. Relative entry
through `useNumericDraft`'s `allowRelative`, so `+340` earns and `-12` spends; below zero is the
store's refusal, never a clamp. **Who gets an entry box is the reader's, since TICKET-DM-02**:
`onSet`/`onAdjust` are optional, and **`sheet/usePurseControls`** answers which pair a reader gets —
the Player's own actions on a local sheet, the DM's `dm-set-purse`/`dm-adjust-purse` on somebody
else's at a table, and **`null` for a Player at a table**, who sees the amount and no box. A purse at
a table is the DM's to hand out (D9, v3 Req 42.5), and an amount with no control beside it is a
*display* rather than the present-and-disabled control the milestone rejects — the same
optional-handler shape `SheetHeader` uses for the experience controls it withholds.

`dm/` (TICKET-DM-01) holds the DM's half of a sheet, in its own folder because it is read by a
different person: **`DmControlsPanel`** — experience, *set level to N*, the point grant, the dream
level (TICKET-RES-04) and each resource pool, composed from **`shared/AdjustmentField`** (one number
and one button; four kinds of caller now, and `isBusy` is optional because the Player's own header
borrows it where nothing is on a wire — **which is why it lives in `shared/` rather than here**: the
moment `SheetHeader` needed it, `dm/` and `sheet/` would have imported each other) and
the Player's own `ExperienceControl`, which is the same act with a different store action behind it.
**`useIsDungeonMaster`** answers *is this reader the DM* with a **comparison, not a request**: the
server opens a character only to its owner or to its table's DM, so *at a table and not mine* has
exactly one meaning, and `characterStore.tableCharacterOwnerId` is what it reads. **It is the one
piece six surfaces share** — `useDmControls`, `usePurseControls`, `useInventoryActs`,
TICKET-DM-03's `useQuickActions` and TICKET-DM-05's `usePlayerControls` and
`useSpellbook` (seven until TICKET-ROLL-09 deleted `useRoller`) — which is why it is a hook of its
own rather than a field on any of them. **It says no
while the cookie is unresolved**, which decides the safe direction in both readings: a half-resolved
browser draws the Player's own controls and never flashes the DM's.

**`QuickActionsSidebar`** (TICKET-DM-03) is the DM's one-press half, first in the sheet's right rail
and the fourth panel there that **decides for itself whether to exist** — it calls
**`useQuickActions`**, which answers `null` for anybody who is not the table's DM, so the card is
absent rather than disabled and `CharacterSheet` gains no conditional. (It was first written
presentational with the conditional on the sheet, and `fallow` measured `CharacterSheet` at 18
cyclomatic for it; the rule that came out of that is in TEST_STATUS.md's hotspot row.) Its action set
is **`shared/quickActions.ts`**'s `quickActionsFor` — a pure mapper that **imports nothing, not even
`StatBreakdown`**, because naming a `sheet/` type would close a `shared/` → `sheet/` → `shared/`
cycle; it derives one *damage* and one *restore* per `isResource` stat labelled from that stat's own
name, plus give/take points and award/deduct experience, with preset amounts read off each action's
own scale and **absent rather than invented** where the Snapshot supplies none.
**`shared/characterQuickActions.ts` is the half TICKET-DM-04 hoisted out of `useCharacterSheet`**:
`quickActionsForCharacter(character, config, calculated)` derives the *source* — which stats are pools,
what the `xp_thresholds` curve prices the next level at — and feeds `quickActionsFor`. Both placements
go through it, which is what makes v3 Req 49.7's *one definition* checkable rather than asserted: the
two derivations were about to be two. It reads the level itself rather than taking one, so two callers
cannot pass different numbers into the same preset.
**`QuickActionRow`** is one action's label, preset chips and amount box — deliberately not
`AdjustmentField` with a `presets` prop, and deliberately not `useNumericDraft`'s relative entry,
because the direction is the *action* and a `-5` in *Damage Vigor* would have to mean *restore 5*.
**`QuickActionOutcome`** is the before → after line and the undo offer, split out at DM-04 when the
roster became the second placement — not a speculative abstraction: it takes no options, and what it
protects is the *sentence* saying an undo is an inverse rather than a rewind, which a DM acts on.
**`useQuickActions` is two exports since DM-04**: `useQuickActionBindings` is *what each action sends*,
identical on both surfaces, and `useQuickActions` is that plus the gate, which on the sheet is
`useIsDungeonMaster`'s comparison against the one character the store holds open. The roster has no
character open and twenty on screen, so it answers the same question from its member listing and gates
its own rendering — one rule, read from the two sources that can each see it.
Two of DM-03's criteria are tests rather than prose: `noResourceVocabulary.test.ts` greps the whole
path for a hard-coded resource word (comments included) — **nine modules since DM-04**, which retired
the fragile anchored *slice* of `useCharacterSheet` it used to scan and added the roster's four — and
`quickActionRoutes.test.ts`
reads `QuickActionControls.requests` and checks each against `apiRouter.ts` **as text**, so a
`client/` test never imports a `#server/…` module. `useDmControls` keeps only the DM's
writes to what a character *is* (experience, level, grant, pools, dream, passives); DM-02's six are
reached by the two surfaces that use them, **each subscribing to its own selectors and no others**.
Putting all fourteen on `useDmControls` was measured over the cognitive threshold during DM-02's
build; a second *bundle* beside it was rejected on review for the related reason — no caller wanted
both halves, so every consumer would have subscribed to writes it never makes. The shipped
`useDmControls` reads **10 cognitive across 10 hooks**. **`AdjustmentLog`** is
what v3 Req 42.7's second half asks for — the Events that changed this sheet, read by the Player
*and* the DM, fetched by **`useCharacterAdjustments(character, atTable)`** (keyed on the character's
id *and* its `updatedAt`, so an adjustment appears under the number it moved, and so a *pre*-
adjustment answer landing last is dropped rather than showing a log an entry short) and spelled by **`describeAdjustment`**, where a
`dm-set-level` reads as the **experience** it wrote and never as a level. That mapper is a
**`Record<DmAction, …>` lookup** rather than a `switch` since TICKET-DM-02 took it to fourteen cases —
a stronger exhaustiveness check than the `never` default it replaced, since a *retired* action is a
compile error too. It reads its words from **`adjustmentVocabulary`** (`adjustmentNames` renamed with
its job), which spells four kinds of key — stats, passives, item **templates**, equipment **slot
types** — and also answers *how does this ruleset say an amount of money*, so the log and
`PurseSection` cannot disagree about what somebody is carrying. The keys are no longer all UUIDs (a
slot `type` is a slug), and the claim that holds is that the four key spaces cannot collide.

`inventory/` holds `InventoryPanel` (mounted by the sheet, taking only a `characterId`) with
`EquipmentDoll`, `EquipmentSlotTile`, `ItemBuilder` + `PartPicker`, `BackpackRow` and
`useInventoryManager`. **Which actor performs an act is `useInventoryActs`', not that hook's**
(TICKET-DM-02): it binds the four acts to the Player's own store actions or to the DM's `dm-` ones
and hands them over already chosen, so every handler in `useInventoryManager` is one line and nothing
under `InventoryPanel` learns a DM exists. It differs from `usePassiveHandout` in the one way that
matters — **a Player at a table keeps all four**, because unlike a passive there *is* a player route
to the pack. Equipping needs no recalculation call: `calculateCharacter` reads
`inventory.equippedItems` at render time. Since TICKET-INV-05 those ids name the character's
**builds**, so the hook resolves each one to a `CarriedBuild` (`{ build, item, label }`) — the id an
equip or a discard names, the template the row is slot-matched by, and the **derived display phrase**
`composedItemLabel` spells (*Iron Ore 10 Battleaxe with Diamond 4 inlay*). **`ItemBuilder` is the
sheet's three-column Item selecter** (TICKET-INV-06): a template, a material family + rung, an
optional gem family + rung, previewed by the same phrase and written by one store action. Its two
part columns are `PartPicker` used twice — which is where *offer only the rungs a family actually
has* lives, sorted by rung number because neither ladder is stored sorted. **The Backpack is derived,
not stored**: `backpackOf` is everything built and not worn, so equipping takes a row out of the bag
and unequipping puts it back without either control touching a list (`MiscItemRow` was renamed
`BackpackRow` here, and `Inventory.miscItems` deleted).

`spells/` holds `SpellbookPanel` (TICKET-SPL-02 — mounted by the sheet beside the inventory, taking
only a `characterId`) with `SpellbookRow`, `SpellLearner` and `useSpellbook`. **Each row's effect is
resolved for the caster** (TICKET-SPL-03): `useSpellbookRows` runs `calculateCharacter` once and
evaluates every learned spell's placeholders through `resolveTemplate` at the `spell-effect` owner,
handing `SpellbookRow` segments rather than a string — drawn by `ResolvedTemplate`, the same
component the config panel's preview uses, so an author and a Player read one sentence. It supplies
**`statVariables` as well as the namespaces**, because `scoping.ts` puts stat abbreviations in scope
there and a code the scope allows but the context cannot resolve is CR-02's bug. **The book is the
sheet's own `FILTER`**, derived by `spellbookOf` rather than read, so learning a spell puts it in the
book and takes it out of the picker with neither control touching the other — `InventoryPanel`'s
Backpack one entity over. **All three writes are the Player's** (TICKET-DM-05): `useSpellbook` sits on
`useIsDungeonMaster` and answers `handleLearn`/`handleUnlearn`/`handleCast` as `undefined` for the
table's DM, who reads the book with no controls, no pool selector and no search — and is told that a
cast spends a pool, so the DM moves the pool with a quick action and the Player casts. **Asking that
one question cost three extractions** — `bindActs`, `choosePool` and `searchUnlearned` are now
module-level, because one more branch took the hook to 13 cyclomatic / 17 cognitive, over the
**cognitive** threshold (fallow's pair is 20 / 15, so the cyclomatic one was never close). The two
that actually moved the number were `choosePool` and `searchUnlearned` — decisions the hook body was
making — rather than `bindActs`, whose guards lived inside arrow functions that fallow scores
separately; `bindActs` stands on *one guard instead of three*. Three things worth knowing before
touching it:

- **The panel draws on `hasSpells`, a compendium *or* a book** — not on the compendium alone. A
  ruleset with no magic draws nothing, but force-deleting the last spell a Player had learned empties
  the compendium *and* leaves them an id, and gating on the compendium made that leftover
  unclearable. The browser check found it; `SpellbookPanel.test.tsx` pins it.
- **A row whose spell the ruleset has lost is drawn, not dropped** — *"A spell this ruleset no longer
  has"*, with *Cast* gone and *Unlearn* kept. `CarriedBuild.item`'s precedent for a dangling link.
- **There is no pool selector** (TICKET-SPL-04). The panel carried a *Cast from* `Combobox` until the
  spell started naming its own pools; the control, `useSpellbook`'s `castingPools` / `choosePool` /
  `poolId` and `SpellbookRow`'s `canCast` were all **deleted** rather than hidden. Each row states
  what its own spell costs instead, in the ruleset's own pool names (`spellCostLabel`) — the hard-coded
  word *"mana"* went with the selector, which is v3 Req 49.2 paid on this surface.
  `SpellLearner` searches rather than pages, unlike `useSpellManager` over the same 418 rows,
  because a Player already knows the spell's name; the match cap is **stated** rather than silent.
  **Since TICKET-PAS-01 `useSpellbookRows` builds its context through `templateContextFor`** rather
  than composing the three calls itself — the *both spaces* rule lives there now, with a second
  caller.

`passives/` holds `PassivesPanel` (TICKET-PAS-01 — mounted by the sheet under the Spellbook) with
`PassiveRow`, `PassiveGranter`, `usePassives` and `usePassiveHandout`. `SpellbookPanel`'s shape one
entity over, including `hasPassives`' *catalog **or** a held row* and the lost-passive row, and with
one difference that is the whole ticket: **a passive is handed out by two actors, so the write
handlers are not in the read hook**. `usePassives` answers *what are they and what could they still
be handed*; **`usePassiveHandout` answers *who is asking*** — the Player on a local sheet (signed out
there is no DM, `dreamLevel`'s split), the table's DM at a session, and **nobody in between**, so a
Player at a table gets the list and no controls. It returns `null` rather than a pair of no-ops,
because an absent control says *not yours* where a disabled one says *not now*. The panel composes
both hooks and takes only `characterId` and `atTable`; the sheet threads no handlers at all, which is
what kept `CharacterSheet` under the complexity threshold when `fallow` measured it.
`rolls/` — **the folder is gone** (TICKET-ROLL-09). It held `useRoller`, `useTableRollLog`,
`rollLog.ts`, `RollBreakdown` and `RollHistoryPanel`, all of which existed to resolve a roll, show
its result and keep a history of it; the dice are physical now
([D2](../../../docs/v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)),
so all three jobs went. `useUIStore`'s roll history, `characterSync`'s `sendRoll`/`fetchSessionRolls`
and the roster's *"Rolls at this table"* card (`useSessionRollLog`, `RosterRollLog`, `rollRowStyles`)
went with them, along with `styles.css`'s `@keyframes roll-settle`. **Everything a Player needs from a
roll is now one card**, `sheet/RollsSection` above, which shows the derived pool and offers nothing to
press. A *roll log* — announcing *"Alice rolled Melee"* without a result — would be a new feature and
a new ticket, not a revival of this folder.

**`shared/`** — cross-mode components and hooks, barrelled by `shared/index.ts`:
`AppShell.tsx` (the medieval frame + mode switcher + per-mode nav), `appNav.ts` (**what** that nav
offers — `configNavFor(hasRuleset)`, `PLAY_NAV` and `playModeLabel(auth)`, held apart from how the
rail looks so the gate and the label are testable without rendering one; TICKET-NAV-03,
TICKET-NAV-04), `useAppMode.ts` (route↔mode
sync and the play-mode config lock), `useAppHydration.ts` (the app-wide LocalStorage restore,
called only by `RootLayout`), `StorageNotice.tsx` (the storage-unavailable message it drives) and
`IncompatibleDataNotice.tsx` (the pre-v2-data refusal, with the backup offer and the two-step
start-fresh — TICKET-IO-03) and `StatModifierBadges.tsx` (a material or inlay tier's modifiers as
forest/crimson chips; it takes the ruleset's stats too, because a modifier names its target by
**id** and resolving that to an abbreviation belongs in one place — TICKET-MAT-01).

**`SkillBonusBadges.tsx` is gone (TICKET-ITEM-03)** — it drew an item template's skill vector as the
same chips, and `ItemCard` was its only consumer. The item catalog is a table with a column per
skill now, so a template's `+2` is a cell rather than a chip, and the badges went with the card.
`modifierBadges.style.ts` **stays** beside `StatModifierBadges` on one consumer: it is where the
argument lives that a `+2` must not *look* different depending on which entity it belongs to, and
folding it in would be a change with no reader that the next badge list would undo.

**…and `labelledGroups.ts`** (TICKET-ITEM-01) — `groupByLabel(entries, labelOf)` +
`hasNamedGroups`: splitting a list into the headings the **ruleset's own words** name, in
first-appearance order, with a blank label reading as ungrouped. Three callers, which is why it is
here: the sheet's stat columns (`Stat.group`), the inlay panel's gem headings (`Inlay.group`) and the
items panel's shops (`Item.shop`). Generic over the member with the label read by a caller-supplied
function, because those are three different fields. **A heading is a distinct value that is present,
never a list the app knows** — reach for this rather than writing a fourth `Map` walk.

**`auth/`** — signing in, barrelled by `auth/index.ts` (TICKET-AUTH-01, TICKET-AUTH-02). The one
folder in `components/` with **no Zustand store behind it**, deliberately: a signed-in Account is a
*server* fact held in an `HttpOnly` cookie this code cannot read, so a second copy in a store would
be a second thing to get wrong. `authClient.ts` is Better Auth's browser half (it lives here rather
than in `services/` because `createAuthClient` makes `useSession` a React hook); `useAuth.ts` wraps
it — **`isPending` is a real third state and callers must handle it**, or the shell flashes *Sign
in* at somebody who is already signed in. `AuthForm.tsx` + `useAuthForm.ts` are both surfaces.
**`AccountBadge.tsx` is the beam control, and since TICKET-NAV-04 it is an avatar over `ui/Menu`**:
two letters from `accountInitials.ts` (pure, alphanumerics only, code points rather than UTF-16
units) as the menu's `triggerContent`, with the full address in the trigger's accessible name and as
the first item, then *My Characters* → `/play` and *Sign out*. **No popover code lives in this
folder** — that is the whole reason the ticket waited for UI-02. Two consequences worth knowing:
the items **navigate** rather than being links (a link-rendering prop for one caller is against the
third-caller rule, so no middle-click on them), and sign-out **guards** rather than disables, since
`Menu` has no disabled item and closes on select. Signed out and while pending it is unchanged — a
*Sign in* link, and nothing at all. AUTH-02 adds `useSocialProviders.ts` (asks
`/api/auth-providers` which buttons are drawable), `SocialSignInButtons.tsx`, `LinkedIdentities.tsx`
+ `useLinkedIdentities.ts`, and `providerLabel.ts` (the display names — the ids themselves are in
`#shared/types/socialProvider`, because both roots name them). **AUTH-03 adds the protection
mechanism**: `protectedRoutes.ts` (the explicit list), `RequireAccount.tsx` (pending → nothing,
signed in → children, signed out → a redirect carrying where to come back to) and
`signInDestination.ts` — the open-redirect guard, which normalises tab/LF/CR *before* judging a
destination's shape because the URL parser strips them first, and which `/signin` applies again on
the way out. **AUTH-04 adds `ActiveSessions.tsx` + `useActiveSessions.ts`** — where this Account is
signed in, and the two ways to end a session (v3 Req 48.7) — and the `expired` marker
`RequireAccount` sets when a session goes away *mid-use*, which `/signin` turns into wording rather
than into a second redirect.
**`AuthAlert.tsx` is the folder's refusal box** — reach for it rather than writing another
`role="alert"` div — and the folder's shared class strings live in **`authSurfaces.style.ts`**
rather than in any one component's `.style.ts`, which is what four modules importing the same
tones actually means.
**GAM-02 made the destination survive the sign-in ↔ sign-up switch.** `signInDestination.ts` gained
`destinationSearch(search)` — one `validateSearch` both auth routes use, so the open-redirect refusal
is written once rather than twice — and `AuthForm` gained `switchSearch`, which is what the *Create
one* / *Sign in instead* link carries. Before that, following an invite link signed out reached
`/signin?redirect=…` correctly and then lost it the moment the visitor did the thing an invitee
without an account has to do.

**`rulesets/`** — the two homes a ruleset can live in, barrelled by `rulesets/index.ts`
(TICKET-RUL-01). `RulesetsPanel.tsx` is configuration mode's entry point at `/rulesets`;
`RulesetCard.tsx` is one row, and **the home badge is a prop rather than something inferred from
which callbacks were passed**, because v3 Req 36.8 asks for it at *all* times and a row with no
actions is exactly the row local mode is made of. `RulesetFormDialog.tsx` names a ruleset on
create, rename **and copy** — one dialog, one set of name rules, its title and verb from a
`RULESET_DIALOG` mode rather than from a boolean (RUL-03 arriving as one extra row in that table is
the evidence the shape was right) — and reuses `config/shared/FormDialogActions` across the
feature-folder line rather than copying it. `useRulesetManager.ts` composes three hooks and holds
almost nothing itself: `useAccountRulesets` (the listing and the writes), `useRulesetDeletion` (a
delete plus the confirmation the server asked for) and `useRulesetDialog` (the three naming modes).
The local half comes from `useConfigStore.localSummary` — **not `config`**, which since RUL-02 holds
whichever ruleset is *open*. **No request is made at all while nobody is signed in** (D6), which the
test asserts with `fetch` stubbed to throw. `useRulesetDialog`'s state is a discriminated union
rather than `{ mode, ruleset? }`: the optional form made *rename with no ruleset* representable, and
the only answer to that was to create one nobody asked for.
**TICKET-IO-04 adds a fourth composed hook and two components.** `useRulesetTransfer.ts` owns both
ways of putting a document on the Account — a file the User picked, and a copy of this browser's —
because they are one request with two sources, and it delegates the once-per-Account offer to
`useUploadPrompt.ts`. `UploadToAccountDialog.tsx` is the question that stands between the click and
the copy: it names the ruleset, counts the characters, states that they will sit at **no table**,
offers `downloadStoredBackup` first (v3 Req 36.4) and says in words that the browser's copy stays.
`RulesetTransferResult.tsx` reports what landed and renders the referential report through the
`ValidationReport` primitive — the wording distinguishes *"it was kept as it is, and here is what is
wrong with it"* from a refusal, because v3 Req 35.3 makes that report advisory. The *upload* button
reaches the row through `RulesetCard`'s `openAction` slot rather than a new prop named after its one
caller.

**`sessions/`** — the connected-play surfaces, barrelled by `sessions/index.ts` (TICKET-GAM-02) and
**deliberately the smallest thing that makes invitations real**, not the lobby. `SessionsPanel.tsx`
is `/sessions`, composing `StartSessionForm` (pick a ruleset you own, name the table),
`SessionList` (the games you are in, with a role badge from a `ROLE_BADGE` table) and, per row for a
DM, `InviteCodePanel`. `JoinSessionPanel.tsx` is `/join/$code`, driven by `useJoinSession(code)`,
which **previews before it joins** — mounting the hook seats nobody, which is what makes an invite
link safe to click — and reports *already a member* as an outcome rather than an error (v3 Req 38.7),
because somebody clicking their own paste into the group chat is not doing anything wrong.
`InviteCodePanel` is the one surface in the app that renders a **credential**, and it earns a test
file of its own for it: the code and the link are shown as selectable text and not only behind a
*Copy* button (`navigator.clipboard` needs a secure context and a permission), and a code the server
still sends but which has **expired** says so — the server keeps sending it deliberately, since a DM
shown nothing would read that as *I never issued one*. `useSessionInvite` holds a `showing` ref so a
slow response cannot overwrite a code issued since. Wording for a refusal is the **server's**
sentence rendered, never a summary: v3 Req 38.4 asks for four distinct messages and a surface that
flattened them would be inventing a fifth nobody decided on.

**CHAR-04 gave a character a second home, and the branch is one line in one place.**
`services/characterSync.ts` is to a character what `rulesetSync.ts` is to a ruleset — the only module
that decides where a new one goes, and since **PLY-01** the only module that knows how a *write*
reaches one: `sendPlayerAction(characterId, action, body)` posts a named intent and `fetchCharacter`
reads one back. Send, wait, adopt — optimistic updates are deliberately out of scope, and a refusal
carries the **server's own sentence** rather than a summary. **DM-01 widened `action` to
`SheetAction` and added nothing else**: a DM's adjustment is the same request with a different guard
on the far end, and a second function would have been a second copy of the error handling.
`fetchCharacterAdjustments(characterId)` is the one read it added.
`characterStore.createCharacterHere(source, data, config)` is what the wizard calls. **The source is passed in rather than read**, because `configStore` already
imports `characterStore` and reaching back would be a cycle `no-circular` refuses. `RULESET_HOME`
grew a third value, `SESSION`: a game's pinned Snapshot, which `persistRuleset` **refuses** to write
to, so a configuration panel opened against one cannot edit a game in progress.
`useSessionCharacters` is the read behind *what is at this table*, and since PLY-01 it also carries
the one `navigate` that opens a sheet — your own, and since **DM-01** anybody's if you are the DM,
whose controls live on that sheet. A *Player* still cannot open somebody else's:
`requireCharacterPlayer` refuses their writes, and a page of controls that could not save is not worth
opening.

**`sessions/roster/` is the one member list, and TICKET-DM-04 built it by deleting two**
(barrelled by `roster/index.ts`). GAM-04's `SessionLobby` answered *who is here* and CHAR-04's
`SessionCharacters` answered *what is on the table*; both are **gone**, because a roster with one row
per Character *is* the character list, and two lists over one table disagree — about who is present,
about whose character is whose — with a DM acting on the wrong one and no way to notice (v3 Req 49.8).
The characters are grouped **under their owner**, which is how one list answers both questions
without either being a subsection of the other; a Member playing nothing still gets a group, because
presence is a fact about a *person*.

- `rosterView.ts` — the pure mapper. `(members, characters, snapshot, accountId) → RosterGroup[]`,
  with every cell derived: `calculateCharacterLevel`, `validateStatAllocation` → `toPointBudgetView`,
  and one pool per `isResource` stat **in the ruleset's own order**, so a Snapshot that gains a
  resource gains two cells and two quick actions with nothing recompiled. **The departed group is
  derived rather than fetched** — a character whose owner is not among the Members — which is what
  gives those rows *numbers* where the lobby could only name them. A character the engine **threw**
  on chips (`failure`) rather than emptying the roster.
- `useSessionRoster.ts` — the composer, and the hook that **replaced two**: `useSessionMembers` and
  `useSessionCharacters` are still the reads, but a surface answering both questions in one list needs
  them together. Adds `useSessionSnapshot` (the **fifth** surface over `useSessionResource`). It had a
  fourth read, `useSessionRollLog`, until TICKET-ROLL-09.
  **`useIsDungeonMaster` cannot serve here** — it compares against *the* character
  open in `characterStore`, and a roster has none open and twenty on screen — so the same rule is read
  from the member listing: hold the `dm` seat **and not own the character**, the second clause being
  what `requireCharacterDM` adds.
- `useRosterFeed.ts` — the live half, running every Event through the sheet's own
  **`applyEventToCharacter`** rather than a second applier, and accumulating the newest DM adjustment
  per character off the same feed so a row's before → after and undo cost **no extra request**. Since
  TICKET-LIVE-04 it holds the **member list** too, patched through `membershipEvents.ts`, and
  `useSessionRoster` reads that patched list for the groups *and* for `holdsDmSeat` — so a handover
  moves the badge and the DM's controls together, and a removal moves that Member's characters into
  the departed group, which `rosterView` derives from exactly this list.
  `useCoalescedReads.ts` beside it owns *when to ask again* (split out when `fallow` measured the feed
  at 17 cognitive): one re-read per burst, a trailing pass after one that raced an in-flight answer,
  and **three** read targets rather than two — `schedule(RosterRead[])` replaced `schedule(alsoRules)`
  when the member list became the third, since a boolean could say *and the rules too* but never
  *the members alone*. `noteAppliedChange(half)` names which read would overwrite the patch, so a
  patched member list is corrected by a member read and never by a character one.
- `membershipEvents.ts` (TICKET-LIVE-04) — **what a membership Event does to a member list**, and the
  reason it is a second pure applier rather than an arm of `liveEvents.ts`: the two answer about
  different things, and folding them together would give one module two exhaustiveness obligations.
  `applyEventToMembers(members, event)` drops a row for `member_removed` / `member_left`, moves both
  roles for `dm_transferred` (lifting the new DM to the front, which is the order a re-read would
  have produced), and answers `elsewhere` for everything that is not about a seat. **`member_joined`
  is the one that asks**: its payload carries an id and no name (v3 Req 44.3) and a member list is a
  list of names, so it schedules a re-read of the **member list alone** — never the characters, never
  the Snapshot. `useSessionMembers.reload` is exposed for exactly that one read.
- `SessionRoster.tsx` / `MemberGroup.tsx` / `CharacterRosterRow.tsx` / `RosterQuickActions.tsx`,
  with `rosterActions.ts` (the three confirmations, wording carried over from
  GAM-04 intact) and `roster.style.ts`. The row's actions are the **sidebar's own**
  `play/dm/QuickActionRow` behind a disclosure — reused across the feature-folder line on
  `rulesets/`-composing-`FormDialogActions`' precedent, because v3 Req 49.7 asks that the two
  placements cannot apply an action differently and one set of controls is the cheapest way to make
  that true.
- **`RosterRollLog.tsx` and `useSessionRollLog.ts` are gone** (TICKET-ROLL-09). TICKET-DM-04's *"Rolls
  at this table"* card read the table's whole log to close a gap DM-05 and LIVE-02 had both recorded;
  there are no rolls to read now, so the card, the hook and `roster.style.ts`'s `rollRowStyles` went
  with the resolver. `useSessionRoster` is back to **three** reads — Members, characters, Snapshot.
- **`oneMemberList.test.ts` is what makes *exactly one* enforcement rather than prose**: it walks the
  client tree and fails on any module outside `roster/` naming `SessionMemberListing` or
  `SessionMemberSummary` (`useSessionMembers.ts`, the read itself, excluded by name). Verified by
  mutation. The route path is deliberately **not** a pattern — `characterStore.ts` names it in a
  comment explaining why it does *not* ask it.

The connection column is LIVE-03's, **imported rather than redrawn**: `useLiveRoom` once for the whole
list, `presenceStateOf` per Member, `PresenceBadge` on the group header, `LiveStatusNotice` above the
rows. All three membership actions confirm through `ui/Dialog` and each sentence says **nothing is
deleted**, because *removed* reads like *deleted* and here it is not; a DM's own row offers neither
*Leave* nor *Remove* (v3 Req 39.6). `useAuth.accountId` is how a row is told apart from yours without
the server sending a per-caller flag. **Membership changes write an Event as of TICKET-LIVE-04**, so
this list moves when somebody joins, leaves, is removed or hands the table over, without anybody
reloading — see `membershipEvents.ts` above for which of the four are patched and which one asks.

**GAM-03 added the other kind of invitation, on both sides of it.** For the DM, `AddressedInvitePanel`
sits under `InviteCodePanel` in an expanded row, driven by `useSessionInvitations(sessionId)` — a
second hook rather than a second concern inside `useSessionInvite`, because a table has exactly one
code and an unbounded number of letters. For the invitee, `PendingInvitations` sits **above** the
games list on `/sessions`, driven by `useInvitations()`, and **renders nothing at all when nothing is
waiting**: it is a notification area rather than a section of the page. That hook is the whole
delivery mechanism (D12) — it reads on mount and **on `window` focus**, because nothing is pushed
and an invitee is by definition not in any LIVE-01 room yet, so an invitation arrives by the tab
coming back to the front and asking.

`components/Header.tsx` sits at the root of `components/`, outside every feature folder.

## Docs

`docs/` holds one folder per version/milestone: `overview.md` (the ticket index, in build order)
plus `tickets/`. The two anchors that don't move are
`docs/v1.0_foundation/requirements.md` (the numbered requirements every ticket traces back to)
and `docs/v1.0_foundation/design.md` (architecture, component contracts, theme). `docs/README.md`
explains the folder-naming scheme — read that instead of a version list here, which would go
stale. For "what does the spec say about X", ask the **spec-navigator** subagent.
