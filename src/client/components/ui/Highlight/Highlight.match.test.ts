/**
 * Search Matching Tests
 *
 * The corpus being searched is the ruleset's own words, so the cases that matter most are the ones
 * proving the matcher does **not** get clever: `humaniod` is findable as spelled, and no
 * normalisation step is allowed to decide it meant `humanoid`. The `foldForSearch` cases came from
 * `Combobox.filter.test.ts` with the function itself (TICKET-POL-05).
 *
 * The offset cases are the half that is new, and the half that can be silently wrong: folding
 * changes a string's length, so a range computed in folded space and applied to what the User is
 * reading marks the wrong letters. The property below is the guard — whatever the input, every
 * range slices back to something that folds to the term.
 *
 * No `Validates:` line, for the reason its subject carries: no v1.0 requirement covers searching.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { foldForSearch, matchesTerm, matchRanges } from './Highlight.match';

describe('foldForSearch', () => {
  it('should lower the case', () => {
    const folded = foldForSearch('Battleaxe');
    expect(folded).toBe('battleaxe');
  });

  it('should strip diacritics without dropping the letters under them', () => {
    const folded = foldForSearch('Crème Brûlée');
    expect(folded).toBe('creme brulee');
  });

  it('should leave punctuation and spacing alone, so a label matches as it is written', () => {
    const folded = foldForSearch('Iron Ore 10 — Battleaxe');
    expect(folded).toBe('iron ore 10 — battleaxe');
  });
});

describe('matchesTerm', () => {
  it('should match everything when the term is empty', () => {
    const matched = matchesTerm('Battleaxe', '');
    expect(matched).toBe(true);
  });

  it('should match everything when the term is only whitespace', () => {
    const matched = matchesTerm('Battleaxe', '   ');
    expect(matched).toBe(true);
  });

  it('should match a substring without regard to case', () => {
    const matched = matchesTerm('Longsword', 'SWORD');
    expect(matched).toBe(true);
  });

  it('should match an accented field from unaccented typing', () => {
    const matched = matchesTerm('Ölvir the Elder', 'olvir');
    expect(matched).toBe(true);
  });

  it("should find the workbook's own misspellings exactly as they are typed", () => {
    // The whole reason this is substring matching rather than anything cleverer: the source sheet
    // spells `humaniod` and `guargantian`, and a matcher that "corrected" either would hide the row
    // the User is looking at.
    const asSpelled = matchesTerm('Humaniod', 'humaniod');
    expect(asSpelled).toBe(true);

    const corrected = matchesTerm('Humaniod', 'humanoid');
    expect(corrected).toBe(false);
  });

  it('should ignore the whitespace a User leaves around a term', () => {
    const matched = matchesTerm('Battleaxe', '  battle  ');
    expect(matched).toBe(true);
  });
});

describe('matchRanges', () => {
  it('should mark nothing for an empty term', () => {
    const ranges = matchRanges('Battleaxe', '');
    expect(ranges).toEqual([]);
  });

  it('should mark nothing for a whitespace-only term', () => {
    // An untouched search box marks nothing rather than marking everything
    const ranges = matchRanges('Battleaxe', '   ');
    expect(ranges).toEqual([]);
  });

  it('should mark nothing when the term is not there', () => {
    const ranges = matchRanges('Battleaxe', 'sword');
    expect(ranges).toEqual([]);
  });

  it('should give offsets into the text as written, not as folded', () => {
    const ranges = matchRanges('Battleaxe', 'BATTLE');
    const expected = [{ start: 0, end: 6 }];
    expect(ranges).toEqual(expected);
  });

  it('should mark every occurrence, in reading order', () => {
    const ranges = matchRanges('axe of axes', 'axe');
    const expected = [
      { start: 0, end: 3 },
      { start: 7, end: 10 },
    ];
    expect(ranges).toEqual(expected);
  });

  it('should not overlap two matches that share letters', () => {
    const ranges = matchRanges('aaaa', 'aa');
    const expected = [
      { start: 0, end: 2 },
      { start: 2, end: 4 },
    ];
    expect(ranges).toEqual(expected);
  });

  it('should keep a precomposed accent inside the span it belongs to', () => {
    // `Crème` is five code points here, so folding does not change the length and the naive
    // offset would happen to be right — which is exactly why the decomposed case below exists
    const ranges = matchRanges('Crème Brûlée', 'creme');
    const expected = [{ start: 0, end: 5 }];
    expect(ranges).toEqual(expected);

    const marked = 'Crème Brûlée'.slice(0, 5);
    expect(marked).toBe('Crème');
  });

  it('should map back through a decomposed accent, where folding really does shorten the text', () => {
    // `e` + U+0301 — two code points that fold to one, so a range taken from folded space would
    // stop a letter short and mark `Crèm` instead of `Crème`
    const decomposed = 'Créme Toffee';
    const ranges = matchRanges(decomposed, 'creme');

    expect(ranges).toHaveLength(1);
    const marked = decomposed.slice(ranges[0].start, ranges[0].end);
    expect(marked).toBe('Créme');
  });

  it('should mark an accented field from unaccented typing', () => {
    const ranges = matchRanges('Ölvir the Elder', 'olvir');
    const expected = [{ start: 0, end: 5 }];
    expect(ranges).toEqual(expected);
  });

  /**
   * Latin letters, accents and the punctuation the ruleset's own words are made of
   *
   * **The combining acute is the load-bearing member and it is here deliberately.** Every other
   * token folds one UTF-16 unit to one — `é` is the precomposed U+00E9 — so an alphabet without a
   * combining mark keeps folded offsets equal to source offsets, and the very bug the source-index
   * map exists to prevent becomes unreachable from the generator. Measured rather than assumed at
   * the POL-05 review: a `matchRanges` that returns folded coordinates and keeps no map survives
   * 200,000 samples of the alphabet without this token, and fails within one run with it.
   */
  const LETTERS = fc.constantFrom(
    'a',
    'B',
    'x',
    'é',
    'Ö',
    'ü',
    'n',
    ' ',
    '1',
    '-',
    String.fromCodePoint(0x301)
  );
  const anyText = fc.array(LETTERS, { maxLength: 24 }).map((letters) => letters.join(''));

  it('should always mark spans that fold to the term', () => {
    fc.assert(
      fc.property(anyText, anyText, (text, term) => {
        const folded = foldForSearch(term);
        const trimmed = folded.trim();
        fc.pre(trimmed !== '');

        const ranges = matchRanges(text, term);
        for (const range of ranges) {
          const marked = text.slice(range.start, range.end);
          const markedFolded = foldForSearch(marked);
          expect(markedFolded).toBe(trimmed);
        }
      })
    );

    // The generator above can legitimately produce no matches at all; this pins that the assertion
    // inside it is reachable rather than vacuous
    const sanity = matchRanges('a', 'a');
    const oneWholeLetter = [{ start: 0, end: 1 }];
    expect(sanity).toEqual(oneWholeLetter);
  });

  it('should always find a term taken out of the text itself', () => {
    fc.assert(
      fc.property(anyText, fc.nat(), fc.nat(), (text, from, span) => {
        fc.pre(text.length > 0);

        const start = from % text.length;
        const end = start + 1 + (span % (text.length - start));
        const term = text.slice(start, end);
        const folded = foldForSearch(term);
        fc.pre(folded.trim() !== '');
        // A term whose own edges are whitespace is trimmed before matching, so the slice that
        // produced it is not the span that will be looked for
        fc.pre(folded === folded.trim());

        const ranges = matchRanges(text, term);
        expect(ranges.length).toBeGreaterThan(0);
      })
    );
  });

  it('should return ranges in ascending, non-overlapping order', () => {
    fc.assert(
      fc.property(anyText, anyText, (text, term) => {
        const ranges = matchRanges(text, term);

        let previousEnd = 0;
        for (const range of ranges) {
          expect(range.start).toBeGreaterThanOrEqual(previousEnd);
          expect(range.end).toBeGreaterThan(range.start);
          previousEnd = range.end;
        }
        expect(previousEnd).toBeLessThanOrEqual(text.length);
      })
    );
  });
});
