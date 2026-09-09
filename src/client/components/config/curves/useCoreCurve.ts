/**
 * One core **curve**, as a table the User can turn (TICKET-STAT-06)
 *
 * The curve half of what [`useCoreDial`](../shared/useCoreDial.ts) is for a constant, and it exists
 * for the same reason:
 * [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * puts each of the engine's dials on the panel it governs, and two of the eight are **tables rather
 * than scalars** — `point_buy` on `/config/stats` and `xp_thresholds` on `/config/progression`. So
 * their "dedicated field" is an embedded grid, and this is what drives one.
 *
 * It takes a registered {@link CurveDial} and nothing else. The panel states *which* dial; the
 * label, the sentence and the identity all come off the registry.
 *
 * ## Whose words the section uses
 *
 * The **ruleset's**, falling back to the registry's — `useCoreDial`'s rule, for its reason. A curve's
 * `displayName` and `description` are the User's to change (that is TICKET-CORE-02's boundary: the
 * *name* is the code's contract and the rest is theirs), so a ruleset that arrives calling its
 * point-buy table something else must not read differently here.
 *
 * ## Why the editing half is a **nullable sub-object**
 *
 * {@link CoreCurveState.table} is `null` for a ruleset that states no such curve, and every handler
 * lives inside it. The first draft of this hook returned the handlers flat and opened each of the
 * nine with `if (curve === undefined) return;` — which `fallow audit` scored at cognitive 20 against
 * a threshold of 15, correctly: nine copies of one question is the question asked in the wrong
 * place. Asking it once, where the answer changes the *shape*, drops it to a single branch and makes
 * the section's own empty-state fork type-safe rather than conventional.
 *
 * ## Nothing about curve editing is reimplemented
 *
 * Every write is one of the store's existing curve actions, subscribed through the shared
 * [`useCurveTableActions`](./useCurveTableActions.ts); the column dialog's rules are the shared ones
 * in [`curveEditing.ts`](./curveEditing.ts). What is *not* here is curve CRUD: a core dial cannot be
 * added, renamed or deleted, so there is no curve form and no delete.
 *
 * ## The protection is the store's, and it is **rendered** rather than re-checked
 *
 * `point_buy` may not lose its `main` / `sub` / `non` columns — an archetype's tag *names* the
 * column a spent point is routed through — and it may not have one renamed, which is the same loss
 * spelled differently
 * ([`coreDialProtection.ts`](../../../../shared/engine/coreDialProtection.ts)). This hook checks
 * neither: `deleteCurveColumn` refuses through the host panel's `attemptDelete`, and `updateCurve`
 * hands back the Kernel's own sentence, which lands on the dialog's name field. A second copy of the
 * rule here would be the advisory check the store's own guard docstring rejects — and it would be
 * the copy that goes stale.
 *
 * **This is the one thing the Curves panel never had to do**, because CORE-02 took the two dials off
 * its list before either refusal could be reached from it: `useCurveManager`'s column save drops
 * `updateCurve`'s return value, which is harmless there and would be a silent failure here.
 *
 * **Validates: Requirements 21.4, 21.5, 21.7, 23; Concept 03; Concept 06**
 */

import { useMemo, useState } from 'react';
import { type UseFormReturn, useForm } from 'react-hook-form';
import type { CurveDial } from '#shared/engine/coreDials';
import type { RegenerationReport } from '#shared/engine/curveGenerator';
import { FORMULA_OWNER, scopeFor } from '#shared/engine/formula/scoping';
import type { Configuration, Curve } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import type { GuardedDelete } from '../shared/useGuardedDelete';
import {
  type ColumnFormData,
  EMPTY_COLUMN,
  hasGenerator,
  nextRowKey,
  readModeSentence,
  saveColumn,
} from './curveEditing';
import { useCurveTableActions } from './useCurveTableActions';

/** Which column the dialog is open on; `null` means one is being added */
interface ColumnTarget {
  columnId: string | null;
}

/** The table, and everything that edits it — present only when the ruleset states the curve */
export interface CoreCurveTable {
  curve: Curve;
  /** The ruleset, which the column dialog's preview resolves `const.*` against */
  config: Configuration;
  /** What the last regeneration in this session did, if there was one */
  report?: RegenerationReport;
  /** Whether any column fills itself in, so *Regenerate* is worth offering */
  isGenerated: boolean;
  /**
   * How the engine reads this table — shown, and deliberately not offered (TICKET-RES-06, D8)
   *
   * The three read modes are the engine's reading contract rather than the User's tuning surface, so
   * the section states them and the Curves panel's three selects stay off it. `curveEditing.ts`'s
   * {@link readModeSentence} has the reasoning.
   */
  readModes: string;
  columnForm: UseFormReturn<ColumnFormData>;
  isColumnDialogOpen: boolean;
  /** Whether the open dialog is editing a column rather than adding one */
  isEditingColumn: boolean;
  /** What a generator may name — `key` plus the ruleset's constants */
  generatorVariables: string[];
  handleAddColumn: () => void;
  handleEditColumn: (columnId: string) => void;
  handleSaveColumn: () => void;
  closeColumnDialog: () => void;
  handleDeleteColumn: (columnId: string) => void;
  handleAddRow: () => void;
  handleDeleteRow: (key: number) => void;
  handleCellChange: (key: number, columnName: string, value: number) => void;
  handleClearOverride: (key: number, columnName: string) => void;
  handleRegenerate: () => void;
}

