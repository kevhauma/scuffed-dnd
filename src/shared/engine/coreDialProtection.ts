/**
 * A core dial cannot be deleted or renamed (TICKET-CORE-02)
 *
 * [`coreDials.ts`](./coreDials.ts) says *which* eight numbers and tables the engine reads by name.
 * This says what may not happen to them, and it is deliberately **one predicate over two
 * documents** rather than a rule per store action: `coreDialRefusals(before, after)` answers *what
 * would this edit take away*, and both homes ask it about the pair they have in hand — the browser
 * about the ruleset it holds and the ruleset the action would leave behind, the server about the
 * stored row and the document a `PUT` submitted. One implementation, so a client-side check is not
 * something the API can be talked around (v3 Req 35.2, and the Kernel rule that a rule both sides
 * need lives in `shared/`).
 *
 * ## Why *removal*, and not *presence*
 *
 * The obvious shape — "a valid ruleset states all eight" — cannot be written, because two of them
 * legitimately state nothing: `focus_chosen` and `focus_other` are read through `optionalConstant`
 * and are exempt from seeding
 * ([v4.2 D4](../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)),
 * so *absent* is a real answer for them and a presence rule would refuse every ruleset that has
 * never mentioned focus. What is protected is therefore the **entry**: a dial the ruleset has may
 * not stop being there. A ruleset that never had one is untouched, and
 * [`coreDialBackfill.ts`](../services/coreDialBackfill.ts) is what puts the seeded ones back on read.
 *
 * ## Why an **unseeded** dial may be un-stated (TICKET-SKL-06)
 *
 * The paragraph above says a dial the ruleset has may not stop being there, and for the six seeded
 * ones that is the whole rule: their readers fall back to a number nobody chose, so losing the entry
 * is losing the User's answer without telling them. The two `optionalConstant` dials are the
 * opposite case. *Absent* is the state a fresh ruleset is in, it is a reading their reader can tell
 * from any value, and it is what turns focus skills **off** — so refusing the removal would mean a
 * User who once typed a focus weight could never turn focus off again. Un-stating one is therefore
 * allowed, and the field on `/config/skills` is how it is spelled.
 *
 * **A rename of one is still refused**, and the asymmetry is the point rather than an inconsistency:
 * clearing the box says *this ruleset does not play with focus*, while a rename leaves the value in
 * the document under a name nothing reads — the User still believes it is set, and no screen says
 * otherwise. One is an answer, the other is a broken ruleset.
 *
 * A rename is the same loss by another route, and is refused rather than followed. Following it
 * would mean re-spelling the dial's name in the registry, which makes the registry the User's data
 * rather than the code's contract — and `pointBuy.ts` matches `point_buy` by string, so re-spelling
 * every formula that calls the curve (which `updateCurve` does, correctly, for a User's curve)
 * re-spells nothing in the calculator.
 *
 * ## What is deliberately still allowed
 *
 * Everything about a dial except its identity. Its **value**, its display name, its description,
 * its unit; a curve's rows, its generators, its interpolation, and any column past the three an
 * archetype routes through. It is the entry that is protected, not the number — retuning the
 * ruleset is the whole point of having the dials in the first place.
 *
 * ## Why this is not `useGuardedDelete`'s guard
 *
 * [TICKET-REF-02](../../../docs/v2.0_sheet_core/tickets/TICKET-REF-02-guarded-deletes.md) asks *is
 * anything pointing at this?* and lets the User proceed anyway, because they can see the damage in
 * the list it shows them. Nothing points at `bonus_divider` — a **calculator** reads it, and there
 * is no reference list to show — so there is nothing for a *Delete anyway* to be informed by. Such
 * a button would be labelled *break my ruleset silently*, which is why a refusal from here carries
 * no override affordance and why the two paths are separate all the way to the dialog.
 *
 * **Validates: Requirement 23 (23.4, 23.4a and 23.5 as amended by TICKET-SKL-06); Requirements 2.6,
 * 18.5; v3 Req 33.3, 35.2**
 */

