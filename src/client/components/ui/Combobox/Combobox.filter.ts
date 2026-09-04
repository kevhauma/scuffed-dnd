/**
 * Combobox Filtering
 *
 * What "matches" means for a searchable dropdown, kept out of the component so it can be tested as
 * arithmetic rather than through a render.
 *
 * **Plain substring matching, deliberately.** No fuzzy scoring, no token reordering, no spelling
 * correction — because the corpus being searched is *the ruleset's own words*, and the workbook
 * genuinely spells `humaniod` and `guargantian`. Every cleverness that would "help" here is a
 * cleverness that can decide a User's own vocabulary is a typo and hide the row they are looking
 * for. A filter that only ever narrows on what is literally there cannot do that.
 *
 * **Folding is case and accents, and stops there.** `NFD` splits an accented letter into its base
 * and its mark, the mark is dropped, and the result is lowercased — so `olv` finds `Ölvir` and
 * `OLV` finds it too. `toLowerCase` rather than `toLocaleLowerCase`: the corpus and the typing are
 * both ruleset text rather than prose in the reader's language, and a locale-sensitive fold makes
 * matching depend on the browser's language setting, which is a bug nobody can reproduce.
 *
 * No `Validates:` line: v1.0's requirements say nothing about searching a list, and Requirement 21
 * is about what the component *library* holds and how it is styled. A substring matcher implements
 * neither, and citing one because it is nearby is how `spec-navigator` ends up quoting a fiction.
 */

/** One entry a `Combobox` may offer — the stored value, and how a User reads it */
export interface ComboboxOption {
  value: string;
  label: string;
}

/**
 * A label reduced to what matching cares about
 *
 * @param text - Any label or filter term
 * @returns The same text without diacritics and in lower case
 */
export function foldForSearch(text: string): string {
  const decomposed = text.normalize('NFD');
  const stripped = decomposed.replace(/\p{Diacritic}/gu, '');
  return stripped.toLowerCase();
}

/**
 * The options a filter term leaves standing, in the order they were given
 *
 * An empty or whitespace-only term matches everything, which is what makes an unfiltered combobox
 * behave exactly like the `Select` it replaced.
 *
 * @param options - Everything on offer
 * @param term - What the User has typed into the filter box
 * @returns The matching options, in the caller's order
 */
export function filterOptions(options: ComboboxOption[], term: string): ComboboxOption[] {
  const wanted = foldForSearch(term).trim();
  if (wanted === '') return options;

  return options.filter((option) => {
    const folded = foldForSearch(option.label);
    return folded.includes(wanted);
  });
}
