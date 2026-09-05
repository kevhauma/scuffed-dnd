/**
 * Search Hook Tests
 *
 * The two things fourteen configuration sections depend on: an untouched box narrows nothing, and
 * `matches` reads *every* field it is handed rather than only the first — which is what lets a
 * panel search a name and a category with one call.
 *
 * No `Validates:` line, for the reason its subject carries: no v1.0 requirement covers searching.
 */

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSearch } from './useSearch';

describe('useSearch', () => {
  it('should start blank and inactive', () => {
    const { result } = renderHook(() => useSearch());

    expect(result.current.term).toBe('');
    expect(result.current.isActive).toBe(false);
  });

  it('should match everything while the box is untouched', () => {
    const { result } = renderHook(() => useSearch());

    const matched = result.current.matches('Battleaxe');
    expect(matched).toBe(true);
  });

  it('should keep the term verbatim so the highlighter marks what was typed', () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('  Battle ');
    });

    expect(result.current.term).toBe('  Battle ');
  });

  it('should stay inactive for whitespace, which is not a search', () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('   ');
    });

    expect(result.current.isActive).toBe(false);
    const matched = result.current.matches('Battleaxe');
    expect(matched).toBe(true);
  });

  it('should narrow on a case-insensitive substring once there is a term', () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('AXE');
    });

    expect(result.current.isActive).toBe(true);
    const hit = result.current.matches('Battleaxe');
    expect(hit).toBe(true);

    const miss = result.current.matches('Longsword');
    expect(miss).toBe(false);
  });

  it('should match on any field it is given, not only the first', () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('weapon');
    });

    // The Items page's case: a template whose *category* is what the User typed
    const byCategory = result.current.matches('Battleaxe', 'weapons');
    expect(byCategory).toBe(true);
  });

  it('should skip an absent field rather than making the caller guard it', () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('axe');
    });

    const found = result.current.matches(undefined, 'Battleaxe');
    expect(found).toBe(true);

    const notFound = result.current.matches('Longsword', undefined);
    expect(notFound).toBe(false);
  });

  it('should ignore whitespace a User leaves around the term when matching', () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('  axe  ');
    });

    const matched = result.current.matches('Battleaxe');
    expect(matched).toBe(true);
  });

  it("should find the ruleset's own spelling as typed", () => {
    const { result } = renderHook(() => useSearch());

    act(() => {
      result.current.setTerm('humaniod');
    });

    const asSpelled = result.current.matches('Humaniod');
    expect(asSpelled).toBe(true);
  });
});
