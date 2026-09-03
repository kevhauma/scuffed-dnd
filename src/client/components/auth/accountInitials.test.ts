/**
 * Account Initials Tests (TICKET-NAV-04)
 *
 * The cases the ticket names, and **every one of them is a mutant-killer rather than a decoration**:
 * each fails against the naive `email.slice(0, 2).toUpperCase()` this function exists to avoid.
 *
 * - one-letter local part → `AE`, where slicing draws `A@`
 * - a dot early in a long address → `AB`, where slicing draws `A.` (the *length* alone would not
 *   distinguish the two, which is why the long address carries a separator rather than 200 letters)
 * - a surrogate pair → two glyphs, where slicing takes two UTF-16 units and lands on one
 * - `ß` → `SS`, which is uppercasing before the split rather than after it
 *
 * No `Validates:` line — see the module's own header for why 30.8 belongs to `AccountBadge`.
 */

import { describe, expect, it } from 'vitest';
import { accountInitials } from './accountInitials';

describe('accountInitials', () => {
  it('should take the first two letters of an ordinary address', () => {
    const initials = accountInitials('ada@example.com');

    expect(initials).toBe('AD');
  });

  it('should reach into the domain when the local part is one character', () => {
    // `A@` is the answer slicing gives, and an `@` in a circle reads as a rendering fault rather
    // than as an initial
    const initials = accountInitials('a@example.com');

    expect(initials).toBe('AE');
  });

  it('should skip the punctuation an address is full of', () => {
    const initials = accountInitials('a.hopper@example.com');

    expect(initials).toBe('AH');
  });

  it('should keep a leading digit, since an address may start with one', () => {
    const initials = accountInitials('1up@example.com');

    expect(initials).toBe('1U');
  });

  it('should uppercase a non-Latin address in its own script', () => {
    // Cyrillic uppercases within Cyrillic — the circle is not a place to transliterate somebody
    const initials = accountInitials('ада@example.com');

    expect(initials).toBe('АД');
  });

  it('should treat a character outside the BMP as one glyph', () => {
    // `slice(0, 2)` takes two UTF-16 units, which is the whole surrogate pair and *only* it — one
    // glyph where the circle wants two
    const initials = accountInitials('𝒜da@example.com');

    expect(initials).toBe('𝒜D');
  });

  it('should draw two glyphs from an address far longer than the beam', () => {
    const tail = 'b'.repeat(200);
    const long = `a.${tail}@example.com`;

    const initials = accountInitials(long);

    expect(initials).toBe('AB');
  });

  it('should hold two glyphs even when uppercasing one letter yields two', () => {
    // `'ß'.toUpperCase()` is `SS`. Uppercasing *after* a two-glyph slice would hand back three
    // characters; uppercasing first makes the slice the last word.
    const initials = accountInitials('ßa@example.com');

    expect(initials).toBe('SS');
  });

  it('should give back what it has when the address holds fewer than two alphanumerics', () => {
    // Not a real address, and the point is that the helper is total: a circle with one letter in it
    // beats a thrown error on the beam
    const initials = accountInitials('a@_.-');

    expect(initials).toBe('A');
  });
});
