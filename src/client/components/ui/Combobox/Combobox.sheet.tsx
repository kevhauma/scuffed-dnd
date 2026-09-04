/**
 * A Combobox's Open Sheet
 *
 * The filter box and whatever the filter left standing — everything that exists only while the
 * picker is open, and nothing that exists when it is closed.
 *
 * **Why it is a separate module** (TICKET-UI-03, review). `Combobox.tsx` was the only file under
 * `ui/` holding more than one component, at roughly three times `Menu.tsx`'s size. The seam is the
 * same one the filter and placement modules already took: this half holds **no state at all** — it
 * is handed a `ComboboxSheetState` and draws it — while the control half owns the state and the
 * handlers. Splitting on that line is why the sheet needs one object rather than fourteen props.
 *
 * A **part**, not a second component: `Combobox.sheet.tsx` is to `Combobox.tsx` what
 * `Glyph.catalogue.ts` is to `Glyph.tsx`. It is deliberately absent from `ui/index.ts`, because the
 * library's public surface is the picker, not its innards.
 *
 * **Validates: Requirements 21.2, 22.1, 22.2, 22.4, 22.6** — not 21.6, which is about a base
 * component accepting `className` so a caller can position it. This one takes no `className` and is
 * positioned by the component it belongs to.
 */

import type React from 'react';
import type { ComboboxOption } from './Combobox.filter';
import {
  emptyStyles,
  filterStyles,
  listStyles,
  optionStyles,
  popoverAboveStyles,
  popoverBelowStyles,
  popoverStyles,
} from './Combobox.style';

/** What the sheet says when the filter has left nothing standing */
const NOTHING_MATCHED = 'No matches';

interface ComboboxOptionsProps {
  /** What survived the filter, in the order to draw them */
  visible: ComboboxOption[];
  /** The chosen option's value */
  value: string;
  /** Which of {@link visible} the arrows are standing on */
  activeIndex: number;
  /** The DOM id of the option at an index, so `aria-activedescendant` can point at it */
  optionId: (index: number) => string;
  onChoose: (option: ComboboxOption) => void;
}

/**
 * The options themselves
 *
 * A `div` and `button`s rather than the `ul`/`li` the APG example draws, which is `Menu`'s existing
 * shape one role over. ARIA is indifferent — a role overrides an element's own — and it is the
 * spelling this codebase's lint rules already accept: a `<li role="option">` is a non-interactive
 * element given an interactive role, and an unfocusable one carrying a click, which are findings
 * arguing about markup rather than about behaviour.
 */
function ComboboxOptions({
  visible,
  value,
  activeIndex,
  optionId,
  onChoose,
}: ComboboxOptionsProps) {
  return (
    <>
      {visible.map((option, index) => (
        <button
          // Keyed on `value`, never on `label`: a ruleset may legitimately hold two skills spelled
          // the same (TICKET-SKL-02's first-one-wins rule)
          key={option.value}
          id={optionId(index)}
          type="button"
          role="option"
          // Never a tab stop: the sheet is reached and walked from the filter box, and
          // `aria-activedescendant` there is what says where the highlight is
          tabIndex={-1}
          aria-selected={option.value === value}
          className={optionStyles(index === activeIndex, option.value === value)}
          // Keeps focus in the filter box through the press, so the sheet does not blur out from
          // under the click that is choosing from it
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChoose(option)}
        >
          {option.label}
        </button>
      ))}
    </>
  );
}

/**
 * Everything an open sheet needs, assembled once by `useCombobox`
 *
 * One object rather than fourteen props, and the object is built where its parts are: the control
 * component destructuring fourteen names only to re-pass them is a seam that has to be kept in step
 * by hand at both ends.
 */
export interface ComboboxSheetState {
  /** The listbox's DOM id, which the trigger and the filter box both point at */
  listboxId: string;
  /** Whether the sheet hangs above the field rather than below it */
  opensUpward: boolean;
  /** What to call the list, for a reader arriving in it */
  listName: string;
  filterRef: React.RefObject<HTMLInputElement | null>;
  listRef: React.RefObject<HTMLDivElement | null>;
  filter: string;
  onFilterChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onFilterKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  /** The id of the highlighted option, or undefined when nothing survived the filter */
  activeDescendant: string | undefined;
  visible: ComboboxOption[];
  value: string;
  activeIndex: number;
  optionId: (index: number) => string;
  onChoose: (option: ComboboxOption) => void;
}

/**
 * The open sheet
 *
 * @param props - Wrapping {@link ComboboxSheetState}, which is the whole of what it draws
 */
export function ComboboxSheet({ sheet }: { sheet: ComboboxSheetState }) {
  const nothingMatched = sheet.visible.length === 0;
  const hangs = sheet.opensUpward ? popoverAboveStyles : popoverBelowStyles;

  return (
    <div className={`${popoverStyles} ${hangs}`}>
      <input
        ref={sheet.filterRef}
        type="text"
        // The filter is a search box, not a second value: it is never submitted, never registered,
        // and thrown away every time the sheet closes
        aria-label="Filter options"
        aria-controls={sheet.listboxId}
        aria-activedescendant={sheet.activeDescendant}
        aria-autocomplete="list"
        placeholder="Type to filter"
        className={filterStyles}
        value={sheet.filter}
        onChange={sheet.onFilterChange}
        onKeyDown={sheet.onFilterKeyDown}
      />

      {nothingMatched && <div className={emptyStyles}>{NOTHING_MATCHED}</div>}

      {!nothingMatched && (
        <div
          ref={sheet.listRef}
          id={sheet.listboxId}
          role="listbox"
          aria-label={sheet.listName}
          className={listStyles}
        >
          <ComboboxOptions
            visible={sheet.visible}
            value={sheet.value}
            activeIndex={sheet.activeIndex}
            optionId={sheet.optionId}
            onChoose={sheet.onChoose}
          />
        </div>
      )}
    </div>
  );
}
