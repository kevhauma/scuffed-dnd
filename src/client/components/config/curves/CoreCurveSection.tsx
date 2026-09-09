/**
 * One of the engine's tables, embedded on the panel that governs it (TICKET-STAT-06)
 *
 * The curve half of [`CoreDialField`](../shared/CoreDialField.tsx), and it exists for the same
 * reason: [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * puts each dial next to what it affects rather than on a *Core rules* page, and two of the eight
 * are tables. A panel writes `<CoreCurveSection dial={POINT_BUY_CURVE} attemptDelete={…} />` and
 * owns only the sentence it wants to add; the heading, the guidance and the identity come off the
 * registry through {@link useCoreCurve}.
 *
 * ## The idiom, which TICKET-RES-06 follows for `xp_thresholds`
 *
 * STAT-06 is the first of the two embedded grids and RES-06 is the second, so what is written here
 * is the thing to copy — recorded the way
 * [`configTable.style.ts`](../shared/configTable.style.ts) records the table idiom. Six rules:
 *
 * 1. **The grid is `CurveGrid`, unchanged.** It took a `Curve` plus callbacks before this ticket and
 *    it takes exactly the same ones after — it was never bound to the Curves panel, and it gained
 *    **no prop** for this one. A second host that needs it to behave differently is a host that
 *    should be asking for a general capability, or not asking.
 * 2. **Every write is an existing store action.** `setCurveCell`, `clearCurveOverride`,
 *    `addCurveRow`, `deleteCurveRow`, `addCurveColumn`, `deleteCurveColumn`, `updateCurve`,
 *    `regenerateCurve` — the same eight `useCurveManager` calls. No component touches storage, and
 *    the column dialog's rules are the shared ones in [`curveEditing.ts`](./curveEditing.ts).
 * 3. **A titled section in a card, in the panel's `children`, below its list** — not in
 *    `headerExtra`, which is where the *scalar* dial groups sit on Races and Skills. A grid is a
 *    full-width table with its own controls and its own dialog, so a header card that already
 *    carries a title, a description, a search box and an add button is the wrong host for it. That
 *    is the one place this idiom and RACE-06's deliberately part company.
 * 4. **The words are the ruleset's, falling back to the registry's** — {@link useCoreCurve} resolves
 *    them, so renaming the table on an import renames the section.
 * 5. **A protected act is refused by the store and *rendered* here**, never re-checked. Removing one
 *    of `point_buy`'s affinity columns goes through the host panel's own `attemptDelete`, so the
 *    refusal lands in `ConfigPanelShell`'s one blocked slot; renaming one comes back from
 *    `updateCurve` and lands on the dialog's name field. Both sentences are the Kernel's, verbatim.
 * 6. **A missing table is the card's sentence, not an empty grid** — `configTable.style.ts`'s rule 8.
 *    After TICKET-CORE-02's backfill that ruleset should not exist, so the branch is the belt to
 *    CORE-02's braces rather than a state anybody reaches.
 * 7. **The three read modes are *shown*, not offered** (TICKET-RES-06, and rule 7 is its addition).
 *    `lookupDirection`, `interpolation` and `outOfRange` are the engine's contract with the table
 *    rather than the User's tuning surface, so the section states them in one sentence from
 *    [`readModeSentence`](./curveEditing.ts) and carries none of `CurveCard`'s three selects. See
 *    below for why that is a decision rather than a deferral.
 *
 * ## What it deliberately does not offer
 *
 * **Curve CRUD**, because a core dial cannot be added, renamed or deleted — there is no name field,
 * no ⋮ and no *Delete*.
 *
 * **The three read-mode selects**, and this is now
 * [a decision](../../../../../docs/v4.2_core_dials/overview.md#d8--a-core-dials-read-modes-are-the-engines-and-are-shown-rather-than-offered)
 * rather than the gap TICKET-STAT-06 reported. `xp_thresholds` is the dial that settles it: its
 * `lookupDirection: 'reverse'` and `outOfRange: 'extrapolate'` are what make *which level has this
 * XP* answerable and what lets a character past the last row keep levelling, so a select offering
 * `forward` or `error` would be a control with two outcomes — the working one, and a ruleset whose
 * every level silently stops deriving. Nothing protects those fields the way TICKET-CORE-02 protects
 * a dial's name and `point_buy`'s columns, and inventing that protection is a decision of its own
 * rather than a field on a panel. So the modes stay import-only, they are stated rather than hidden,
 * and Requirement 23.8b records what is still unreachable.
 *
 * **This is a feature component**: it owns all its own layout and composes `Card`, `Button` and
 * `Text` from `components/ui`. No primitive gained a margin for it (Requirements 21.4, 21.5).
 *
 * **Validates: Requirements 21.4, 21.5, 21.7, 23; Concept 03; Concept 06**
 */

