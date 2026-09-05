/**
 * Archetype Manager Hook
 *
 * Archetype CRUD and form state (Concept 03, TICKET-ARC-01). The editor has one row per configured
 * stat, so adding a stat to the ruleset grows every archetype rather than leaving it half-tagged —
 * the same shape `useRaceManager` gives a stat block, and for the same reason.
 *
 * **Validates: Concept 03**
 */

import { useForm } from 'react-hook-form';
import type { Archetype, StatAffinity } from '#shared/types';
import { DEFAULT_STAT_AFFINITY } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import { useSearch } from '../../shared/useSearch';
import { useEntityDialog } from '../shared/useEntityDialog';
import { useGuardedDelete } from '../shared/useGuardedDelete';

export interface ArchetypeFormData {
  name: string;
  description: string;
  /** Affinity per stat id — dense in the form, pruned to sparse on save */
  statAffinity: Record<string, StatAffinity>;
}

export function useArchetypeManager() {
  const config = useConfigStore((state) => state.config);
  const addArchetype = useConfigStore((state) => state.addArchetype);
  const updateArchetype = useConfigStore((state) => state.updateArchetype);
  const deleteArchetype = useConfigStore((state) => state.deleteArchetype);

  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  const form = useForm<ArchetypeFormData>({
    defaultValues: { name: '', description: '', statAffinity: {} },
  });
  const dialog = useEntityDialog(form);

  const currentArchetypes = config?.archetypes ?? [];

  const search = useSearch();
  const matchingArchetypes = currentArchetypes.filter((archetype) =>
    search.matches(archetype.name)
  );
  const availableStats = [...(config?.stats ?? [])].sort((a, b) => a.order - b.order);

  /** A dense tagging over every configured stat, so the form has a row for each */
  const affinityFor = (archetype?: Archetype): Record<string, StatAffinity> =>
    Object.fromEntries(
      availableStats.map((stat) => [
        stat.id,
        archetype?.statAffinity[stat.id] ?? DEFAULT_STAT_AFFINITY,
      ])
    );

  const handleAdd = () => {
    dialog.openForAdd({ name: '', description: '', statAffinity: affinityFor() });
  };

  const handleEdit = (id: string) => {
    const archetype = currentArchetypes.find((candidate) => candidate.id === id);
    if (!archetype) return;

    dialog.openForEdit(id, {
      name: archetype.name,
      description: archetype.description,
      statAffinity: affinityFor(archetype),
    });
  };

  const handleDelete = (id: string) => {
    const archetype = currentArchetypes.find((candidate) => candidate.id === id);
    attemptDelete(`Archetype ${archetype?.name ?? id}`, (options) => deleteArchetype(id, options));
  };

  const handleSave = form.handleSubmit((data) => {
    const archetype: Archetype = {
      id: dialog.editingId || crypto.randomUUID(),
      name: data.name,
      description: data.description,
      // Read against the ruleset as it stands at *save* time rather than as it stood when the
      // dialog opened, so a stat added while the editor was open is picked up rather than dropped.
      //
      // `non` entries are pruned, the way a race's zeros are: absent already reads `non`, so a
      // dense record says nothing extra — and a stored `non` would read as a reference, making
      // `deleteStat` refuse for every stat every archetype has ever been saved over.
      statAffinity: Object.fromEntries(
        availableStats
          .map((stat) => [stat.id, data.statAffinity[stat.id] ?? DEFAULT_STAT_AFFINITY] as const)
          .filter(([, affinity]) => affinity !== DEFAULT_STAT_AFFINITY)
      ),
    };

    if (dialog.editingId) {
      updateArchetype(dialog.editingId, archetype);
    } else {
      addArchetype(archetype);
    }

    dialog.close();
  });

  return {
    blocked,
    dismissBlocked,
    config,
    currentArchetypes,
    matchingArchetypes,
    search,
    availableStats,
    isDialogOpen: dialog.isOpen,
    closeDialog: dialog.close,
    editingArchetypeId: dialog.editingId,
    form,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
  };
}
