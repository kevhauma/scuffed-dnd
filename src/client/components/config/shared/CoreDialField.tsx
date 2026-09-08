/**
 * A labelled box for one of the numbers the engine reads by name (TICKET-RACE-06)
 *
 * The rendering half of {@link useCoreDial}: a `FormField` whose label, guidance, unit and refusal
 * all come from the dial rather than from the panel that places it. A panel writes
 * `<CoreDialField dial={RACE_COUNT} />` and nothing else — which is the point of
 * [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * being a *distribution* rather than four bespoke fields: the dial sits next to what it affects and
 * still says one thing everywhere it appears.
 *
 * The words themselves are the **ruleset's**, not [the registry](../../../../shared/engine/coreDials.ts)'s
 * — see {@link useCoreDial}, which resolves them, so that renaming a dial on `/config/constants`
 * renames it here too. Everything this component knows, it knows through the hook.
 *
 * **It lives in `config/shared/` because it names nothing about races.** Its whole parameter is a
 * registered `ConstantDial`, and the three panels D2 assigns the other six dials to compose the same
 * component. That is where the module's own vocabulary puts it, not an abstraction reached for ahead
 * of a caller.
 *
 * **It answers *should I exist?* for itself** (the TICKET-DM-03 shape), returning `null` when there
 * is no ruleset at all. A dial the ruleset does not *state* is a different thing and draws an
 * **empty box** since TICKET-SKL-06: the two focus dials are exempt from seeding (v4.2 D4), so
 * emptiness is the ruleset's answer rather than a gap, and clearing the box removes the constant
 * instead of writing a zero. {@link useCoreDial} holds that rule, keyed on how the dial is read.
 *
 * This is a **feature** component: it owns its own layout (nothing, beyond what the caller's
 * `className` says) and composes `ui/FormField`, which composes `Label`, `Input` and `Text`. No
 * primitive gained a margin for it (Requirements 21.4, 21.5).
 *
 * **Validates: Requirements 21.4, 21.5, 21.6, 21.7; Requirement 23**
 */

import type { ConstantDial } from '#shared/engine/coreDials';
import { FormField } from '../../ui/FormField/FormField';
import { useCoreDial } from './useCoreDial';

export interface CoreDialFieldProps {
  /** The registered dial this box turns */
  dial: ConstantDial;
  /** Width and placement, which are the caller's (Requirement 21.6) */
  className?: string;
}

export function CoreDialField({ dial, className = '' }: CoreDialFieldProps) {
  const state = useCoreDial(dial);
  if (state === null) return null;

  return (
    <FormField
      label={state.label}
      type="number"
      value={state.value}
      onChange={(event) => state.onChange(event.target.value)}
      error={state.error}
      onBlur={state.onBlur}
      helperText={state.guidance}
      className={className}
    />
  );
}
