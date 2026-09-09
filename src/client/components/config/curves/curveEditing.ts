/**
 * The rules a curve edit obeys, wherever the curve is hosted (TICKET-STAT-06)
 *
 * A curve's table used to be editable in exactly one place — the Curves panel — so the rules for
 * editing one lived in [`useCurveManager`](./useCurveManager.ts) beside the CRUD that panel also
 * owns. [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * ends that: `point_buy` is embedded on `/config/stats` and `xp_thresholds` on `/config/progression`,
 * so a second and a third host now open the same column dialog against the same store actions. The
 * rules moved here rather than being spelled again, which is what
 * [TICKET-STAT-06](../../../../../docs/v4.2_core_dials/tickets/TICKET-STAT-06-stats-state-what-a-point-buys.md)'s
 * *"no curve logic is duplicated"* asks for — and what `fallow dupes` confirmed, having called the
 * two column saves a clone before this module existed.
 *
 * Everything here is **pure of React and of the store module**: it takes a ruleset and a curve and
 * answers *may this go through* and *what does the curve become*. Nothing imports `useConfigStore`,
 * so persistence still belongs to the store action — {@link saveColumn} is handed the two actions it
 * needs rather than reaching for them. Its React-side twin is
 * [`useCurveTableActions`](./useCurveTableActions.ts), which is the *writing* half both hosts share.
 *
 * **Validates: Requirement 23.5, 23.6 (the patch `updateCurve` runs them against, and the refusal
 * {@link saveColumn} renders); Concept 06; Concept 00 §1.1, §6**
 */

import type { RegenerationReport } from '#shared/engine/curveGenerator';
import { flagColumnAsOverridden } from '#shared/engine/curveGenerator';
import { validateFormulaChange } from '#shared/engine/formula/formulaChange';
import { FORMULA_OWNER } from '#shared/engine/formula/scoping';
import type {
  Configuration,
  Curve,
  CurveColumn,
  CurveInterpolation,
  CurveLookupDirection,
  CurveOutOfRange,
} from '#shared/types';

/**
 * What a name a formula spells must look like — the same rule the importer applies
 *
 * Shared by a curve's own name and by each column's, because both are segments of
 * `curve.<name>.<column>(x)` and a rule spelled twice is a rule that can drift.
 */
export const IDENTIFIER_PATTERN = /^[a-z][a-z0-9_]*$/;

export const IDENTIFIER_MESSAGE =
  'Use lowercase letters, digits and underscores, starting with a letter';

/** One value column, as its dialog holds it */
export interface ColumnFormData {
  name: string;
  generator: string;
}

/** A column dialog with nothing in it — a new column, before the User types */
export const EMPTY_COLUMN: ColumnFormData = { name: '', generator: '' };

/** Which field refused the save, and what it says */
export interface ColumnRefusal {
  field: keyof ColumnFormData;
  message: string;
}

/** A submitted column, read once: what it says, and what — if anything — refuses it */
interface ColumnSubmission {
  /** The name as submitted, trimmed */
  name: string;
  /** The generator as submitted, trimmed; empty means a hand-entered column */
  generator: string;
  /** What refuses the save, or `null` when it may go through */
  refusal: ColumnRefusal | null;
}

/**
 * What refuses a column save, and on which field — or nothing, when it may go through
 *
 * Three rules, kept apart from {@link reviewColumnSubmission} so they read as three rules: the name
 * is an identifier, the name is free *within this curve*, and the generator passes the same gate
 * every other formula save passes.
 *
 * Module-private: the review below is the only thing that has ever needed it, and exporting it
 * would be a claim that a caller judges a column without reading one.
 *
 * @param config - The ruleset the generator will be resolved against
 * @param curve - The curve the column belongs to
 * @param columnId - The column being edited, or `null` when one is being added
 * @param name - The submitted name, already trimmed
 * @param generator - The submitted generator, already trimmed; empty means hand-entered
 * @returns The refusal, or `null`
 */
function columnSaveRefusal(
  config: Configuration,
  curve: Curve,
  columnId: string | null,
  name: string,
  generator: string
): ColumnRefusal | null {
  const shaped = IDENTIFIER_PATTERN.test(name);
  if (!shaped) {
    return { field: 'name', message: IDENTIFIER_MESSAGE };
  }

  // Scoped to this curve: `main` in two different curves is two different columns, and the stored
  // form keys a column by its curve for exactly that reason
  const taken = curve.columns.some((column) => column.name === name && column.id !== columnId);
  if (taken) {
    return { field: 'name', message: `${curve.displayName} already has a column named ${name}` };
  }

  if (!generator) return null;

  // A generator naming a constant that isn't there would otherwise persist and only surface as a
  // failed cell after the User presses Regenerate
  const validation = validateFormulaChange(config, {
    owner: FORMULA_OWNER.CURVE_GENERATOR,
    id: columnId ?? name,
    formula: generator,
    ...(columnId ? { previousId: columnId } : {}),
  });
  if (validation.isValid) return null;

  const detail = validation.errors.join('; ');
  return { field: 'generator', message: detail };
}

