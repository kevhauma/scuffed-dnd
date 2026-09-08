/**
 * Constant Manager Hook
 *
 * Constants CRUD, form state, and the reverse index the cards show (Concept 05). The panel
 * renders; this decides.
 *
 * Two rules live here that the entity could not enforce on its own. **The identifier rule** —
 * `name` is what a formula spells as `const.<name>`, so it has to be a lowercase identifier and
 * unique — was enforced only at the import boundary by TICKET-CST-01, because there was no form
 * to enforce it in. This is that form's half. **The usage index** answers Concept 05's editor
 * requirement, "show where it's used", from TICKET-REF-01's walker rather than from a substring
 * scan: `10 / const.bonus_divider` counts, a stat named `bonus_divider` does not.
 *
 * Characters are deliberately not passed to `findReferences` — a constant is only ever named from
 * a configuration formula, and no character field can point at one.
 *
 * **Since TICKET-CORE-02 the list this panel draws is the User's constants only** — the dials a
 * calculator reads by name are filtered out and get dedicated fields on the panels they govern
 * (v4.2 D2, D3). See {@link useConstantManager}'s `constants` for why that is a filter over a list
 * rather than a move of the data.
 *
 * **Validates: Requirement 23; Concept 05; Concept 00 §6; Requirements 2.5, 2.6**
 */

import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { isCoreDialName } from '#shared/engine/coreDials';
import {
  type EntityReference,
  findReferences,
  REFERENCE_TARGET_KIND,
} from '#shared/engine/dependencies';
import type { Constant } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import { useSearch } from '../../shared/useSearch';
import { useEntityDialog } from '../shared/useEntityDialog';
import { useGuardedDelete } from '../shared/useGuardedDelete';

/** A constant's identifier as the formula parser reads it — `bonus_divider`, never `Bonus Divider` */
const IDENTIFIER_PATTERN = /^[a-z][a-z0-9_]*$/;

export interface ConstantFormData {
  name: string;
  displayName: string;
  description: string;
  value: number;
  unit: string;
}

const EMPTY_FORM: ConstantFormData = {
  name: '',
  displayName: '',
  description: '',
  value: 0,
  unit: '',
};

export function useConstantManager() {
  const config = useConfigStore((state) => state.config);
  const addConstant = useConfigStore((state) => state.addConstant);
  const updateConstant = useConfigStore((state) => state.updateConstant);
  const deleteConstant = useConfigStore((state) => state.deleteConstant);

  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  const form = useForm<ConstantFormData>({ defaultValues: EMPTY_FORM });
  const dialog = useEntityDialog(form);

  /**
   * The constants this panel is about — the User's, not the engine's (TICKET-CORE-02, v4.2 D3)
   *
   * The eight dials a calculator reads by name are filtered **out of the list**, because the four
   * panel tickets of v4.2 give each one a labelled home next to what it affects. This is a display
   * filter and nothing more: the entries stay in `config.constants`, so `const.points_per_level`
   * keeps resolving in a User formula and keeps appearing in autocomplete
   * ([`scoping.ts`](../../../../shared/engine/formula/scoping.ts) builds the namespace from that
   * array). Moving them out of the document would break the formula namespace; hiding them from one
   * list does not.
   *
   * Everything downstream reads this rather than the config — the search, the empty state, the
   * usage index and the shell's search box — so the panel counts what it draws.
   */
  const constants = useMemo(() => {
    const stated = config?.constants ?? [];
    return stated.filter((constant) => {
      const isDial = isCoreDialName(constant.name);
      return !isDial;
    });
  }, [config]);

  const search = useSearch();
  /**
   * The constants the search leaves standing (TICKET-POL-05)
   *
   * **Three fields, and the third is the interesting one.** A constant is found by its display
   * name, by the identifier a formula spells (`const.bonus_divider`) — and by *what it is worth*,
   * because half of what a User comes to this page to ask is "which of these is the 3?". Rebalancing
   * is the whole point of the section, so the value is a first-class thing to search on rather than
   * a curiosity. The number is bound to a string first, per the no-nested-calls rule.
   */
  const matchingConstants = constants.filter((constant) => {
    const written = `${constant.value}`;
    return search.matches(constant.displayName, constant.name, written);
  });

  /**
   * Which formulas name each constant, keyed by id
   *
   * Built once per configuration rather than per card, so a ruleset with many constants parses
   * each formula once per constant instead of once per constant per render.
   */
  const usages = useMemo(() => {
    if (!config) return new Map<string, EntityReference[]>();

    return new Map(
      constants.map((constant) => [
        constant.id,
        findReferences({ kind: REFERENCE_TARGET_KIND.CONSTANT, id: constant.id }, config),
      ])
    );
  }, [config, constants]);

  const handleAdd = () => {
    dialog.openForAdd(EMPTY_FORM);
  };

  const handleEdit = (id: string) => {
    const constant = constants.find((candidate) => candidate.id === id);
    if (!constant) return;

    dialog.openForEdit(id, {
      name: constant.name,
      displayName: constant.displayName,
      description: constant.description,
      value: constant.value,
      unit: constant.unit ?? '',
    });
  };

  const handleDelete = (id: string) => {
    const constant = constants.find((candidate) => candidate.id === id);
    attemptDelete(`Constant ${constant?.displayName ?? id}`, (options) =>
      deleteConstant(id, options)
    );
  };

  const handleSave = form.handleSubmit((data) => {
    const name = data.name.trim();

    if (!IDENTIFIER_PATTERN.test(name)) {
      form.setError('name', {
        message: 'Use lowercase letters, digits and underscores, starting with a letter',
      });
      return;
    }

    // The name-is-taken rule is the store's (CR-17) — two constants sharing a name split identity
    // from value, and every write path has to answer for that, not just this dialog

    const unit = data.unit.trim();
    const constant: Constant = {
      id: dialog.editingId ?? crypto.randomUUID(),
      name,
      displayName: data.displayName,
      description: data.description,
      value: data.value,
      // Absent rather than empty — the field is optional and an empty suffix is not a suffix
      ...(unit ? { unit } : {}),
    };

    const refusal = dialog.editingId
      ? // Goes through the store's rename-safe update, so renaming re-spells every formula. The
        // unit is spelled out rather than omitted: `updateConstant` shallow-merges, where a missing
        // key means "unchanged", so an emptied field would otherwise come straight back.
        updateConstant(dialog.editingId, { ...constant, unit: unit || undefined })
      : addConstant(constant);

    if (refusal) {
      form.setError('name', { message: refusal.message });
      return;
    }

    dialog.close();
  });

  return {
    config,
    constants,
    matchingConstants,
    search,
    usages,
    isDialogOpen: dialog.isOpen,
    closeDialog: dialog.close,
    editingConstantId: dialog.editingId,
    form,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
    blocked,
    dismissBlocked,
  };
}
