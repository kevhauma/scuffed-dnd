/**
 * Creature Term Form Dialog
 *
 * Add or rename one row of a creature vocabulary (TICKET-RACE-05): its word, and what the word
 * means. One dialog for both lists, because both hold the same shape — the `subject` is what tells
 * the User which one they are editing.
 *
 * **Rename happens here rather than in the cell, and that is a reading of the ticket rather than a
 * literal one.** The to-be says *rename in place*; an `Input` sitting in a table cell would
 * contradict the shared idiom's rule 6 — *cell text goes through `ui/Text`* — and would make this
 * the only one of four configuration tables whose rows are editable where they are drawn. What the
 * feedback is actually asking for is that renaming be *possible and safe*, which is the id on the
 * row rather than the widget it is typed into. Recorded on the criterion.
 *
 * The description is optional and **absent means unsaid**: blank clears the key rather than storing
 * `""`, which `useCreatureTerms` does on the way to the store.
 *
 * **Validates: Requirements 21.4, 21.5; v4 systems/14**
 */

import type { UseFormReturn } from 'react-hook-form';
import { Dialog } from '../../ui/Dialog/Dialog';
import { FormField } from '../../ui/FormField/FormField';
import { FormDialogActions } from '../shared/FormDialogActions';
import type { CreatureTermFormData } from './useCreatureTerms';

interface CreatureTermFormDialogProps {
  isOpen: boolean;
  isEditing: boolean;
  /** What is being edited, singular — "Creature Type" */
  subject: string;
  form: UseFormReturn<CreatureTermFormData>;
  onClose: () => void;
  onSave: () => void;
}

export function CreatureTermFormDialog({
  isOpen,
  isEditing,
  subject,
  form,
  onClose,
  onSave,
}: CreatureTermFormDialogProps) {
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <Dialog open={isOpen} onClose={onClose} title={`${isEditing ? 'Edit' : 'Add'} ${subject}`}>
      <form onSubmit={onSave} className="space-y-4">
        {/* The word is the User's own — the workbook spells `humaniod` — so nothing here checks it
            against anything. All that is required is that it says something */}
        <FormField
          label="Name"
          required
          placeholder="humaniod"
          error={errors.name?.message}
          {...register('name', { required: 'Name is required' })}
        />

        <FormField
          label="Description"
          placeholder="What this kind of creature is"
          {...register('description')}
        />

        <FormDialogActions
          submitLabel={`${isEditing ? 'Update' : 'Add'} ${subject}`}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
