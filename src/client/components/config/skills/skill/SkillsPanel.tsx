/**
 * Skills Configuration Panel
 *
 * Manages skills and the weighted stats they are derived from (Concept 02).
 *
 * Composes `ConfigPanelShell` directly like the other ten panels (CR-37). It went through a
 * `BaseSkillPanel` render-prop wrapper while there were two kinds of skill to share it; combat
 * skills left in TICKET-ROLL-06, and a one-caller wrapper costs more indirection than it saves.
 *
 * **The header carries the three dials the engine reads about skills** (TICKET-SKL-06, v4.2 D2):
 * `bonus_divider`, which decides how much a skill level is worth, and the focus pair. They arrive as
 * `CoreDialGroup`s over the registry entries, so this panel states *which three* and nothing else.
 * The group frame moved out of this file at TICKET-RES-06, when `/config/progression` became its
 * third caller; what the page shows is unchanged.
 *
 * **The focus pair is its own sub-group, and the reason is that its boxes may be empty.** The two
 * dials are exempt from seeding
 * ([D4](../../../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)),
 * so a fresh ruleset shows two blanks — and two blanks with no sentence beside them read as a bug
 * rather than as *this ruleset does not play with focus*. The sub-group's own paragraph is that
 * sentence, and it says what setting them turns on, what one of them alone does, and that clearing
 * them turns it off again. `bonus_divider` is never empty and does not belong under it.
 *
 * **Validates: Concept 02; Concept 05; Requirements 21.1-21.5, 21.7, 23.4a; v4 systems/06 gap 2**
 */

import { BONUS_DIVIDER, FOCUS_CHOSEN, FOCUS_OTHER } from '#shared/engine/coreDials';
import { FOCUS_SLOT_COUNT } from '#shared/engine/focusSkills';
import { noMatchesMessage } from '../../../shared/searchEmptyMessage';
import { Button } from '../../../ui/Button/Button';
import { ConfigEmptyState } from '../../shared/ConfigEmptyState';
import { ConfigPanelShell, NoConfigurationNotice } from '../../shared/ConfigPanelShell';
import { CoreDialGroup } from '../../shared/CoreDialGroup';
import { SkillCard } from './SkillCard';
import { SkillFormDialog } from './SkillFormDialog';
import { useSkillManager } from './useSkillManager';

/**
 * What the focus pair's paragraph says, with the slot count read from the engine
 *
 * One string rather than three sentences inlined in the JSX, because every clause in it is a
 * behaviour a reader can check: the empty pair is neutral (`focusDials` defaults each dial to
 * `1 / FOCUS_SLOT_COUNT`), one dial alone still counts as *stated* — which is what makes character
 * creation ask for picks — and clearing both puts the ruleset back where it started.
 */
const FOCUS_GUIDANCE =
  `Optional, and empty is an answer: a ruleset that states neither multiplies every skill by 1, ` +
  `so focus changes nothing and characters are never asked to pick. State either one and focus is ` +
  `on — each character then picks ${FOCUS_SLOT_COUNT} skills, the dial you left empty counts as ` +
  `a neutral share of a slot, and clearing both turns focus off again.`;

export function SkillsPanel() {
  const {
    config,
    currentSkills,
    matchingSkills,
    search,
    weightableStats,
    isDialogOpen,
    closeDialog,
    editingSkillId,
    blocked,
    dismissBlocked,
    form,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
  } = useSkillManager();

  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Skills"
      description="Competences derived from weighted stats plus what a Player invests"
      actions={
        <Button variant="primary" onClick={handleAdd}>
          Add Skill
        </Button>
      }
      // Judged on the whole list, not the match: a box that vanished on the first keystroke that
      // matched nothing would leave the User filtered with no way to clear it (TICKET-POL-05)
      search={currentSkills.length > 0 ? search : undefined}
      headerExtra={
        // The three dials the engine reads when it turns a skill's level into a bonus, on the page
        // they govern (v4.2 D2). Named literally rather than taken from the registry wholesale, so
        // the group says which three rather than "whatever the registry hands us".
        <CoreDialGroup
          heading="Skill rules"
          guidance="The numbers the engine itself reads when it turns a skill's level into a bonus. Changing one re-derives every open sheet; nothing is stored on a character."
          dials={[BONUS_DIVIDER]}
        >
          {/* Nested rather than a section of its own, so the focus pair reads as part of the skill
              rules rather than as a second block of dials under a second rule */}
          <CoreDialGroup
            nested
            heading="Focus skills"
            guidance={FOCUS_GUIDANCE}
            dials={[FOCUS_CHOSEN, FOCUS_OTHER]}
          />
        </CoreDialGroup>
      }
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      {currentSkills.length === 0 && (
        <ConfigEmptyState message="No skills configured yet. Click 'Add' to create your first skill." />
      )}

      {currentSkills.length > 0 && matchingSkills.length === 0 && (
        // A search that matched nothing is a different sentence from a ruleset with no skills
        <ConfigEmptyState message={noMatchesMessage('skills', search.term)} />
      )}

      {matchingSkills.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {matchingSkills.map((skill) => (
            <SkillCard
              key={skill.id}
              skill={skill}
              stats={weightableStats}
              searchTerm={search.term}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <SkillFormDialog
        isOpen={isDialogOpen}
        isEditing={!!editingSkillId}
        form={form}
        weightableStats={weightableStats}
        onClose={closeDialog}
        onSave={handleSave}
      />
    </ConfigPanelShell>
  );
}
