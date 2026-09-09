/**
 * What the Progression panel needs of the store (TICKET-RES-06)
 *
 * The thinnest manager hook in `config/`, and it exists because the rule has no *unless it is small*
 * arm: **panels don't hold logic**, and every other configuration domain takes its store selectors
 * and its guarded delete off a `useXManager`. A panel that subscribed directly would be the one
 * exception in seventeen folders, and the cost of that is not the four lines — it is the next reader
 * copying it into a panel where it matters.
 *
 * It is thin for a real reason rather than by accident: this section has **no list**. There is
 * nothing to add, filter, sort or delete, so there is no card, no form and no dialog. The two dials
 * drive themselves through [`useCoreDial`](../shared/useCoreDial.ts) and
 * [`useCoreCurve`](../curves/useCoreCurve.ts), which is where a dial's own state belongs. What is
 * left is the two questions every panel asks: *is a ruleset open*, and *where does a refused delete
 * go*.
 *
 * **Validates: Requirements 21.4, 21.7; Requirement 23**
 */

import { useConfigStore } from '../../../stores/configStore';
import { useGuardedDelete } from '../shared/useGuardedDelete';

export function useProgressionManager() {
  const config = useConfigStore((state) => state.config);
  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  return { config, blocked, attemptDelete, dismissBlocked };
}
