/**
 * Race Manager Hook
 *
 * Manages race CRUD operations and form state, plus the two creature vocabularies a race's identity
 * is picked from (v4 systems/14, TICKET-RACE-05).
 *
 * **It owns the page's one guarded delete and lends it out.** `useCreatureTerms` takes
 * `attemptDelete` as a parameter rather than calling `useGuardedDelete` itself, because the panel
 * renders one `BlockedDeleteDialog` — a refused *term* delete and a refused *race* delete arrive in
 * the same place, which is what stops one of them having nowhere to appear.
 *
 * **The one reader of `Race.challengeRate` in the app.** The field is stored because the workbook
 * has it and is built on nothing — no engine term, no sheet, not even the race card — so it travels
 * from the ruleset into this form and back, and `challengeRate.test.ts` beside this file fails if a
 * second module ever names it. That is the guard the ticket's "built on nothing" is made of.
 *
 * 8.2 — *define Main_Skill bonuses and penalties for each Race* — named an entity TICKET-STAT-01
 * deleted when it merged `MainSkill` into `Stat`. Struck at the RACE-05 review, along with the same
 * claim on `RaceCard`, `RaceFormDialog` and `RacesConfigPanel`; this file was missed on the first
 * pass.
 *
 * **Validates: Requirements 8.1**
 */

import { useForm } from 'react-hook-form';
import { creatureTermName, creatureTermsOf } from '#shared/engine/creatureTerms';
import type { Race } from '#shared/types';
import { CREATURE_LIST } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import { useSearch } from '../../shared/useSearch';
import { useEntityDialog } from '../shared/useEntityDialog';
import { useGuardedDelete } from '../shared/useGuardedDelete';

export interface RaceFormData {
  name: string;
  description: string;
  /** Absolute value per stat id (TICKET-RACE-01) */
  statValues: Record<string, number>;
  /** A `CreatureTerm.id` from the ruleset's `creatureTypes`, or `''` for "says nothing" */
  type: string;
  /** A `CreatureTerm.id` from the ruleset's `creatureSizes`, or `''` for "says nothing" */
  size: string;
  /**
   * The sheet's challenge rate, as the text the number box holds
   *
   * A string rather than a `valueAsNumber` field because "" has to survive the round trip as
   * *absent*, and a cleared numeric input arrives as `NaN` — which is a number as far as `??` is
   * concerned, and would store one.
   */
  challengeRate: string;
}

/** The form value standing for "this race says nothing about that" */
const UNSTATED = '';

/**
 * A stored optional string as the form holds it, and back again
 *
 * Two one-liners rather than a shared helper: absence is spelled `''` in a `<select>` and
 * `undefined` in the document, and the translation happens at exactly these two points.
 */
function toFormValue(stored: string | undefined): string {
  return stored ?? UNSTATED;
}

function toStoredValue(entered: string): string | undefined {
  const trimmed = entered.trim();
  return trimmed === UNSTATED ? undefined : trimmed;
}

/**
 * The challenge rate as the document stores it
 *
 * Blank is absent; anything that is not a finite number is treated as blank rather than written,
 * because a `NaN` in a persisted numeric field is a value nothing downstream can read back.
 */
