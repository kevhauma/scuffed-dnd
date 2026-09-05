/**
 * Dice Ladders Configuration Panel
 *
 * How a number becomes dice (Concept 07): the ordered die sizes a value is walked down, largest
 * first, with the remainder as a flat bonus. TICKET-ROLL-03's entity, getting its editor here.
 *
 * Its own panel rather than a section inside the rolls one, and `/config/rolls` mounts both —
 * the shape `/config/items` and `/config/skills` already use. The first cut was a section, which
 * meant hand-writing the header `ConfigPanelShell` owns, at a different heading level than the
 * shell emits: the `BaseSkillPanel` drift TICKET-DX-05 existed to remove, reintroduced one ticket
 * later.
 *
 * **Validates: Concept 07; Requirements 21.1-21.5**
 */

import { noMatchesMessage } from '../../shared/searchEmptyMessage';
import { Button } from '../../ui/Button/Button';
import { ConfigEmptyState } from '../shared/ConfigEmptyState';
import { ConfigPanelShell, NoConfigurationNotice } from '../shared/ConfigPanelShell';
import { DiceLadderCard } from './DiceLadderCard';
import { DiceLadderFormDialog } from './DiceLadderFormDialog';
import { useDiceLadderManager } from './useDiceLadderManager';

export function DiceLaddersConfigPanel() {
  const {
    config,
    currentLadders,
    matchingLadders,
    search,
    isDialogOpen,
    closeDialog,
    editingLadderId,
    form,
    validateDieSizes,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
    blocked,
    dismissBlocked,
  } = useDiceLadderManager();

  // The guard every sibling panel has (CR-16). Without it this panel rendered fully interactive
  // under `RollsConfigPanel`'s notice, and its Add flow filled a form that `addDiceLadder` then
  // dropped on the floor for want of a configuration to add to.
  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Dice Ladders"
      description="How a number becomes dice: walked down these sizes largest first, with the remainder as a flat bonus"
      actions={
        <Button variant="primary" onClick={handleAdd}>
          Add Ladder
        </Button>
      }
      search={currentLadders.length > 0 ? search : undefined}
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      {currentLadders.length === 0 && (
        <ConfigEmptyState message="No dice ladders configured yet. Click 'Add Ladder' to create your first ladder." />
      )}

      {currentLadders.length > 0 && matchingLadders.length === 0 && (
        <ConfigEmptyState message={noMatchesMessage('dice ladders', search.term)} />
      )}

      {matchingLadders.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {matchingLadders.map((ladder) => (
            <DiceLadderCard
              key={ladder.id}
              ladder={ladder}
              searchTerm={search.term}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <DiceLadderFormDialog
        isOpen={isDialogOpen}
        isEditing={!!editingLadderId}
        form={form}
        validateDieSizes={validateDieSizes}
        onClose={closeDialog}
        onSave={handleSave}
      />
    </ConfigPanelShell>
  );
}
