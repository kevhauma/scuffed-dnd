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
 * `unit` are the User's to change — that is CORE-02's boundary, and `validateConfiguration` renders
 * the stored ones — so a ruleset that arrives naming a dial its own way must not read differently
 * here. The registry supplies the seed and the fallback for a document that states neither; what it
 * owns outright is the `name`, the `seed` and the `accepts`/`requires` pair.
 *
 * They are currently changeable **only by import**: CORE-02 took the dials off `/config/constants`,
 * and this field edits the value alone. Requirement 23.8b states that gap rather than leaving the
 * spec claiming a surface nothing builds.
 *
 * ## An unstated dial is an **empty box**, and clearing one is an answer (TICKET-SKL-06)
 *
 * [`coreDialBackfill.ts`](../../../../shared/services/coreDialBackfill.ts) puts every *seeded* dial
 * back at each of the three read boundaries, so `race_count` and `race_blend_divisor` are present in
 * any ruleset that reached a store. The two focus dials are deliberately not seeded
 * ([D4](../../../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)),
 * and *absent* is a real answer for them — so this hook draws an empty box for a dial nothing
 * states, and what an emptied box **means** is read off {@link DIAL_READER}, the registry's own
 * discriminant, rather than off a flag a panel passes:
 *
 * - `namedConstant` — its reader falls back to a number nobody chose, so an empty box is refused
 *   with *"… needs a value."* and the ruleset keeps what it had.
 * - `optionalConstant` — its reader can tell *unset* from *set*, so an empty box **removes the
 *   constant**. Writing a `0` instead would be a different ruleset: `focus_chosen: 0` states that a
 *   focus slot is worth nothing, where absent states that this ruleset does not play with focus.
 *
 * That removal is the one write this hook **defers to `blur`**, and it is deferred because it is the
 * one that is lossy. `<input type="number">` reports `''` for anything that is not yet a valid
 * float, so backspacing `1.5` to retype it passes through empty, and so does the leading `-` of a
 * negative focus weight; removing on the keystroke would discard the entry — and the ruleset's own
 * name and sentence for it — in the middle of an ordinary edit. Passing through empty is nothing;
 * being left empty is the answer.
 *
 * Un-stating a dial is a **constant delete**, so the store asks TICKET-REF-02's reference guard on
 * the way: a formula spelling `const.focus_chosen` refuses the clear rather than being left reading
 * an undefined variable. Before SKL-06 the question never arose, because the Kernel refused first.
 *
 * RACE-06 answered `null` for an unstated dial and left this to SKL-06, which is why the rule is
 * one branch rather than two components.
 *
 * ## Why the write is `setCoreDialValue` rather than the three constant actions
 *
 * A dial's entry is not the User's to add or remove by hand: `addConstant` refuses a registered
 * name (TICKET-CORE-02) — a dial the User could re-create is a dial they could re-create twice —
 * and `deleteConstant` is the guarded path a core dial never reaches. So the store grew one action
 * that states a dial at a number or un-states it, and this hook calls only that. The refusal it can
 * hand back is the Kernel's own sentence: clearing a **seeded** dial is refused there as well as
 * here, because a field is a courtesy and the rule lives in `shared/`.
 *
 * **Validates: Requirements 21.5, 23 (23.4a and 23.12 since TICKET-SKL-06)**
 */

import { useState } from 'react';
import type { ConstantDial } from '#shared/engine/coreDials';
import { DIAL_READER, isUsableDialValue } from '#shared/engine/coreDials';
import { useConfigStore } from '../../../stores/configStore';

/** What the field is holding while the User is mid-edit, and why it has not been written */
interface DialDraft {
  /** The text as typed, so a half-finished number survives the keystroke that made it invalid */
  text: string;
  /**
   * The stored value this draft was typed over — `null` where the ruleset stated nothing
   *
   * What makes the draft expire rather than outlive its subject: when the ruleset no longer holds
   * this number, somebody else moved the dial and the box has to say so. `null` is a value here
   * rather than a missing one, so a draft typed over an unstated dial expires the moment the dial
   * gains one.
   */
  against: number | null;
  /** The sentence beneath the box, or nothing when the draft was accepted and written */
  error?: string;
}