/**
 * Read a submitted column dialog: trim it, and judge it
 *
 * One call rather than a trim-then-refuse pair at each host, because the pair *was* the clone —
 * `fallow dupes` fingerprinted the two spellings of it the moment `useCoreCurve` appeared. Both
 * hosts now render whatever comes back on the field it names.
 *
 * @param config - The ruleset the generator will be resolved against
 * @param curve - The curve the column belongs to
 * @param columnId - The column being edited, or `null` when one is being added
 * @param data - The dialog's raw fields
 * @returns The trimmed values, and the refusal or `null`
 */
function reviewColumnSubmission(
  config: Configuration,
  curve: Curve,
  columnId: string | null,
  data: ColumnFormData
): ColumnSubmission {
  const name = data.name.trim();
  const generator = data.generator.trim();
  const refusal = columnSaveRefusal(config, curve, columnId, name, generator);

  return { name, generator, refusal };
}

/**
 * The `updateCurve` patch that renames one column and sets its generator
 *
 * A column edit is a **rename**, so it goes through `updateCurve` — the one curve action that
 * re-spells the formulas calling it. The patch rewrites `columns` only, which is safe *because* it
 * changes no column's position; adding and removing go through the splicing actions instead.
 *
 * Giving a hand-entered column a generator would otherwise let the next regeneration overwrite
 * every number somebody typed, so those cells are flagged as overrides first: the User then
 * decides, cell by cell, which ones to hand back to the pattern (Concept 06's import behaviour).
 * That is the only case where the patch carries `rows` as well.
 *
 * @param curve - The curve as it stands
 * @param columnId - The column being edited
 * @param name - Its new name, already trimmed
 * @param generator - Its new generator, already trimmed; empty means hand-entered
 * @returns The patch to hand `updateCurve`
 */
function columnRenamePatch(
  curve: Curve,
  columnId: string,
  name: string,
  generator: string
): Partial<Curve> {
  const previous = curve.columns.find((column) => column.id === columnId);
  const gainedGenerator = !!generator && previous?.generator === undefined;
  const kept = gainedGenerator ? flagColumnAsOverridden(curve, columnId) : curve;

  return {
    columns: kept.columns.map((column) =>
      column.id === columnId ? { id: column.id, name, ...(generator ? { generator } : {}) } : column
    ),
    ...(gainedGenerator ? { rows: kept.rows } : {}),
  };
}

/**
 * The key an *Add row* would take — one past the last, or zero for an empty table
 *
 * Two hosts asked this in two spellings before TICKET-STAT-06's review: `rows.at(-1)` defaulting to
 * `0`, and `rows[rows.length - 1].key` with a `-1` sentinel. Equivalent today and equivalent by
 * accident, which is the shape this module exists to end.
 *
 * @param curve - The curve a row is being added to
 * @returns The next key
 */
export function nextRowKey(curve: Curve): number {
  const lastRow = curve.rows.at(-1);

  return lastRow === undefined ? 0 : lastRow.key + 1;
}

/**
 * Whether any column fills itself in, which is what makes *Regenerate* worth offering
 *
 * @param curve - The curve
 * @returns Whether at least one column carries a generator
 */
export function hasGenerator(curve: Curve): boolean {
  return curve.columns.some((column) => column.generator !== undefined);
}

/**
 * Save a column — review it, write it, and answer with what refused (TICKET-STAT-06)
 *
 * The whole of *what happens when the column dialog is submitted*, which both hosts had spelled
 * out: review, then add a new column or patch a renamed one, then read what the store said. It was
 * extracted at the review of the ticket that created the second copy, and the reason it was not
 * extracted **when** the second copy landed is worth recording — the two blocks genuinely differed
 * then, because `useCurveManager` discarded `updateCurve`'s answer where `useCoreCurve` rendered
 * it. Closing that made them one thing.
 *
 * It writes, and it is still not a store module: the two actions are handed in, so nothing here
 * imports `useConfigStore` and the caller stays the one that owns persistence.
 *
 * @param config - The ruleset, for the identifier and formula rules
 * @param curve - The curve the column belongs to
 * @param columnId - The column being renamed, or `null` for a new one
 * @param data - What the dialog submitted
 * @param write - The two store actions this needs, handed in by the caller
 * @returns What refused the save, or `null` when it went through
 */
