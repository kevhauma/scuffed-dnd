/**
 * Spell Manager Hook
 *
 * Owns the spells panel's store selectors, its dialog's form state, the CRUD handlers — and the one
 * thing no other config manager needs, because no other entity arrives four hundred at a time: **a
 * page** (v4 systems/13, TICKET-SPL-01). The panel renders; this decides.
 *
 * **The search stopped being this hook's own at TICKET-POL-05.** This panel grew one first, because
 * 418 spells forced the question two years of nine-row sections never did; every other section then
 * turned out to want the same thing, so the box moved to `ConfigPanelShell` and the term to
 * `useSearch`. What was deleted here is the state, the handler and the private `matchesSearch` —
 * three things that were one idea — and what stayed is the half that really is only about spells.
 *
 * **The list is narrowed and then paged, in that order**, so a search reports how many spells match
 * rather than how many are on the page in front of you, and typing a letter always lands on the
 * first page of the new result rather than on page seven of a list that no longer has one.
 *
 * **A spell is priced in pools since TICKET-SPL-04**, so two things this hook did with a lone number
 * are gone: the string-shaped `manaCost` field with its blank-to-absent parse, and the card's local
 * cost label. What replaced them is a `ValueRowsField` row list on the form, {@link sparseSpellCosts}
 * on the way out, and a `spellCostLabel` per drawn card — resolved here because the pool's **name**
 * belongs to the ruleset rather than to the spell.
 *
 * **Validates: v4 systems/13; v4.1 D3; Requirements 21.1-21.5**
 */

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { resolveSpellCosts, spellCostLabel } from '#shared/engine/spellCosts';
import type { Spell, SpellCost } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import { useSearch } from '../../shared/useSearch';
import { useEntityDialog } from '../shared/useEntityDialog';
import { useGuardedDelete } from '../shared/useGuardedDelete';
import { type RowOption, statRowOptions } from '../shared/ValueRowsField';

export interface SpellFormData {
  name: string;
  /** What the spell is, in the User's words; blank means the spell says nothing */
  description: string;
  /**
   * Which pools casting it spends, as the rows the field array holds (TICKET-SPL-04)
   *
   * A list of the stored shape rather than a text box, which is what replaced the lone `manaCost`
   * string this form used to carry: a cost names a pool now, so it is `ValueRowsField`'s rows —
   * a picker and a number per row — and the blank-to-absent decision moved from a trimmed string to
   * {@link sparseSpellCosts}.
   */
  costs: SpellCost[];
  rangeTime: string;
  effectTemplate: string;
}

/** The form value standing for "this spell says nothing about that" */
const UNSTATED = '';

/** How many spells one page of the list shows */
const SPELLS_PER_PAGE = 25;

/** A blank spell, which is what the dialog opens on for an add */
const EMPTY_SPELL_FORM: SpellFormData = {
  name: UNSTATED,
  description: UNSTATED,
  costs: [],
  rangeTime: UNSTATED,
  effectTemplate: UNSTATED,
};

/**
 * The costs as the document stores them: only the rows that price something
 *
 * `sparseSkillBonuses`' rule one entity over, and it differs in **one** way that matters: a stored
 * **zero is kept**. A zero skill bonus contributes nothing and is noise; a zero *cost* is a spell the
 * ruleset has deliberately priced at free, which is a different statement from a spell nobody priced
 * — and absent already means the second one. Dropping it would make the two indistinguishable.
 *
 * What is dropped is a row nothing can read: a picker never answered, and a number box left empty.
 * The amount registers `{ valueAsNumber: true }`, so a cleared box yields **`NaN`**, which survives a
 * naive filter, serialises as `"amount": null` and is then refused by `spellCostShapeErrors` on
 * re-import — the standing rule that *what a panel writes, its own importer must accept*.
 * `Number.isFinite` keeps it, and covers `Infinity` from a pasted `1e999` at the same time.
 *
 * **A negative amount is dropped too**, and that is a correctness rule rather than tidiness: the
 * spend is one spread rather than a clamped `adjustResourceValue` since this ticket, so a `-50`
 * would *raise* the pool — past its maximum, with nothing downstream to cap it. `spellCostShapeErrors`
 * refuses one on the way in; this refuses one on the way out, so the panel cannot write a document
 * its own importer would reject (SPL-04 review).
 *
 * @param rows - What the form holds, blanks and cleared number boxes included
 * @returns The rows worth keeping, or `undefined` when none are — which `mergeClearingAbsent` deletes
 */
function sparseSpellCosts(rows: SpellCost[]): SpellCost[] | undefined {
  const kept = rows.filter(
    (row) => row.resourceStatId !== UNSTATED && Number.isFinite(row.amount) && row.amount >= 0
  );

  return kept.length === 0 ? undefined : kept;
}

/**
 * One card's worth of the compendium — the entry, and what this ruleset prices it at
 *
 * The label is resolved here rather than in `SpellCard` for `SpellbookRowEntry.cost`'s reason: the
 * pool's *name* is the ruleset's, a card draws a card, and a card reaching for the engine would be a
 * second place deciding what a spell is priced at.
 *
 * **Module-local**, like `useSpellbook`'s own row shape: the panel destructures it and infers the
 * type, so exporting it would be supported API nothing consumes — `fallow`'s finding on the first
 * draft of this ticket, and `CharacterPatch`'s rule.
 */
interface PricedSpell {
  spell: Spell;
  /** `90 Mana`, `90 Mana · 2 Stamina`, or `unpriced` */
  cost: string;
}