/** One of the engine's tables, as the section that draws it */
export interface CoreCurveState {
  /** What the section is headed — the ruleset's display name, falling back to the registry's */
  title: string;
  /** The sentence beneath it, in the ruleset's own words */
  guidance: string;
  /** The table and its controls, or `null` when the ruleset states no such curve */
  table: CoreCurveTable | null;
}

/**
 * Drive one registered curve dial's embedded grid
 *
 * @param dial - The registered curve dial this section draws
 * @param attemptDelete - The **host panel's** guarded delete, so a refused column removal arrives in
 *   the shell's one blocked slot rather than in a second dialog of this section's own. The Races
 *   panel lends its `attemptDelete` to the creature vocabularies for exactly this reason.
 * @returns The section's state, or `null` when there is no ruleset to draw one for
 */
export function useCoreCurve(
  dial: CurveDial,
  attemptDelete: GuardedDelete['attemptDelete']
): CoreCurveState | null {
  const config = useConfigStore((state) => state.config);
  const actions = useCurveTableActions();

  const [columnTarget, setColumnTarget] = useState<ColumnTarget | null>(null);
  const [report, setReport] = useState<RegenerationReport | undefined>(undefined);
  const columnForm = useForm<ColumnFormData>({ defaultValues: EMPTY_COLUMN });

  // `key` and the constants — a generator runs per row with nothing else in hand (Concept 06).
  // Taken from the scoping table rather than assembled here, so the editor's completions and the
  // save's validation read one table.
  const generatorVariables = useMemo(() => {
    if (config === null) return [];

    const scope = scopeFor(config, FORMULA_OWNER.CURVE_GENERATOR);
    return [...scope.codes];
  }, [config]);

  // No ruleset is the one case with no section to draw — the panel that places one already returns
  // its own notice first, so this is a guard rather than a state. Nothing after it is a hook.
  if (config === null) return null;

  const curves = config.curves ?? [];
  // By **name**, which is how the engine itself finds it (`pointBuy.ts`, `characterSummary.ts`) —
  // an id would be a second identity for the same table, and the name is the protected one
  const curve = curves.find((candidate) => candidate.name === dial.name);
  const title = curve?.displayName || dial.displayName;
  const guidance = curve?.description || dial.description;

  // Asked once, where it changes the shape. See the header: nine handlers each asking it was the
  // draft `fallow audit` scored at cognitive 20.
  if (curve === undefined) return { title, guidance, table: null };

  const nextKey = nextRowKey(curve);

  const handleAddColumn = () => {
    columnForm.reset(EMPTY_COLUMN);
    setColumnTarget({ columnId: null });
  };

  const handleEditColumn = (columnId: string) => {
    const column = curve.columns.find((candidate) => candidate.id === columnId);
    if (column === undefined) return;

    columnForm.reset({ name: column.name, generator: column.generator ?? '' });
    setColumnTarget({ columnId });
  };

  const handleSaveColumn = columnForm.handleSubmit((data) => {
    if (columnTarget === null) return;

    const refusal = saveColumn(config, curve, columnTarget.columnId, data, actions);
    if (refusal) {
      columnForm.setError(refusal.field, { message: refusal.message });
      return;
    }

    setColumnTarget(null);
  });

  const handleDeleteColumn = (columnId: string) => {
    const column = curve.columns.find((candidate) => candidate.id === columnId);
    const label = `Column ${curve.displayName} · ${column?.name ?? columnId}`;
    attemptDelete(label, (options) => actions.deleteCurveColumn(curve.id, columnId, options));
  };

  const handleRegenerate = () => {
    const outcome = actions.regenerateCurve(curve.id);
    setReport(outcome);
  };

  return {
    title,
    guidance,
    table: {
      curve,
      config,
      report,
      isGenerated: hasGenerator(curve),
      readModes: readModeSentence(curve),
      columnForm,
      isColumnDialogOpen: columnTarget !== null,
      isEditingColumn: columnTarget !== null && columnTarget.columnId !== null,
      generatorVariables,
      handleAddColumn,
      handleEditColumn,
      handleSaveColumn,
      closeColumnDialog: () => setColumnTarget(null),
      handleDeleteColumn,
      handleAddRow: () => actions.addCurveRow(curve.id, nextKey),
      handleDeleteRow: (key) => actions.deleteCurveRow(curve.id, key),
      handleCellChange: (key, columnName, value) =>
        actions.setCurveCell(curve.id, key, columnName, value),
      handleClearOverride: (key, columnName) =>
        actions.clearCurveOverride(curve.id, key, columnName),
      handleRegenerate,
    },
  };
}
