/**
 * Race Form Dialog
 *
 * A race's **stat block**: one row per configured stat, holding the absolute value a member of
 * this race has (Concept 04). Every stat is present with a default of 0, so adding a stat to the
 * ruleset grows every race's block rather than leaving the race half-defined — the concept page's
 * editing scenario, wired by TICKET-RACE-01.
 *
 * There is no add/remove control any more, because the ruleset's stats decide what a block
 * contains: a race cannot have an opinion about a stat that does not exist, and cannot decline to
 * have one about a stat that does.
 *
 * **Plus the creature identity the old sheet never gave a race** (v4 systems/04, TICKET-RACE-05):
 * type, size and challenge rate. The first two are `Combobox`es whose options come from the
 * **ruleset** — TICKET-UI-03's provenance rule — and whose values are `CreatureTerm.id`s since
 * TICKET-RACE-05, where they used to be the words themselves. An id the ruleset's vocabulary no
 * longer holds is still shown and still selected, because an imported ruleset may carry one and
 * dropping the option is how the next save silently erases the race's kind.
 *
 * **Validates: Concept 04; Requirements 8.1, 21.4, 21.5**
 */

import { useId } from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import type { CreatureTerm, Stat } from '#shared/types';
import { Combobox, type ComboboxOption } from '../../ui/Combobox/Combobox';
import { Dialog } from '../../ui/Dialog/Dialog';
import { FormField } from '../../ui/FormField/FormField';
import { Input } from '../../ui/Input/Input';
import { Label } from '../../ui/Label/Label';
import { Text } from '../../ui/Text/Text';
import { FormDialogActions } from '../shared/FormDialogActions';
import { StatRowsField } from '../shared/StatRowsField';
import type { RaceFormData } from './useRaceManager';

interface RaceFormDialogProps {
  isOpen: boolean;
  isEditing: boolean;
  form: UseFormReturn<RaceFormData>;
  /** The ruleset's stats, in display order — the block has exactly these rows */
  availableStats: Stat[];
  /** The sizes the ruleset offers, in its own order; empty means it has named none yet */
  creatureSizes: readonly CreatureTerm[];
  /** The creature types the ruleset offers, in its own order; empty means none yet */
  creatureTypes: readonly CreatureTerm[];
  onClose: () => void;
  onSave: () => void;
}

/**
 * A vocabulary as the picker's options, keeping an id the list no longer holds
 *
 * The lists are the *vocabulary*, not a constraint — a ruleset imported from elsewhere, or one whose
 * term somebody force-deleted, may hold an id this list has never had, and `engine/validator.ts`
 * reports that as a finding. Dropping the option would turn "the ruleset disagrees with itself" into
 * "editing this race silently changed its kind", so the stored id is offered alongside the real rows
 * and marked. It is the **one** of `creatureTermName`'s three callers that wants the raw id, which
 * is why that function has no `?? id` fallback of its own.
 *
 * **The options are in the ruleset's order, not alphabetical** (TICKET-RACE-05): a size list is an
 * axis the User arranged, and sorting it here would undo the reorder they just made.
 *
 * @param listed - What the ruleset offers, in its own order
 * @param current - The id this race holds, which may name none of them
 * @returns The options, blank first
 */
function identityOptions(listed: readonly CreatureTerm[], current: string): ComboboxOption[] {
  const offered = listed.map((term) => ({ value: term.id, label: term.name }));
  const isHeld = listed.some((term) => term.id === current);
  const unlisted =
    current !== '' && !isHeld
      ? [{ value: current, label: `${current} (not in this ruleset's list)` }]
      : [];

  return [{ value: '', label: '—' }, ...offered, ...unlisted];
}

export function RaceFormDialog({
  isOpen,
  isEditing,
  form,
  availableStats,
  creatureSizes,
  creatureTypes,
  onClose,
  onSave,
}: RaceFormDialogProps) {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = form;

  const chosenType = watch('type');
  const chosenSize = watch('size');
  const typeOptions = identityOptions(creatureTypes, chosenType);
  const sizeOptions = identityOptions(creatureSizes, chosenSize);

  // One prefix per mounted dialog rather than three literals: `StatRowsField` already takes an
  // `idPrefix` for the same reason, and a hard-coded id is a duplicate the moment a page mounts
  // this twice
  const fieldPrefix = useId();

  return (
    <Dialog open={isOpen} onClose={onClose} title={`${isEditing ? 'Edit' : 'Add'} Race`}>
      <form onSubmit={onSave} className="space-y-4">
        <FormField
          label="Name"
          required
          placeholder="Elf"
          error={errors.name?.message}
          {...register('name', { required: 'Name is required' })}
        />

        <FormField
          label="Description"
          placeholder="Graceful and long-lived beings"
          {...register('description')}
        />

        <div className="space-y-3">
          <Text variant="body-small" as="p" className="font-semibold">
            Creature Identity
          </Text>
          <Text variant="body-small-secondary" as="p">
            What kind of creature this is, picked from the lists this ruleset offers. Leave a field
            blank to say nothing about it.
          </Text>

          <div className="flex flex-wrap gap-4">
            <div className="space-y-1">
              <Label htmlFor={`${fieldPrefix}-type`}>Creature Type</Label>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Combobox
                    id={`${fieldPrefix}-type`}
                    className="w-48"
                    options={typeOptions}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={`${fieldPrefix}-size`}>Size</Label>
              <Controller
                name="size"
                control={control}
                render={({ field }) => (
                  <Combobox
                    id={`${fieldPrefix}-size`}
                    className="w-48"
                    options={sizeOptions}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={`${fieldPrefix}-challenge-rate`}>Challenge Rate</Label>
              {/* Stored because the workbook has it, and built on nothing — it is 0 for every
                  playable race, a creature-facing number waiting for a bestiary (systems/04) */}
              <Input
                id={`${fieldPrefix}-challenge-rate`}
                type="number"
                className="w-32"
                {...register('challengeRate')}
              />
            </div>
          </div>
        </div>

        <StatRowsField
          title="Stat Block"
          description="What a member of this race has, before anything they invest."
          emptyMessage="This ruleset defines no stats yet, so there is nothing for a race to be made of."
          availableStats={availableStats}
          idPrefix="race-stat"
          renderControl={(stat, controlId) => (
            <Input
              id={controlId}
              type="number"
              className="w-24"
              {...register(`statValues.${stat.id}` as const, { valueAsNumber: true })}
            />
          )}
        />

        <FormDialogActions
          submitLabel={`${isEditing ? 'Update' : 'Add'} Race`}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
