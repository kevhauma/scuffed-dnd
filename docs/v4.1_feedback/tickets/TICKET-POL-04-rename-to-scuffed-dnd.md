# TICKET-POL-04 — The app is called Scuffed DnD

- **Area:** Integration and polish (naming)
- **Type:** Refactor (rename)
- **Traceability:** No numbered requirement names the application — see *Notes*.
  [D1](../overview.md#d1--the-app-is-called-scuffed-dnd); Requirements 22.1–22.4 (the sign and the
  plaque are theme surfaces).

## User story

As a User, I want the app to call itself by its real name everywhere I read it, so the thing I open,
the repository I clone and the ruleset I export all agree on what this is.

## Description

*Custom DnD Builder* was a working title that outlived its use. The repository directory and the git
remote are already `scuffed-dnd`; only the app's own prose lagged. One mechanical pass renames every
surface, and it goes **first** in the milestone so the eleven tickets below are born writing the new
name.

## Current situation (as-is)

The old name is in **27 files**. Grouped by what breaks if it is wrong:

- **Rendered to a User** — [`AppShell.tsx:124`](../../../src/client/components/shared/AppShell.tsx)
  (the beam's sign), [`routes/index.tsx:68`](../../../src/client/routes/index.tsx) (the landing
  plaque's `h1`), [`routes/__root.tsx`](../../../src/client/routes/__root.tsx) (the document
  `<title>` / meta), and [`routes/index.test.tsx`](../../../src/client/routes/index.test.tsx), which
  asserts the plaque's text and so fails the moment the plaque changes.
- **Packaging and tooling** — ~~[`package.json`](../../../package.json) (`name` and `description`),
  `package-lock.json` (the mirrored `name`, **regenerated not hand-edited**),
  [`.cta.json`](../../../.cta.json),~~ [`.env.example`](../../../.env.example),
  [`.githooks/pre-commit`](../../../.githooks/pre-commit).
  **Corrected 2026-09-02 (see the implementation note):** the three struck files already carry the
  new slug — `package.json`'s `name` is `scuffed-dnd` and it has no `description` field at all,
  `package-lock.json` mirrors `scuffed-dnd` in both `name` keys, and `.cta.json`'s `projectName` is
  `scuffed-dnd`. Only the two comment lines remain.
- **Developer prose** — [`CLAUDE.md`](../../../CLAUDE.md) (its `# Custom DnD Builder` heading and the
  sentences under it), [`README.md`](../../../README.md), [`ONBOARDING.md`](../../../ONBOARDING.md),
  [`src/client/styles/README.md`](../../../src/client/styles/README.md).
- **Agent and skill definitions**, each of which names the project in its own `description:` line and
  so steers when it triggers — `.claude/skills/coding-conventions`, `data-model`, `project-map`,
  ~~`story-ticket`~~ (**corrected 2026-09-02:** `story-ticket` never carried the name), and the four
  subagents `work-ticket`, `verifier`, `conventions-reviewer`, `spec-navigator`.
- **Milestone documents** — the `# Custom DnD Builder — …` heading on
  [v1.0](../../v1.0_foundation/overview.md), [v2.0](../../v2.0_sheet_core/overview.md),
  [v3.0](../../v3.0_backend/overview.md) and [v4.0](../../v4.0_sheet_parity/overview.md), plus
  `design.md`, `tasks.md` and `v3.0_backend/requirements.md`.

## Desired result (to-be)

- **`Scuffed DnD` is the name in every rendered surface, package field and prose file**, with the
  test that asserts the plaque updated rather than loosened.
- **`scuffed-dnd` is the identifier** wherever the name appears as a slug — `package.json`'s `name`,
  the lockfile's mirror of it, and any storage key or export field that embeds it.
- **The agent and skill `description:` lines name Scuffed DnD**, so the triggering prose matches the
  project a future session is looking at.

## Implementation note (2026-09-02)

Three things moved between writing this ticket and building it, all agreed with the User before any
file was touched:

1. **AC 1's grep is narrower than it was written**, because two families of match are *supposed* to
   survive. The amended criterion below names both. The old name is quoted deliberately in this
   ticket and in [D1](../overview.md#d1--the-app-is-called-scuffed-dnd) — a rename ticket that erased
   the name it renames would be unreadable — and
   [v1.0 requirements.md](../../v1.0_foundation/requirements.md) lines 5, 9 and 33 use *custom* as an
   **adjective** ("a custom DnD experience builder", "the custom DnD experience", "custom DnD
   configurations"), never as the product name. Substituting there would be wrong and rewording is a
   requirements change AC 6 forbids, so all three stand.
2. **The as-is's packaging bullet was already true**, struck through above. Nothing was regenerated:
   the repo is Yarn v1 (`yarn.lock`), `package-lock.json` is a tracked scaffold leftover last written
   2026-08-24 that `yarn` never rewrites, and its `name` already reads `scuffed-dnd`. Deleting it is a
   packaging decision, out of scope here.
3. **[`public/manifest.json`](../../../public/manifest.json) was added to the rename** (User). It is
   not in the as-is list because it did not carry the *old* name — it carried the CTA scaffold's
   `"TanStack App"` / `"Create TanStack App Sample"` — but the install-prompt and bookmark name is a
   surface a User reads, and D1 says every surface once. Recorded here so the widening is visible
   rather than silent.

## Acceptance criteria

- [x] `grep -ri "custom dnd" .` returns nothing outside `.git/`, `node_modules/` and
      `docs/v4.1_feedback/` (this ticket and D1 quote the retired name on purpose), and outside the
      three adjective uses in [v1.0 requirements.md](../../v1.0_foundation/requirements.md) lines 5,
      9 and 33, which are not the product name; `grep -ri "custom-dnd" .` likewise.
      (`grep -riE "custom[ -]dnd" . --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=dist`
      returns exactly five files: the three named above, plus two **untracked, un-versioned local
      artefacts** git does not know — `.fallow/cache.bin`, a binary tool cache that regenerates, and
      `.claude/settings.local.json`, whose line 4 is a machine-local permission entry naming
      `.kiro/specs/custom-dnd-builder/design.md`, a scaffold path that no longer exists in the tree.
      Neither is in the repo or in the diff.)
- [x] The beam's sign, the landing plaque and the document title all read **Scuffed DnD** —
      verified in the browser, not only in the test. (Live on `yarn dev` :3000 — `/` returned
      `{beam: 'Scuffed DnD', h1: 'Scuffed DnD', title: 'Scuffed DnD'}` and `/rulesets` returned the
      same beam and title; screenshot captured, zero console errors. Sources:
      [`AppShell.tsx:124`](../../../src/client/components/shared/AppShell.tsx),
      [`routes/index.tsx:68`](../../../src/client/routes/index.tsx),
      [`routes/__root.tsx:33`](../../../src/client/routes/__root.tsx).)
- [x] `package.json`'s `name` is `scuffed-dnd` and `package-lock.json` agrees, ~~**regenerated by
      `yarn`** rather than edited~~ **already correct in both and therefore neither edited nor
      regenerated**; `yarn install --frozen-lockfile` still succeeds. (`package.json:2` and
      `package-lock.json` lines 2 and 7 all read `scuffed-dnd` — unchanged by this ticket, and
      neither file appears in its diff. `yarn install --frozen-lockfile` completed in 18.00s with
      only pre-existing peer-dependency warnings. Yarn v1 does not write `package-lock.json`, so
      regenerating it was never the right instrument; the value the criterion asks for was already
      there.)
- [x] `routes/index.test.tsx` asserts the new plaque text; no assertion is weakened to a substring
      or a regex to make the rename pass. ([`routes/index.test.tsx:30`](../../../src/client/routes/index.test.tsx)
      — `getByRole('heading', { level: 1, name: 'Scuffed DnD' })`, still an exact string match on an
      exact role query; the only change is the name. `should offer a way into both modes` passes.)
- [x] No LocalStorage key, export field or seeded ruleset name changes value — if the old name is
      embedded in any persisted string, this ticket says so and leaves it alone rather than
      silently invalidating stored data (**check `services/storage.ts` and `importExport.ts`
      first**). (Checked and **deliberately untouched**:
      [`services/storage.ts:31-32`](../../../src/client/services/storage.ts) keeps
      `dnd_builder_config` and `dnd_builder_characters`, and
      [`services/configFiles.ts:97`](../../../src/client/services/configFiles.ts) keeps the
      `dnd_builder_backup_${Date.now()}.json` default filename. Renaming any of the three would
      orphan every stored ruleset and character in every existing browser.
      [`importExport.ts`](../../../src/shared/services/importExport.ts) carries no app-name field at
      all — its envelope is `schemaVersion` plus data — so there was nothing to leave alone there.)
- [x] Nothing else changes. No file is reformatted, no sentence is rewritten while passing, and the
      diff is a rename plus the four heading lines it touches. (26 files modified. Every hunk is a
      phrase swap on an existing line **except two, both forced rather than chosen**: this version's
      `overview.md` story line ticked `[ ]` → `[x]`, which is Step 6 of the procedure rather than
      scope creep, and [`v1.0 design.md:6`](../../v1.0_foundation/design.md), where *The Custom DnD
      Builder is…* drops its definite article — the new name is a proper noun and does not take one.
      The criterion's own count of "four heading lines" is the four milestone `overview.md`
      headings; **nine** `#` headings move in total, the other five being `CLAUDE.md`, `README.md`,
      `ONBOARDING.md`, `design.md` and `tasks.md`, each a phrase swap. `npx biome format .` reports
      no fixes applied across 844 files, so no reflow occurred. The one deliberate widening —
      `public/manifest.json` — and the two as-is corrections are recorded in the implementation note
      above.)
- [x] Verified via the `verifier` subagent, the `fallow` skill, and the `coding-conventions` skill.
      (Run directly rather than delegated, per the work-ticket procedure's "you are the leaf":
      `npx vitest run` **4348 passed / 263 files, 0 failing, 0 skipped** — exactly the TEST_STATUS.md
      baseline, as a rename adds no test; `npx tsc --noEmit` the documented 2-error baseline
      unchanged; `yarn run lint --max-diagnostics=1000` clean over 844 files; `yarn run arch` no
      violations over 870 modules. `fallow audit --base main` verdict **pass** with
      `dead_code_introduced: 0`, `complexity_introduced: 0`, `duplication_introduced: 0`.
      `fallow dead-code` finds nothing this ticket introduced. `fallow health --hotspots --since 6m`
      ranks one touched file, `AppShell.tsx`, at score 5.8 against a top of 32.7 and trend
      **stable** — not Accelerating, so no TEST_STATUS.md hotspot row is owed.)
- [x] Verified live in the browser: the beam, the landing page and the tab title (ask the User
      first). (Asked and approved for the whole milestone before any file was touched. Checked on
      the running `yarn dev` server at :3000: on `/` the beam's sign, the plaque `h1` and
      `document.title` all read *Scuffed DnD* — screenshot captured showing the sign top-left and
      the plaque centred — and on `/rulesets` the beam and title read the same, confirming the
      shell's sign rather than only the landing page's. `fetch('/manifest.json')` returned
      `{name: 'Scuffed DnD', short_name: 'Scuffed DnD'}`, so the widened surface is served too.
      `read_console_messages --onlyErrors` returned nothing.)

## Notes

- **No requirement names the application**, which is why `Traceability` is thin. This is a genuine
  gap rather than a missing citation: [requirements.md](../../v1.0_foundation/requirements.md) has
  Requirement 22 for the *theme* and nothing for the *identity*. Proposed rather than invented here
  — if the User wants it numbered, it belongs beside 22 as a one-criterion requirement
  (*THE Application SHALL present itself as "Scuffed DnD" on every surface that names it*), and this
  ticket would then cite it.
- **Closed milestone documents are renamed too**, deliberately. The alternative — leaving v1.0–v4.0
  under the working title as a historical record — was considered and rejected: those documents are
  read as current reference (`docs/README.md` sends every ticket to them), and a reader who finds
  two names concludes there are two apps. The *dated rulings and decisions* inside them are untouched;
  only the product's name moves.
- The git remote and the working directory are already `scuffed-dnd`, so nothing about the clone or
  the CI checkout changes.
- **Cheap, and worth nothing on its own** — its whole value is that it lands before the other eleven.
