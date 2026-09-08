/**
 * Curve Manager Hook
 *
 * Curves CRUD, grid editing, and the regeneration reports the cards show (Concept 06). The panel
 * renders; this decides.
 *
 * Three things live here that the entity could not enforce on its own. **The identifier rules** —
 * a curve's `name` is what a formula spells as `curve.<name>`, and a column's is the third
 * segment — were enforced only at the import boundary by TICKET-CRV-01, because there was no form
 * to enforce them in. This is that form's half, and the same argument
 * [TICKET-CST-02](../constants/useConstantManager.ts) makes for constants: a duplicate splits
 * identity from behaviour, because a stored formula points at one curve's id while the resolver
 * reads whichever one won the name. **Structural edits go through the store's column and row
 * actions**, never through an assembled `updateCurve` patch, because `columns`, `values` and
 * `overridden` are three arrays on one index. **The reports** are session state — what the last
 * regeneration did — so they are local rather than persisted.
 *
 * **The column half of those rules moved to [`curveEditing.ts`](./curveEditing.ts)**
 * (TICKET-STAT-06), because a core dial's embedded grid on `/config/stats` is a second host opening
 * the same dialog against the same store actions. This hook keeps what is genuinely the *panel's* —
 * curve CRUD, the many-curves dialog target, the per-curve reports — and calls the shared rules for
 * the rest.
 *
 * **Since TICKET-CORE-02 the list this panel draws is the User's curves only** — `point_buy` and
 * `xp_thresholds` are filtered out and get embedded grids on the panels that own them (v4.2 D2,
 * D3). A rename that would take `point_buy`'s `main` column away is refused by `updateCurve`, which
 * is why this hook renders whatever that action hands back rather than deciding for itself.
 *
 * **Validates: Requirement 23; Concept 06; Concept 00 §1.1, §6**
 */

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { isCoreDialName } from '#shared/engine/coreDials';
import type { RegenerationReport } from '#shared/engine/curveGenerator';
import {
  type EntityReference,
  findReferences,
  REFERENCE_TARGET_KIND,
} from '#shared/engine/dependencies';
import { FORMULA_OWNER, scopeFor } from '#shared/engine/formula/scoping';
import type { Curve } from '#shared/types';
import type { WriteRefusal } from '../../../stores/configStore';
import { useConfigStore } from '../../../stores/configStore';
import { useSearch } from '../../shared/useSearch';
import { useGuardedDelete } from '../shared/useGuardedDelete';
import {
  type ColumnFormData,
  EMPTY_COLUMN,
  IDENTIFIER_MESSAGE,
  IDENTIFIER_PATTERN,
  saveColumn,
} from './curveEditing';
import { useCurveTableActions } from './useCurveTableActions';

export interface CurveFormData {
  name: string;
  displayName: string;
  description: string;
  keyName: string;
}

const EMPTY_CURVE: CurveFormData = { name: '', displayName: '', description: '', keyName: '' };

/** Which column is being edited, and in which curve; a null `columnId` means "adding one" */
interface ColumnTarget {
  curveId: string;
  columnId: string | null;
}

