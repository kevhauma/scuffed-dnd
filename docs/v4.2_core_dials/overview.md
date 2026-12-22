# Scuffed DnD — v4.2 Core Dials (Overview)

The sixth milestone, and the first that is about **the difference between the User's numbers and the
engine's**. v4.1 was feedback on the app as an interface; this one is feedback on the app as a
*ruleset editor* — specifically on the fact that the handful of numbers the calculators themselves
read are currently indistinguishable from the dozens the User invents, sitting in the same two lists,
deletable by the same ⋮ menu, and in three cases not present at all.

**Spec source for this version:** the User's requirement of 2026-09-06, reproduced in D1 below, plus
two follow-up instructions the same day (the XP generator and the *Give level* button, D6 and D7).

## Decisions (2026-09-06)

Made when this milestone was scoped. Settled — don't re-open without a new decision here.

### D1 — A core dial is one a **calculator** reads, not one a **formula** reads (User)

*"Curves and constants that are vital to the config should be non-deletable, always-seeded values.
They should have their dedicated input fields in the config, rather than bunched in the Constants and
Curves tabs. In short: every constant/curve that is consumed by a calculator, not by a formula."*

The rule is a **provenance rule**, and it is checkable rather than a matter of taste: a core dial is
one reached by name from TypeScript — through
[`namedConstant` / `optionalConstant`](../../src/shared/engine/formula/constants.ts) or a
`curve.name ===` lookup — rather than one reached by a User writing `const.x` in a formula. Eight
things satisfy it:

| Dial | Read by | Seeded today? |
|---|---|---|
| `bonus_divider` | [`skillCalculator.ts:97`](../../src/shared/engine/calculators/skillCalculator.ts) | yes, `5` |
| `points_per_level` | [`skillAllocation.ts:128`](../../src/shared/engine/skillAllocation.ts) | yes, `3` |
| `race_blend_divisor` | [`statCalculator.ts:57`](../../src/shared/engine/calculators/statCalculator.ts) | yes, `2` |
| `race_count` | [`races.ts:26`](../../src/shared/engine/races.ts) | **no** |
| `focus_chosen` | [`focusSkills.ts:73`](../../src/shared/engine/focusSkills.ts) | **no** |
| `focus_other` | [`focusSkills.ts:74`](../../src/shared/engine/focusSkills.ts) | **no** |
| `point_buy` (curve) | [`pointBuy.ts:102`](../../src/shared/engine/calculators/pointBuy.ts) | yes |
| `xp_thresholds` (curve) | [`characterSummary.ts:31`](../../src/shared/engine/characterSummary.ts) | shape only, one row |

