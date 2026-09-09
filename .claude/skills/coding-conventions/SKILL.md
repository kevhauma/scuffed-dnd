---
name: react-conventions
description: Component, store, and styling conventions for Scuffed DnD's React/TypeScript code. Use when writing or reviewing any code in src/.
paths: "**/*.ts,**/*.tsx,**/*.css"
---

# Coding conventions

## Commands

```bash
yarn dev            # dev server on :3000
yarn build          # dist/client/ + dist/server/entry.js
yarn start          # serve the build: bundle + API + socket on one port
yarn run test       # vitest, single pass
npx vitest run <path>   # one file
npx tsc --noEmit    # typecheck
yarn run lint       # biome lint
yarn run check      # biome lint + format + import sorting
```

`yarn check` is **not** the check script — Yarn v1's builtin shadows it and only verifies the
lockfile. Always `yarn run check`.

## Layering

`types → engine → services → stores → components → routes`. Imports only ever point up that
list. Concretely: engine code is pure (no React, no `localStorage`), services own persistence,
stores own state + persistence calls, components own rendering, routes own params and composition.

**A route that needs a non-200 with a body attaches it to the refusal, rather than teaching the
pipeline to take a status** (TICKET-POL-03). `defineHandler` gives a handler two moves — return data
(200/204) or throw an `AppError` (a status derived from its code) — and the temptation, met by
`/api/health`'s 503, is to add a third so one caller can pick both. Don't: the payload goes on the
`AppError`'s `details`, typed by `ErrorDetails` in `#shared/types/api`, spelled the same as the
success body so one reader parses both answers. A status a call site chooses is a status that can
disagree with its own code, which is the thing `STATUS_FOR_CODE` exists to prevent.

**A term a surface renders is reported by the engine, factor *and* contribution** (TICKET-SKL-05).
When a derivation gains a multiplier or a scaler that a breakdown has to show, the calculator emits
both the factor (`×2.1`) and what it did to that particular value (`+5.7`), because only the
calculator holds the intermediate — a component given the factor alone must multiply to render the
row, and a component that multiplies can disagree with the total it sits beside. The corollary is a
display rule: a breakdown's rows must still **sum** to the number above them, so a multiplicative term
is spelled as the difference it made rather than as a bare factor in a column of addends.

## Files and naming

| Thing | Convention | Example |
|---|---|---|
| Component file | PascalCase `.tsx`, in its own folder | `ui/Button/Button.tsx` |
| Component styles | `Name.style.ts` beside it, exporting class-string constants | `Button.style.ts` |
| Component test | `Name.test.tsx` beside it | `Button.test.tsx` |
| Feature hook | `useXManager.ts` in the domain folder | `useRaceManager.ts` |
| Engine/service module | camelCase `.ts` | `statCalculator.ts` |
| Types | PascalCase `interface`, one domain per file in `types/` | `Configuration`, `Character` |
| Barrel | `index.ts` per folder | `components/config/index.ts` |

Every module opens with a short JSDoc block naming what it is. Modules that implement spec
requirements add a `**Validates: Requirements 8.1, 8.2, 21.1-21.5**` line to that block — this is
the code→requirements traceability link, and `spec-navigator` greps for it.

**The sweep is done** (TICKET-DX-03): 146 of 154 non-test modules carry one. Write the line when
you create the module, not later. Two rules on it:

- **Cite numbers you have checked** against `docs/v1.0_foundation/requirements.md`. A wrong line is
  worse than none, because `spec-navigator` will quote it as fact.
- **Not every file gets one.** The eight without a header implement nothing on their own — barrels
  (pure re-exports) and `types/` (declarations). If you cannot name the requirement, leave it out
  rather than inventing a plausible number.

**Barrels use `export *`** (design.md, "Code Organization Standards") — never enumerate named
exports. `components/ui/index.ts` predates the rule and enumerates; don't copy it, and don't
rewrite it as drive-by work either.

**Imports are relative within a root and aliased across one** (TICKET-DX-07). `src/` has three
roots — `shared/`, `client/`, `server/` — and inside one, an import stays relative
(`../../ui/Button/Button`). A crossing is spelled `#shared/engine/calculator`, never
`../../shared/engine/calculator`, so the boundary is legible at the import line and checkable by
prefix. `.dependency-cruiser.mjs` refuses the rest: `client/` and `server/` may each import
`shared/` and nothing of each other, and `shared/` imports neither. This reverses the old "the
`#/*` alias exists but nothing uses it" line — the three aliases are fully adopted, in the one
change where every import was being rewritten anyway.

**Base components are imported by deep path, not through the barrel** (TICKET-UI-01) — every call
site does, so match it. `components/ui/index.ts` is the folder's public listing; keep it complete
(a test asserts every primitive appears in it) but don't import from it. Feature barrels
(`config/index.ts`, `play/index.ts`, `shared/index.ts`) are the same: `export *`, kept complete,
and adding a component means adding its barrel line in the same change.

## Types and constants

**No bare string-union types.** A closed set of string values is declared once as a frozen const
object, and the type is derived from it:

```ts
export const STAT_ROUNDING = {
  NONE: 'none',
  NEAREST: 'nearest',
  UP: 'up',
  DOWN: 'down',
} as const;

export type StatRounding = (typeof STAT_ROUNDING)[keyof typeof STAT_ROUNDING];
```

Call sites then say `STAT_ROUNDING.NEAREST` — never `'nearest'` — in components, engine code,
fixtures and tests. Three things follow, and they are the reason for the rule:

- A rename is **one edit**, and a typo is a compile error rather than a value that silently never
  matches.
- The set **exists at runtime**. `Object.values(STAT_ROUNDING)` is the list a `<Select>` maps over
  and the array a shape validator checks against, instead of a second hand-written copy of the same
  four strings drifting beside the first — `CURVE_MODES` in
  [importExport.ts](../../../src/shared/services/importExport.ts) is that pattern already.
- Grepping the constant finds every use; grepping a bare literal finds every *coincidence*.

**A number the engine reads out of the ruleset by name is registered, never named privately**
(TICKET-CORE-01). If a calculator reaches a constant through `namedConstant` / `optionalConstant`, or
finds a curve with `curve.name === …`, its name, its seed and its usability predicate belong in
[`engine/coreDials.ts`](../../../src/shared/engine/coreDials.ts) — and the seeder derives from that
list rather than restating it, so a dial cannot be read-but-unseeded. A private
`const BONUS_DIVIDER_NAME = 'bonus_divider'` beside its reader is the shape this replaces, and it is
how `race_count` shipped for a milestone with a fallback nobody could see or tune.
`coreDials.test.ts` walks the engine and fails on an unregistered one, so this is a check rather than
a habit. A constant only a **User formula** names is not a core dial and does not go there.

**A predicate a User can fail is stored beside the sentence that explains it** (TICKET-RACE-06). The
registry's `accepts` and `requires` are one object per rule — `POSITIVE`, `COUNT_OF_RACES`, … —
spread into the dials that share it, rather than two fields a later edit can move independently. The
failure the pairing prevents is specific and silent: a field refusing `0` while telling the User the
rule is something else. Reach for it wherever a check and its message would otherwise be written in
different files; the field renders `requires`, the calculator and `validator.ts` run `accepts`, and
neither can be changed without the other being in view. `config/shared/CoreDialField` is the one
renderer, and it copies no rule — a `value > 0` in a component would be exactly the second spelling
CORE-01 exists to end, one layer out.

