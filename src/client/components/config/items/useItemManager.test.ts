/**
 * Item Manager Hook Tests
 *
 * The Items page is the one configuration section with **two** narrowings — a category picker and,
 * since TICKET-POL-05, a search box — so "the list is empty" has four causes and only one of them
 * is *this ruleset has no items*. These cover which sentence each cause produces, because getting
 * it wrong tells a User their catalog is gone when they have typed three letters.
 *
 * No `Validates:` line: no v1.0 requirement covers searching, and the requirements this hook does
 * implement are cited on the hook itself.
 */

import { describe, expect, it } from 'vitest';
import { EVERY_CATEGORY, itemsEmptyMessage } from './useItemManager';

describe('itemsEmptyMessage', () => {
  it('should say the catalog is empty when neither narrowing is on', () => {
    const message = itemsEmptyMessage(EVERY_CATEGORY, '');
    expect(message).toBe("No items configured yet. Click 'Add Item' to create your first item.");
  });

  it('should blame the category when only the picker is narrowing', () => {
    const message = itemsEmptyMessage('weapons', '');
    expect(message).toBe('No items in category "weapons".');
  });

  it('should blame the search when only the box is narrowing', () => {
    const message = itemsEmptyMessage(EVERY_CATEGORY, 'battleaxe');
    expect(message).toBe('No items match "battleaxe".');
  });

  it('should name both when both are narrowing', () => {
    const message = itemsEmptyMessage('weapons', 'battleaxe');
    expect(message).toBe('No items in category "weapons" match "battleaxe".');
  });

  it('should treat a whitespace-only term as no search at all', () => {
    // Matching ignores surrounding whitespace, so a message that quoted it would blame a search
    // that is not narrowing anything
    const message = itemsEmptyMessage(EVERY_CATEGORY, '   ');
    expect(message).toBe("No items configured yet. Click 'Add Item' to create your first item.");
  });

  it('should quote the term as the User meant it, not as they typed it', () => {
    const message = itemsEmptyMessage(EVERY_CATEGORY, '  axe  ');
    expect(message).toBe('No items match "axe".');
  });
});