export function saveColumn(
  config: Configuration,
  curve: Curve,
  columnId: string | null,
  data: ColumnFormData,
  write: {
    addCurveColumn: (curveId: string, column: CurveColumn) => void;
    updateCurve: (id: string, updates: Partial<Curve>) => { message: string } | null;
  }
): ColumnRefusal | null {
  const submitted = reviewColumnSubmission(config, curve, columnId, data);
  if (submitted.refusal) return submitted.refusal;

  if (columnId === null) {
    const column: CurveColumn = {
      id: crypto.randomUUID(),
      name: submitted.name,
      ...(submitted.generator ? { generator: submitted.generator } : {}),
    };
    write.addCurveColumn(curve.id, column);
    return null;
  }

  // Renaming one of `point_buy`'s affinity columns is a column *delete* as far as an archetype
  // routing a spent point is concerned, so the store refuses it — with the Kernel's sentence,
  // rendered on the field the User typed in rather than swallowed (TICKET-CORE-02)
  const patch = columnRenamePatch(curve, columnId, submitted.name, submitted.generator);
  const protection = write.updateCurve(curve.id, patch);
  if (protection === null) return null;

  return { field: 'name', message: protection.message };
}

/**
 * What a regeneration did, as the sentence both hosts show the User
 *
 * Here rather than in either host because it is **copy** — the words a User reads — and two copies
 * of a sentence are two sentences one edit later. Its three pluralisation branches are exactly what
 * a hand-copy gets subtly wrong, and `fallow dupes` could not see the copy: the two blocks differed
 * only in Tailwind class order and in reaching the report through `table.`, which is enough to
 * defeat a fingerprint (TICKET-STAT-06's review).
 *
 * @param report - What `regenerateCurve` answered
 * @returns The whole sentence, ending in a full stop
 */
export function regenerationSentence(report: RegenerationReport): string {
  const cells = report.written === 1 ? 'cell' : 'cells';
  const overrides = report.kept === 1 ? 'override' : 'overrides';
  const failures = report.errors.length;
  const unwritten = failures > 0 ? `, ${failures} could not be generated` : '';

  return `Regenerated: ${report.written} ${cells} written, ${report.kept} kept as ${overrides}${unwritten}.`;
}

/** Which way round the table is read, in words rather than in the stored spelling */
const DIRECTION_PHRASE: Record<CurveLookupDirection, string> = {
  forward: 'Read forwards: given the key, which value',
  reverse: 'Read backwards: given a value, which key it has reached',
};

/** What happens between two rows */
const INTERPOLATION_PHRASE: Record<CurveInterpolation, string> = {
  step: 'holding each row until the next one',
  linear: 'interpolating between rows',
};

/** What happens outside the table */
const OUT_OF_RANGE_PHRASE: Record<CurveOutOfRange, string> = {
  clamp: 'clamped to the ends beyond them',
  extrapolate: 'extrapolated beyond them',
  error: 'refused beyond them',
};

/**
 * How the engine reads this table, as the sentence an embedded section shows (TICKET-RES-06)
 *
 * The three read modes — `lookupDirection`, `interpolation`, `outOfRange` — are **shown and not
 * offered** on a core dial's embedded section, and this is the showing half. The Curves panel's
 * `CurveCard` carries three selects for an ordinary curve; TICKET-STAT-06 left them off
 * `CoreCurveSection` as outside its criteria and handed the decision to TICKET-RES-06, which
 * declined to add them —
 * [D8](../../../../../docs/v4.2_core_dials/overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered)
 * has the reasoning, and `xp_thresholds` is why: `reverse` and `extrapolate` are not preferences, they
 * are what makes *which level has this XP* answerable at all, and a select offering `forward` would
 * be a control whose only outcomes are the working one and a silently broken ruleset.
 *
 * A sentence rather than nothing, because a setting a User cannot change is still one they should be
 * able to see — and because it is the same three facts for both dials, read off the curve itself, so
 * neither host spells anything.
 *
 * @param curve - The curve being drawn
 * @returns The whole sentence, ending in a full stop
 */
export function readModeSentence(curve: Curve): string {
  const direction = DIRECTION_PHRASE[curve.lookupDirection];
  const between = INTERPOLATION_PHRASE[curve.interpolation];
  const outside = OUT_OF_RANGE_PHRASE[curve.outOfRange];

  return `${direction}, ${between}, ${outside}. The engine reads this table that way; changing it takes an import.`;
}