**An empty field is a value only when its reader can tell empty from zero** (TICKET-SKL-06). What an
emptied `CoreDialField` does is read off the registry's `DIAL_READER`, not off a prop: a
`namedConstant` dial is refused (*"… needs a value"*), an `optionalConstant` one has its constant
**deleted**. Rendering a greyed-out `1` there would be a lie — the engine does not read a `1`, it
reads nothing and takes a different path — and writing `0` would state a different ruleset. Where a
field may legitimately be blank, say so in the group's own sentence and let the *reader's* rule decide
what blank does, rather than giving the component a `required` flag each caller sets by hand.

**A second host for an existing surface reuses the rules, and renders the refusals the first host
could ignore** (TICKET-STAT-06). Embedding `CurveGrid` on `/config/stats` meant two hooks asking the
same questions, so the shared halves moved out —
[`config/curves/curveEditing.ts`](../../../src/client/components/config/curves/curveEditing.ts) for
the pure rules, `useCurveTableActions.ts` for the eight store writes — and `useCurveManager` was
rewired onto them **in the same change**, rather than left as the second copy. That is a
de-duplication, not an abstraction ahead of a caller: the third-caller rule bans reaching for a shape
nobody needs yet, not removing a repeat that exists. Two habits worth copying:

- **Let `fallow dupes` decide when a repeat is real.** It fingerprinted both blocks as clones the
  moment the second hook landed, which is a sharper signal than reading the diff and feeling uneasy.
- **A second host reaches states the first one could not.** `useCurveManager` *dropped*
  `updateCurve`'s return value, which was fine on a page CORE-02 filters the protected curves off and
  a silent failure on a page that draws one. STAT-06 first fixed it only in the new host and recorded
  the old one as unreachable; the review's answer was that two hooks disagreeing about whether an
  answer is worth reading is an inconsistency rather than a decision — and that the unreachability
  argument rested on a `useMemo` a later ticket could relax. Both now read it, through one
  `saveColumn`. When you put an existing component somewhere new, walk the paths the old host was
  allowed to ignore *before* asking whether the component needs a prop, and close them in the old
  host too.

**A grid is not a field, so it goes somewhere else on the page** (TICKET-STAT-06). `ConfigPanelShell`'s
`headerExtra` hosts the scalar `CoreDialField` groups; a full-width table with its own controls and
dialog goes in the panel's `children`, below the list. Placement follows the size of the thing, and
the alternative — one component with a flag saying *which slot* — is the prop-per-caller the shell's
own rule bans.

**Constrain a literal array with `satisfies`, never with an annotation** (TICKET-NAV-03).
`const NAV: readonly NavItem[] = [{ to: '/config/skills', … }]` checks the shape and **throws the
literals away** — `to` widens to `string`. That is not merely a lost autocomplete: TanStack's
`<Link to={…}>` constraint short-circuits on `string extends TTo`, so a widened `to` switches the
route-tree check off entirely and `/config/curvs` compiles into a dead tab. Write
`] as const satisfies readonly NavItem[]` and derive what leaves the module from the arrays
(`type NavEntry = (typeof A | typeof B)[number]`), so the shape is enforced *and* the literals reach
the call site. The same trap is waiting anywhere a literal is load-bearing downstream — route paths,
storage keys, query keys — and it is invisible: the widened version compiles and passes.

**The exception, because the rule reads unconditionally and is not**: `as const` also makes an array
`readonly`, so an array that is *handed to something expecting a mutable one* cannot take it —
`const TIERS = […] as const satisfies readonly CurrencyTier[]` assigned to `Configuration`'s
`currencyTiers: CurrencyTier[]` is TS4104. Reach for `satisfies` when a literal is load-bearing
downstream; a plain annotation is correct for a fixture whose literal types nothing reads. Applied
wrongly and reverted at the MAT-04 review, which is why the exception is written down here rather
than rediscovered by the next reviewer.

Two things stay unions. A union of **non-string members or object shapes** is a discriminated
union and is already the right tool (`FormulaAST`, `NumericEntry`). And a **base component's own
variant prop** may stay inline (`size?: 'sm' | 'md'`) — its `.style.ts` map is the const object
already, and the values never leave that component's props. The moment a second module names one
of those strings, it becomes a const object like everything else.

The rule applies to **new and reshaped** sets. Roughly a dozen bare unions predate it
(`StatRounding`, `RollCategory`, `StatAffinity`, `CurveInterpolation`, `ValidationSeverity`, …);
convert one when you are already changing it, not as drive-by work, and don't report the untouched
ones as findings.

**Two have since been paid, back to back, and both were paid for the same trigger — a ticket adding
a member.** `FormulaOwner` → `FORMULA_OWNER` (TICKET-SPL-03, adding `spell-effect`) and
`ReferenceTargetKind` → `REFERENCE_TARGET_KIND` (TICKET-PAS-01, adding `passive`). That is what
*converted when touched* means in practice: not *when you happen to read it*, but **when your diff
reshapes the set**. Two things the second conversion learned that the first did not have to:

- **Do the whole sweep in the same change.** Seventeen `guardedDelete` call sites, two
  `findReferences` ones and the walker table's keys all moved together; half a conversion is worse
  than none, because a grep for the constant then finds a subset and reads as complete.
- **A test that greps source is coupled to the source's punctuation.** `referenceArms.test.ts` reads
  `REFERENCE_WALKERS` as *text* to prove each arm was written; computed keys would have made every
  row of that guard pass by matching nothing. Converting a set means checking whether anything
  **scans** for its old spelling — the compiler will not tell you.

**Exhaust a set with a `Record`, not with a `never` default, once there are more than a handful of
arms.** A `switch` whose cases are a flat lookup pays a cyclomatic point per case and `fallow` will
eventually say so — `describeAdjustment` hit 23 at fourteen `DM_ACTION` cases (TICKET-DM-02), as
`findReferences` hit 24 before SPL-01 (see `REFERENCE_WALKERS`). `Record<TheUnion, (…) => T>` is the
same dispatch said properly, and its exhaustiveness is **stronger** than the `never` it replaces: a
missing key fails at the declaration, naming the key, and so does a key for a value that no longer
exists — where a `never` default catches only the first, at the bottom of a function. Keep a runtime
fallback when the input is *stored history* rather than a live type (an Event row written by a
version that named an action since retired is a true record, not a crash).

## Design principles

Two families of judgement, both concrete here rather than generic.

**SOLID**, as this codebase already spells it:

- **Single responsibility** — the panel / card / form-dialog / `useXManager` split, one Zustand
  store per concern, one calculator per derived value. If a name needs "and" in it, it is two
  modules.
- **Open/closed** — `ConfigPanelShell` is extended through `headerExtra` and children, **never a
  prop per panel**; a new formula operator is a new AST node plus an arm in `applyBinary`, not a
  special case at the caller. A boolean named after one caller is the smell this rule catches.
- **Liskov** — every `components/ui` primitive forwards its native props and accepts `className`,
  so it is substitutable for the raw element it wraps. A primitive that swallows `onBlur` or
  refuses a `className` breaks this and breaks its callers.
- **Interface segregation** — props interfaces stay narrow: pass the three fields a card renders,
  not the whole `Configuration`. Subscribing with a selector rather than the whole store is the
  same rule applied to state.
- **Dependency inversion** — the layering rule *is* DIP. `engine/` knows nothing about React,
  `localStorage`, or any store; the direction of the arrow is the invariant, and a "small"
  upward import is the violation.

**KISS**, with the tie-breaks that matter:

- Prefer the boring construction. A `map` over a declared table beat thirteen hand-written
  checkers in CR-22 and is the shape to reach for again.
- **Abstract on the third instance, not the second** — and only when the instances differ in
  *data* rather than in *behaviour*. Two similar things are cheaper duplicated than wrongly shared.
- **No option, prop, or config flag that nothing uses yet.** Speculative generality is the most
  expensive kind, because it also has to be tested and explained.
