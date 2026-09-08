/**
 * Races Configuration Panel
 *
 * Manages races as **stat blocks** — absolute values per stat, like the sheet's creature rows
 * (Concept 04, TICKET-RACE-01). The ruleset's stats decide what a block contains, so a race
 * cannot be edited before there are stats to be made of.
 *
 * The header also carries the ruleset's two **creature vocabularies** (v4 systems/14,
 * TICKET-RACE-05) — the sizes and the kinds a race's identity is picked from. They live here rather
 * than on a section of their own because they exist for the pickers three fields below them; a route
 * whose only content is two small tables is a page nobody would visit.
 *
 * **They are tables since TICKET-RACE-05**, where they were chips with an `×` each. Each is
 * `CreatureTermTable` — one component drawing both, because both lists hold the same
 * `{ id, name, description? }` row — and each has its own dialog, driven by its own
 * `useCreatureTerms`.
 *
 * **One guarded delete for the whole page.** `useRaceManager` owns it and lends its `attemptDelete`
 * to both vocabularies, so a refused race delete and a refused term delete arrive in the shell's one
 * `blocked` slot rather than in three dialogs that would have to take turns.
 *
 * **The header opens with the two dials the engine reads** (TICKET-RACE-06, v4.2 D2): `race_count`
 * and `race_blend_divisor` are the numbers that decide what a race *does*, and until this ticket
 * neither was reachable from this page — one sat among the User's own constants and the other was
 * editable only by import. Each is a `CoreDialField` over the registry entry, so this panel states
 * *which two* and nothing else: the label, the sentence, the unit and the refusal all come from
 * [`coreDials.ts`](../../../../shared/engine/coreDials.ts). They are placed above the vocabularies
 * because they govern every race on the page rather than any one of them.
 *
 * **Validates: Concept 04; Requirements 8.1, 11.2, 21.4, 21.5**
 */

import { RACE_BLEND_DIVISOR, RACE_COUNT } from '#shared/engine/coreDials';
import { CREATURE_LIST } from '#shared/types';
import { noMatchesMessage } from '../../shared/searchEmptyMessage';
import { Button } from '../../ui/Button/Button';
import { Text } from '../../ui/Text/Text';
import { ConfigEmptyState } from '../shared/ConfigEmptyState';
import { ConfigPanelShell, NoConfigurationNotice } from '../shared/ConfigPanelShell';
import { CoreDialField } from '../shared/CoreDialField';
import { CreatureTermFormDialog } from './CreatureTermFormDialog';
import { CreatureTermSection } from './CreatureTermSection';
import { RaceCard } from './RaceCard';
import { RaceFormDialog } from './RaceFormDialog';
import { useCreatureTerms } from './useCreatureTerms';
import { useRaceManager } from './useRaceManager';

/** What one row of each vocabulary is called, singular — the dialog titles and delete labels */
const TYPE_SUBJECT = 'Creature Type';
const SIZE_SUBJECT = 'Creature Size';

export function RacesConfigPanel() {
  const {
    config,
    currentRaces,
    matchingRaces,
    search,
    availableStats,
    creatureSizes,
    creatureTypes,
    attemptDelete,
    isDialogOpen,
    closeDialog,
    editingRaceId,
    form,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
    blocked,
    dismissBlocked,
  } = useRaceManager();

  const types = useCreatureTerms(CREATURE_LIST.TYPES, TYPE_SUBJECT, attemptDelete);
  const sizes = useCreatureTerms(CREATURE_LIST.SIZES, SIZE_SUBJECT, attemptDelete);

  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Races"
      description="Character lineages, as a stat block per race"
      actions={
        <Button variant="primary" onClick={handleAdd}>
          Add Race
        </Button>
      }
      prerequisites={
        availableStats.length === 0
          ? ['No stats configured yet. A race is a stat block, so add stats first.']
          : undefined
      }
      search={currentRaces.length > 0 ? search : undefined}
      headerExtra={
        <>
          {/* The two dials the engine reads when it builds a lineage, on the page they govern
              (v4.2 D2). Written out literally rather than mapped over a list, so the group says
              which two rather than "whatever the registry hands us". */}
          <section className="mt-6 space-y-2 border-t border-stone-200 pt-6">
            <div>
              <Text variant="h5" as="h3">
                Race rules
              </Text>
              <Text variant="body-small-secondary" as="p">
                The two numbers the engine itself reads when it builds a character's lineage.
                Changing either re-derives every open sheet; nothing is stored on a character.
              </Text>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-2xl">
              <CoreDialField dial={RACE_COUNT} />
              <CoreDialField dial={RACE_BLEND_DIVISOR} />
            </div>
          </section>

          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-stone-200 pt-6 lg:grid-cols-2">
            <CreatureTermSection
              heading="Creature Types"
              guidance="The kinds a race may be. Their spelling is yours, and renaming one relabels every race that holds it."
              addLabel="Add Type"
              subject="Creature types"
              emptyMessage="No creature types defined yet."
              manager={types}
            />

            <CreatureTermSection
              heading="Creature Sizes"
              guidance="The sizes a race may be, smallest first — the order here is the order the race form offers them in."
              addLabel="Add Size"
              subject="Creature sizes"
              emptyMessage="No creature sizes defined yet."
              manager={sizes}
            />
          </div>
        </>
      }
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      {currentRaces.length === 0 && (
        <ConfigEmptyState message="No races configured yet. Click 'Add Race' to create your first race." />
      )}

      {currentRaces.length > 0 && matchingRaces.length === 0 && (
        <ConfigEmptyState message={noMatchesMessage('races', search.term)} />
      )}

      {matchingRaces.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {matchingRaces.map((race) => (
            <RaceCard
              key={race.id}
              race={race}
              availableStats={availableStats}
              creatureSizes={creatureSizes}
              creatureTypes={creatureTypes}
              searchTerm={search.term}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <RaceFormDialog
        isOpen={isDialogOpen}
        isEditing={!!editingRaceId}
        form={form}
        availableStats={availableStats}
        creatureSizes={creatureSizes}
        creatureTypes={creatureTypes}
        onClose={closeDialog}
        onSave={handleSave}
      />

      <CreatureTermFormDialog
        isOpen={types.isDialogOpen}
        isEditing={types.isEditing}
        subject={TYPE_SUBJECT}
        form={types.form}
        onClose={types.closeDialog}
        onSave={types.handleSave}
      />

      <CreatureTermFormDialog
        isOpen={sizes.isDialogOpen}
        isEditing={sizes.isEditing}
        subject={SIZE_SUBJECT}
        form={sizes.form}
        onClose={sizes.closeDialog}
        onSave={sizes.handleSave}
      />
    </ConfigPanelShell>
  );
}
