/**
 * Value Rows Field
 *
 * A block of "rows the User adds, each naming something and a number": a skill's governing weights
 * (Concept 02), a material tier's stat modifiers (Concept 09), an inlay tier's stat grants
 * (TICKET-INL-01) and an item template's per-skill vector (v4 systems/11, TICKET-ITEM-01) are the
 * same shape, and had the same markup once per caller before CR-23 pulled it here.
 *
 * **What a row *targets* is the caller's, which is what TICKET-ITEM-01 changed.** It took `Stat[]`
 * while every row named a stat; an item template's vector names a **skill**, and the fourth caller
 * is what makes the stat-shaped prop a lie rather than a simplification. So the picker takes plain
 * `{ value, label }` options and the caller says what it is offering — {@link statRowOptions} is
 * here so the stat callers still spell a stat one way. TICKET-SPL-04 brought a **fifth** caller and
 * a second non-stat vocabulary: a spell's costs name a **resource pool**, which is a stat narrowed
 * to `isResource` — so four of the five offer stats, and the option shape is what lets the fifth
 * offer a subset without a new prop.
 *
 * **The sibling of `StatRowsField`, not a replacement for it.** That one is a *dense* block — one
 * row per configured stat, no add or remove — because a race and an archetype cannot decline to
 * have an opinion about a stat that exists. These rows are *sparse and chosen*: a skill weighs the
 * two stats it weighs, and a template moves the eight skills it moves. Different shapes, two
 * components.
 *
 * The field paths belong to the caller, because the field-array path is part of the caller's form
 * type and nothing here can know it. Everything around them — the header, the Add button, the
 * guidance, the empty state, the per-row `aria-label`s — is the same either way. The component is
 * generic over the caller's form so `targetName` can be a real `FieldPath` rather than a `string`
 * nothing checks.
 *
 * **Why the target picker takes `control` rather than a `register` return** (TICKET-UI-03): it is a
 * `Combobox` now, which reports a value rather than a change event, so it is registered through
 * `Controller`. The alternative was a `renderTarget` render prop like `StatRowsField`'s, which
 * would have put a near-identical `Controller` block in every caller — the duplication this
 * component exists to prevent. All five already hold `control` for their `useFieldArray`.
 *
 * **Validates: Concept 02; Concept 09; v4 systems/10, systems/11; Requirements 21.1-21.5**
 */

import type { ReactNode } from 'react';
import {
  type Control,
  Controller,
  type FieldPath,
  type FieldValues,
  type UseFormRegisterReturn,
} from 'react-hook-form';
import type { Stat } from '#shared/types';
import { Button } from '../../ui/Button/Button';
import { Combobox } from '../../ui/Combobox/Combobox';
import { Input } from '../../ui/Input/Input';
import { Text } from '../../ui/Text/Text';

/** One entry a row's picker may name — the stored id, and how a User reads it */
export interface RowOption {
  value: string;
  label: string;
}

/**
 * The ruleset's stats as picker options, spelled the one way
 *
 * Four of this component's five callers offer stats, and `Name (ABBR)` is how a stat reads
 * everywhere a modifier names one. Here rather than in each dialog so they cannot drift. The spell
 * dialog passes the resource stats only, which is the same spelling over a narrower list.
 *
 * @param stats - The stats a row may name, in the order to offer them
 * @returns One option per stat, keyed by its id
 */
export function statRowOptions(stats: Stat[]): RowOption[] {
  return stats.map((stat) => ({ value: stat.id, label: `${stat.name} (${stat.abbreviation})` }));
}

export interface ValueRowsFieldProps<TFieldValues extends FieldValues> {
  /** What the block is called — "Governing stats", "Stat Bonuses/Penalties" */
  title: string;
  /** The Add button's label */
  addLabel: string;
  onAdd: () => void;
  /** What a row may name; empty disables adding */
  options: RowOption[];
  /** What the options are, for the picker's label — "Stat", "Skill" */
  targetLabel: string;
  /** The field array's rows, in order — only their keys are read */
  rows: { id: string }[];
  onRemove: (index: number) => void;
  /** The caller's form, so the target picker can be a controlled field */
  control: Control<TFieldValues>;
  /** What one row's target picker is called in the caller's form, given its index */
  targetName: (index: number) => FieldPath<TFieldValues>;
  /** How one row's number box registers, given its index */
  registerValue: (index: number) => UseFormRegisterReturn;
  /** What one row is called, for the target picker's label — "bonus", "weight" */
  rowNoun: string;
  /** What the number means, for its label — "Weight", "Modifier" */
  valueLabel: string;
  /** The number box's placeholder, when it wants to say more than the label does */
  valuePlaceholder?: string;
  /** The number box's step, when the values are fractional */
  valueStep?: string;
  /** Guidance and empty states — what to say differs per entity, so the caller says it */
  children?: ReactNode;
}

export function ValueRowsField<TFieldValues extends FieldValues>({
  title,
  addLabel,
  onAdd,
  options,
  targetLabel,
  rows,
  onRemove,
  control,
  targetName,
  registerValue,
  rowNoun,
  valueLabel,
  valuePlaceholder,
  valueStep,
  children,
}: ValueRowsFieldProps<TFieldValues>) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <Text variant="body-small" className="font-semibold">
          {title}
        </Text>
        <Button
          type="button"
          variant="secondary"
          onClick={onAdd}
          disabled={options.length === 0}
          className="text-xs px-2 py-1"
        >
          {addLabel}
        </Button>
      </div>

      {children}

      {rows.map((row, index) => {
        const fieldName = targetName(index);
        const pickerLabel = `${targetLabel} for ${rowNoun} row ${index + 1}`;

        return (
          <div key={row.id} className="flex gap-2 items-start">
            {/*
            A **registered** field, not watch/setValue (CR-35): rhf's dirty tracking only sees one.
            Since TICKET-UI-03 the picker is a `Combobox`, which reports a value rather than an
            event, so registration is spelled `Controller` rather than `register` — a controlled
            field is still a registered one, which is what CR-35 was actually asking for. The rows
            repeat, so each control names its own row: there is no visible label to point
            `htmlFor` at.
          */}
            <div className="flex-1">
              <Controller
                control={control}
                name={fieldName}
                render={({ field }) => {
                  // The target of a row is always a stored id; anything else is an empty picker
                  const current = typeof field.value === 'string' ? field.value : '';

                  return (
                    <Combobox
                      aria-label={pickerLabel}
                      options={options}
                      className="w-full"
                      value={current}
                      onChange={field.onChange}
                    />
                  );
                }}
              />
            </div>
            <div className="flex-1">
              {/* The number's label carries no row noun — "Weight for weight row 2" says it twice */}
              <Input
                type="number"
                step={valueStep}
                placeholder={valuePlaceholder ?? valueLabel}
                aria-label={`${valueLabel} for row ${index + 1}`}
                className="w-full"
                {...registerValue(index)}
              />
            </div>
            <Button
              type="button"
              variant="danger"
              onClick={() => onRemove(index)}
              className="text-xs px-2 py-1 mt-1"
            >
              Remove
            </Button>
          </div>
        );
      })}
    </div>
  );
}