- **Delete rather than deprecate.** There is no external consumer; a compatibility shim here is
  dead code with a polite name.
- When KISS and open/closed disagree, **KISS wins until a third caller exists**. The shell earned
  its extension points from eight copies of the same frame, not from anticipating them.
- **The third caller is a debt the ticket that creates it pays** — extract then, in the same change,
  never "later". TICKET-ITEM-01 is the worked example: two copies of a group-by-a-free-string mapper
  had been left standing on purpose (`Stat.group`, `Inlay.group`), and the ticket that added
  `Item.shop` moved all three onto `components/shared/labelledGroups.ts` rather than writing a third.
  **Check whether it really is a third instance first**: the same ticket declined to extract
  `modifiableStats`, because *the skills a bonus may target* is `config.skills` — not the
  sort-and-filter-out-derived-stats expression it superficially resembles. Two look-alikes that differ
  in *behaviour* stay duplicated.
- **Name the ticket that will pay the third-caller debt, in the hotspot row, and then pay it there.**
  TICKET-SKL-06 forecast a `CoreDialGroup` at the fourth panel; TICKET-STAT-06 corrected the count
  (a curve section differs in *behaviour*, so it was not a third instance) and named TICKET-RES-06,
  which built it with three concrete callers in hand and shrank both existing panels. The two halves
  that make this work are the correction and the name: a forecast nobody owns is a forecast that
  turns into either a premature abstraction or a fourth copy.
- **A pending extraction is not a reason to abstract the wrong thing.** What was actually shared
  across the three dial groups was two Tailwind class strings and a heading pairing — the part that
  rots silently, and already written two ways in one folder. What was *not* shared was behaviour;
  the component takes `heading`, `guidance`, `dials` and one `nested` variant, and gained no prop
  named after a caller.