export function useSpellManager() {
  const config = useConfigStore((state) => state.config);
  const addSpell = useConfigStore((state) => state.addSpell);
  const updateSpell = useConfigStore((state) => state.updateSpell);
  const deleteSpell = useConfigStore((state) => state.deleteSpell);

  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  const spellForm = useForm<SpellFormData>({ defaultValues: EMPTY_SPELL_FORM });
  const dialog = useEntityDialog(spellForm);

  const search = useSearch();
  const [page, setPage] = useState(0);

  const spells = config?.spells ?? [];
  const matching = spells.filter((spell) => search.matches(spell.name));

  /**
   * The search as the shell should drive it: typing narrows the list, so the page it was on stops
   * meaning anything and the reader is put back at the first one.
   *
   * The one thing this panel needs that the shared state cannot know, wrapped at the one place
   * that knows it. Clamping alone would land a narrowing term on the *last* page of the new
   * result, which is a correct page and the wrong one to be looking at.
   */
  const pagedSearch = {
    term: search.term,
    setTerm: (next: string) => {
      search.setTerm(next);
      setPage(0);
    },
  };

  // Clamped rather than merely stored: deleting the last spell on the last page would otherwise
  // leave the list on a page that no longer exists, showing nothing and offering no way back
  const pagesNeeded = Math.ceil(matching.length / SPELLS_PER_PAGE);
  const pageCount = Math.max(1, pagesNeeded);
  const currentPage = Math.min(page, pageCount - 1);
  const firstIndex = currentPage * SPELLS_PER_PAGE;
  const onThisPage = matching.slice(firstIndex, firstIndex + SPELLS_PER_PAGE);

  // Derived every render, so retitling the Mana pool relabels every card on the next one. Only the
  // page's worth is resolved — the compendium is four hundred rows and 25 of them are on screen.
  const pagedSpells: PricedSpell[] = onThisPage.map((spell) => {
    const priced = config === null ? [] : resolveSpellCosts(spell, config);

    return { spell, cost: spellCostLabel(priced) };
  });

  /**
   * The pools a cost row may name — the ruleset's **resource** stats, spelled the one way
   *
   * Narrowed to `isResource` rather than offered in full because only a pool has a current value to
   * take a cast out of: `spendSpellCost` refuses a cost pointing anywhere else, and a picker that
   * offered the refusal would be a form writing rulesets its own cast rule turns away. The
   * material-tier and inlay-tier dialogs narrow their own lists the same way, for the same reason.
   */
  const resourceStats = (config?.stats ?? []).filter((stat) => stat.isResource);
  const poolOptions: RowOption[] = statRowOptions(resourceStats);

  const handleAddSpell = () => {
    dialog.openForAdd(EMPTY_SPELL_FORM);
  };

  const handleEditSpell = (id: string) => {
    const spell = spells.find((candidate) => candidate.id === id);
    if (!spell) return;

    dialog.openForEdit(id, {
      name: spell.name,
      description: spell.description ?? UNSTATED,
      // Copied rather than handed over: `useFieldArray` mutates its rows, and the stored array is
      // the store's own
      costs: [...(spell.costs ?? [])],
      rangeTime: spell.rangeTime,
      effectTemplate: spell.effectTemplate,
    });
  };

  const handleDeleteSpell = (id: string) => {
    const spell = spells.find((candidate) => candidate.id === id);
    attemptDelete(`Spell ${spell?.name ?? id}`, (options) => deleteSpell(id, options));
  };

  const handleSaveSpell = spellForm.handleSubmit((data) => {
    const described = data.description.trim();
    const spell: Spell = {
      id: dialog.editingId ?? crypto.randomUUID(),
      name: data.name,
      // Explicitly `undefined` rather than omitted: that is what tells `updateSpell` to *delete* the
      // key, so clearing either optional field leaves no `""`, `[]` or `NaN` behind
      description: described === UNSTATED ? undefined : described,
      costs: sparseSpellCosts(data.costs),
      // Neither of these is trimmed or defaulted. The sheet's spellings are the ruleset's, an empty
      // range is what its six blank cells say, and an empty effect is what its one `#VERW!` row
      // says — normalising either here would be the importer's job, and it is nobody's (v4 D1)
      rangeTime: data.rangeTime,
      effectTemplate: data.effectTemplate,
    };

    if (dialog.editingId) {
      updateSpell(dialog.editingId, spell);
    } else {
      addSpell(spell);
    }

    dialog.close();
  });

  return {
    config,
    /** Every spell the ruleset holds, however the list is narrowed */
    spells,
    /** The spells matching the search, across every page */
    matchingCount: matching.length,
    /** The page's worth, each with its price resolved — what the panel draws */
    pagedSpells,
    /** The pools a cost row may name, for the dialog's picker */
    poolOptions,
    /** The term, for the count line and the highlight in each card */
    searchTerm: search.term,
    /** What the shell's box is wired to — the setter that also returns to the first page */
    search: pagedSearch,
    /** 0-based, clamped to a page that exists */
    currentPage,
    pageCount,
    /** 1-based positions of the drawn spells within the match, for the *showing x–y of z* line */
    firstShown: matching.length === 0 ? 0 : firstIndex + 1,
    lastShown: firstIndex + pagedSpells.length,
    goToPreviousPage: () => setPage(currentPage - 1),
    goToNextPage: () => setPage(currentPage + 1),
    isSpellDialogOpen: dialog.isOpen,
    closeSpellDialog: dialog.close,
    editingSpellId: dialog.editingId,
    spellForm,
    handleAddSpell,
    handleEditSpell,
    handleDeleteSpell,
    handleSaveSpell,
    blocked,
    dismissBlocked,
  };
}
