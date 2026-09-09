# Scuffed DnD

Browser-only React app for building a custom tabletop RPG ruleset (*Configuration mode*) and
playing characters on it (*Play mode*). **Signed out it is browser-only** — everything lives in
LocalStorage, with JSON import/export for sharing a ruleset, and nothing about that path degrades.
**Signed in it has a server** (v3.0, TICKET-SRV-01): accounts, server-owned rulesets, multi-player
sessions and live updates, on SQLite. One process serves the client bundle, the API and the socket
— see [D1](docs/v3.0_backend/overview.md#d1--the-backend-lives-in-this-repo-on-tanstack-start) and
[D6](docs/v3.0_backend/overview.md#d6--local-mode-stays-sign-in-gates-connected-play-only).
**One command runs the built thing** (TICKET-POL-03): `yarn build && yarn start`, one process
serving the bundle, the API and the socket on one port — `src/server/serve.ts` creates that
listener and attaches the socket to it, and it is the **only** module allowed to
(`the-listener-has-one-creator`). The README's *Running it in production* is the operator's half.

Stack: React 19, TypeScript, Vite, TanStack Router (file-based), Zustand, react-hook-form,
Tailwind CSS 4 (custom medieval theme), Vitest + fast-check, Biome.

## Commands

```bash
yarn dev            # app + API on :3000, one process (needs a .env — see .env.example)
yarn build          # dist/client/ + dist/server/entry.js
yarn start          # serve the build: bundle + API + socket on PORT (3000), one process
yarn run test       # vitest, single pass
yarn run db:generate    # write a migration for the current src/server/db/schema.ts
yarn run db:backup <file>   # VACUUM INTO a consistent single-file copy, server still running
yarn run sheet:source   # rewrite docs/imports/*.json from the checked-in source workbook
yarn run sheet:import   # rebuild docs/imports/ducklets.json from the per-feature fragments
npx vitest run <path>   # one test file
npx tsc --noEmit    # typecheck
yarn run lint       # biome lint
yarn run arch       # dependency-cruiser: the three-root boundary
yarn run check      # biome lint + format + import sorting, then yarn run arch
```

`yarn check` does **not** run the check script — Yarn v1's builtin shadows it and only verifies
the lockfile. Always `yarn run …`.

Verification before declaring any change done: `npx vitest run` + `npx tsc --noEmit` +
`yarn run lint` (via the `verifier` subagent), plus **`fallow`** (say so and skip it if unavailable
in the session, don't skip it silently), plus a live browser check for UI-visible changes.

`fallow` is a check, not an optional review — `fallow audit --base main`, `fallow dead-code`,
`fallow health --hotspots --since 6m`. Three of its outputs are findings: **dead code the change
introduced** (delete it in the same change — there are no external consumers), **complexity** on a
function the change added or grew, and any touched file it tags **Accelerating** (churn and
complexity both rising), which earns a row in [TEST_STATUS.md](TEST_STATUS.md)'s hotspot table
naming the ticket. The `coding-conventions` skill's *Verification* section has the reasoning.

**The test suite is green — see [TEST_STATUS.md](TEST_STATUS.md) for the current count, 0 failing,
0 skipped.** Any failing or newly-skipped test
is a regression. **`yarn run check` is clean** as of TICKET-DX-02 — zero lint errors, zero
formatting drift — and a pre-commit hook keeps it that way, so any finding it reports is yours.
`npx tsc --noEmit` still has **2** known errors, enumerated in [TEST_STATUS.md](TEST_STATUS.md),
which is the baseline for that one. Never fix a failure by weakening the check.

Tests run from [vitest.config.ts](vitest.config.ts), which deliberately omits `tanstackStart()` —
that plugin double-instantiates React under Vitest and nulls the hooks dispatcher. Don't collapse
it back into `vite.config.ts`; TEST_STATUS.md has the evidence.

## Where knowledge lives (read these instead of re-exploring)

| Topic | Source |
|---|---|
| Coding conventions (layering, components, stores, styling, testing) | `.claude/skills/coding-conventions/SKILL.md` |
| Persisted shapes, LocalStorage keys, derived-vs-stored values, migrations | `.claude/skills/data-model/SKILL.md` |
| Route/store/engine/component map — what lives where | `.claude/skills/project-map/SKILL.md` |
| The three-root boundary, and how each rule is proven | `architecture/README.md` + `src/server/README.md` |
| Numbered requirements + EARS acceptance criteria + glossary | `docs/v1.0_foundation/requirements.md` |
| Architecture, component-library contracts, medieval theme | `docs/v1.0_foundation/design.md` |
| What's built, what's next, in build order | `docs/v1.0_foundation/overview.md` |
| Original task-numbered plan (referenced by commit messages) | `docs/v1.0_foundation/tasks.md` |
| Real ruleset data from the source spreadsheet, per feature | `docs/imports/README.md` |
| `docs/` folder naming scheme and ticket prefixes | `docs/README.md` |

Skills in `.claude/skills/`: `story-ticket` (write a new ticket), `work-ticket` (launcher for the
subagent of the same name), plus the three knowledge skills above.
Subagents in `.claude/agents/`: `work-ticket` (builds one ticket end-to-end — the procedure lives
here, not in the skill), `verifier` (test/typecheck/lint runner that reports the delta),
`conventions-reviewer` (diff review against project rules), `spec-navigator` (requirement
questions from `docs/`).

## Workflow

Work is ticketed. `docs/<version>/overview.md` is the build-order index; each ticketed line links
to `docs/<version>/tickets/TICKET-<PREFIX>-<NN>-*.md` carrying the user story, as-is/to-be, and
acceptance criteria.

- New bug/refactor/feature → **`story-ticket`** skill.
- Building one → the **`work-ticket`** subagent (spawned by the skill of the same name): it plans
  against the criteria and returns the plan, then — once resumed with the user's approval —
  implements, ticks each criterion **with evidence**, and checks the line off in `overview.md`.
- **Every User-authored formula field ships a preview.** A new field the User types a formula into
  renders `FormulaPreview` (TICKET-FORM-08) beneath it, with the `FormulaOwner` for that attachment
  point — editable sample values plus the level ladder. Never a bare `FormulaEditor`, and never a
  second hand-rolled evaluation: if the preview cannot express what the field needs, extend the
  component and note it on FORM-08.
- **Every feature ships its sheet data**, and **the data itself is generated now** (v4.0 data pass,
  2026-09-01). A ticket that adds or reshapes a persisted entity also adds or updates that feature's
  fragment and reruns the two commands:

  ```bash
  yarn run sheet:source   # rewrite docs/imports/*.json from the checked-in workbook
  yarn run sheet:import   # merge them into docs/imports/ducklets.json
  ```

  **Edit [`scripts/build-fragments.mjs`](scripts/build-fragments.mjs), never the JSON** — the next
  run overwrites a hand-edit. It reads
  [`docs/v4.0_sheet_parity/4.1 source sheets.xlsx`](docs/v4.0_sheet_parity/4.1%20source%20sheets.xlsx),
  the checked-in capture of record, through [`scripts/xlsx.mjs`](scripts/xlsx.mjs) — a ZIP-and-XML
  reader written rather than depended on. Fragments cite the cell ranges they came from and record in
  `notes` anything the sheet lacks or the current shape cannot hold. **Never invent a number to fill
  a required field.**
  **D7's suspension is over**: [`docs/imports/`](docs/imports/README.md) holds all fifteen fragments,
  spells, inlays and passives included, and the rule binds in full again.
- Remaining foundation items that aren't ticketed yet appear in `overview.md` as *(plan §N)* lines
  — expand one into a ticket before building it, never implement straight from a plan line.
- Commit messages: ticket ID + title (`TICKET-CHAR-01 Create CharacterList component`). Older
  commits use the plan's task numbers (`11.8 Create FocusStatConfig component`).

## Hard rules

- **Persistence belongs to the store action.** A component, hook, or engine module never calls
  `localStorage`, `saveConfiguration()`, or `saveCharacters()` — it calls a Zustand action, which
  patches state and persists. **The action now has two destinations and still owns the decision to
  persist** (TICKET-RUL-02): `useConfigStore.source` says which home the open ruleset lives in, and
  `client/services/rulesetSync.ts` is the *only* module that branches on it — the browser home
  writes LocalStorage exactly as before, the account home sends a debounced revision-guarded `PUT`.
  A component still never reaches either.
- **Derived values are computed, never stored.** Composed stat values, the stat total, skill levels
  and bonuses, combat bonuses, equipment bonuses, **the character's level**, and — since
  TICKET-INV-06 — **what is in the Backpack** and **what a built item is called** come from
  `engine/calculator.ts` / `engine/calculators/*` / `engine/characterSummary.ts` /
  `engine/composedItems.ts` at read time. The Backpack is everything built and not worn
  (`backpackOf`), which is why `Inventory` has no carried list; the display phrase is rebuilt from
  the material, template and inlay links every render, which is why a `ComposedItem` has no `name`.
  There are exactly five sanctioned exceptions, all genuine player state rather than derivations:
  `Character.currentResourceValues` (where a resource pool currently stands),
  `Character.experience` (TICKET-RES-01 — XP is awarded at the table, and level derives *from* it),
  `Character.purse` (TICKET-CUR-02 — **one** amount in the ruleset's base tier; money is spent at
  the table and computed from nothing, and *which tier to show it in* is `formatPurse`'s answer,
  re-derived every render), and `Character.grantedStatPoints` (TICKET-DM-01 — the DM's handout, which
  nothing derives; the pool is `level × const.points_per_level + grants`, so the grant is an *input*
  to a derived budget rather than a stored one), and `Character.dreamLevel` (TICKET-RES-04 — how far
  the Player stands in their dream, raised by **the DM as an action**; nothing derives it, and the
  archetype gains derive *from* it — main × dream, sub + dream. **Optional, and absent means 1**,
  a default that belongs to the reader: `dreamLevelOf` in
  [engine/dreamLevel.ts](src/shared/engine/dreamLevel.ts), never a `?? 1` at a call site).
  **There is no stored level and no stored budget**: a
  DM sets experience, and "set level to N" writes what the `xp_thresholds` curve prices N at
  (`experienceForLevel`), refusing when it cannot price one. **That one derived budget pays for stat
  points and skill points together** (TICKET-RES-05, the sheet's `Points to Use` / `Points Spend`
  pair): both invest actions ask `validateStatAllocation` the same question, an unaffordable spend on
  either side is refused **with the overspend named**, and a change that *lowers* the total spend is
  never refused — otherwise a character built while skill investment was free could be told they are
  over budget with no way to act on it. **`Character.inventory.composedItems` is not a sixth
  exception** (TICKET-INV-05): a `ComposedItem` is a set of *links* — a template, a material tier, an
  optional inlay tier — and every number it is worth is read off those parts at calculation time, so
  retuning Iron Ore tier 10 relabels every axe made of it on the next read. It is the derived-values
  rule applied to an aggregate rather than an exception to it. **Nor is
  `Character.passiveIds`** (TICKET-PAS-01): a list of links to catalog entries, like
  `learnedSpellIds` and `focusSkillIds` — a *pick*, not a number anything computes. What a passive
  *says* is derived every render (`passivesOf` + `resolveTemplate`), so renaming one relabels every
  sheet holding it.
- **All user-authored math goes through the formula engine** (`parseFormula` → `validateFormula` →
  `evaluateFormula`). No `eval`, no `new Function`, no hand-rolled arithmetic parsing.
- **The numbers the engine reads *by name* are a registered set** (TICKET-CORE-01). A constant a
  calculator reaches through `namedConstant` / `optionalConstant`, or a curve it finds with
  `curve.name === …`, is a **core dial** and is declared in
  [`src/shared/engine/coreDials.ts`](src/shared/engine/coreDials.ts) — name, seed, usability
  predicate **paired with the sentence that explains it** (`accepts` + `requires`, one object per rule
  since TICKET-RACE-06, so a field cannot refuse one thing and say another), and a docblock naming its
  reader. **A dial is edited from the panel it governs**, through one of exactly two components, each
  taking a registered dial and copying no rule: a **constant** through
  [`config/shared/CoreDialField`](src/client/components/config/shared/CoreDialField.tsx), which reads
  label, sentence, unit and refusal off the registry; a **curve** through
  [`config/curves/CoreCurveSection`](src/client/components/config/curves/CoreCurveSection.tsx)
  (TICKET-STAT-06), which embeds the unchanged `CurveGrid` and the existing curve store actions and
  goes in the panel's `children` below its list rather than in `headerExtra`, because a table is not a
  field. Its docblock is the seven-rule idiom; `point_buy` on `/config/stats` and `xp_thresholds` on
  `/config/progression` (TICKET-RES-06) are its two callers. The **titled group** a constant dial's
  field sits in is `config/shared/CoreDialGroup` — compose it, never re-write the rule, heading and
  grid. A curve dial's three **read modes** (`interpolation`, `outOfRange`, `lookupDirection`) are
  **stated on that section and never offered as controls**
  ([v4.2 D8](docs/v4.2_core_dials/overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered),
  Req 23.8c): they are the engine's reading of the table rather than the User's tuning of it, and
  `xp_thresholds` read `forward` would stop every level in the ruleset deriving.
  **No dial's name is spelled twice in `src/`**: the
  readers take theirs from the registry, and `createSeedConstants()` / `createSeedCurves()` derive
  the seeded set from it rather than restating it, so a dial cannot be read-but-unseeded the way
  `race_count` was for a whole milestone. `coreDials.test.ts` walks `src/shared/engine/` and **fails**
  on a call site naming an unregistered dial, the way `routeGuards.test.ts` walks the routes. Two
  things this rule does *not* say. A constant only a **User formula** reads is not a core dial —
  `apt_value` is seeded and deliberately unregistered, which is
  [v4.2 D1](docs/v4.2_core_dials/overview.md#d1--a-core-dial-is-one-a-calculator-reads-not-one-a-formula-reads-user)'s
  case that proves the rule. And a dial read through `optionalConstant` is **exempt from seeding**
  ([D4](docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)):
  `focus_chosen` and `focus_other` stay unstated, because their reader can tell *unset* from *set*
  and forcing a value would switch focus skills on for every existing ruleset. Seeding is squared
  with Requirement 20.7 by that requirement's **2026-09-07 amendment** — 20.1–20.6 enumerate
  *content*, and constants and curves are not among them.
- **A core dial cannot be renamed, and a seeded one cannot be deleted** (TICKET-CORE-02, amended by
  TICKET-SKL-06,
  [Requirement 23](docs/v1.0_foundation/requirements.md#requirement-23-core-dials--the-numbers-the-engine-reads-by-name)),
  and neither can `point_buy`'s `main` / `sub` / `non` columns, which are what an archetype routes a
  spent point through. **One predicate, both homes**:
  [`engine/coreDialProtection.ts`](src/shared/engine/coreDialProtection.ts)'s
  `coreDialRefusals(before, after)` answers *what would this edit take away*, the store asks it about
  its candidate and `PUT /api/rulesets/:id` asks it about the submitted document, so the rule is not
  something a client can route around (v3 Req 35.2). It is a rule about a **loss, not about
  presence** — the two exempt dials are legitimately absent — and the refusal
  carries **no *Delete anyway***, unlike TICKET-REF-02's referenced-entity guard: nothing *points* at
  `bonus_divider`, so there is no list an override could be informed by. Its **value stays fully
  editable**; it is the entry that is protected, not the number.
  **The one dial that may lose its entry is one read through `optionalConstant`** (TICKET-SKL-06):
  `focus_chosen` and `focus_other` may be *un-stated*, because absent is where a fresh ruleset starts
  and refusing the removal would mean a User who once set a focus weight could never turn focus off.
  A **rename** of one is still refused — that leaves the value under a name nothing reads. The
  carve-out is keyed on `DIAL_READER`, not on the two names.
- **Stating, retuning or clearing a dial is `setCoreDialValue(dial, value | null)`** and nothing else
  (TICKET-SKL-06). `addConstant` refuses a registered name and `deleteConstant` is a guarded path a
  dial never reaches, so the field on the panel writes through the one action that means *set this
  dial* — which builds the candidate and asks `coreDialRefusals` rather than holding a rule of its
  own. An **unstated** dial draws an empty box, and what an emptied box does is the registry's
  answer: refused for a seeded dial, a removal for an `optionalConstant` one. Never a `0`, and never
  a greyed-out placeholder standing in for a value the engine does not read.
- **A ruleset missing a core dial gains it on read**, at the seed a fresh one states —
  [`services/coreDialBackfill.ts`](src/shared/services/coreDialBackfill.ts), applied in
  `client/services/storage.ts`, `importParsedConfiguration` and the server's `displayDocumentOf`, and
  **nowhere else**. It **adds only**: a stated dial keeps the User's value even when it equals the
  seed, and one set to an *unusable* value is reported by `validateConfiguration` rather than
  rewritten. A pinned Snapshot is **never completed on read** (v3 D7) — minting or refreshing one is
  a deliberate act and takes the completed ruleset, but an existing Snapshot is what the table agreed
  to play and nothing quietly reprices it. No schema bump: the change is additive-optional and a bump
  would refuse the very documents the completion exists to keep readable. **The one number the
  completion moves** is `point_buy` — `pointBuy.ts` priced a missing curve 1:1 and the seed is a
  table, so a pre-v4.2 ruleset that never had it opens repriced; the four constant seeds each equal
  the fallback their reader was already using, so those move nothing.
- **The Constants and Curves panels do not list the core set**
  ([v4.2 D3](docs/v4.2_core_dials/overview.md#d3--hiding-a-dial-from-the-constants-and-curves-tabs-is-a-display-filter-not-a-data-move)),
  because the four v4.2 panel tickets give each dial a labelled home next to what it affects. That is
  a **filter over a list, never a data move**: the entries stay in `config.constants` /
  `config.curves`, since `engine/formula/scoping.ts` builds the formula namespace from those arrays
  and a dial the engine reads is still a name a User may legitimately spell. `isCoreDialName` is the
  registry's own answer; a surface never compares against a list of its own.
- **Base components (`components/ui/`) carry intrinsic styling only** — no margin, flex/grid,
  `position`, z-index, or parent-imposed sizing **on their outermost element**; laying out a
  component's *own* sub-elements is fine. A **popover primitive anchors on an inner wrapper, never
  on its root** (TICKET-UI-02): `baseStyles` is empty, an inner anchor carries `relative`, and the
  sheet carries `absolute` and its `z-`. Feature components own all layout and compose primitives
  instead of raw `<button>`/`<input>`/`<select>`/`<textarea>` — and the `<button>` **and `<select>`**
  halves are now **checked** by `components/ui/libraryConventions.test.ts`, which also fails on a
  hand-rolled `role="menu"` outside `ui/Menu/`.
- **Every configuration section's search box is `ConfigPanelShell`'s, and the highlighter is
  `ui/Highlight`** (TICKET-POL-05). The shell owns the box, its placeholder and its placement; the
  panel's `useXManager` calls `useSearch()` and owns only *what matches* for its own rows — there is
  no shared predicate, because a skill matches on its name and a constant on its **value**. This is
  the one first-class slot the *never add a prop per panel* rule admits, and the reason is that
  fifteen of the sixteen sections want the identical control: a prop named after one caller is the
  thing banned, not a frame most callers share. **`<mark>` is produced in exactly one module** —
  `ui/Highlight/Highlight.tsx`, which builds React children and never a markup string; nothing under
  `components/` or `routes/` may hand the DOM one, and `libraryConventions.test.ts` refuses it. What
  "matches" means lives once in `Highlight.match.ts`, which `Combobox.filter.ts` imports, so a page
  search and a dropdown filter cannot disagree. **A searched surface that is not a configuration
  panel draws its own box** (TICKET-CHAR-05, the sheet's skills grid): the shell's slot is a
  configuration frame and the sheet composes no shell, so `SkillsSection` calls `useSearch` itself and
  places its own `Input`. What may never be re-written is the shared four — `useSearch`,
  `Highlight`, `Highlight.match` and `noMatchesMessage`, all of which now live outside
  `components/config/` (`shared/searchEmptyMessage.ts` moved there for exactly this caller).
- **A picker's control follows where its options come from** (TICKET-UI-03): a picker whose options
  come from the **ruleset** is a `Combobox` — searchable, `value`/`onChange`, registered through
  `Controller` in a react-hook-form field — and one whose options come from **the code** stays a
  `Select`. The rule is provenance, the exemptions are listed once in `Combobox`'s JSDoc, and
  `EquipmentSlotTile` is the single named exception to it.
- **A list of near-identical rows is a real `<table>`, and its shell comes from
  `config/shared/configTable.style.ts`** (TICKET-MAT-04; ITEM-03 and RACE-05 followed it — four
  tables now). The module's
  docblock is the idiom and is the thing to read before writing the next one — eight rules, of which
  three bite: **columns are written out literally as JSX**, never a column-config array, because that
  is a `Table` primitive under the wrong folder and
  [D4](docs/v4.1_feedback/overview.md#d4--configuration-pages-converge-on-one-shape) forbids it; **an
  absent fact is an empty cell**, never a `0` and never a dash, while a zero the User *entered* is a
  value and still reads as one; and **rows are sorted for display but carry their stored index**,
  which is what the edit and delete handlers address — *unless the row has an identity of its own*,
  which since ITEM-03 and RACE-05 it usually does. The module names no column, which is what keeps
  it a shell rather than a primitive, and each table records its readings there rather than
  in its own folder: RACE-05 added **loose ↑ ↓ before the ⋮** as a stated extension for a list whose
  order is an axis, and **declined** ITEM-03's `Unassigned` carve-out for a fact that is absent
  rather than unfinished.
- **Medieval theme tokens only** — `parchment-*`, `ink-*`, `stone-*`, `crimson`, `forest`,
  `royal`, `amber`, `font-heading`/`font-body`/`font-mono`, `shadow-parchment*`. A raw hex or a
  `bg-blue-500` is a bug.
- **File edits go through the editor tools, never the shell.** Create and change files with
  Read/Write/Edit — never with shell or script workarounds (`echo >`, `cat <<EOF`, `sed -i`,
  `Set-Content`, `Out-File`, a throwaway Python/Node script). Same for reading and searching: Read,
  Glob, and Grep instead of `cat`/`head`/`find`/`rg`. The shell is for running commands — tests,
  typecheck, lint, git, yarn — not for authoring files.
- **`src/client/routeTree.gen.ts` is generated** — never hand-edit it.
- **A stat's `abbreviation` and the combat skill `code`s share one flat formula namespace and must
  be unique across both** (TICKET-STAT-01 merged `MainSkill` into `Stat`). Combat codes are 3
  letters; a stat abbreviation is an uppercase identifier. **A `Skill` is not in that space** — it
  lost its code in TICKET-SKL-02 and a formula reaches one as `skills.<name-slug>`, so two skills
  may share a spelling without colliding with anything (the sheet genuinely has `skinning` and
  `Skinning`); the first one wins the reference.
- **No bare string-union types.** A closed set of string values is a frozen const object with the
  type derived from it (`const X = {A: 'a', B: 'b'} as const;
  type X = (typeof X)[keyof typeof X]`), and call sites reference `X.A` rather than re-typing
  `'a'`. Discriminated unions of object shapes and a base component's own variant prop are the
  exceptions; the ~12 pre-existing bare unions are converted when touched, not swept.
- **Never call a function as the argument of another call.** A call's result is bound to a named
  intermediate variable first, and that name is passed on: not `return foo(bar(param), baz());`
  but `const bounded = bar(param); const fallback = baz(); return foo(bounded, fallback);`. The
  name says what the value *is*, which is the point — a nested call makes the reader evaluate
  inside-out to find out. Four things are not nesting and stay as they are: a method chain
  (`items.filter(…).map(…)`), where each link reads left to right; a function *passed by
  reference or as an inline callback* (`items.map(toLabel)`, `useMemo(() => …, [])`), which is a
  value rather than a call; **JSX as an argument** (`render(<Component … />)`), which is an
  element; and an **asymmetric matcher factory** (`expect.any(String)`,
  `expect.objectContaining({…})`), which reads as a value the way a callback does (User,
  TICKET-POL-03). **Test code is in scope, all of it — arrangement, act and assert alike, with no
  assertion exemption** (User, TICKET-DX-09): `expect(compute(input)).toBe(n)` binds the subject
  first, `localStorage.setItem(KEY, JSON.stringify(config))` binds the bytes first, and a matcher's
  argument counts. The ~3,000 existing **assertion** sites are swept in one mechanical change under
  **TICKET-DX-10** rather than opportunistically — until then new test code follows the whole rule
  and old code is left alone. The `coding-conventions` skill's *Testing* section has the worked form.
- **SOLID and KISS are house rules**, spelled out concretely in the `coding-conventions` skill.
  The load-bearing pair: extend `ConfigPanelShell` through `headerExtra` and children rather than
  adding a prop named after one caller, and introduce no abstraction, option, or flag before its
  **third** caller exists.
- **`src/` has exactly three roots, and the boundary between them is checked** (TICKET-DX-07):
  `shared/` is the Kernel — `types/`, `engine/` and the pure half of `services/`, importing neither
  sibling; `client/` and `server/` may each import `shared/` and **nothing of each other**. A rule
  both sides need lives in `shared/`. `.dependency-cruiser.mjs` enforces it in `yarn run check` and
  the pre-commit hook, `architecture/boundaries.test.ts` proves each rule against a module that
  breaks it, and the client build fails on any `src/server/` module in its emitted chunks.
- New barrels use `export *`. Imports are **relative within a root** and **aliased across one** —
  `#shared/…`, `#client/…`, `#server/…`, never `../../shared/…`. This reverses the old "the `#/*`
  alias exists but is unused" line; the three aliases are fully adopted, and a crossing spelled
  with `../` is a dependency-cruiser error.
- No new runtime dependencies without asking. v3.0 adds exactly four —
  [D11](docs/v3.0_backend/overview.md#d11--new-dependencies-in-full) lists them; anything beyond
  that list is a new decision there, not a judgement call in a ticket.
- **The server is authoritative and the engine is shared** ([D5](docs/v3.0_backend/overview.md#d5--the-engine-is-the-shared-kernel-and-the-server-is-authoritative)).
  A rule lives once, in `shared/`; the server re-derives what it needs and trusts no derived value
  in a request body; the client keeps calculating for display and treats its answer as a
  prediction.
- **Nobody rolls in the app — the dice are physical** (TICKET-ROLL-09,
  [D2](docs/v4.1_feedback/overview.md#d2--dice-are-physical-and-the-roll-resolution-stack-leaves-the-app)).
  This line read *"Dice are rolled on the server"* until 2026-09-05, and the reason was **trust**: a
  client-rolled die is a die the table cannot verify. That argument is still correct and no longer
  has a subject, because the die is plastic and everyone watches it land. What survives is the
  **derivation** — `engine/dice/rollDefinition.ts`'s `rollPool` walks a character's input down the
  ruleset's ladder, and the sheet shows the result as dice and a count. There is no resolver, no
  simulator, no roll route, no roll Event and no roll history anywhere in `src/`; a change that
  reintroduces one is reviving a retired requirement (v1 Req 15, v3 Req 45.2) rather than adding a
  feature.
- **`src/server/env.ts` is the only reader of `process.env`**, and every variable it reads is
  documented in `.env.example` — a test asserts the two name the same set. A *test file* may
  **assign** to `process.env` to arrange an environment before the lazy first read; nothing but
  `env.ts` may read one, and `env.test.ts` holds both halves separately (TICKET-AUTH-02).
  No variable names the backend: the API is a relative path and the socket derives its URL from
  `window.location`. `PORT` and `HOST` (TICKET-POL-03) are not exceptions — they say where *this*
  server listens, not where to find another one. The one thing outside `src/` that touches
  `process.env` is `scripts/serve.mjs`, which **writes** `NODE_ENV=production` when nothing set
  one, because a built artefact is production and `useSecureCookies` reads that; it consumes no
  setting, and `env.test.ts` scans `scripts/` to keep that true. The one variable that names
  *hosts* is `AUTH_ALLOWED_HOSTS`, which states which hosts this deployment answers on so an
  OAuth callback cannot be steered by a forged `Host` header
  — see the note on [D1](docs/v3.0_backend/overview.md#d1--the-backend-lives-in-this-repo-on-tanstack-start).
- **Queries belong to `src/server/repositories/`.** Nothing else imports Drizzle or the connection;
  a handler calls a repository. The server-side mirror of "persistence belongs to the store action",
  and TICKET-DX-08 makes it a dependency-cruiser rule. A repository function takes its connection as
  a **defaulted last parameter** (`findRuleset(id)` in production, `findRuleset(id, database)` in a
  test) — a connection-first signature is one no handler can call, because it would have to import
  `db/client` to build the argument.
- **Authorization lives in `src/server/auth/guards.ts` and nowhere else** (TICKET-AUTH-03). A route
  naming an owned resource calls `requireOwner` / `requireMember` / `requireDM` /
  `requireCharacterWriter` / `requireInvitee`, each of which returns the loaded row. **401 is thrown
  before any lookup; everything after a lookup is the same 404** — an unauthorized read and a
  missing record are indistinguishable (v3 Req 32.5), and a 403 would confirm the resource exists.
  `src/server/routes/routeGuards.test.ts` walks every module containing `defineHandler(` and fails
  on one that reads an owned identifier without calling a guard; dependency-cruiser cannot, because
  the obligation is a call site rather than an import. **The socket is held to the same rule and the
  same file proves it** (TICKET-LIVE-01): a WebSocket upgrade contains no `defineHandler(`, so there
  is a second corpus keyed on `CLIENT_MESSAGE_TYPE.` — scoped to the message-decoding module,
  because `ws/rooms.ts` is *handed* session ids rather than reading them off a request. There is no
  `findSessionMember` call anywhere under `src/server/ws/`.
- **The socket notifies; HTTP mutates** ([D8](docs/v3.0_backend/overview.md#d8--websockets-notify-http-mutates),
  TICKET-LIVE-01). The live socket carries exactly two inbound verbs — `subscribe` and
  `unsubscribe` — and **no state-changing message is ever accepted on it**: anything else is dropped
  and logged in `ws/subscription.ts` before it can reach a repository. Every mutation is an HTTP
  request, which is what keeps authorization to one implementation rather than one per transport and
  every mutation testable without a socket. Identity is settled **on the upgrade** by the same
  `accountFromRequest` the pipeline uses — never on the first message, because an authenticated-later
  socket is a socket that exists unauthenticated. `ws/rooms.ts` imports `ws` **not at all**;
  `ws/liveSocketServer.ts` is the only module that does. The socket's URL is derived from
  `window.location` and no variable or constant names its host.
  **TICKET-LIVE-03 added a *parameter*, not a third verb**: `subscribe` may carry `afterSeq`, and the
  server replays what that client missed. It is a client-supplied value steering a server-side query,
  so it is validated (or the whole frame is refused), scoped to the session `requireMember` just
  approved, and bounded to one catch-up per room per connection — D8 carries the reasoning. The
  replay is **gapless because the whole subscribe is one synchronous turn**; nothing on that path may
  become `async` without the property dying silently.
- **Presence is never persisted, and a feed that is not live yields *unknown*, never *away***
  (TICKET-LIVE-03, v3 Req 44.8). It is derived from open connections and announced by `ws/rooms.ts`
  itself on a change of **Account** — two tabs are one person at the table. The judgement lives in
  `components/live/presenceState.ts` and the sentence in `LiveStatusNotice`; a second surface renders
  those modules rather than copying their markup.
- **A dropped socket costs liveness and nothing else** (v3 Req 44.9). **No store and no persistence
  service may name `services/liveSocket`** — every action goes store → `characterSync` → `api`
  whatever the connection is doing, and `services/liveSocket.test.ts` asserts that as an equality.
  The client reconnects with a jittered backoff and **reconciles on open rather than flushing a
  queue**.
- **An Event is written through `recordEvent()` and nowhere else** (TICKET-LIVE-02, v3 Req 44.4).
  `src/server/events/recordEvent.ts` appends the row **and** broadcasts it to that session's room in
  one path, so an action cannot change a character without the table being told. It **injects** the
  appender into the **five** repository writes that carry an Event beside something else
  (`recordPlayerAction`, `refreshSessionSnapshot`, and TICKET-LIVE-04's `seatSessionMember`,
  `removeSessionMember` and `transferDungeonMaster`), which is why `appendEvent(` and
  `appendEventWithin(` have exactly one call site in `src/server/` and
  `events/eventFanOut.test.ts` can assert that as an equality rather than an allow-list. **That
  includes what happens to the table itself**: seating somebody, removing them, a Member leaving and
  handing the DM role over each write a `SESSION_EVENT`, and the count of non-sheet writers in
  `eventFanOut.test.ts` is derived from a list that names every one of them. The publish
  happens **after** the repository returns — a committed write, on synchronous `better-sqlite3` —
  and is wrapped, because a fan-out that threw would report a change that happened as one that did
  not. A write that wrote nothing publishes nothing.
- **An Event carries stored values, never derived ones, and the client applies only player state.**
  A broadcast Event says what changed; the browser re-derives everything else through the Kernel
  (v3 Req 45.1). `client/services/liveEvents.ts` applies an Event **exactly when its `after` is one
  of the five sanctioned stored fields** above — resource pools, experience, purse, granted points,
  dream level — and answers *ask again* for anything structural, which becomes **one** coalesced
  re-read of the character and its Snapshot. The table is an exhaustive `Record<SheetAction, …>`, so
  a new action is a compile error there rather than a change that silently never appears. **A second
  exhaustive table, `Record<SessionEvent, …>`, answers for what happens to the table itself**
  (TICKET-LIVE-04): a Snapshot refresh is *ask again*, because the rules under the sheet moved, and
  every membership Event is *not about this sheet* — **the join included**, since answering *ask
  again* for one would refetch every open character at the table on every arrival. What a membership
  Event does to a **member list** is the roster's own `components/sessions/roster/membershipEvents.ts`,
  where three of the four are patched in place and only a join costs a read — of the member list
  alone, because its payload carries an id and no name.
- **Client route protection is an explicit allow-list, and the default is open** (D6). A route is
  protected only by appearing in `client/components/auth/protectedRoutes.ts` *and* composing
  `RequireAccount`; `protectedRoutes.test.ts` enumerates the generated route tree and asserts both.
  The client check is a courtesy — the server refuses the same request whatever the browser did.
- **A document change is not a migration.** `ruleset.data`, `game_session.snapshot` and
  `character.data` are JSON text (D4), so reshaping what is *inside* them follows the `data-model`
  skill and bumps `SUPPORTED_SCHEMA_VERSION`. Changing the normalised half means editing
  `db/schema.ts`, running `yarn run db:generate`, and landing the SQL **with a test that applies it
  to the previous schema**. Migrations are forward-only; there are no `down` files.
- **Formatting is settled and enforced** (TICKET-DX-02): `biome.json` is space/2, single quotes,
  `lineWidth` 100, es5 trailing commas — the style the code was already written in. The tree was
  formatted to match in one mechanical commit, so `npx biome check --write .` is now safe and
  expected rather than a mass-reformat hazard. A `.githooks/pre-commit` hook runs `yarn run check`
  on every commit; enable it in a fresh clone with `git config core.hooksPath .githooks`.

## Verifying

**In-browser verification**: always ask the user whether to verify in the browser. If they
decline, continue with the task and leave the browser criterion open with a note. If something is
broken in the browser, they will come back to correct it.

**A key check must send the full `KeyboardEvent.key` name** — `"ArrowDown"`, never `"Down"` (learned
closing TICKET-UI-02); `"Enter"`, never `"Return"` (learned closing TICKET-UI-03, by probe). The
preview harness delivers the short name as a `keydown` whose `key` is the **empty string**, so any
handler that switches on `event.key` correctly ignores it — and the check reads as a broken feature.
A run using a short name proves nothing in either direction, so confirm the key that actually
arrived (a one-line `document.addEventListener('keydown', …)` probe) before concluding a keyboard
interaction is broken.

**React's root container is `document` itself**, because TanStack Start renders `<html>` (verified
at TICKET-UI-03 by finding `__reactContainer$…` on `document`). Two consequences worth knowing
before debugging an event that will not stay put: a React `onX` handler calling
`event.stopPropagation()` **cannot** shield a listener registered on `document` — they are siblings
on one node, so it takes `event.nativeEvent.stopImmediatePropagation()` — and a unit test of that
will pass either way, since Testing Library renders into a div under `<body>` and so puts React's
container below `document`. Assert the mechanism, and check it live.

**A hidden preview pane has a zero-width viewport and never paints** (learned closing
TICKET-ITEM-03). `window.innerWidth`, `document.body.clientWidth` and every `getBoundingClientRect`
come back `0`, so a layout or overflow measurement taken then is meaningless rather than wrong —
call `resize_window` with an explicit size first. Two consequences follow. `requestAnimationFrame`
**never fires**, so a poll built on it hangs the tool call: use a `MutationObserver`, or a
`MessageChannel` ping, both of which run without a paint. And `screenshot` is unreliable there — it
times out or returns a mis-composited frame — so settle anything pixel-level natively, and if you
cannot, say the check was not taken rather than asserting the outcome. **What is reliable** is the
DOM: `document.body.scrollWidth` vs `clientWidth`, computed styles, and React's own commit, which
for a discrete input event happens synchronously, so `performance.now()` either side of a
`dispatchEvent` is a real render measurement.

**A check that needs two Accounts needs two cookie jars, not two sign-ins** (learned closing
TICKET-GAM-03). Cookies are scoped to the *host*, so the one dev server answering on
`http://localhost:3000` **and** on `http://[::1]:3000` holds two signed-in Accounts at once — one
tab per side, no signing out between steps. The second host needs its own entry in
[.claude/launch.json](.claude/launch.json) (`dev-second-account`, no command — it attaches to the
running server), because the preview browser refuses any origin not configured there. `127.0.0.1`
was **not** a third here: the dev server was listening on `[::1]:3000` only, so check with `netstat`
before assuming a loopback alias answers. The agent still cannot create either Account or type
either password; the User signs in once per tab, and everything after that is drivable.
