/**
 * Spell Form Dialog
 *
 * One entry of the compendium: its name, what casting costs, how far it reaches and what it does
 * (v4 systems/13, TICKET-SPL-01).
 *
 * **Only the name is required, and that is the source workbook talking.** Its own rows leave six
 * range cells blank, price one spell in a distance rather than a number, and carry one live `#VERW!`
 * error where an effect should be — so a form that insisted on all five would refuse to hold the
 * data it exists for. Blank is stored as blank (or as absent, for the two optional fields); nothing
 * here trims a range or invents a cost.
 *
 * **The effect box stays a `Textarea` and gains a preview** (TICKET-SPL-03). SPL-01 left it a plain
 * box because the `spell-effect` attachment point did not exist yet and a preview of an expression
 * the engine could not scope would be a preview that can only be wrong; the point exists now, so
 * the standing rule — *every field a User types a formula into ships a preview* (TICKET-FORM-08) —
 * is paid here.
 *
 * It is a `Textarea` rather than a `FormulaEditor` because the field is **not a formula**: it is
 * prose with `{placeholders}` in it (v4 D4), and `FormulaEditor` validates its whole value as one
 * expression — pointed at a sentence it would report every English word as an undefined variable.
 * The preview does the splitting, and the rule's real requirement — never a formula field without a
 * window onto what it computes — is met by {@link TemplatePreview}.
 *
 * **The cost is a row list since TICKET-SPL-04**, not a lone number box: a spell says which pools
 * casting it spends and how much of each, so it is `ValueRowsField`'s fifth caller — the same block
 * a skill's governing weights and a material tier's modifiers are. The picker's options come from the
 * **ruleset** (its resource stats), which is why it is a `Combobox` registered through `Controller`
 * rather than a `Select` (TICKET-UI-03's provenance rule) — and that is the component's own doing.
 *
 * **Validates: v4 systems/13; v4 D4; v4.1 D3; Requirements 16.4, 21.1-21.5**
 */

import { useId } from 'react';
import { type UseFormReturn, useFieldArray } from 'react-hook-form';
import { FORMULA_OWNER } from '#shared/engine/formula/scoping';
import type { Configuration } from '#shared/types/config';
import { Dialog } from '../../ui/Dialog/Dialog';
import { FormField } from '../../ui/FormField/FormField';
import { Label } from '../../ui/Label/Label';
import { Text } from '../../ui/Text/Text';
import { Textarea } from '../../ui/Textarea/Textarea';
import { FormDialogActions } from '../shared/FormDialogActions';
import { TemplatePreview } from '../shared/TemplatePreview';
import type { RowOption } from '../shared/ValueRowsField';
import { ValueRowsField } from '../shared/ValueRowsField';
import type { SpellFormData } from './useSpellManager';

interface SpellFormDialogProps {
  isOpen: boolean;
  isEditing: boolean;
  form: UseFormReturn<SpellFormData>;
  /** The ruleset the placeholders are scoped against */
  config: Configuration;
  /** The pools a cost row may name — every resource stat the ruleset defines */
  poolOptions: RowOption[];
  onClose: () => void;
  onSave: () => void;
}

/** What a new cost row starts as — nothing picked, nothing priced */
const EMPTY_COST = { resourceStatId: '', amount: 0 };

export function SpellFormDialog({
  isOpen,
  isEditing,
  form,
  config,
  poolOptions,
  onClose,
  onSave,
}: SpellFormDialogProps) {
  const descriptionId = useId();
  const effectId = useId();

  const {
    control,
    register,
    watch,
    formState: { errors },
  } = form;

  const { fields, append, remove } = useFieldArray({ control, name: 'costs' });
  const handleAddCost = () => append(EMPTY_COST);

  // Watched rather than read once: the preview is the point of the field, and a preview that
  // updated on blur would answer a question the User had already stopped asking
  const effectTemplate = watch('effectTemplate');

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      title={`${isEditing ? 'Edit' : 'Add'} Spell`}
      className="max-w-2xl"
    >
      <form onSubmit={onSave} className="space-y-4">
        <FormField
          label="Name"
          required
          placeholder="Acid Splash"
          error={errors.name?.message}
          {...register('name', { required: 'Name is required' })}
        />

        <FormField
          label="Range / time"
          placeholder="60f"
          helperText="Free text — the ruleset's own spelling, however it words it."
          {...register('rangeTime')}
        />

        <ValueRowsField
          title="Costs"
          addLabel="Add Cost"
          onAdd={handleAddCost}
          options={poolOptions}
          targetLabel="Pool"
          rows={fields}
          onRemove={remove}
          control={control}
          targetName={(index) => `costs.${index}.resourceStatId` as const}
          registerValue={(index) => register(`costs.${index}.amount`, { valueAsNumber: true })}
          rowNoun="cost"
          valueLabel="Amount"
        >
          {poolOptions.length === 0 && (
            <Text variant="body-small-secondary" className="italic">
              This ruleset defines no resource pools, so there is nothing a cast could spend. Mark a
              stat as a resource first.
            </Text>
          )}

          {fields.length === 0 && poolOptions.length > 0 && (
            <Text variant="body-small-secondary" className="italic">
              No costs — this ruleset does not price this spell, and casting it will be refused
              rather than cost nothing.
            </Text>
          )}
        </ValueRowsField>

        <div>
          <Label htmlFor={descriptionId}>Description</Label>
          <Textarea
            id={descriptionId}
            rows={2}
            className="w-full mt-1"
            {...register('description')}
          />
        </div>

        <div>
          <Label htmlFor={effectId}>Effect</Label>
          <Textarea
            id={effectId}
            rows={4}
            placeholder="A {WIS}-foot-radius sphere takes {skills.fire.bonus} fire damage"
            className="w-full mt-1"
            {...register('effectTemplate')}
          />
          <Text variant="caption" as="p" className="mt-1">
            Prose, with a formula in braces wherever a number is computed — an unclosed brace is
            just text.
          </Text>
          <TemplatePreview
            template={effectTemplate}
            owner={FORMULA_OWNER.SPELL_EFFECT}
            config={config}
            className="mt-2"
          />
        </div>

        <FormDialogActions
          submitLabel={`${isEditing ? 'Update' : 'Add'} Spell`}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  );
}
