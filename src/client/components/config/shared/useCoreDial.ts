/**
 * One core dial, as a field the User can turn (TICKET-RACE-06)
 *
 * [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * puts each of the engine's dials on the panel it governs rather than on a *Core rules* page, so
 * four panels need the same three things: what the ruleset currently states, whether what the User
 * just typed is something the reader can use, and a way to write it that goes through a store
 * action. That is this hook, and it names none of the four — it takes a registered
 * {@link ConstantDial} and reads its label, its sentence, its unit and its predicate off
 * [the registry](../../../../shared/engine/coreDials.ts).
 *
 * **The predicate is never copied here.** `accepts` and the `requires` fragment that explains it are
 * one object on the dial, so the field refuses exactly what the calculator refuses and says the
 * same words about it. A second `value > 0` in this file would be the drift TICKET-CORE-01 exists
 * to end, one layer out.
 *
 * ## Why a refused edit is not persisted, and is still visible
 *
 * A number box that snapped back to the stored value the instant it was disliked would be
 * unusable — `1` is on the way to `12`, and `0.` is on the way to `0.5`. So the typed text is held
 * as a draft and shown as typed; the store is written **only** when the dial's own predicate takes
 * the value. The consequence is stated rather than hidden: **the ruleset holds the last value the
 * reader could take**, which is what the error beneath the box says. Typing `2` → `30` therefore
 * writes `3` on the way past, and that is the accepted cost of a live field over a Save button.
 *
 * **A draft is held against the value it was typed over**, and dropped when the store moves away
 * from it. Without that, `draft?.text ?? stored` prefers the draft forever: an import, an edit on
 * `/config/constants`, or a reconcile after a `PUT` would change the ruleset and leave this box
 * showing a number nothing holds any more.
 *
 * ## Whose words the field uses
 *
 * The **ruleset's**, falling back to the registry's. A dial's `displayName`, `description` and
 * `unit` are the User's to change — that is CORE-02's boundary, and `/config/constants` and
 * `validateConfiguration` both already render the stored ones — so a dial renamed there must not
 * read differently here. The registry supplies the seed and the fallback for a document that states
 * neither; what it owns outright is the `name`, the `seed` and the `accepts`/`requires` pair.
 *
 * ## Why an unstated dial answers `null`
 *
 * [`coreDialBackfill.ts`](../../../../shared/services/coreDialBackfill.ts) puts every *seeded* dial
 * back at each of the three read boundaries, so `race_count` and `race_blend_divisor` are present in
 * any ruleset that reached a store. The two focus dials are deliberately not seeded
 * ([D4](../../../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)),
 * and *absent* is a real answer for them — so absence is modelled as absence rather than as a zero,
 * and TICKET-SKL-06 is the ticket that gives that answer a field of its own instead of nothing.
 * Inventing the entry here is not open to this hook anyway: `addConstant` refuses a core dial's
 * name outright (TICKET-CORE-02), because a dial the User could re-create is a dial they could
 * re-create twice.
 *
 * **Validates: Requirements 21.5, 23**
 */

import { useState } from 'react';
import type { ConstantDial } from '#shared/engine/coreDials';
import { isUsableDialValue } from '#shared/engine/coreDials';
import { useConfigStore } from '../../../stores/configStore';

/** What the field is holding while the User is mid-edit, and why it has not been written */
interface DialDraft {
  /** The text as typed, so a half-finished number survives the keystroke that made it invalid */
  text: string;
  /**
   * The stored value this draft was typed over
   *
   * What makes the draft expire rather than outlive its subject: when the ruleset no longer holds
   * this number, somebody else moved the dial and the box has to say so.
   */
  against: number;
  /** The sentence beneath the box, or nothing when the draft was accepted and written */
  error?: string;
}

/** A dial the ruleset states, as the field that turns it */
export interface CoreDialState {
  /** What the box is called — the ruleset's display name, with its unit when it has one */
  label: string;
  /** The sentence beneath it, in the ruleset's own words */
  guidance: string;
  /** What the box shows: the draft while one is being typed, otherwise the stored number */
  value: string;
  /** Why the last edit was refused, or `undefined` */
  error?: string;
  /** Take what the box now holds; writes through the store when the dial's reader would take it */
  onChange: (entered: string) => void;
}

export function useCoreDial(dial: ConstantDial): CoreDialState | null {
  const config = useConfigStore((state) => state.config);
  const updateConstant = useConfigStore((state) => state.updateConstant);
  const [draft, setDraft] = useState<DialDraft | null>(null);

  const constants = config?.constants ?? [];
  const stated = constants.find((constant) => constant.name === dial.name);
  // See the header: absent is a real answer for the two unseeded dials, and the seeded ones cannot
  // reach a store absent. Nothing after this line is a hook, so the early return is safe.
  if (stated === undefined) return null;

  // The ruleset's words win, because they are the ones the constants page and every validation
  // message already use; the registry is the seed behind them
  const shownName = stated.displayName || dial.displayName;
  const unit = stated.unit ?? dial.unit;
  // Appended to the label rather than rendered as a suffix element, so the accessible name and the
  // visible name are one string and a test asks for the field the way a screen reader does
  const label = unit === undefined ? shownName : `${shownName} (${unit})`;

  const onChange = (entered: string) => {
    const against = stated.value;
    const trimmed = entered.trim();
    if (trimmed === '') {
      setDraft({ text: entered, against, error: `${shownName} needs a value.` });
      return;
    }

    const parsed = Number(trimmed);
    const usable = isUsableDialValue(dial, parsed);
    if (!usable) {
      setDraft({ text: entered, against, error: `${shownName} must be ${dial.requires}.` });
      return;
    }

    const refusal = updateConstant(stated.id, { value: parsed });
    if (refusal) {
      // Nothing a value-only patch can trip today — a collision needs a name and the core-dial
      // guard needs a loss. Read anyway, because the alternative is a field that swallows the one
      // a later ticket adds, and three more panels copy this hook
      setDraft({ text: entered, against, error: refusal.message });
      return;
    }

    setDraft({ text: entered, against });
  };

  const stored = `${stated.value}`;
  const showDraft = draft !== null && draft.against === stated.value;

  return {
    label,
    guidance: stated.description || dial.description,
    value: showDraft ? draft.text : stored,
    error: showDraft ? draft.error : undefined,
    onChange,
  };
}