export function useCurveManager() {
  const config = useConfigStore((state) => state.config);
  // The eight table actions are the set an embedded core-dial grid subscribes to as well, so they
  // are shared rather than spelled twice (TICKET-STAT-06). Curve CRUD stays here: it is this
  // panel's alone, because a core dial can be neither added nor deleted.
  const {
    updateCurve,
    regenerateCurve,
    addCurveColumn,
    deleteCurveColumn,
    addCurveRow,
    deleteCurveRow,
    setCurveCell,
    clearCurveOverride,
  } = useCurveTableActions();
  const addCurve = useConfigStore((state) => state.addCurve);
  const deleteCurve = useConfigStore((state) => state.deleteCurve);

  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  const [editingCurveId, setEditingCurveId] = useState<string | null>(null);
  const [isCurveDialogOpen, setIsCurveDialogOpen] = useState(false);
  const [columnTarget, setColumnTarget] = useState<ColumnTarget | null>(null);
  const [reports, setReports] = useState<Record<string, RegenerationReport>>({});

  const curveForm = useForm<CurveFormData>({ defaultValues: EMPTY_CURVE });
  const columnForm = useForm<ColumnFormData>({ defaultValues: EMPTY_COLUMN });

  /**
   * The curves this panel is about — the User's, not the engine's (TICKET-CORE-02, v4.2 D3)
   *
   * `point_buy` and `xp_thresholds` are filtered out and given embedded grids on the panels that
   * own them (v4.2 D2: point buy on Stats, XP thresholds on Progression). A **display filter**, not
   * a data move — both stay in `config.curves`, so `curve.point_buy.main(x)` keeps resolving and
   * keeps appearing in autocomplete. `useConstantManager` says the same thing about the constants
   * at more length.
   */
  const curves = useMemo(() => {
    const stated = config?.curves ?? [];
    return stated.filter((curve) => {
      const isDial = isCoreDialName(curve.name);
      return !isDial;
    });
  }, [config]);

  const search = useSearch();
  // Both spellings, for the reason `ConstantsConfigPanel` searches both: a formula reads a curve as
  // `curve.point_buy`, so the identifier is what somebody arriving from a formula is holding
  const matchingCurves = curves.filter((curve) => search.matches(curve.displayName, curve.name));

  /** Which formulas call each curve, keyed by id — the blast radius a delete would hit */
  const usages = useMemo(() => {
    if (!config) return new Map<string, EntityReference[]>();

    return new Map(
      curves.map((curve) => [
        curve.id,
        findReferences({ kind: REFERENCE_TARGET_KIND.CURVE, id: curve.id }, config),
      ])
    );
  }, [config, curves]);

  /**
   * What a generator may name, from the scoping table rather than from a guess
   *
   * `key` and the constants — a generator runs per row with nothing else in hand (Concept 06).
   */
  const generatorVariables = useMemo(
    () => (config ? [...scopeFor(config, FORMULA_OWNER.CURVE_GENERATOR).codes] : []),
    [config]
  );

  const findCurve = (id: string) => curves.find((candidate) => candidate.id === id);

  const handleAddCurve = () => {
    setEditingCurveId(null);
    curveForm.reset(EMPTY_CURVE);
    setIsCurveDialogOpen(true);
  };

  const handleEditCurve = (id: string) => {
    const curve = findCurve(id);
    if (!curve) return;

    setEditingCurveId(id);
    curveForm.reset({
      name: curve.name,
      displayName: curve.displayName,
      description: curve.description,
      keyName: curve.keyName,
    });
    setIsCurveDialogOpen(true);
  };

  const handleDeleteCurve = (id: string) => {
    const curve = findCurve(id);
    attemptDelete(`Curve ${curve?.displayName ?? id}`, (options) => deleteCurve(id, options));
  };

  const handleSaveCurve = curveForm.handleSubmit((data) => {
    const name = data.name.trim();

    if (!IDENTIFIER_PATTERN.test(name)) {
      curveForm.setError('name', { message: IDENTIFIER_MESSAGE });
      return;
    }

    // The name-is-taken rule lives in `addCurve`/`updateCurve` (CR-17), which every write path goes
    // through; this renders what they refuse
    let collision: WriteRefusal | null = null;

    if (editingCurveId) {
      // The rename-safe update, so re-spelling a curve re-spells every formula calling it
      collision = updateCurve(editingCurveId, {
        name,
        displayName: data.displayName,
        description: data.description,
        keyName: data.keyName,
      });
    } else {
      // A new curve starts with one column and one row: an empty table has nothing to type into,
      // and Concept 06's single-column shape is the common one
      const curve: Curve = {
        id: crypto.randomUUID(),
        name,
        displayName: data.displayName,
        description: data.description,
        keyName: data.keyName,
        columns: [{ id: crypto.randomUUID(), name: 'value' }],
        rows: [{ key: 0, values: [0] }],
        interpolation: 'step',
        // Concept 06's recommended default — silent clamping is how a level-50 character ends up
        // with a level-15 stat gain and nobody notices
        outOfRange: 'error',
        lookupDirection: 'forward',
      };
      collision = addCurve(curve);
    }

    if (collision) {
      curveForm.setError('name', { message: collision.message });
      return;
    }

    setIsCurveDialogOpen(false);
  });

  const handleAddColumn = (curveId: string) => {
    setColumnTarget({ curveId, columnId: null });
    columnForm.reset(EMPTY_COLUMN);
  };

  const handleEditColumn = (curveId: string, columnId: string) => {
    const column = findCurve(curveId)?.columns.find((candidate) => candidate.id === columnId);
    if (!column) return;

    setColumnTarget({ curveId, columnId });
    columnForm.reset({ name: column.name, generator: column.generator ?? '' });
  };

  const handleSaveColumn = columnForm.handleSubmit((data) => {
    if (!columnTarget || !config) return;

    const curve = findCurve(columnTarget.curveId);
    if (!curve) return;

    // The review, the write and the refusal all live in `curveEditing.ts` since TICKET-STAT-06,
    // because a core dial's embedded grid opens the same dialog against the same store actions —
    // including the refusal, which this hook used to discard. Unreachable from *this* page today
    // (`curves` is filtered to non-core entries), but two hooks disagreeing about whether an answer
    // is worth reading is an inconsistency rather than a decision
    const refusal = saveColumn(config, curve, columnTarget.columnId, data, {
      addCurveColumn,
      updateCurve,
    });
    if (refusal) {
      columnForm.setError(refusal.field, { message: refusal.message });
      return;
    }

    setColumnTarget(null);
  });

  const handleDeleteColumn = (curveId: string, columnId: string) => {
    const curve = findCurve(curveId);
    const column = curve?.columns.find((candidate) => candidate.id === columnId);
    attemptDelete(
      `Column ${curve?.displayName ?? curveId} · ${column?.name ?? columnId}`,
      (options) => deleteCurveColumn(curveId, columnId, options)
    );
  };

  const handleAddRow = (curveId: string, key: number) => {
    addCurveRow(curveId, key);
  };

  const handleDeleteRow = (curveId: string, key: number) => {
    deleteCurveRow(curveId, key);
  };

  const handleCellChange = (curveId: string, key: number, columnName: string, value: number) => {
    setCurveCell(curveId, key, columnName, value);
  };

  const handleClearOverride = (curveId: string, key: number, columnName: string) => {
    clearCurveOverride(curveId, key, columnName);
  };

  const handleRegenerate = (curveId: string) => {
    setReports((current) => ({ ...current, [curveId]: regenerateCurve(curveId) }));
  };

  const handleSettingChange = (curveId: string, updates: Partial<Curve>) => {
    updateCurve(curveId, updates);
  };

  return {
    config,
    curves,
    matchingCurves,
    search,
    usages,
    reports,
    generatorVariables,
    curveForm,
    columnForm,
    editingCurveId,
    isCurveDialogOpen,
    closeCurveDialog: () => setIsCurveDialogOpen(false),
    columnTarget,
    closeColumnDialog: () => setColumnTarget(null),
    handleAddCurve,
    handleEditCurve,
    handleDeleteCurve,
    handleSaveCurve,
    handleAddColumn,
    handleEditColumn,
    handleSaveColumn,
    handleDeleteColumn,
    handleAddRow,
    handleDeleteRow,
    handleCellChange,
    handleClearOverride,
    handleRegenerate,
    handleSettingChange,
    blocked,
    dismissBlocked,
  };
}