> **The table above is the as-was, kept as the milestone's starting point.** TICKET-CORE-01 landed the
> registry — [`src/shared/engine/coreDials.ts`](../../src/shared/engine/coreDials.ts) — so every
> "Read by" cell is now that module, and `race_count` is **seeded**. `focus_chosen` and `focus_other`
> are still unseeded, deliberately, per D4. **TICKET-CORE-02 then made the eight load-bearing**: none
> can be renamed and none but the two unseeded ones can be deleted (in the browser *or* on the server,
> through one Kernel predicate — TICKET-SKL-06 carved out the removal, and D4 says why), a
> ruleset arriving without a seeded one gains it on read, and neither is listed on the Constants or
> Curves page any more. It also minted
> [Requirement 23](../v1.0_foundation/requirements.md#requirement-23-core-dials--the-numbers-the-engine-reads-by-name),
> and recorded one behaviour change the seeding table above does not predict: backfilling `point_buy`
> replaces ARC-02's 1:1 fallback with the seeded table, so a pre-v4.2 ruleset that never had the curve
> computes different stat gains.

**`apt_value` is the case that proves the rule.** It is seeded today and it *looks* exactly like the
others, but no calculator reads it — it reaches the engine only through the User's own stat formula
`max(1, round(stats.speed / const.apt_value))`. Under D1 it stays an ordinary constant in the
Constants tab, and that is correct: the User could delete it, rewrite the APT formula, and the app
would be fine. Delete `bonus_divider` and a calculator silently falls back to a number nobody chose.

**Three of the eight are not seeded at all**, which is the part of this milestone that is a bug
rather than a polish: `race_count`, `focus_chosen` and `focus_other` are invisible dials a User can
only discover by reading engine source.

### D2 — The dials are **distributed onto the panels they govern** (User)

Not gathered onto one *Core rules* page. The dial sits next to what it affects:

| Panel | Dials |
|---|---|
| [`/config/races`](../../src/client/components/config/races) | `race_count`, `race_blend_divisor` |
| [`/config/skills`](../../src/client/components/config/skills) | `bonus_divider`, `focus_chosen`, `focus_other` |
| [`/config/stats`](../../src/client/components/config/stats) | `point_buy` |
| [`/config/progression`](../../src/client/components/config/progression) *(minted by TICKET-RES-06)* | `points_per_level`, `xp_thresholds` |

`point_buy` and `xp_thresholds` are **tables, not scalars**, so their "dedicated field" is an
embedded [`CurveGrid`](../../src/client/components/config/curves/CurveGrid.tsx) — the same grid the
Curves panel draws, in a panel that owns it.

> **TICKET-RACE-06 built the scalar half, and it is one component for all six.**
> [`config/shared/CoreDialField.tsx`](../../src/client/components/config/shared/CoreDialField.tsx)
> takes a registered `ConstantDial` and nothing else — the label, the sentence, the unit and the
> refusal all come off the registry — so a panel writes `<CoreDialField dial={RACE_COUNT} />` and
> owns only the titled group it sits in. **TICKET-SKL-06 composed it three more times and closed the
> one gap RACE-06 left**: `useCoreDial` answered `null` for an unstated dial rather than drawing a
> blank, so a dial the ruleset does not state now draws an **empty box**, and what an emptied box
> *means* is read off `DIAL_READER` — refused for a seeded dial, and a removal of the constant for an
> `optionalConstant` one. See D4 below for what that cost.
>
> RACE-06 also added **`requires`** to the registry's constant dials — the sentence that goes with
> `accepts`, paired in one object so a field cannot refuse one thing and say another — which is what
> *"an unusable value is refused at the field, naming the problem"* reads its wording from.
>
> **TICKET-STAT-06 built the *table* half, and it is `CoreCurveSection` over `useCoreCurve`** —
> [`config/curves/CoreCurveSection.tsx`](../../src/client/components/config/curves/CoreCurveSection.tsx),
> which takes a registered `CurveDial` and nothing else, exactly as `CoreDialField` takes a
> `ConstantDial`. `point_buy` is on `/config/stats` and TICKET-RES-06 writes one line for
> `xp_thresholds`. **The six-rule idiom is in that component's docblock**, and the one place it parts
> company with RACE-06's is placement: a scalar dial group belongs in `headerExtra`, a grid belongs in
> the panel's `children` below its list, because a table is not a field.
>
> It lands in `config/curves/` rather than `config/shared/` on `CoreDialField`'s own stated rule — a
> module goes where its vocabulary puts it — and it left `CurveGrid` **untouched**. What it did change
> is that the column-editing rules and the eight table store-actions now live once
> ([`curveEditing.ts`](../../src/client/components/config/curves/curveEditing.ts),
> [`useCurveTableActions.ts`](../../src/client/components/config/curves/useCurveTableActions.ts)) with
> `useCurveManager` rewired onto them, so a second host reuses every rule rather than restating it.
>
> **One behaviour it had to add that the Curves panel never needed**: a refused **column rename** is
> now rendered. `useCurveManager` drops `updateCurve`'s return value, which is harmless there because
> CORE-02 filters both dials off that page — and would have been a silent failure on a page that draws
> one. `useCoreCurve` puts the Kernel's sentence on the dialog's name field.
>
> **What it did not build**: `CurveCard`'s three read-mode selects (`interpolation`, `outOfRange`,
> `lookupDirection`) are not on an embedded section, so those three settings stay import-only for both
> curve dials. TICKET-RES-06 owns that decision, since `xp_thresholds` is the one it bites —
> **and it decided not to add them**; see [D8](#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered).
>
> **TICKET-RES-06 built the third scalar caller and took the extraction SKL-06 forecast.**
> `points_per_level` on the new `/config/progression` is the third panel to want a titled group of
> dial fields, so the frame — the rule above it, the heading, the sentence and the two-column grid —
> is now
> [`config/shared/CoreDialGroup.tsx`](../../src/client/components/config/shared/CoreDialGroup.tsx),
> and Races and Skills compose it. The house rule is *no abstraction before its third caller exists*,
> and STAT-06 was right that it was not that caller: a curve section differs in **behaviour**, not
> just in data. What was actually being copied is the part that rots quietly — two Tailwind class
> strings and an `h5`/`h3` pairing already written two ways elsewhere in the folder — which is the
> `BaseSkillPanel` divergence `ConfigPanelShell` exists to end, one layer in. **Nothing about what
> Races or Skills shows changed**; a `nested` group is Skills' focus pair keeping its sub-heading
> under the same rule.

### D3 — Hiding a dial from the Constants and Curves tabs is a **display filter, not a data move**

The entries stay in `config.constants` and `config.curves`. They have to:
[`scoping.ts:187`](../../src/shared/engine/formula/scoping.ts) builds the formula namespace from
those arrays, so moving a dial out of them would stop `const.points_per_level` resolving in a User
formula and stop it appearing in autocomplete — a dial the engine reads is still a name a User may
legitimately spell. Only the two panels' **lists** filter the core set out.

### D4 — The focus dials are **exempt from seeding**, because unset is a real answer

`focus_chosen` and `focus_other` go through `optionalConstant` rather than `namedConstant`, and
[the function's docblock](../../src/shared/engine/formula/constants.ts) is explicit about why:
TICKET-SKL-05 needed to tell *unset* from *set to the value the fallback would have been*, so that a
ruleset stating neither dial "computes every skill exactly as it did before focus existed **and is
not asked to pick any**". Force-seeding them would switch focus skills on for every existing ruleset
— a change to what characters compute, dressed as a UI change.

So they get dedicated fields under D2 that **may be left empty**, and empty keeps focus off. They are
core in the sense that a calculator reads them, and non-deletable in the sense that the field is
always there; they are simply not always *valued*.

> **TICKET-SKL-06 built those fields, and paying for D4 cost CORE-02 half a rule.** The sentence above
> — *"non-deletable in the sense that the field is always there"* — turned out to be the whole of what
> is true: `coreDialRefusals` was refusing the **removal** of a stated focus dial, so a User who once
> typed a focus weight could never turn focus off again. An `optionalConstant` dial may now be
> **un-stated**, because absent is the state a fresh ruleset is in; a **rename** of one is still
> refused, because that leaves a value in the document under a name nothing reads while the User still
> believes it is set. The rule is keyed on `DIAL_READER` rather than on the two names, so it is *a dial
> whose reader can tell unset from set may be unset* rather than a carve-out for focus.
>
> Two things fell out of it. Neither `addConstant` nor `deleteConstant` can serve a dial's field, so
> the store gained **`setCoreDialValue(dial, value | null)`** — state it, retune it, or drop it, with
> `coreDialRefusals` deciding which is allowed. And `useCoreDial` stopped answering `null` for an
> unstated dial: it draws an **empty box**, which is what the other three panel tickets inherit.

### D5 — Requirement 20.7 is amended, and a **new Requirement 23** is minted

Two spec gaps, and they are different sizes.

**The small one — seeding.** [Requirement 20](../v1.0_foundation/requirements.md) is *No Hardcoded
Data*, and 20.7 reads *"WHEN a new Configuration is created, THE Application SHALL start with empty
systems requiring User input"*; Req 1.3 says much the same. Seeding eight dials is in tension with
those sentences, and the tension is older than this milestone — TICKET-CST-01 and TICKET-CRV-03
already seeded six of them, and no amendment note was ever written.

The amendment is a distinction the requirement did not draw. **20.1–20.6 enumerate *content*: skills,
stats, materials, items, races, currency tiers — and constants and curves are not in that list.** This
milestone seeds no content and never will. What it seeds is the *dials the engine itself reads*, and
an unset dial is not User freedom; it is a calculator falling back to a number nobody chose,
invisibly.

**The large one — protection, which nothing in `docs/` covers at all.** *Guarded* deletes exist
(Req 2.5/2.6, and [TICKET-REF-02](../v2.0_sheet_core/tickets/TICKET-REF-02-guarded-deletes.md)), but
they guard a **referenced** entity and REF-02's implementation note records a deliberate *"Delete
anyway"* escape hatch — *"2.6 is satisfied as the default and knowingly overridable"*. A core dial is
a different thing: unreferenced by any formula and still undeletable. Worse, every existing ticket
documents the **opposite** behaviour as intended — TICKET-RACE-02, TICKET-RES-02, TICKET-SKL-02 and
TICKET-ARC-02 each state that removing their dial makes the engine "fall back to the seeded" value.

So TICKET-CORE-01 amends 20.7 in place, and TICKET-CORE-02 mints **Requirement 23** in
[requirements.md](../v1.0_foundation/requirements.md) — the first new numbered requirement since the
foundation, taking the free slot before v3's block at 30. It states which entity kinds may be seeded,
that 20.1–20.6's content kinds still may not, that a core dial is undeletable and unrenamable, and
that **the core-dial refusal offers no *Delete anyway***. It belongs in the v1 file rather than v3's
because it is a rule about the Configuration document, not about the server.

**Browser/server parity is part of it.** v3 Req 33.3 requires the server to create a Ruleset "seeded
exactly as `createFreshConfiguration()` seeds one", so every seeding change here lands on both homes
by construction or the requirement breaks.

### D6 — The XP curve ships a real default, and it is the **User's** shape (User)

*"For the xp_thresholds, seed it to a default generator function (eg: previous * 1.15)."*

This resolves [Concept 06's open question #8](../excel%20export%20summary/concepts/06-curve.md)
— *"What are the XP thresholds?"* — which is why the curve ships one row today: the concept page
argued that inventing a progression would replace the User's ruleset with our guess at it. The User
has now supplied the default, so the question is answered by its owner rather than dropped.

**Three things about the shape, each a finding rather than a choice:**

- **`previous * 1.15` is not expressible, and does not mean what it reads as.** Generators bind
  exactly one variable, `KEY` ([`curveGenerator.ts:91-102`](../../src/shared/engine/curveGenerator.ts)),
  so a recurrence cannot be written. And applied literally to a *cumulative* threshold it is inert:
  level 1 is `0`, and `0 × 1.15` is `0` forever. The growth belongs to the **increment**.
- **The closed form is expressible today, with no engine change.** `^` exists
  ([`evaluator.ts:135`](../../src/shared/engine/formula/evaluator.ts), right-associative, with
  overflow and negative-base handling), so 15%-compounding increments summed to a cumulative total
  is `round(100 * (1.15 ^ (key - 1) - 1) / 0.15)`. It is mathematically identical to the User's
  intent.
- **It is *not* Concept 06's sketch**, which proposed `round(const.xp_base * level ^ const.xp_exponent)`
  — a power law, with two new constants. The User's instruction is newer and explicit, so it wins;
  the ticket records the divergence rather than letting two documents disagree. The two constants are
  **not** minted: the generator text is already the one place the shape is edited, and
  `const.xp_base` would put half the curve's definition in a different tab from the other half, which
  is the exact arrangement this milestone exists to undo.

Seeded over levels 1–30: `0, 100, 215, 347, 499, 674, …, 1679 (10), 4050 (15), 8821 (20), 37717 (30)`.
Monotonic, integer, and `0` at level 1 without needing an override — which matters, because the
lookup is `reverse` and `outOfRange` is `extrapolate`.

> **TICKET-RES-06 shipped exactly that table**, generated through the formula engine rather than
> written out, and every spot value above is asserted in `freshConfiguration.test.ts`. Two things
> the decision did not predict:
>
> - **The corpus took the default too.** `docs/imports/curves.json` carried the one-row placeholder
>   because *neither workbook has an XP table*, which is still true — but `ducklets.json` is a
>   ruleset somebody **plays**, and a corpus where nobody can level while a blank new ruleset prices
>   thirty levels is a corpus that is worse than empty. So the fragment carries the app's own seed,
>   labelled in its `notes` as the app's default rather than the sheet's, and `sheetImport.test.ts`
>   asserts the corpus table *equals* `createFreshConfiguration`'s so the build script's second copy
>   of the arithmetic cannot drift.
> - **The seed never reaches an existing ruleset.** Seeding applies to documents being created, and
>   TICKET-CORE-02's backfill only adds a *missing* curve — `coreDialBackfill.test.ts` now says so
>   for this dial by name, because it is the mistake this ticket was most likely to make.

### D7 — *Give level* writes experience, and everyone may press it on their own character (User)

*"Give the DM (or player) a 'give level' button that gives xp based on the curve."*

Most of this already exists.
[`setLevelExperience`](../../src/shared/services/dmActions.ts) already prices a level off
`xp_thresholds`, writes the **experience**, and refuses with the curve's own sentence when it cannot
price one; it is wired to a typed box on
[`DmControlsPanel.tsx:95`](../../src/client/components/play/dm/DmControlsPanel.tsx). What is new is a
**one-click** *Give level* (set to current + 1) and a **Player-side** control, since a Player's only
lever today is `addExperience` — raw XP, no level.

**This must not become a writable level field.** v3 Requirement 42.2 is *"THE Application SHALL keep
level derived from experience — a DM sets experience, and the level follows; there SHALL be no
writable level field"*, and D9 of v3 says the same. The button writes XP; the level follows.

**Who may press it: everyone, on their own character** (User, 2026-09-06 — this reverses the
assumption first recorded here).

- **Signed out, the button is the Player's own.** [`dmActions.ts:11`](../../src/shared/services/dmActions.ts)
  already states that signed out there is no DM and the Player awards their own experience.
- **Signed in, a Player may level themselves too**, and this is the half that is real work rather
  than a permission flip. `PLAYER_ACTION` holds fourteen values and **not one touches experience or
  level** ([`api.ts:674`](../../src/shared/types/api.ts)); `SET_LEVEL` exists only in the `dm-`
  namespace. So the Player's half needs a new action value, a new route under
  `requireCharacterPlayer`, a new Event type, a row in `liveEvents.ts`'s exhaustive
  `Record<SheetAction, …>`, and an **amendment to v3 Requirement 42.1**, which today grants
  experience to the DM alone.

That is a whole ticket's worth of server work sitting under a one-click button, so it is
**TICKET-PLY-02**, and TICKET-DM-06 builds the button once on top of it. The DM keeps `dm-set-level`;
the Player gets their own action rather than borrowing the DM's, because the Event log has to stay
able to say which of them did it (the `dm-` prefix exists for exactly that).

**A Player levelling themselves does not become a DM.** The new action writes *their own* character's
experience and nothing else — it grants no access to anybody else's sheet, and every other `dm-`
action stays the DM's.

### D8 — A core dial's read modes are the **engine's**, and are shown rather than offered

*Made by TICKET-RES-06, 2026-09-08, on the question TICKET-STAT-06 handed it.*

STAT-06 left `CurveCard`'s three selects — `interpolation`, `outOfRange`, `lookupDirection` — off
`CoreCurveSection` as outside its criteria, and named `xp_thresholds` as the dial the gap bites.
**The decision is not to add them**, and it is a decision rather than a deferral.

`xp_thresholds` is the case that settles it. Its `lookupDirection: 'reverse'` is what makes *which
level has this XP* answerable at all, and its `outOfRange: 'extrapolate'` is what lets a character
past the last seeded row keep levelling. A select offering `forward` or `error` would be a control
with two outcomes: the working one, and a ruleset whose every level silently stops deriving. Nothing
protects those fields the way TICKET-CORE-02 protects a dial's *name* and `point_buy`'s *columns* —
and inventing that protection (which dial admits which mode, refused where, worded how) is a decision
of its own rather than a field on a panel.

What the ticket did instead is make the contract **visible**: the section states the three modes in
one sentence built by
[`curveEditing.ts`](../../src/client/components/config/curves/curveEditing.ts)'s
`readModeSentence`, read off the curve itself, so both dials say it and neither host spells it. A
setting a User cannot change is still one they should be able to see. Requirement 23.8b goes on
recording what stays import-only — the display name, the description, and now these three.

**The milestone's one open assumption is closed.** It was **D2's new `/config/progression` section**
(TICKET-RES-06): `points_per_level` funds stat *and* skill points from one shared budget
(TICKET-RES-05) and `xp_thresholds` is what level derives from, so neither belongs to Stats or Skills
alone and no existing panel owned them. RES-06 built the section, and it is the milestone's only new
navigation entry.

## Build order

Eight tickets. The two foundation tickets come first because every panel ticket below reads the
registry they create; the four panel tickets are independent of each other and can ship in any order
or in parallel; the two *Give level* tickets come last because they are only worth having once the
curve they read ships a real default, and the server half precedes the button so the button is built
once rather than built DM-only and then widened.

- [x] [TICKET-CORE-01](./tickets/TICKET-CORE-01-the-engines-dials-are-a-named-set.md) — The engine's dials are a named, seeded set (D1, D5; Req 18.5, 18.6, **20.7 amended**; v3 Req 33.3) — **first**, and everything else needs it: it is the one module that answers *which* eight, and the test that keeps the answer true
- [x] [TICKET-CORE-02](./tickets/TICKET-CORE-02-a-core-dial-cannot-be-deleted.md) — A core dial cannot be deleted or renamed (D1, D3, D5; **new Req 23**, Req 1.4-1.6, 2.6; v3 Req 33.3, 35.2) — needs CORE-01; the protection, the backfill and the panel filtering, and the ticket that mints the milestone's one new requirement
- [x] [TICKET-RACE-06](./tickets/TICKET-RACE-06-races-state-their-own-rules.md) — Races state their own rules (D2; Req 8.1, **11.2**, 21.4, 21.5, 21.7) — needs CORE-01 and CORE-02; independent of the three below, and the one panel whose dial already has a numbered requirement behind it
- [x] [TICKET-SKL-06](./tickets/TICKET-SKL-06-skills-state-their-own-dials.md) — Skills state their own dials (D2, D4; Req 21.4, 21.5, 21.7; Concepts 02, 05) — needs CORE-01 and CORE-02; carries the one exemption, so it is the ticket to read before assuming every dial is seeded
- [x] [TICKET-STAT-06](./tickets/TICKET-STAT-06-stats-state-what-a-point-buys.md) — Stats state what a point buys (D2; Req 21.4, 21.5, 21.7; Concepts 03, 06) — needs CORE-01 and CORE-02; the first of the two embedded grids, so it sets the idiom TICKET-RES-06 follows
- [x] [TICKET-RES-06](./tickets/TICKET-RES-06-progression-and-a-real-xp-curve.md) — Progression, and an XP curve that ships a real default (D2, D6; Req 19.4, 21.4, 21.5, 21.7; Concept 06 open question #8) — needs CORE-01, CORE-02 and STAT-06's grid idiom; the only ticket here that mints a navigation entry, and the one carrying the User's XP shape
- [ ] [TICKET-POL-06](./tickets/TICKET-POL-06-jacket-usage-tracking.md) — Usage tracking with jacket (no numbered requirement; v3 Req 47.2, 47.3; jacket INT-4) — independent of the milestone and of everything here, placed where it was built; open until a page view and an API call land in jacket from production
- [ ] [TICKET-PLY-02](./tickets/TICKET-PLY-02-a-player-levels-themselves.md) — A Player levels their own character (D7; **v3 Req 42.1 amended**, 42.2, 42.6; v3 Req 44.4, 45.1) — needs TICKET-RES-06; server-side only and no UI, so it lands before the button rather than inside it: a new player action, its route, its Event, and the requirement amendment that permits it
- [ ] [TICKET-DM-06](./tickets/TICKET-DM-06-give-a-level-in-one-click.md) — Give a level in one click (D7; v3 Req 42.2, 42.7, 49.1; v3 D9) — **last**, needs TICKET-RES-06 and TICKET-PLY-02: the button reads `xp_thresholds`, which until RES-06 landed was a one-row seed that could price no level but 1 — it now prices thirty and extrapolates past them, which is what makes the button worth having. Built **once**, for the DM and for the Player, signed in and signed out — which is why PLY-02 goes first, so no criterion here is written and then reversed

## Prefixes

**`CORE` is minted here** — the cross-cutting registry of engine-read dials, which is neither
*Constants configuration* (`CST`) nor *Curves configuration* (`CRV`) but the rule that spans both.
The six remaining tickets reuse the prefix already mapped to the area they touch: `RACE`, `SKL`,
`STAT`, `RES` (which already owns XP, level and the point budget through TICKET-RES-01 and
TICKET-RES-02), `PLY` (session-scoped player actions, minted by TICKET-PLY-01) and `DM`. Only the
genuinely new area gets a new prefix; a panel ticket does not become a new area because a new kind of
field landed on it, and a fifteenth player action does not become one because it is about experience.