import type { Configuration, Curve } from '../types/config';
import { STAT_AFFINITIES } from '../types/config';
import {
  CORE_DIALS,
  type CoreDial,
  DIAL_READER,
  isConstantDial,
  POINT_BUY_CURVE,
} from './coreDials';

/**
 * How a core dial was about to be lost
 *
 * Three ways, and the User needs to be told which: *deleted* and *renamed* are the same loss from
 * the ruleset's point of view and completely different edits from the User's, and a column is a
 * loss inside a dial that is otherwise still there.
 */
export const CORE_DIAL_LOSS = {
  /** The entry is gone from the ruleset */
  DELETED: 'deleted',
  /** The entry is still there under an id the engine cannot find it by */
  RENAMED: 'renamed',
  /** `point_buy` kept its identity and lost a column an archetype routes through */
  COLUMN_DELETED: 'column-deleted',
} as const;

export type CoreDialLoss = (typeof CORE_DIAL_LOSS)[keyof typeof CORE_DIAL_LOSS];

/**
 * An edit refused for taking a dial the engine reads away
 *
 * `message` is a whole sentence because it is rendered verbatim — by a form's field error, by the
 * blocked-delete dialog, and by the server's 400 — and a refusal a caller has to compose is a
 * refusal three surfaces word differently.
 */
export interface CoreDialRefusal {
  /** The registered dial name — `bonus_divider`, `point_buy` */
  dial: string;
  loss: CoreDialLoss;
  /** What the User is told, verbatim */
  message: string;
}

/**
 * The columns `point_buy` cannot lose — the affinities, which are column names rather than a scale
 *
 * Derived from `STAT_AFFINITIES` rather than written out, for that constant's own reason: an
 * archetype tags a stat `main` / `sub` / `non` and that tag **names the column** a spent point is
 * routed through ([`types/config.ts`](../types/config.ts)), so deleting the `main` column
 * disconnects every main-tagged stat in the ruleset. A fourth column the User added names no
 * affinity and is theirs to remove.
 *
 * Module-private: `coreDialRefusals` is the only thing that has ever needed the list, and exporting
 * it would be a claim that something else reads it (the CR-39 rule).
 */
const POINT_BUY_REQUIRED_COLUMNS: readonly string[] = STAT_AFFINITIES;

/**
 * The entry a name belongs to, or `undefined` when nothing in the list carries it
 *
 * Generic over the two collections a dial can live in, because *find the entry called X* is one
 * question whether X is a constant or a curve.
 *
 * @param entries The collection to look in
 * @param name The name to match exactly
 * @returns The entry, or `undefined`
 */
function entryNamed<T extends { name: string }>(
  entries: readonly T[],
  name: string
): T | undefined {
  return entries.find((entry) => entry.name === name);
}

/** Whether a list holds an entry under a given id */
function holdsId(entries: readonly { id: string }[], id: string): boolean {
  return entries.some((entry) => entry.id === id);
}

/** The constants of a ruleset, which are optional and absent-means-none */
function constantsOf(config: Configuration): readonly { id: string; name: string }[] {
  return config.constants ?? [];
}

/** The curves of a ruleset, which are optional and absent-means-none */
function curvesOf(config: Configuration): readonly Curve[] {
  return config.curves ?? [];
}

/** What a dial is called in a sentence — the name a formula spells, which is the name at stake */
function refusalFor(dial: CoreDial, loss: CoreDialLoss): CoreDialRefusal {
  const verb = loss === CORE_DIAL_LOSS.RENAMED ? 'renamed' : 'deleted';
  const kept = isConstantDial(dial)
    ? 'Its value, display name and description stay yours to change.'
    : 'Its rows, generators and lookup settings stay yours to change.';

  return {
    dial: dial.name,
    loss,
    message: `"${dial.name}" is one of the dials the engine reads by name, so it cannot be ${verb}. ${kept}`,
  };
}

