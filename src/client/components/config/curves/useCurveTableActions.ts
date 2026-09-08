/**
 * The store actions that edit a curve's **table** (TICKET-STAT-06)
 *
 * Eight selectors, subscribed once. They were spelled out in `useCurveManager` while the Curves
 * panel was the only place a table could be edited; [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * gives `point_buy` and `xp_thresholds` embedded grids on the panels that govern them, so
 * [`useCoreCurve`](./useCoreCurve.ts) subscribes to the identical set — and `fallow dupes`
 * fingerprinted the two blocks as a clone the moment it did.
 *
 * **This is the writing half of the shared curve-editing rules**, whose pure half is
 * [`curveEditing.ts`](./curveEditing.ts). Between them, a second host reuses every rule and every
 * write rather than restating either, which is TICKET-STAT-06's *"no curve logic is duplicated"*.
 *
 * What it deliberately leaves out is **curve CRUD** — `addCurve`, `deleteCurve` — because that is
 * the Curves panel's alone: a core dial cannot be added or deleted (TICKET-CORE-02), so a shared
 * bundle offering either would be offering the embedded host something it must never do.
 * `updateCurve` is in, because it is how a **column rename** is spelled and both hosts rename
 * columns.
 *
 * **Validates: Concept 06**
 */

import { useConfigStore } from '../../../stores/configStore';

/**
 * The eight actions a curve grid writes through
 *
 * `Pick`ed off the store's own state rather than re-declared, so a signature cannot drift here
 * while the action changes there. Reached through `getState`'s return type because the store's
 * interface is module-private and there is no reason for this to be the thing that widens it.
 */
export type CurveTableActions = Pick<
  ReturnType<typeof useConfigStore.getState>,
  | 'updateCurve'
  | 'regenerateCurve'
  | 'addCurveColumn'
  | 'deleteCurveColumn'
  | 'addCurveRow'
  | 'deleteCurveRow'
  | 'setCurveCell'
  | 'clearCurveOverride'
>;

/**
 * Subscribe to every store action that edits a curve's table
 *
 * One selector per action rather than one object selector, because zustand compares what a selector
 * returns by identity: a fresh object each render would re-render on every unrelated store write.
 *
 * @returns The eight actions — each function identity-stable across renders; the object holding
 *   them is fresh each render, which no consumer memoises on
 */
export function useCurveTableActions(): CurveTableActions {
  const updateCurve = useConfigStore((state) => state.updateCurve);
  const regenerateCurve = useConfigStore((state) => state.regenerateCurve);
  const addCurveColumn = useConfigStore((state) => state.addCurveColumn);
  const deleteCurveColumn = useConfigStore((state) => state.deleteCurveColumn);
  const addCurveRow = useConfigStore((state) => state.addCurveRow);
  const deleteCurveRow = useConfigStore((state) => state.deleteCurveRow);
  const setCurveCell = useConfigStore((state) => state.setCurveCell);
  const clearCurveOverride = useConfigStore((state) => state.clearCurveOverride);

  return {
    updateCurve,
    regenerateCurve,
    addCurveColumn,
    deleteCurveColumn,
    addCurveRow,
    deleteCurveRow,
    setCurveCell,
    clearCurveOverride,
  };
}
