# docs/ layout

`docs/` holds one folder per **version** — a milestone of work — named `vX.Y_<topic>`.

## `vX.Y_<topic>`

Every version folder has the same two pieces:

- `overview.md` — the index: one checkbox line per ticket, **in recommended build order, not
  grouped by area**, each linking to its ticket file. Trailing notes carry the dependency or
  priority reasoning for that position.
- `tickets/TICKET-<PREFIX>-<NN>-<slug>.md` — one file per ticket, carrying its own user story,
  description, current situation (as-is), desired result (to-be), and acceptance criteria.

A version may also hold free-form spec documents. `v1.0_foundation` holds the two that everything
else traces back to:

- [`requirements.md`](./v1.0_foundation/requirements.md) — the glossary plus numbered requirements
  with EARS-style acceptance criteria (`THE Application SHALL …`). Tickets cite these numbers in
  their `Traceability` line, and code cites them in a `**Validates: Requirements …**` JSDoc line.
- [`design.md`](./v1.0_foundation/design.md) — architecture, component-library contracts, data
  models, and the medieval theme.

Its [`tasks.md`](./v1.0_foundation/tasks.md) is the original numbered implementation plan, kept
because commit messages and code comments reference those task numbers. New work is ticketed, not
added to it.

Don't hardcode the folder list anywhere; `ls docs/` is the source of truth (see the
`spec-navigator` subagent).

## `imports/`

Not a version — one folder for the whole project. [`imports/`](./imports/README.md) holds the real
ruleset data from the source spreadsheet, **one JSON fragment per built feature**, merged into an
importable `ducklets.json` by `yarn run sheet:import`. A ticket that adds or reshapes a persisted
entity lands its fragment in the same change; `src/shared/services/sheetImport.test.ts` fails if the merge
goes stale or the corpus stops importing.

## Adding work

- A bug, refactor, or feature → the **`story-ticket`** skill. It asks which version the ticket
  belongs to, resolves the area prefix, writes the ticket, and inserts its line into that
  version's `overview.md` at the right build-order position.
- Building one → the **`work-ticket`** skill, which spawns the subagent of the same name. It plans
  against the acceptance criteria and hands the plan back for approval, then implements, ticks each
  criterion with evidence, and checks the line off in `overview.md`.
- A whole new milestone → a new `vX.Y_<topic>` folder scaffolded with `overview.md` + `tickets/`,
  mirroring the most recent version.

## Ticket prefixes

Prefixes are per-area and reused once minted — check `docs/*/tickets/` before inventing one.
In use: `FORM` (formula engine), `CALC` (calculators), `ROLL` (dice ladders and roll definitions —
*not* rolling, which left the app at TICKET-ROLL-09),
`SKL` / `STAT` / `MAT` / `ITEM` / `RACE` / `CUR` (configuration domains), `CHAR` (characters,
sheet, creation), `INV` (inventory and equipment), `NAV` (routing, layout, mode switching),
`IO` (import/export and storage), `UI` (base component library), `POL` (integration and polish),
`DX` (tooling, test infrastructure, and convention adoption — work that serves the developer
rather than the User or Player).

Added by [`v3.0_backend`](./v3.0_backend/overview.md): `SRV` (server runtime and request pipeline),
`DB` (SQLite schema, migrations, repositories), `AUTH` (accounts, sign-in, authorization),
`RUL` (server-owned rulesets — the successor to the single browser `Configuration`),
`GAM` (game sessions, invites, membership), `PLY` (session-scoped player actions),
`DM` (Dungeon Master controls), `LIVE` (WebSocket transport and live updates).

Added by [`v4.0_sheet_parity`](./v4.0_sheet_parity/overview.md): `INL` (inlays — the socketable gems
a composed item is made of, minted by TICKET-INL-01) and `SPL` (spells and casting, minted by
TICKET-SPL-01), plus `PAS` (passive abilities — the catalog and the DM's handout, minted by
TICKET-PAS-01).

Added by [`v4.2_core_dials`](./v4.2_core_dials/overview.md): `CORE` (the constants and curves the
**calculators** read by name, as opposed to the ones a User's formula reads — the registry, the
seeding and the delete protection, minted by TICKET-CORE-01). It is deliberately *not* `CST` or
`CRV`: those are the Constants and Curves **panels**, and `CORE` is the rule that spans both. The
milestone's other five tickets reuse the prefix already mapped to the panel they touch (`RACE`,
`SKL`, `STAT`, `RES`, `DM`) — a panel does not become a new area because a new kind of field
landed on it.
