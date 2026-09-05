/**
 * Search Matching
 *
 * What "matches" means everywhere in this app, and *where* in the text it matched. Kept out of the
 * component so it can be tested as arithmetic rather than through a render — the split
 * `Combobox.filter.ts` already uses, which is the module this one was carved out of.
 *
 * **{@link foldForSearch} lives here rather than beside the combobox** (TICKET-POL-05). It was
 * written for `Combobox`'s dropdown filter at TICKET-UI-03; a page search over a configuration
 * section and a filter inside a dropdown must agree about whether `olv` finds `Ölvir`, and the only
 * way to guarantee that is one function. `Combobox.filter.ts` now imports it from here.
 *
 * **Folding is case and accents, and stops there.** `NFD` splits an accented letter into its base
 * and its mark, the mark is dropped, and the result is lowercased — so `olv` finds `Ölvir` and
 * `OLV` finds it too. `toLowerCase` rather than `toLocaleLowerCase`: the corpus and the typing are
 * both ruleset text rather than prose in the reader's language, and a locale-sensitive fold makes
 * matching depend on the browser's language setting, which is a bug nobody can reproduce.
 *
 * **Plain substring matching, deliberately.** No fuzzy scoring, no token reordering, no spelling
 * correction — because the corpus being searched is *the ruleset's own words*, and the workbook
 * genuinely spells `humaniod` and `guargantian`. Every cleverness that would "help" here is a
 * cleverness that can decide a User's own vocabulary is a typo and hide the row they are looking
 * for.
 *
 * No `Validates:` line: v1.0's requirements say nothing about searching a list, and Requirement 21
 * is about what the component *library* holds and how it is styled. A substring matcher implements
 * neither, and citing one because it is nearby is how `spec-navigator` ends up quoting a fiction.
 */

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
 * Whether a field contains the term, folded
 *
 * An empty or whitespace-only term matches everything, so an untouched search box narrows nothing.
 *
 * @param text - The field being searched
 * @param term - What the User has typed
 * @returns True when the folded field contains the folded term
 */
export function matchesTerm(text: string, term: string): boolean {
  const folded = foldForSearch(term);
  const wanted = folded.trim();
  if (wanted === '') return true;

  const haystack = foldForSearch(text);
  return haystack.includes(wanted);
}

/** Where one match sits in the **original** text, as offsets a `slice` accepts */
export interface MatchRange {
  start: number;
  end: number;
}

/** A folded string alongside, per folded UTF-16 unit, the offset it came from in the original */
interface FoldedText {
  folded: string;
  sourceStarts: number[];
}

/**
 * The folded text plus the map back to where each piece of it came from
 *
 * **This is the whole reason highlighting is harder than filtering.** Folding changes length: `é`
 * is one code point that `NFD` splits into two and the strip reduces to one, so offset *n* in the
 * folded string is not offset *n* in what the User is reading. Marking the wrong span is worse than
 * marking nothing, so the fold is done one code point at a time and each folded unit records the
 * source offset it came from.
 *
 * Folding per code point can disagree with folding the whole string for exactly one family of
 * characters — Greek `Σ`, whose lower case depends on whether it ends a word. The consequence is
 * bounded and worth stating: such a row is still **found** (the predicate folds whole strings, the
 * way the combobox filter does) and merely comes back without a mark on it. A missing highlight is a
 * cosmetic loss; a hidden row would not be.
 *
 * @param text - The original text
 * @returns The folded text and, per folded UTF-16 unit, its source offset
 */
function foldWithMap(text: string): FoldedText {
  const pieces: string[] = [];
  const sourceStarts: number[] = [];
  let offset = 0;

  for (const codePoint of text) {
    const piece = foldForSearch(codePoint);
    for (let unit = 0; unit < piece.length; unit += 1) {
      sourceStarts.push(offset);
    }
    pieces.push(piece);
    offset += codePoint.length;
  }

  const folded = pieces.join('');
  return { folded, sourceStarts };
}

/**
 * Every place the term occurs in the text, as offsets into the text as written
 *
 * Non-overlapping and in reading order, which is what lets a caller walk them once and slice the
 * gaps between. An empty or whitespace-only term matches nowhere — an untouched search box marks
 * nothing rather than marking everything.
 *
 * A range **ends** at the source offset of the next folded unit rather than at the end of the last
 * matched one, so a combining mark that folded away stays inside the span it belongs to instead of
 * being orphaned outside the mark.
 *
 * @param text - The text being searched, as the User reads it
 * @param term - What the User has typed
 * @returns The matched spans, in order, as `slice`-ready offsets into `text`
 */
export function matchRanges(text: string, term: string): MatchRange[] {
  const foldedTerm = foldForSearch(term);
  const wanted = foldedTerm.trim();
  if (wanted === '') return [];

  const { folded, sourceStarts } = foldWithMap(text);
  const ranges: MatchRange[] = [];

  let from = 0;
  let at = folded.indexOf(wanted, from);
  while (at !== -1) {
    const after = at + wanted.length;
    const start = sourceStarts[at];
    const end = after < sourceStarts.length ? sourceStarts[after] : text.length;
    ranges.push({ start, end });

    from = after;
    at = folded.indexOf(wanted, from);
  }

  return ranges;
}