- **A panel must never write a document its own importer refuses.** The identity gates are stated in
  two places on purpose (the hook's form and the import shape gate), and the failure mode is always
  the same: the writer's rule is *narrower* than the gate's. TICKET-ITEM-01's case is the one to
  remember, because it looks like a rounding detail — a number box registered
  `{ valueAsNumber: true }` yields **`NaN`** when cleared, not `0`, so a `!== 0` filter passes it, the
  value serialises as `null`, and the app's own gate then rejects the file on re-import. Filter on
  `Number.isFinite` in any writer that decides which rows are worth storing.
- **Whether a stored `0` is noise or a statement depends on what *absent* already means.**
  `sparseSkillBonuses` prunes a zero bonus — it contributes nothing and leaves a reference that makes
  `deleteSkill` refuse on a template that does not really name the skill. `sparseSpellCosts`
  (TICKET-SPL-04) **keeps** one, because absent already means *the ruleset does not price this spell*
  and casting an unpriced spell is refused: pruning the zero would erase the difference between
  *free* and *not priced*. Ask what the absent case says before deciding whether the zero is
  redundant — the two functions are otherwise the same filter.
- **A shared component whose prop names the caller it was written for is a rename waiting to happen.**
  `StatValueRowsField` took `availableStats: Stat[]` for three stat callers; a fourth naming *skills*
  made the name false, so it became `ValueRowsField` over `options: RowOption[]` with
  `statRowOptions(stats)` beside it. Widen the parameter and rename in the same change — do not add a
  second component with the same markup. **The fifth caller cost nothing** (TICKET-SPL-04's spell
  costs, whose options are the ruleset's `isResource` stats), which is the evidence the widening was
  the right shape rather than a bigger one.
- **A stored value that is exactly a function of two others is a bug with a schedule.** It is kept
  correct by discipline in every action that writes either input, and the first one that forgets is
  silent. TICKET-INV-06's `Inventory.miscItems` is the worked example: it held precisely
  `composedItems − worn`, five separate actions maintained it, and INV-05's review caught one of them
  leaving a build in neither place — invisible to every surface and still blocking the delete of the
  material it was made of. **Delete the field and derive it**, even when the sweep is wide (that one
  cost a one-line fixture edit in 40 files); the alternative is guarding an invariant forever.
- **When two named things become one implementation, retire a name — do not keep an alias.** INV-05
  left `equipToSlot` and `moveItemToEquipment` as one body with two names because the two *acts* were
  still distinct in the API's vocabulary; when INV-06 made *unequip* and *stow* the same act too, four
  intents for two acts was the answer to delete rather than to document. A wrapper that exists only so
  a second spelling keeps compiling is *Delete rather than deprecate* wearing a routing table.
- A shorter diff a reader can hold in their head beats a cleverer one they have to reconstruct.

## Components

- **Function components, named exports**, typed props interface exported alongside
  (`export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>`).
- **Base components (`components/ui/`) carry intrinsic styling only** — colors, typography,
  padding, borders, radius, hover/focus/disabled states, transitions, shadows, intrinsic sizing.
  They must never contain margin, flex/grid, `position`, z-index, or parent-imposed width/height
  **on their outermost element — including `w-full`** (TICKET-UI-01: width is the caller's
  decision, passed as `className="w-full"`). Laying out a component's *own* sub-elements is fine,
  as is a modal or popover owning its placement. Every one accepts `className` so the caller can
  position it. `src/client/components/ui/libraryConventions.test.ts` asserts all of this, plus that each
  component has a `.style.ts` and appears in the barrel — run it before hand-auditing.
- **A popover primitive anchors on an inner wrapper, never on its root** (TICKET-UI-02, and
  `Combobox` at TICKET-UI-03). This is the shape to copy for anything that opens — the row-action
  menus of MAT-04, ITEM-03, RACE-05 and NAV-04 go through it. `baseStyles` is the empty string, so
  the outermost element carries
  nothing but the caller's `className`; an inner anchor carries `relative`; the sheet carries
  `absolute`, its `z-`, and any margin. It is `FormulaEditor`'s existing shape stated as a rule, and
  it settles Requirement 21.3 *inside* the requirement rather than by widening it — a component that
  puts `relative` on its own root is asking for an exception it does not need. Assert the split in
  the component's own test against the style module's source, the way `Menu.test.tsx` does; the
  library-wide convention test only sees the root constant. The **surface** the three popovers share
  — the parchment, border, ring and shadow — lives in `ui/popover.style.ts`; **placement stays
  local**, because where a sheet hangs and what it sits above differ per popover and are the half
  the Requirement 21.3 assertions read.
- **A popover inside a `Dialog` is clipped, and Escape inside one is a data-loss risk**
  (TICKET-UI-03, both found in the browser rather than in review). `Dialog`'s panel is
  `overflow-hidden` around an `overflow-y-auto` body, so an absolutely positioned sheet low in a long
  form is cut off where a native `<select>`'s popup would escape the document — `Combobox` measures
  the room at open time and flips upward. And `Dialog` closes on Escape from a listener on
  `document`, which **`event.stopPropagation()` cannot shield**: this app's React root container *is*
  `document` (TanStack Start renders `<html>`), so React's delegated listener and the dialog's are
  two listeners on one node. Use `event.nativeEvent.stopImmediatePropagation()`. Worse, the obvious
  unit test passes either way, because Testing Library renders into a div under `<body>` and puts
  React's container below `document` — so **assert the mechanism**, not the outcome.
- **A caller needing a smaller control passes a `size`, never a `className`** (CR-07's rule one
  layer out; `Button`'s `xs` states it and `Combobox`'s `sm` repeats it). Typography and padding
  sent through `className` lose to the component's own on stylesheet order — and where the component
  is a wrapper around an inner control, as `Combobox` is, they never reach it at all and fail
  *silently*. `className` is for width, margin and placement (Requirement 21.6); anything else is a
  variant the component owns. This cost `EquipmentLayoutCell` its legibility for one review round.
- **A component too big to read may be split into dotted parts** — `Combobox.sheet.tsx` beside
  `Combobox.tsx`, the way `Glyph.catalogue.ts` sits beside `Glyph.tsx`. Split on a real seam (the
  stateless half, the pure decision) rather than by line count, keep the part out of `ui/index.ts`,
  and note that a part owes no `.style.ts` of its own. Two components in one file is the thing to
  avoid; `libraryConventions.test.ts` knows the difference.
- **Theme tokens only inside `components/ui/`** — no `bg-white` (use `parchment-50`, the paper
  tone) and no hex literals. A new shade goes in `styles.css`'s `@theme` block as a named token
  first (`--color-royal-dark`, `--color-crimson-dark`, …). Note: Tailwind v4's dev server serves a
  stale CSS bundle after a new token is added — hard-reload before concluding it doesn't work.
- **Feature components own all layout** and compose base components — never a raw `<button>`,
  `<input>`, `<select>`, or `<textarea>` in `components/config/` or `components/play/`. Since
  TICKET-UI-02 the `<button>` half is **checked**, not just stated, and since TICKET-UI-03 the
  `<select>` half is too: `libraryConventions.test.ts` walks every non-test `.tsx` under
  `components/` and `routes/` outside `ui/` and fails on either, along with any hand-rolled
  `role="menu"`. Each was true with zero exceptions the day it was added, which is the only moment a
  rule like that is cheap to start enforcing. `<input>` and `<textarea>` are **not** covered, and
  that is a decision: `ConfigTransferPanel` and `AccountRulesetHome` each carry a documented
  `<input type="file">`, so covering them needs an allow-list and an argument about what belongs on
  it.
- **A picker's control follows where its options come from** (TICKET-UI-03, v4.1 D4). *A picker whose
  options come from the ruleset is a `Combobox`; a picker whose options come from the code is a
  `Select`.* A closed enum the User cannot grow has four entries for ever and a filter box over four
  entries is furniture; a list the ruleset fills has no ceiling. The rule is **provenance**, so it is
  answered by reading the `options` expression rather than by counting entries on the day you look —
  and the exemptions live in `Combobox`'s JSDoc, stated once, rather than being re-argued per site.
  A `Combobox` reports **a value, not an event**, so a react-hook-form field registers it with
  `Controller` rather than `register`; that still satisfies CR-35, whose objection is to
  `watch`/`setValue` bypassing registration.
- **A row's actions go behind `ui/Menu`, not beside it** (TICKET-UI-02, v4.1 D4). A card or table
  row with an *Edit* and a *Delete* renders one ⋮, its items from
  `config/shared/rowActionItems.ts`'s `editAndDelete`, and the menu is **named for its row**
  (`label="Actions for Strength"`) so forty of them stay distinguishable to a screen reader. A third
  action is another item in the list, never a prop on the menu. Two kinds of control stay loose and
  the distinction is worth keeping: a **disclosure** (`▶`/`▼`, which changes what the row shows) and
  **repeated direct manipulation** (`↑`/`↓` reordering, which is also the keyboard half of a drag
  handle) — a menu closes on each activation, so burying either makes the accessible path worse.
- **A list of near-identical rows is a `<Feature>Table.tsx` beside the card, drawing its shell from
  `config/shared/configTable.style.ts`** (TICKET-MAT-04, and ITEM-03 / RACE-05 followed it). The
  module's docblock is the idiom and is the thing to read before writing the next one; four of its
  eight rules are worth knowing before you get there. Note `CurveGrid` and `FormulaPreview` import
  the shell but predate the idiom and do not follow it — six modules take the class strings, four
  follow the scheme. **Columns are written out literally as JSX** — never a
  column-config array, which is a `Table` primitive under the wrong folder and D4 forbids it.
  **An absent fact is an empty cell**, never a `0` and never a dash; a zero the User *entered* is a
  value and still reads as one. **Rows are sorted for display but carry their stored index**, because
  the stored index is what the edit and delete handlers address — sorting the stored array instead
  renumbers what the handlers mean, and `InlayCard`'s `.map((row, index) => …).sort(…)` is the
  three-line form. And the structure is fixed: scroll container → `<table>` → an `sr-only`
  `<caption>` naming the subject → `<th scope="col">` headers → one `<tr>` per row whose identifying
  cell is a `<th scope="row">`, with the row's ⋮ last and right-aligned.

  **A `<th scope="col">` is `config/shared/ColumnHeader.tsx` since TICKET-ITEM-03**, and reading a
  table back in a panel suite is `config/shared/configTable.fixtures.ts`'s `drawnRowHeaders()` /
  `drawnColumnHeaders()`. Both were debts MAT-04 named for the third table and ITEM-03 paid.
  **Three of the idiom's rules bind more loosely than they read**, and ITEM-03's docblock edits say
  so where the rules live: a `config.skills.map(…)` is *not* the banned column-config array (the
  columns are the ruleset's data, not a list a developer wrote); a stored index is a **compromise**
  for a row with no identity of its own, so a table over entities keys on `entity.id`; and an unset
  *equipment slot* reads `Unassigned` rather than empty, because unfinished work is not an absent
  fact. Write the exception down where the rule is, or the next table copies a violation.

  **TICKET-RACE-05 added a fourth reading and, more usefully, *declined* one.** Its actions cell
  carries **loose ↑ ↓ before the ⋮** — a stated extension to the fixed-structure rule, for a table
  whose order is an axis the User arranges (the race form's pickers read that sequence), and the
  arrows stay outside the menu for `StatCard`'s reason above. And it **declined** the `Unassigned`
  carve-out: a creature term with no description gets an empty cell, because that is a complete row
  rather than unfinished work. The carve-out's own test — *would the User act on knowing this?* — is
  what settles it, which is why the test is written down and not just the answer. One component
  draws **both** vocabularies, which is not the banned column-config array either: they are the same
  row shape about two axes, and the columns are still literal JSX.
- **Measure before you memoize, and delete the memo the measurement does not justify.**
  TICKET-ITEM-03's item table is 830 rows × 52 columns, which is the strongest a-priori case for
  `React.memo` this codebase has had. The memo was built, made to *hit* — two `useCallback`s in
  `useItemManager` and one in `useGuardedDelete`, because a panel's delete handler is built on that
  hook's `attemptDelete` — and then measured on the real corpus with a render counter at **exactly
  zero**: the interaction it was protecting (opening the Add Item dialog) re-renders 0 rows with it
  and 0 rows without, at the same wall time. What a panel re-renders on, it re-renders the rows for;
  what it does not, never reaches them. All three were reverted, because the memo's real cost was a
  `useCallback` inside a hook sixteen panels share and a `fallow` complexity finding on
  `useItemManager` (14 → 16 cognitive, purely from two extra hooks). The lesson is not *never
  memoize* — it is that a memo is a claim about a number, and an unmeasured one is speculative
  generality wearing a performance costume.
- Class strings live in the sibling `.style.ts` as `baseStyles` / `variantStyles` / `sizeStyles`
  constants joined from arrays, not inline template literals in the JSX.
- A domain folder in `components/config/` follows the four-part shape: `XConfigPanel` (layout and
  composition only) + `XCard` (one entity) + `XFormDialog` (add/edit) + `useXManager` (the hook).
  Follow it for new domains, including in `components/play/`.
- **A config panel's frame is `ConfigPanelShell`** (`config/shared/`, TICKET-DX-05), not
  hand-written. A new section is `if (!config) return <NoConfigurationNotice />` followed by one
  `<ConfigPanelShell title description actions prerequisites headerExtra blocked onCloseBlocked>`,
  with the list, cards and dialogs as children and `ConfigEmptyState` where a list is empty. All
  config components compose it — copy
  [RacesConfigPanel.tsx](../../../src/client/components/config/races/RacesConfigPanel.tsx).
  If a panel needs something the shell doesn't offer, pass it as `headerExtra` or a child —
  **never add a prop per panel.** The shell exists because eight panels copied the frame and
  `BaseSkillPanel` had already drifted from them (h3 against h4); a shell with a boolean per caller
  would hide that kind of difference instead of sharing the frame.
  **The one prop that went the other way says where the line is** (TICKET-POL-05): `search` is a
  first-class slot because *fifteen of the sixteen* sections want the identical control in the
  identical place, which is the opposite of a prop named after one caller — and `headerExtra` would
  have meant fifteen hand-written boxes and a sixteenth that drifted. Ask *how many callers want
  exactly this?* rather than *is a new prop allowed?*; one is a flag, most-of-them is the frame.
- **A configuration section's search goes through the shell's slot; the panel owns only the
  predicate** (TICKET-POL-05). The manager hook calls `useSearch()` from `components/shared/`,
  filters its own list with `search.matches(...fields)`, and hands the state to the shell — which
  draws the box, names it after the section, and is passed one **only when there is something to
  search, judged on the *unfiltered* list**. There is deliberately **no shared predicate**: a skill
  matches on its name, an item on its name and category, a constant on its name and its *value*.
  Two rules travel with it. A list whose rows are **reorderable** filters over
  `(entity, trueIndex)` pairs so the arrows keep acting on real positions (`useStatManager`,
  `useCurrencyManager`) — renumbering under a filter turns *move up* into a different feature. And a
  filtered-empty list says a **different sentence** from an unconfigured one; where two narrowings
  can compose, which of them emptied it is a named function with its own test
  (`itemsEmptyMessage`). The sentence itself is `noMatchesMessage` from **`components/shared/`**,
  which is where TICKET-CHAR-05 moved it from `config/shared/` when the character sheet needed it —
  the search idiom is not configuration's any more, and its four shared pieces (`useSearch`,
  `Highlight`, `Highlight.match`, `noMatchesMessage`) all sit outside `components/config/` for that
  reason.
- **A searched surface outside a configuration panel draws its own box, and that is not a second
  implementation** (TICKET-CHAR-05). `ConfigPanelShell`'s `search` slot exists because *fifteen
  sections want the identical control*; the character sheet composes no shell, so `SkillsSection`
  calls `useSearch` itself and places its own `Input`. Ask what would actually drift: the term, the
  fold, the mark and the sentence are the four shared modules and none of them is re-written — what
  is repeated is a dozen lines of layout, which Requirement 21.5 assigns to the feature component
  anyway. Copy the *placement* freely; never copy the *predicate* or the *marking*.
- **A row component that can appear under a filter takes an optional `searchTerm` and renders
  `Highlight` over its whole label** — the configuration cards' prop, spelled the same way, now on
  `play/shared/CountRow` too. Highlight the composed label (`name (code)`) rather than the pieces:
  with a blank term it returns the bare string, so an unsearched row holds exactly the one text node
  it held before the prop existed and no existing caller's `getByText` changes shape.
- **Marking a matched substring is `ui/Highlight`, and there is exactly one of them.**
  `<Highlight text={field} term={term} />` takes the field that was searched rather than the row,
  renders the bare string when nothing matches, and builds React children — never a markup string,
  which `libraryConventions.test.ts` now refuses across `components/` and `routes/` both. What
  "matches" means lives once in `Highlight.match.ts`, which `Combobox.filter.ts` imports, so a page
  search and a dropdown filter cannot disagree about whether `olv` finds `Ölvir`. **A test asserting
  on a marked row must ask for the concatenation** — Testing Library's default matcher reads an
  element's own text nodes, so `getByText('Battleaxe')` finds nothing once a mark splits the word;
  `Highlight.fixtures.ts`'s `isShown` / `markedText` are the drivers.
- **A panel whose entity arrives in the hundreds pages as well as narrowing** (TICKET-SPL-01).
  **Every** section narrows now — the search box is the shell's, for all of them (TICKET-POL-05) —
  but the spell compendium's 418 rows also want a page slice, and that half is still
  `useSpellManager`'s alone. **Filter first, then page**, so the header counts the whole match rather
  than the page, and **typing returns to page 1**: the manager wraps the shared setter to reset the
  page, because clamping alone would land a narrowing term on the *last* page of the new result.
  Copy [useSpellManager.ts](../../../src/client/components/config/spells/useSpellManager.ts) for the
  paging; a panel with four rows needs none of it.
- **Panels don't hold logic.** Store selectors, `react-hook-form` state, and handlers live in the
  `useXManager` hook; the panel destructures the hook and renders. **Every configuration domain now
  follows this** — the last exception, `FocusStatConfig`, was brought into line by TICKET-DX-03 and
  then deleted outright with the focus stat by TICKET-ARC-03, so there is no precedent left for
  putting store selectors or `useState` in a panel.
  Copy
  [useRaceManager.ts](../../../src/client/components/config/races/useRaceManager.ts) as the exemplar.
- Forms use `react-hook-form` (`useForm`, `form.reset(...)` on open) — no hand-rolled field state.

## State

- **Zustand, one store per concern**, created with `create<State>((set, get) => ({...}))`; the
  state type declares the actions alongside the data. Subscribe with a selector
  (`useConfigStore((s) => s.config)`), never the whole store, so panels don't re-render on
  unrelated changes.
- **Persistence belongs to the store action**: patch state, then call the storage service in the
  same action. Components never call `saveConfiguration`/`saveCharacters`/`localStorage`.
- **A refusal a store action can give belongs in the Kernel when the server has to give it too**
  (TICKET-CORE-02). `coreDialRefusals(before, after)` is one predicate over *two documents*, so the
  browser asks it about `(state, candidate)` and the route asks it about `(stored row, submitted
  body)` — which is what makes the rule un-routable-around rather than a courtesy. Build the
  candidate, ask, refuse before persisting; the store owns *when* the question is asked and the
  Kernel owns the answer and its sentence, so all three surfaces render one wording.
- **An action that owns an entity the User may not create by hand takes the entity, not its id**
  (TICKET-SKL-06). `setCoreDialValue(dial, value | null)` states a core dial, retunes it, or
  un-states it, and it exists because `addConstant` refuses a registered name and `deleteConstant` is
  a guarded path a dial never reaches — three CRUD actions the caller would have had to choose
  between, replaced by one that says what it is *for*. It holds no rule of its own: it builds the
  candidate and asks `coreDialRefusals`. When an action's three shapes are one intent, write the
  intent.
- **Two refusals down one channel are told apart by shape, never by a nullable field.** Deletes
  answer `EntityReference[] | CoreDialRefusal`, and the protected arm's `BlockedDelete` has **no
  `force` field at all** rather than an unused one — a shape that cannot represent an override is one
  no later edit quietly grows one on. Widen only the actions that can actually produce the second
  refusal (three of twenty here); widening all of them would make every panel read an outcome it can
  never receive.
- **A store action with two destinations branches once, and the rule it applies is the Kernel's.**
  `rulesetSync.ts` and `characterSync.ts` are the two modules that know how the server is reached;
  `playerActions.ts` holds the rules both roots run. An action is then a line deciding *where* and a
  line saying *what* — see `characterStore.setInvestedStatPoints` (TICKET-PLY-01). A rule written in
  a store is a rule the server cannot call, which is how two implementations start.
- **A structural check that reads source text is a constraint on what a module may *spell*, and the
  fix is to move the word — never to exempt the module** (TICKET-LIVE-04). `routeGuards.test.ts`
  fails any handler naming an owned identifier without calling a resource guard, and `redeemInvite`
  is the one route that legitimately calls none, because redeeming a code *is* becoming a Member. An
  Event literal in that handler needed a `sessionId:` field and turned the check red — so the literal
  moved to `sessionPayloads.joinedTheTable(session, accountId, now)`, which takes the loaded **row**
  for the same reason `NewSessionMember` does. Adding the route to an allow-list would have bought
  one green run and cost the check its meaning. Two callers sharing the builder is a consequence
  here, not the motive; when the third-caller rule and a structural check disagree, the check wins,
  and the docblock says which of the two put the code there.
  **A doc comment is source text too** (TICKET-NAV-04): `libraryConventions.test.ts`'s deliberately
  loose menu scan fires on `role="menu…` *anywhere* in a feature file, and `AccountBadge`'s new
  header tripped it by quoting `role="menuitem"` while explaining why its items are buttons. The
  prose was reworded, not the regex narrowed — a scan that has to reason about whether a match is
  inside a comment is a scan with a hole in it.
- **Name a Kernel rule for what it does to the document, and the action for what the person did.**
  `equipToSlot` is the rule, `equip-item` is the `PLAYER_ACTION` the route and the Event log spell.
  Sharing one spelling across the two makes a duplicate export `fallow` will report and an
  `export *` can resolve ambiguously.
- **Named intents share one flat namespace, so who did something is part of the name.**
  `PLAYER_ACTION` and `DM_ACTION` (TICKET-DM-01) both supply the `event.type` column and the last
  segment of a route's path, so the DM's values carry a `dm-` prefix — `dm-set-resource` beside
  `set-resource`. Two identical spellings in one log is a reader six months later unable to tell a
  Player's own write from the DM's. The **pipeline** is shared for the same reason the names are not:
  `applyPlayerAction` runs either, and the guard above it is the whole difference.
- **A write that must never happen alone injects its companion rather than importing one.**
  `recordEvent` (TICKET-LIVE-02) hands `recordPlayerAction` and `refreshSessionSnapshot` an
  *appender* — the Event, bound, waiting for their transaction — instead of letting each repository
  import `appendEventWithin` itself. That is what turns "every Event is also broadcast" from a habit
  into a **single call site** a tree-walking test asserts as an equality; an allow-list of modules
  permitted to write one is a list somebody adds a line to. Reach for this shape whenever two writes
  are one fact and only one of them has a side effect the other must not escape.
  **TICKET-LIVE-04 took it from two composing writes to five** (the three membership writes joined
  them) and paid the same shape twice more. *An idempotent write announces nothing*:
  `seatSessionMember` answers `null` when its `ON CONFLICT` fired, which `recordEvent` already means
  as *nothing was written, so nothing is published* — a table told twice that somebody joined is the
  failure, and the seat they already held is read back by a named `heldSeat` so the impossible case
  lives in one place rather than in each route. And *a count derived from a list beats a count
  nudged*: the same file's route-count assertion became `sheetActions + NON_SHEET_WRITERS.length`
  with every non-sheet writer named, because `+ 2` becoming `+ 6` is a diff no reviewer can check.
  **And scan for the *write*, not for the function name.** A guard keyed on spellings is blind to a
  rename, an aliased import, and — the case that actually arrives — a *second* writer added inside
  the very module the scan excludes as the definition site. `eventFanOut.test.ts` scans for
  `.insert(event)` across the server and separately asserts which append functions that module
  **exports**, which is what makes the claim survive the next ticket.
- **A React state update that must not happen twice is coalesced in the hook, not debounced in the
  store.** `useTableCharacterFeed` schedules one re-read on a short timer, holds a flag while it is
  in flight, and runs exactly one trailing pass for anything that arrived during it — because *the
  surface is correct afterwards* is the requirement and *N requests for N events* is the failure.
  The re-read itself is the callback the hook that owns those reads handed over, never a second
  spelling of them. **Clearing the timer on unmount is not enough**: a read already in flight
  settles afterwards, so the trailing pass is gated on a `mounted` ref as well.
- **State that a live feed also writes is *folded into*, never replaced.** A mount read reduces the
  fetched rows into what is on screen rather than calling `setRows(fetched)`, because the server's
  fan-out is synchronous with the write: a row broadcast after the `SELECT` ran and before its
  response landed is already in state, and a replace would discard it. The de-duplicating fold has to
  be the same function the live path uses, or the two disagree. (The worked example was
  `useTableRollLog`, deleted with the resolver at TICKET-ROLL-09; `useTableCharacterFeed`'s trailing
  pass above is the surviving instance of the same race.)
- **An invariant about *how many times* something happens cannot be tested with a value that
  repeats.** `play.test.ts`'s *stamps the character and its Event from one instant* drives
  `Date.now()` so the second reading is a different number; against the real clock two calls in one
  synchronous block return the same millisecond and the test passes whether the invariant holds or
  not (TICKET-LIVE-02's review). Same shape for counters, ids and any "read once" claim.
  **Two more shapes of it, from TICKET-LIVE-03**: an invariant about a *spread* (fifty clients not
  reconnecting together) needs an injected `random` that walks its range, because against
  `Math.random` the assertion is a distribution and therefore a flake; and an invariant about
  *identity* (presence counting **people**, not sockets) needs one person holding **two** connections
  — a fake per Account passes whether the registry counts one or the other.
- **When a connection can drop, reconcile on reconnect rather than queueing across the gap**
  (TICKET-LIVE-03). `liveSocket.ts` holds no frame queue: the rooms map already records what the
  connection *wants*, so every open sends one subscribe per held room carrying that room's last-seen
  `seq`, and a room let go while offline is simply never resubscribed — no unsubscribe frame, no
  queue to flush, no entry growing for the life of the page. A queue of pending writes beside a
  record of intent is a second, weaker copy of that record; prefer replaying the intent.
- **A cross-cutting piece of transport state is *one view object* read by a hook, not three hooks.**
  `useLiveRoom(sessionId)` answers `{ status, presentAccountIds, resyncAt }` because the three are
  read together — a badge saying who is connected is a lie unless the status beside it says the
  connection is up — and because a second surface (TICKET-DM-04's roster) renders the same answer.
  Two rules travel with it. **Absence is modelled as absence**: `null` means *there is no feed here*
  (a local character, a signed-out reader), which is a different thing from a feed that is down.
  And **a value the transport cannot currently support is not handed out at all**: presence comes
  back empty unless the status is `live`, enforced where the surface reads it rather than trusted to
  the four places that clear it. That is the engine's chip-an-unevaluable-value instinct applied to a
  connection — `presenceStateOf` answers *unknown*, never *away*, off a socket that is down.
- **Derived values are computed, never stored.** Anything downstream of a formula comes from
  `calculateCharacter()` (the one composed entry point) at read time — see the **data-model**
  skill for why `currentStatValues` is the one exception.
- **An optional stored field's default belongs to a named reader in the Kernel, not to its call
  sites.** `Character.dreamLevel` is optional and absent-means-1, and every consumer goes through
  `dreamLevelOf` (TICKET-RES-04) rather than spelling `?? 1` — the header, the setter's before/after
  and the gain formula that multiplies by it then cannot disagree about what an untouched character
  is, and the day the neutral value is questioned there is one line to argue about. The reader
  returns a stored number **as it stands**: the setter owns the floor, and a clamp in the reader
  would be a second, silent rule competing with a refusal the Player was shown.
  **The corollary, from TICKET-ARC-04: a Kernel function that needs such a value takes it as a
  *required* parameter and never re-derives it.** `statGain(pointsSpent, affinity, curve,
  dreamLevel)` has no default and no `Character` argument — the callers that hold a character read
  `dreamLevelOf` and pass the number. A defaulted parameter would have been the second rule the
  reader exists to prevent, one file further down.
- **When a surface's write depends on *who is reading*, that decision is a hook of its own — never a
  ternary in the component and never a prop threaded down.** Six instances now, which is what makes
  it a convention: `usePassiveHandout` (TICKET-PAS-01), then `usePurseControls` and
  `useInventoryActs` (TICKET-DM-02), `useQuickActions` (TICKET-DM-03), and `usePlayerControls` and
  `useSpellbook` (TICKET-DM-05). It was seven until TICKET-ROLL-09 deleted `useRoller` — **and the
  deletion is worth reading as part of the convention**: the right answer to *who may act here* is
  sometimes *nobody, and that is not a permission question*. The Rolls section has no reader branch
  now because it has no control, which is a simpler surface than one whose branch always answered the
  same way. Each returns the **bound pair** — the Player's own store actions
  or the DM's `dm-` ones — or `null` for a reader who may not act, so the component renders what it is
  given and the panel beneath it never learns a DM exists. Two reasons it keeps earning its place:
  *laying a surface out* and *deciding who may act on it* are different subjects, and the cost of
  mixing them has twice been a `fallow` measurement rather than a matter of taste — `CharacterSheet`
  at PAS-01, and `useDmControls` over the cognitive threshold mid-build at DM-02. At DM-02
  `useInventoryManager` was kept out of that by the same move **before** it was measured, and its
  hotspot density fell 0.24 → 0.22 for it; treat that one as the pattern paying off rather than as a
  third threshold breach. **`null` rather than a pair of no-ops** is the
  point: an absent control says *not yours* where a disabled one says *not now*. A read-only
  **display** of the same value is not a disabled control and is often the right thing to keep —
  `PurseSection` shows a Player at a table their coin with no box.

  **Scope such a hook to the actions its own surface calls, not to an actor's whole repertoire.**
  DM-02's first draft answered *which actor* with a bundle of all six of the DM's belongings actions;
  `usePurseControls` used two of them and `useInventoryActs` the other four, so each subscribed to
  writes it never made — the same defect as the fourteen-handler hook the bundle was extracted from,
  one size down. What the surfaces share is the **predicate** (`useIsDungeonMaster`), and that is what
  gets extracted; the handlers stay with whoever calls them. A shared bundle is worth having only once
  a caller genuinely wants the whole of it.

  **And put the hook inside the panel, not in the screen that renders it** (TICKET-DM-03). A panel
  that answers *should I exist?* for itself costs its parent nothing; a presentational panel behind a
  `{controls && …}` puts the conditional — and the fallbacks feeding its props — in the parent, which
  is where the complexity metric counts them. DM-03 wrote `QuickActionsSidebar` the second way first
  and `fallow` measured `CharacterSheet` at **18 cyclomatic**, the exact number DM-01 had split the
  file to escape; moving the hook into the panel took it off the list with no extraction at all.
  `InventoryPanel`, `SpellbookPanel` and `PassivesPanel` were already this shape — they take a
  `characterId` and render nothing when there is nothing to render. **Extracting a presentational
  component does not help here**, because the conditional stays behind; giving the section its own
  answer is what does.

  **A hook feeding *several* surfaces answers with absent fields rather than `null`** (TICKET-DM-05,
  and it is the one deviation the pattern allows). `usePlayerControls` decides *which actor* for five
  of the sheet's sections at once, so it returns an interface whose members are each optional and
  which is empty for the reader who may not act; `useCharacterSheet` spreads it beside its other
  handlers and **`CharacterSheet` gains no conditional at all**. The strict `X | null` would have put
  a `controls?.x` at each of seven props — one new branch per prop, on the file the paragraph above
  exists to protect. Absence modelled *as absence* is also the same thing the sections are being asked
  to render. **This is the precedent extended, not replaced: a hook feeding one surface still answers
  `null`**, because there `null` is the whole answer and an optional-field object would be a shape
  with nothing to say.

  **Absent controls must not take the numbers with them.** Where a value was editable and is now read,
  the surface still *shows* it and says who changes it instead — DM-05's rule, learned from
  `PurseSection`. `CountRow` draws the invested points with no buttons around them rather than hiding
  the count with the controls, and `RollsSection` moves the dice pool off the button label into text
  so a DM still reads `1D20 + 1D12 + 1D6 + 1`. Removing an affordance is not a licence to remove
  information. The *says who instead* half is `play/shared/NoControlsNotice`, and it is worth noting
  how it got there: DM-05 shipped six copies of one `<Text variant="body-small-secondary">` differing
  only in their sentence, and the review pulled them out in the same ticket. **The third-caller rule
  cuts both ways** — it forbids abstracting before the third caller, and it obliges the ticket that
  creates the debt to pay it. `fallow`'s clone detector caught none of the six, each copy being
  shorter than its window, which is why this is a rule rather than something a tool finds.

  **Answer *may this reader act* explicitly rather than inferring it from an absent handler**, unless
  absence provably has one cause. `useSpellbook` returns `isReadOnly` beside its three optional
  handlers because `handleLearn === undefined` is *also* true before a character resolves, and a panel
  reading that as *not yours* would tell a Player their own book is somebody else's.
  `usePlayerControls` needs no such flag — its six handlers are bound whatever the character and
  ruleset are, so absence there means exactly *the DM*. Know which of the two you have written.
- Session-only UI state (open dialogs, roll history, active mode) lives in `useUIStore`, not in
  the persisted stores.

## Formulas

Every user-authored expression goes through the engine: `parseFormula` → `validateFormula` →
`evaluateFormula`. Never `eval`, never `new Function`, never a hand-rolled arithmetic pass.
A formula heading for the store goes through `validateFormulaChange(config, change)` first, in the
`useXManager` hook's save path — it refuses the save and returns the message to show. Never scan a
formula with `String.includes`; ask the parser via `validateFormula(f).referencedVariables`.
Validation errors are shown to the user (the `FormulaEditor` primitive already does this) rather
than thrown away; a formula referencing an unknown 3-letter code is a user-visible error, not a
crash. A field the User types a formula into also renders `FormulaPreview` beneath it — sample
values plus the level ladder — with the `FormulaOwner` for that attachment point, so scope and
resolvers match what the formula will see at play time (TICKET-FORM-08).

**System arithmetic rounds through the formula library's exports, not through `Math`.** A calculator
that mirrors one of the sheet's rounding functions imports `roundHalfAwayFromZero` (Excel `ROUND`) or
`roundAwayFromZero` (Excel `ROUNDUP`) from `engine/formula/functions.ts`, so the engine and a User
formula spelling `round`/`roundup` cannot answer differently — `Math.round(-0.5)` is `-0` and
`Math.ceil(-1.5)` is `-1`, where both sheet functions break away from zero. **`roundAwayFromZero`
settles binary noise to 15 significant digits before it rounds** (TICKET-SKL-04, Excel's own rule):
`0.2 × 12 + 0.1 × 6` is `3.0000000000000004` as a double, and rounding that up buys a whole extra
unit at every integer boundary. The settle lives **inside that one function**, so `FORMULA_FUNCTIONS`'
`roundup`, the race blend and the skill calculator cannot diverge; a settle written into a calculator
instead would have made the promise above false. `round` needs none (noise never crosses a `.5`
boundary), and `rounddown`/`floor`/`ceil` are deliberately left literal — see that function's JSDoc,
which is where the decision is recorded and where a ticket that gives one of them a system caller
should re-open it.

## Styling

- **Tailwind v4 utilities in the JSX**, no CSS modules, no CSS-in-JS. The only stylesheet is
  `src/client/styles.css`, which defines the medieval theme in an `@theme` block.
- **Use theme tokens, never raw hex or stock Tailwind colors**: `parchment-50…400`,
  `ink-600…900`, `stone-100…400`, `crimson`, `forest`, `royal`, `amber`, plus `font-heading`
  (Cinzel), `font-body` (Crimson Text), `font-mono`, and `shadow-parchment` /
  `shadow-parchment-lg`. A `bg-blue-500` or a `#8b2e2e` in a component is a bug.
- Keep contrast and focus rings intact — the theme is low-contrast by nature, so
  `focus:ring-2 focus:ring-amber` and friends are load-bearing, not decoration.

## Testing

- Vitest + Testing Library, `*.test.ts(x)` beside the source, `describe('<Unit>')` /
  `it('should …')`.
- Pure engine logic is tested directly with no React involved; `fast-check` property tests are
  available and used where numeric invariants matter — prefer them for calculators and the parser.
- Component tests mock the store module (`vi.mock('../../../stores/configStore')` +
  `vi.mocked(useConfigStore).mockReturnValue(...)`), so the component under test is isolated from
  persistence.
- **The suite is green** — 0 failing, 0 skipped (see [TEST_STATUS.md](../../../TEST_STATUS.md)).
  The React 19 + Vitest hooks-dispatcher failures were fixed by TICKET-DX-01; a failing or
  newly-skipped test is a regression, not background noise. Never skip a test to make a run look
  clean.
- **When a reshape puts a new id layer under an existing one, let the fixture's ids agree**
  (TICKET-INV-05). `equippedItems` came to hold a `ComposedItem.id` where it held an `Item.id`, and
  the fixtures that keep reading `{ main_hand: 'item-sword' }` — with a build whose `id` *is*
  `item-sword` — are the ones whose cases still say what they are about. Spell the new layer out only
  where it is the subject: the composition tests name `build-1` because the indirection is the point,
  and `calculator.test.ts` does not because equipment bonuses are. A `holding(...)` / `wielder(...)`
  builder that derives the ids is better than either when a case needs several.
- **A boundary suite is split per entity, not per layer** (TICKET-SPL-01). `importExport.test.ts`
  grew one per-entity `describe` per shape ticket until it was 1,522 lines and sixteen blocks; it is
  now `importExport.<collection>.test.ts` per entity, mirroring `ENTITY_SPECS`, with the service's
  own contract — required fields, the collection tables, the version gate, the configuration-level
  retired fields — left in the parent. Two rules make the split stay mechanical: **a whole
  `describe` moves and a loose `it` does not**, and **a field retired from an *entity* goes with
  that entity** rather than with the configuration's own retirements. A new `ENTITY_SPECS` row is a
  new file.
- **Test code is in scope for the no-nested-calls rule, all of it** (settled by the User at
  TICKET-DX-09). CLAUDE.md's *never call a function as the argument of another call* has no test
  exemption and no assertion exemption — **arrangement, act and assert alike**:

  ```ts
  // assert
  const level = skillLevelOf(character, skill, config);
  expect(level).toBe(12);

  // arrange — the same rule, and the half that is easiest to forget
  const bytes = JSON.stringify(config);
  localStorage.setItem(CONFIG_KEY, bytes);
  ```

  rather than `expect(skillLevelOf(character, skill, config)).toBe(12)` or
  `localStorage.setItem(CONFIG_KEY, JSON.stringify(config))`. A matcher's argument counts too — bind
  the expected value rather than passing a call into `toEqual(…)`.

  **Four things are not nesting**, here or anywhere else, and they cover most of what a test does:

  1. a **method chain** — `vi.mocked(useConfigStore).mockReturnValue(…)`, an awaited
     `screen.findByRole(…)`, `items.filter(…).map(…)`;
  2. a **function passed by reference or as an inline callback** — `expect(fn).toHaveBeenCalled()`,
     `expect(() => cast(…)).toThrow()`, `it.each(rows)`, `useMemo(() => …, [])`;
  3. **JSX as an argument** — `render(<Component … />)`, which is an element rather than a call;
  4. an **asymmetric matcher factory** — `expect.any(String)`, `expect.objectContaining({…})`,
     `expect.stringMatching(/…/)` (User, ruled on POL-03). It reads as a *value* the way an inline
     callback does: `expect.any(String)` is the word "a string", not a computation whose result the
     reader has to work out inside-out. Binding it to `const anyString = expect.any(String)` makes
     the assertion longer and says nothing the matcher did not already say.

  **A `new X()` *is* a call and gets bound** (User, ruled on DM-05's `new Response(…)` and again on
  LIVE-01). So `reject(new Error('…'))` becomes `const timedOut = new Error('…'); reject(timedOut);`,
  and `vi.setSystemTime(new Date('2026-01-01'))` binds the date first. A constructor's argument is
  as much a thing the reader has to evaluate inside-out as any other call's, and the name is what
  says what the value *is*. **`throw new Error('…')` is not affected** — a `throw` is a statement,
  not a call taking an argument, so the constructor is not nested in anything.

  **This was being half-applied, which is why it is written down**: RACE-04, SKL-05 and INV-04 each
  converted a handful of sites while adding ten to thirty more, because `expect(f(x))` is the suite's
  pervasive existing form. The existing sites are swept in **one mechanical change under
  TICKET-DX-10**, never opportunistically per ticket — a file half-converted disagrees with its own
  neighbours and settles nothing. **That sweep is scoped to the assertion forms**, which are the
  measurable and dominant bulk; an arrangement site in a file the sweep touches is converted in the
  same pass rather than left as a second debt. Until it lands: **new test code follows the whole
  rule, old test code is left alone**, and pre-existing nesting is not a review finding.

## Verification

Before calling any change done:

1. `npx vitest run` (or the affected files) — no new failures vs. TEST_STATUS.md
2. `npx tsc --noEmit` — no errors beyond the 2 in TEST_STATUS.md
3. `yarn run check` — **must be completely clean** (TICKET-DX-02 cleared it and a
   `.githooks/pre-commit` hook holds the line). `npx biome check --write .` fixes the mechanical
   ones; formatting is settled, so this is no longer a mass-reformat hazard
4. **fallow** — a check, not an optional review. If the skill isn't available in the session, say
   so rather than skipping silently.

   ```bash
   fallow audit --base main            # changed-code risk for this branch
   fallow dead-code                    # unused files, exports, types, dependencies
   fallow health --hotspots --since 6m # complexity, plus churn × complexity per file
   ```

   Three of its outputs are findings rather than noise:

   - **Dead code the change introduced** — an export nothing imports, a type nobody names, a file
     the refactor orphaned, a dependency that lost its last user. Delete it in the same change.
     The app has no external consumers, so nothing here is "kept for later"; an unused export is
     a claim that something uses it.
   - **Complexity** — a function `fallow health` flags on cyclomatic or cognitive score, or a new
     entry in its refactoring targets. Split it while you still remember what it does. A function
     that grew past the threshold *in your diff* is yours even if it was already large.
   - **Accelerating hotspots** — `fallow health --hotspots` scores each file by churn ×
     complexity and tags its velocity `Accelerating`, `Stable`, or `Cooling`. **Accelerating**
     means a file is being edited more often *and* getting harder to edit, which is the pair that
     precedes a rewrite. A file your change touched that comes back Accelerating gets recorded in
     [TEST_STATUS.md](../../../TEST_STATUS.md)'s hotspot table with the ticket that moved it, so
     the trend is visible across tickets instead of rediscovered every six months. Use
     `fallow health --save-snapshot` and `fallow health --trend` so the deltas are measured rather
     than remembered.

5. A live browser check for anything UI-visible (`yarn dev`, port 3000)