import type { ReactNode } from 'react';
import type { CurveDial } from '#shared/engine/coreDials';
import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Text } from '../../ui/Text/Text';
import type { GuardedDelete } from '../shared/useGuardedDelete';
import { CurveColumnDialog } from './CurveColumnDialog';
import { CurveGrid } from './CurveGrid';
import { regenerationSentence } from './curveEditing';
import { useCoreCurve } from './useCoreCurve';

export interface CoreCurveSectionProps {
  /** The registered curve dial this section draws */
  dial: CurveDial;
  /**
   * The **host panel's** guarded delete
   *
   * Lent rather than owned, the way `RacesConfigPanel` lends `useRaceManager`'s to its two creature
   * vocabularies: a refused column removal then arrives in the shell's one `blocked` slot instead of
   * in a second dialog that would have to take turns with the panel's own.
   */
  attemptDelete: GuardedDelete['attemptDelete'];
  /**
   * Anything the host wants said under the guidance — a link, a caveat
   *
   * `children` rather than a prop named for one caller (the `ConfigPanelShell` rule): Stats explains
   * that the columns are archetype affinities and links to `/config/archetypes`, and the next host
   * will want to say something else entirely.
   */
  children?: ReactNode;
}

export function CoreCurveSection({ dial, attemptDelete, children }: CoreCurveSectionProps) {
  const state = useCoreCurve(dial, attemptDelete);
  if (state === null) return null;

  const { table } = state;

  return (
    <Card variant="bordered" className="p-4">
      <div className="mb-3 space-y-1">
        <Text variant="h5" as="h3">
          {state.title}
        </Text>
        <Text variant="body-small-secondary" as="p">
          {state.guidance}
        </Text>
        {children}
        {table !== null && (
          // Shown, not offered: the three read modes are the engine's contract with this table
          // rather than a preference (rule 7, and v4.2 D8)
          <Text variant="muted" as="p">
            {table.readModes}
          </Text>
        )}
      </div>

      {table === null ? (
        // The card's own sentence rather than a header row over nothing (configTable.style rule 8)
        <Text variant="body-secondary" as="p">
          This ruleset states no <span className="font-mono">{dial.name}</span> table. Reopen the
          ruleset and the seeded one is restored; until then the engine reads no table here at all.
        </Text>
      ) : (
        <>
          <CurveGrid
            curve={table.curve}
            cellErrors={table.report?.errors ?? []}
            onCellChange={table.handleCellChange}
            onClearOverride={table.handleClearOverride}
            onDeleteRow={table.handleDeleteRow}
            onEditColumn={table.handleEditColumn}
            onDeleteColumn={table.handleDeleteColumn}
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={table.handleAddRow}>
              Add Row
            </Button>
            <Button variant="secondary" size="sm" onClick={table.handleAddColumn}>
              Add Column
            </Button>
            {table.isGenerated && (
              <Button variant="primary" size="sm" onClick={table.handleRegenerate}>
                Regenerate
              </Button>
            )}
          </div>

          {table.report && (
            <div className="mt-3 rounded border border-stone-200 bg-parchment-100 p-3">
              <Text variant="body-small" as="p">
                {regenerationSentence(table.report)}
              </Text>
            </div>
          )}

          <CurveColumnDialog
            isOpen={table.isColumnDialogOpen}
            isEditing={table.isEditingColumn}
            form={table.columnForm}
            generatorVariables={table.generatorVariables}
            config={table.config}
            onClose={table.closeColumnDialog}
            onSave={table.handleSaveColumn}
          />
        </>
      )}
    </Card>
  );
}