/**
 * Whether one dial survived the edit, and how it did not
 *
 * The comparison is *by name*, because the name is what the engine looks the dial up by — an entry
 * that kept its id and changed its name is exactly as lost as one that was deleted. Which of the
 * two happened is read off the id: still present means the User renamed it, gone means they
 * deleted it.
 *
 * The one edit this permits is a **deleted unseeded dial** — see the header. It is keyed on
 * {@link DIAL_READER}, the registry's own discriminant, rather than on the two names, so the rule
 * reads as *a dial whose reader can tell unset from set may be unset* rather than as a carve-out for
 * focus.
 *
 * @param dial The registered dial
 * @param before The ruleset as it stands
 * @param after The ruleset the edit would leave behind
 * @returns The refusal, or `null` when the dial is untouched, was never there, or may be un-stated
 */
function lossOfDial(
  dial: CoreDial,
  before: Configuration,
  after: Configuration
): CoreDialRefusal | null {
  const held = isConstantDial(dial);
  const wasIn = held ? constantsOf(before) : curvesOf(before);
  const nowIn = held ? constantsOf(after) : curvesOf(after);

  const stated = entryNamed(wasIn, dial.name);
  // Never stated is not a loss: the focus dials are exempt from seeding and a ruleset written
  // before this milestone may be missing any of them until the backfill puts it back
  if (stated === undefined) return null;

  const survives = entryNamed(nowIn, dial.name);
  if (survives !== undefined) return null;

  const keptItsId = holdsId(nowIn, stated.id);
  const loss = keptItsId ? CORE_DIAL_LOSS.RENAMED : CORE_DIAL_LOSS.DELETED;
  const mayBeUnstated = dial.read === DIAL_READER.OPTIONAL_CONSTANT;
  if (loss === CORE_DIAL_LOSS.DELETED && mayBeUnstated) return null;

  return refusalFor(dial, loss);
}

/**
 * The `point_buy` columns the edit would take away
 *
 * Only checked while the curve exists on both sides — a curve that is gone altogether is reported
 * once, as the curve, rather than once for the curve and three more times for its columns.
 *
 * @param before The ruleset as it stands
 * @param after The ruleset the edit would leave behind
 * @returns One refusal per affinity column removed
 */
function lostPointBuyColumns(before: Configuration, after: Configuration): CoreDialRefusal[] {
  const wasIn = curvesOf(before);
  const nowIn = curvesOf(after);
  const stated = entryNamed(wasIn, POINT_BUY_CURVE.name);
  const survives = entryNamed(nowIn, POINT_BUY_CURVE.name);
  if (stated === undefined || survives === undefined) return [];

  const keptNames = survives.columns.map((column) => column.name);
  const kept = new Set(keptNames);

  return POINT_BUY_REQUIRED_COLUMNS.filter((affinity) => {
    const had = stated.columns.some((column) => column.name === affinity);
    return had && !kept.has(affinity);
  }).map((affinity) => ({
    dial: POINT_BUY_CURVE.name,
    loss: CORE_DIAL_LOSS.COLUMN_DELETED,
    message:
      `"${POINT_BUY_CURVE.name}" needs its "${affinity}" column — it is what an archetype routes a ` +
      'spent point through — so the column cannot be deleted. Its generator and its numbers stay ' +
      'yours to change.',
  }));
}

/**
 * What an edit would take away from the set of dials the engine reads
 *
 * The one predicate both homes call. **Empty means the edit may go through**; anything else names
 * a dial and says what happened to it, in a sentence the caller renders unedited.
 *
 * @param before The ruleset as it stands — the store's own state, or the stored row
 * @param after The ruleset the edit would leave behind — the candidate, or the submitted document
 * @returns One refusal per dial or column lost, in registry order
 */
export function coreDialRefusals(before: Configuration, after: Configuration): CoreDialRefusal[] {
  const lostDials = CORE_DIALS.map((dial) => lossOfDial(dial, before, after));
  const dialRefusals = lostDials.filter((refusal): refusal is CoreDialRefusal => refusal !== null);
  const columnRefusals = lostPointBuyColumns(before, after);

  return [...dialRefusals, ...columnRefusals];
}
