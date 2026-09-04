/**
 * Combobox Filtering Tests
 *
 * The corpus being searched is the ruleset's own words, so the cases that matter most are the ones
 * proving the filter does **not** get clever: `humaniod` is findable as spelled, and no
 * normalisation step is allowed to decide it meant `humanoid`.
 *
 * No `Validates:` line, for the reason its subject carries: no v1.0 requirement covers searching.
 */

import { describe, expect, it } from 'vitest';
import { type ComboboxOption, filterOptions, foldForSearch } from './Combobox.filter';

const CATALOGUE: ComboboxOption[] = [
  { value: 'axe', label: 'Battleaxe' },
  { value: 'sword', label: 'Longsword' },
  { value: 'humaniod', label: 'Humaniod' },
  { value: 'guargantian', label: 'Guargantian' },
  { value: 'olvir', label: 'Ölvir the Elder' },
  { value: 'creme', label: 'Crème Brûlée Potion' },
];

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

describe('filterOptions', () => {
  it('should return every option when the filter is empty', () => {
    const survivors = filterOptions(CATALOGUE, '');
    expect(survivors).toEqual(CATALOGUE);
  });

  it('should return every option when the filter is only whitespace', () => {
    const survivors = filterOptions(CATALOGUE, '   ');
    expect(survivors).toEqual(CATALOGUE);
  });

  it('should narrow to a single match', () => {
    const survivors = filterOptions(CATALOGUE, 'battle');
    const labels = survivors.map((option) => option.label);
    expect(labels).toEqual(['Battleaxe']);
  });

  it('should match without regard to case', () => {
    const survivors = filterOptions(CATALOGUE, 'LONGSWORD');
    const labels = survivors.map((option) => option.label);
    expect(labels).toEqual(['Longsword']);
  });

  it('should match an accented label from unaccented typing', () => {
    const survivors = filterOptions(CATALOGUE, 'olvir');
    const labels = survivors.map((option) => option.label);
    expect(labels).toEqual(['Ölvir the Elder']);
  });

  it('should match an accented label from accented typing too', () => {
    const survivors = filterOptions(CATALOGUE, 'Brûlée');
    const labels = survivors.map((option) => option.label);
    expect(labels).toEqual(['Crème Brûlée Potion']);
  });

  it("should find the workbook's own misspellings exactly as they are typed", () => {
    // The whole reason this is substring matching rather than anything cleverer: the source sheet
    // spells `humaniod` and `guargantian`, and a filter that "corrected" either would hide the row
    // the User is looking at.
    const humanoids = filterOptions(CATALOGUE, 'humaniod');
    const humanoidLabels = humanoids.map((option) => option.label);
    expect(humanoidLabels).toEqual(['Humaniod']);

    const giants = filterOptions(CATALOGUE, 'guargantian');
    const giantLabels = giants.map((option) => option.label);
    expect(giantLabels).toEqual(['Guargantian']);
  });

  it('should not fuzzy-match a correctly spelled term onto a misspelled label', () => {
    const survivors = filterOptions(CATALOGUE, 'humanoid');
    expect(survivors).toEqual([]);
  });

  it('should return nothing when no label contains the term', () => {
    const survivors = filterOptions(CATALOGUE, 'zzzz');
    expect(survivors).toEqual([]);
  });

  it('should keep the caller order rather than ranking matches', () => {
    const survivors = filterOptions(CATALOGUE, 'a');
    const labels = survivors.map((option) => option.label);
    const expected = ['Battleaxe', 'Humaniod', 'Guargantian'];
    expect(labels).toEqual(expected);
  });

  it('should match on the label rather than on the stored value', () => {
    const opaque: ComboboxOption[] = [{ value: 'skill-7f3a', label: 'Lock picking' }];

    const byLabel = filterOptions(opaque, 'lock');
    expect(byLabel).toEqual(opaque);

    const byValue = filterOptions(opaque, '7f3a');
    expect(byValue).toEqual([]);
  });
});