function toStoredChallengeRate(entered: string): number | undefined {
  const trimmed = entered.trim();
  if (trimmed === UNSTATED) return undefined;

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function useRaceManager() {
  const config = useConfigStore((state) => state.config);
  const addRace = useConfigStore((state) => state.addRace);
  const updateRace = useConfigStore((state) => state.updateRace);
  const deleteRace = useConfigStore((state) => state.deleteRace);

  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  const form = useForm<RaceFormData>({
    defaultValues: {
      name: '',
      description: '',
      statValues: {},
      type: UNSTATED,
      size: UNSTATED,
      challengeRate: UNSTATED,
    },
  });
  const dialog = useEntityDialog(form);

  const currentRaces = config?.races || [];

  // Absent means none, answered by the engine rather than by a `?? []` here (TICKET-RACE-05)
  const creatureSizes = config ? creatureTermsOf(config, CREATURE_LIST.SIZES) : [];
  const creatureTypes = config ? creatureTermsOf(config, CREATURE_LIST.TYPES) : [];

  const search = useSearch();
  /**
   * The races the search leaves standing (TICKET-POL-05)
   *
   * Name, kind and size, because *"which of these are the constructs?"* is the question a
   * twenty-five-row bestiary is actually asked. **The two identity fields are matched on the word,
   * not on the id** (TICKET-RACE-05): a race stores a `CreatureTerm.id` now, and typing `construct`
   * has to keep finding the constructs — searching the stored value would match a uuid nobody can
   * see and nothing else. So each is resolved through the vocabulary first, and a race holding a
   * dangling id contributes `undefined`, which matches nothing rather than matching everything.
   */
  const matchingRaces = currentRaces.filter((race) => {
    const typeName = creatureTermName(creatureTypes, race.type);
    const sizeName = creatureTermName(creatureSizes, race.size);

    return search.matches(race.name, typeName, sizeName);
  });
  // A race's stat block has one row per configured stat, in the User's display order — so a stat
  // added to the ruleset grows every block rather than leaving a race half-defined (TICKET-RACE-01)
  const availableStats = [...(config?.stats ?? [])].sort((a, b) => a.order - b.order);

  /** A block covering every configured stat, defaulting a stat the race says nothing about to 0 */
  const blockFor = (race?: Race): Record<string, number> =>
    Object.fromEntries(availableStats.map((stat) => [stat.id, race?.statValues[stat.id] ?? 0]));

  const handleAdd = () => {
    dialog.openForAdd({
      name: '',
      description: '',
      statValues: blockFor(),
      type: UNSTATED,
      size: UNSTATED,
      challengeRate: UNSTATED,
    });
  };

  const handleEdit = (id: string) => {
    const race = currentRaces.find((r) => r.id === id);
    if (!race) return;

    const storedRate = race.challengeRate;

    dialog.openForEdit(id, {
      name: race.name,
      description: race.description,
      statValues: blockFor(race),
      type: toFormValue(race.type),
      size: toFormValue(race.size),
      challengeRate: storedRate === undefined ? UNSTATED : String(storedRate),
    });
  };

  const handleDelete = (id: string) => {
    const race = config?.races.find((candidate) => candidate.id === id);
    attemptDelete(`Race ${race?.name ?? id}`, (options) => deleteRace(id, options));
  };

  const handleSave = form.handleSubmit((data) => {
    const race: Race = {
      id: dialog.editingId || crypto.randomUUID(),
      name: data.name,
      description: data.description,
      // Read against the ruleset as it stands at *save* time, not as it stood when the dialog
      // opened, so a stat added while the editor was open is picked up rather than dropped.
      //
      // Zeros are pruned: absent reads 0, so a dense block says nothing extra — and a stored zero
      // is not harmless, because it would read as a reference and make `deleteStat` refuse for
      // every stat every race has ever been saved over. Sparse is also the form the sheet
      // fragment writes, so the two agree.
      // A cleared `valueAsNumber` field arrives as NaN, which is a number as far as `??` is
      // concerned — so the guard is `isFinite`, not nullishness
      statValues: Object.fromEntries(
        availableStats
          .map((stat) => {
            const value = data.statValues[stat.id];
            return [stat.id, Number.isFinite(value) ? value : 0] as const;
          })
          .filter(([, value]) => value !== 0)
      ),
      // The three identity fields, each cleared by being left blank. `type` and `size` carry a
      // `CreatureTerm.id` since TICKET-RACE-05 — the picker's option values are ids — so what is
      // written here is a reference rather than a word, and renaming the term it names rewrites
      // nothing. `updateRace` merges through `mergeClearingAbsent`, so an explicit `undefined`
      // **removes** the key rather than storing it empty.
      type: toStoredValue(data.type),
      size: toStoredValue(data.size),
      challengeRate: toStoredChallengeRate(data.challengeRate),
    };

    if (dialog.editingId) {
      updateRace(dialog.editingId, race);
    } else {
      addRace(race);
    }

    dialog.close();
  });

  return {
    blocked,
    dismissBlocked,
    /** The page's one guarded-delete runner — `useCreatureTerms` shares it (see the header) */
    attemptDelete,
    config,
    currentRaces,
    matchingRaces,
    search,
    availableStats,
    creatureSizes,
    creatureTypes,
    isDialogOpen: dialog.isOpen,
    closeDialog: dialog.close,
    editingRaceId: dialog.editingId,
    form,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
  };
}
