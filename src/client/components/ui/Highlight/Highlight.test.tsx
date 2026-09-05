/**
 * Highlight Component Tests
 *
 * Two contracts are asserted here rather than the rendering in general, because both are things a
 * caller depends on and neither is obvious from reading the component.
 *
 * The first is that an **unfiltered** render produces no elements at all — that is what lets
 * fourteen configuration cards and TICKET-CHAR-05's sheet rows adopt this without their existing
 * tests changing, and it would be quietly lost by a refactor that always wrapped the text.
 *
 * The second is the **mechanism**: the marks are React elements built from ranges, so the ruleset's
 * own words are escaped the way every other string in the app is. The case below proves that by
 * feeding it a name that looks like markup and reading the text back out.
 *
 * No `Validates:` line — Requirement 21 is about the library's shape, and these are behavioural.
 */

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Highlight } from './Highlight';

describe('Highlight', () => {
  it('should render the bare text, with no elements, when there is no term', () => {
    const { container } = render(<Highlight text="Battleaxe" term="" />);

    expect(container.textContent).toBe('Battleaxe');
    const elements = container.querySelectorAll('*');
    expect(elements).toHaveLength(0);
  });

  it('should render the bare text, with no elements, when the term matches nothing', () => {
    const { container } = render(<Highlight text="Battleaxe" term="sword" />);

    expect(container.textContent).toBe('Battleaxe');
    const elements = container.querySelectorAll('*');
    expect(elements).toHaveLength(0);
  });

  it('should mark the matched substring and leave the rest as text', () => {
    const { container } = render(<Highlight text="Battleaxe" term="battle" />);

    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0].textContent).toBe('Battle');
    expect(container.textContent).toBe('Battleaxe');
  });

  it('should mark every occurrence', () => {
    const { container } = render(<Highlight text="axe of axes" term="axe" />);

    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    expect(container.textContent).toBe('axe of axes');
  });

  it('should mark an accented name typed without its accents', () => {
    const { container } = render(<Highlight text="Ölvir the Elder" term="olvir" />);

    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    expect(marks[0].textContent).toBe('Ölvir');
  });

  it('should still read as its whole text once part of it is marked', () => {
    // The contract note every adopting card and TICKET-CHAR-05 need, pinned as a test because it
    // is counter-intuitive: Testing Library's default matcher reads an element's *own* text nodes,
    // not its `textContent`, so `getByText('Battleaxe')` stops finding a row the moment a mark
    // splits its name. The row is fine — the query has to ask for the concatenation.
    render(
      <p>
        <Highlight text="Battleaxe" term="tle" />
      </p>
    );

    expect(screen.queryByText('Battleaxe')).toBeNull();

    // A `textContent` matcher also matches every ancestor, so a caller takes the innermost
    const named = screen.getAllByText((_text, element) => element?.textContent === 'Battleaxe');
    const innermost = named[named.length - 1];
    expect(innermost.tagName).toBe('P');
  });

  it('should escape a name that looks like markup rather than building it as one', () => {
    // The failure this component exists to not have: a ruleset may name a thing anything at all,
    // and the marks are elements around slices rather than a string handed to the DOM
    const hostile = '<img src=x> Potion';
    const { container } = render(<Highlight text={hostile} term="potion" />);

    expect(container.textContent).toBe(hostile);
    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(0);
  });
});