/** One of the engine's dials, as the field that turns it */
export interface CoreDialState {
  /** What the box is called — the ruleset's display name, with its unit when it has one */
  label: string;
  /** The sentence beneath it, in the ruleset's own words */
  guidance: string;
  /**
   * What the box shows: the draft while one is being typed, otherwise the stored number
   *
   * `''` for a dial the ruleset does not state, which is the empty box the two focus dials need —
   * and not a placeholder standing in for a value. The engine does not read a `1` there; it reads
   * nothing and takes a different path.
   */
  value: string;
  /** Why the last edit was refused, or `undefined` */
  error?: string;
  /** Take what the box now holds; writes through the store when the dial's reader would take it */
  onChange: (entered: string) => void;
  /**
   * Commit a box that was left empty — the one write that waits
   *
   * Only an `optionalConstant` dial has anything to commit here, and only when the box is still
   * empty when it is left. See the header: an empty box is a state every retype passes through.
   */
  onBlur: () => void;
}

export function useCoreDial(dial: ConstantDial): CoreDialState | null {
  const config = useConfigStore((state) => state.config);
  const setCoreDialValue = useConfigStore((state) => state.setCoreDialValue);
  const [draft, setDraft] = useState<DialDraft | null>(null);

  // No ruleset is the one case with no field to draw — every panel that places one already returns
  // its own notice first, so this is a guard rather than a state. Nothing after it is a hook.
  if (config === null) return null;

  const constants = config.constants ?? [];
  const stated = constants.find((constant) => constant.name === dial.name);
  // Absent is a real answer for the two unseeded dials (D4), so it is drawn as an empty box rather
  // than as nothing at all
  const storedValue = stated === undefined ? null : stated.value;

  // The ruleset's words win, because they are the ones the constants page and every validation
  // message already use; the registry is the seed behind them — and the whole of them for a dial
  // the ruleset has not stated yet
  const shownName = stated?.displayName || dial.displayName;
  const unit = stated?.unit ?? dial.unit;
  // Appended to the label rather than rendered as a suffix element, so the accessible name and the
  // visible name are one string and a test asks for the field the way a screen reader does
  const label = unit === undefined ? shownName : `${shownName} (${unit})`;
  const mayBeEmpty = dial.read === DIAL_READER.OPTIONAL_CONSTANT;

  /** Write, and say what came back — one path for a value, a clear and a refusal */
  const write = (entered: string, value: number | null) => {
    const refusal = setCoreDialValue(dial, value);
    if (refusal) {
      // Clearing a seeded dial arrives here as the Kernel's own sentence. A value-only write can
      // trip nothing else today, and it is read anyway because the alternative is a field that
      // swallows the refusal a later ticket adds
      setDraft({ text: entered, against: storedValue, error: refusal.message });
      return;
    }

    setDraft({ text: entered, against: storedValue });
  };

  const onChange = (entered: string) => {
    const trimmed = entered.trim();
    if (trimmed === '') {
      // An emptied box is an answer for a dial read through `optionalConstant` and a mistake for
      // one read through `namedConstant` — see the header. The answer is committed on **blur**, not
      // here: `<input type="number">` reports `''` for anything that is not yet a valid float, so
      // backspacing `1.5` to retype it passes through empty, and so does typing the leading `-` of
      // a negative focus weight. Removing on either would destroy the entry — and with it the
      // ruleset's own words for the dial — in the middle of an ordinary edit.
      if (mayBeEmpty) {
        setDraft({ text: entered, against: storedValue });
        return;
      }

      setDraft({ text: entered, against: storedValue, error: `${shownName} needs a value.` });
      return;
    }

    const parsed = Number(trimmed);
    const usable = isUsableDialValue(dial, parsed);
    if (!usable) {
      setDraft({
        text: entered,
        against: storedValue,
        error: `${shownName} must be ${dial.requires}.`,
      });
      return;
    }

    write(entered, parsed);
  };

  /**
   * Commit an emptied box, once the User has finished with it
   *
   * The only edit this hook defers, and the only one that is **lossy**: un-stating a dial discards
   * the ruleset's own name and sentence for it, so it waits until the box is left empty rather than
   * merely passing through empty. Every other write still lands on the keystroke.
   */
  const onBlur = () => {
    if (!mayBeEmpty || draft === null) return;

    const emptied = draft.text.trim() === '';
    if (!emptied || storedValue === null) return;

    write(draft.text, null);
  };

  const stored = storedValue === null ? '' : `${storedValue}`;
  const showDraft = draft !== null && draft.against === storedValue;

  return {
    label,
    guidance: stated?.description || dial.description,
    value: showDraft ? draft.text : stored,
    error: showDraft ? draft.error : undefined,
    onChange,
    onBlur,
  };
}
