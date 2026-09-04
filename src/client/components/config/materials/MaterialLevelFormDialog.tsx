/**
 * Material Level Form Dialog
 *
 * Form for adding/editing material levels with bonuses and values.
 *
 * A tier's modifiers target **stats** since TICKET-MAT-01 — the sheet's own shape, and what makes
 * "+50 max Mana" expressible. The picker is handed only the stats a modifier may land on, so a
 * derived stat is never on offer here; `useMaterialManager` decides which those are.
 *
 * **Validates: Concept 09; Requirements 6.4, 6.5, 6.6, 21.1-21.5**
 */

import { useId } from 'react';
import { Controller, type UseFormReturn, useFieldArray } from 'react-hook-form';
import type { CurrencyTier, Stat } from '#shared/types';
import { Combobox } from '../../ui/Combobox/Combobox';
import { Dialog } from '../../ui/Dialog/Dialog';
import { FormField } from '../../ui/FormField/FormField';
import { Label } from '../../ui/Label/Label';
import { Text } from '../../ui/Text/Text';
import { FormDialogActions } from '../shared/FormDialogActions';
import { statRowOptions, ValueRowsField } from '../shared/ValueRowsField';
import type { LevelFormData } from './useMaterialManager';

interface MaterialLevelFormDialogProps {
  isOpen: boolean;
  isEditing: boolean;
  form: UseFormReturn<LevelFormData>;
  /** The stats a modifier may target — invested and resource, never derived */
  modifiableStats: Stat[];
  currencyTiers: CurrencyTier[];
  onClose: () => void;
  onSave: () => void;
}

export function MaterialLevelFormDialog({
  isOpen,
  isEditing,
  form,
  modifiableStats,
  currencyTiers,
  onClose,
  onSave,
}: MaterialLevelFormDialogProps) {
  const tierId = useId();

  const {
    register,
    formState: { errors },
    control,
  } = form;
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'bonuses',
  });

  const bonusOptions = statRowOptions(modifiableStats);

  // Copy before sorting (CR-15): `currencyTiers` is the store's own `config.currencyTiers`, and
  // `Array.prototype.sort` reorders in place — so the unguarded call had a render pass writing to
  // persisted state.
  const orderedTiers = [...currencyTiers].sort((a, b) => a.order - b.order);
  const tierOptions = orderedTiers.map((tier) => ({ value: tier.id, label: tier.name }));

  const handleAddBonus = () => {
    append({ statId: modifiableStats[0]?.id ?? '', modifier: 0 });
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={`${isEditing ? 'Edit' : 'Add'} Material Level`}
      className="max-w-2xl"
    >
      <form onSubmit={onSave} className="space-y-4">
        {/* Level Number */}
        <FormField
          label="Level"
          type="number"
          required
          placeholder="1"
          error={errors.level?.message}
          {...register('level', {
            required: 'Level is required',
            valueAsNumber: true,
            min: { value: 1, message: 'Level must be at least 1' },
          })}
        />

        {/* Level Name */}
        <FormField
          label="Name"
          required
          placeholder="Iron"
          error={errors.name?.message}
          {...register('name', { required: 'Name is required' })}
        />

        <ValueRowsField
          title="Stat Bonuses/Penalties"
          addLabel="Add Bonus"
          onAdd={handleAddBonus}
          options={bonusOptions}
          targetLabel="Stat"
          rows={fields}
          onRemove={remove}
          control={control}
          targetName={(index) => `bonuses.${index}.statId` as const}
          registerValue={(index) => register(`bonuses.${index}.modifier`, { valueAsNumber: true })}
          rowNoun="bonus"
          valueLabel="Modifier"
          valuePlaceholder="Modifier (+ or -)"
        >
          {modifiableStats.length === 0 && (
            <Text variant="body-small-secondary" className="italic">
              No stats a modifier can land on. A derived stat takes its value from its formula, so
              add an invested or resource stat first.
            </Text>
          )}

          {fields.length === 0 && modifiableStats.length > 0 && (
            <Text variant="body-small-secondary" className="italic">
              No bonuses defined. Click 'Add Bonus' to add stat modifiers.
            </Text>
          )}
        </ValueRowsField>

        {/* Currency Value Section */}
        <div className="space-y-2">
          <Text variant="body-small" className="font-semibold">
            Monetary Value
          </Text>

          {currencyTiers.length === 0 ? (
            <Text variant="body-small-secondary" className="italic">
              No currency tiers configured yet. Add currency tiers first to set values.
            </Text>
          ) : (
            <div className="flex gap-2">
              <div className="flex-1">
                <FormField
                  label="Amount"
                  type="number"
                  required
                  placeholder="100"
                  error={errors.amount?.message}
                  {...register('amount', {
                    required: 'Amount is required',
                    valueAsNumber: true,
                    min: { value: 0, message: 'Amount must be non-negative' },
                  })}
                />
              </div>
              <div className="flex-1">
                <Label htmlFor={tierId} className="block mb-1">
                  Currency Tier
                </Label>
                {/* `Controller` rather than the old `watch`/`setValue` pair (TICKET-UI-03): a
                    `Combobox` reports a value rather than an event, and a controlled field is
                    what CR-35 wanted here in the first place — rhf's dirty tracking sees it. */}
                <Controller
                  name="tierId"
                  control={control}
                  render={({ field }) => (
                    <Combobox
                      id={tierId}
                      value={field.value}
                      onChange={field.onChange}
                      options={tierOptions}
                      className="w-full"
                    />
                  )}
                />
              </div>
            </div>
          )}
        </div>

        <FormDialogActions
          submitLabel={`${isEditing ? 'Update' : 'Add'} Level`}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
