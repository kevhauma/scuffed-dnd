/**
 * Creature Terms Hook
 *
 * One creature vocabulary's CRUD and dialog state (TICKET-RACE-05) — the kinds a race may be, or
 * the sizes. The races panel calls it twice, once per list, and each call owns its own dialog and
 * its own form.
 *
 * **It takes `attemptDelete` as a parameter rather than calling `useGuardedDelete` itself.** The
 * page has one `BlockedDeleteDialog` — `ConfigPanelShell`'s `blocked` slot — so a second guard here
 * would be a second refusal with nowhere to render. `useRaceManager` owns the one guard and hands
 * this its `attemptDelete`, which is what keeps a blocked *term* delete and a blocked *race* delete
 * appearing in the same place.
 *
 * Persistence is the store's: every write below is one of the four list-parameterised actions
 * (`addCreatureTerm` / `updateCreatureTerm` / `deleteCreatureTerm` / `reorderCreatureTerms`), and
 * **that includes the reorder**, which is a write like any other.
 *
 * **Validates: v4 systems/14**
 */

import { type UseFormReturn, useForm } from 'react-hook-form';
import { creatureTermsOf } from '#shared/engine/creatureTerms';
import type { CreatureList, CreatureTerm } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import { useEntityDialog } from '../shared/useEntityDialog';
import type { GuardedDelete } from '../shared/useGuardedDelete';

export interface CreatureTermFormData {
  /** The User's own word — `humaniod` */
  name: string;
  /** What it means; blank is *unsaid* and clears the key */
  description: string;
}

const EMPTY_FORM: CreatureTermFormData = { name: '', description: '' };

/**
 * The description as the document stores it
 *
 * Blank is absent rather than `""`, `Stat.group`'s rule — so a term nobody has described and one
 * whose description was cleared are the same row, and export the same way.
 *
 * @param entered - What the form holds
 * @returns The description, or `undefined` when there is nothing to say
 */
function toStoredDescription(entered: string): string | undefined {
  const trimmed = entered.trim();

  return trimmed === '' ? undefined : trimmed;
}

export interface CreatureTermsManager {
  /** The vocabulary in the ruleset's own order — what the table draws */
  terms: readonly CreatureTerm[];
  isDialogOpen: boolean;
  isEditing: boolean;
  closeDialog: () => void;
  form: UseFormReturn<CreatureTermFormData>;
  handleAdd: () => void;
  handleEdit: (id: string) => void;
  handleDelete: (id: string) => void;
  handleMove: (id: string, delta: number) => void;
  handleSave: () => void;
}

/**
 * Manage one creature vocabulary
 *
 * @param list - Which vocabulary — also the `Configuration` key it lives under
 * @param subject - What one row is called, for the delete dialog's title — "Creature Type"
 * @param attemptDelete - The page's one guarded-delete runner, from `useRaceManager`
 * @returns The list, its dialog, and the five handlers the table and dialog need
 */
export function useCreatureTerms(
  list: CreatureList,
  subject: string,
  attemptDelete: GuardedDelete['attemptDelete']
): CreatureTermsManager {
  const config = useConfigStore((state) => state.config);
  const addCreatureTerm = useConfigStore((state) => state.addCreatureTerm);
  const updateCreatureTerm = useConfigStore((state) => state.updateCreatureTerm);
  const deleteCreatureTerm = useConfigStore((state) => state.deleteCreatureTerm);
  const reorderCreatureTerms = useConfigStore((state) => state.reorderCreatureTerms);

  const form = useForm<CreatureTermFormData>({ defaultValues: EMPTY_FORM });
  const dialog = useEntityDialog(form);

  // Absent means none, answered by the engine rather than by a `?? []` here (TICKET-RACE-05)
  const terms = config ? creatureTermsOf(config, list) : [];

  const handleAdd = () => dialog.openForAdd(EMPTY_FORM);

  const handleEdit = (id: string) => {
    const term = terms.find((candidate) => candidate.id === id);
    if (!term) return;

    dialog.openForEdit(id, { name: term.name, description: term.description ?? '' });
  };

  const handleDelete = (id: string) => {
    const term = terms.find((candidate) => candidate.id === id);
    const label = `${subject} ${term?.name ?? id}`;

    attemptDelete(label, (options) => deleteCreatureTerm(list, id, options));
  };

  /**
   * Move one term one place, by rewriting the whole order
   *
   * The store's action takes an ordering rather than a from/to pair (`reorderStats`' contract), so
   * the swap happens here and the write is the sequence it produced. A move off either end is a
   * no-op rather than a wrap.
   */
  const handleMove = (id: string, delta: number) => {
    const from = terms.findIndex((term) => term.id === id);
    const to = from + delta;
    if (from === -1 || to < 0 || to >= terms.length) return;

    const reordered = [...terms];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);

    const orderedIds = reordered.map((term) => term.id);
    reorderCreatureTerms(list, orderedIds);
  };

  const handleSave = form.handleSubmit((data) => {
    const name = data.name.trim();
    // An explicit `undefined` **removes** the key — `updateCreatureTerm` merges through
    // `mergeClearingAbsent` — so a cleared description leaves the row as if it never had one
    const description = toStoredDescription(data.description);

    if (dialog.editingId) {
      updateCreatureTerm(list, dialog.editingId, { name, description });
    } else {
      const term: CreatureTerm = { id: crypto.randomUUID(), name, description };
      addCreatureTerm(list, term);
    }

    dialog.close();
  });

  return {
    terms,
    isDialogOpen: dialog.isOpen,
    isEditing: dialog.editingId !== null,
    closeDialog: dialog.close,
    form,
    handleAdd,
    handleEdit,
    handleDelete,
    handleMove,
    handleSave,
  };
}
