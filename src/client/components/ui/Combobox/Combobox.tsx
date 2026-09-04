/**
 * Combobox Component
 *
 * A dropdown you can type into, so picking one of 830 item templates or 48 skills is a word rather
 * than a scroll (TICKET-UI-03, v4.1 D4). A trigger showing the current choice, a filter box, and
 * the options that survive the filter.
 *
 * ## When a picker is this and when it stays a `Select`
 *
 * **A picker whose options come from the ruleset is a `Combobox`; a picker whose options come from
 * the code is a `Select`.** A closed enum the User cannot grow — an interpolation mode, a rounding
 * mode, a grid size — has four entries for ever, and a filter box over four entries is furniture. A
 * list the ruleset fills has no ceiling: it is nine stats today and 830 templates tomorrow, and it
 * is the reason this component exists. The rule is *provenance*, which is checkable by reading the
 * `options` expression at a call site rather than by counting entries on the day you look.
 *
 * **One named exception, on record rather than folded into the rule.** `EquipmentSlotTile` keeps
 * its `Select`: its control is an `opacity-0` overlay laid across a 110px tile, relying on the
 * browser's own popup to render outside the box. A transparent `Combobox` would open a popover
 * nobody can see. A rule about where options come from cannot see an invisible overlay, so bending
 * it to cover that case would make it unusable for the thing it is actually for.
 *
 * ## What it shares with `Menu`, and where it deliberately diverges
 *
 * Both are popovers over a list that close on Escape and on an outside press, and both restore
 * focus to their trigger. The keyboard engines are **not** shared, and the reason is structural
 * rather than a preference:
 *
 * | | `Menu` | `Combobox` |
 * |---|---|---|
 * | Where DOM focus sits while open | on an item (roving `tabIndex={-1}`) | in the filter box, always |
 * | How the highlight moves | `.focus()` on the next item | `aria-activedescendant` -> an option id |
 * | What `Tab` means | leave, closing behind it | the same, committing nothing |
 * | What typing means | nothing (typeahead declined) | the entire point |
 *
 * A combobox *cannot* use roving DOM focus, because focus has to stay in the text field or you
 * cannot keep typing. That is why `aria-activedescendant` — which `Menu` lists among the things it
 * deliberately does not do — is mandatory here rather than a habit copied from the earlier
 * component. What is left genuinely in common is the dismissal effect, about ten lines; two callers
 * is not three, so no `usePopoverDismissal` was extracted. The one thing that *was* shared is the
 * paper: `popover.style.ts` now holds the sheet's surface, whose third caller this is.
 *
 * ## Why the API is `value` + `onChange(value)` rather than `Select`'s event
 *
 * Two alternatives were considered and rejected, recorded here because the first is the clever one
 * somebody will propose again:
 *
 * 1. **A hidden native `<select>` driven by synthetic `change` events**, so `{...register()}` would
 *    keep working verbatim. It needs the native value setter plus a dispatched event to make
 *    react-hook-form notice, which is a trick that works until React changes how it batches.
 * 2. **A faked `{ target: { value } }` argument**, which is a lie about what the control is and
 *    would hand every call site an object that is not an event to anything that inspects it.
 *
 * So the six react-hook-form call sites use `Controller` instead, which is already the pattern in
 * `RollDefinitionFormDialog` and `ArchetypeFormDialog`. That keeps CR-35's point intact: its
 * warning is about `watch`/`setValue` bypassing registration, and a `Controller` field *is*
 * registered, so dirty tracking still sees it.
 *
 * ## What it deliberately does not do
 *
 * Because no criterion asks and no caller needs it: multi-select, option groups, free text outside
 * the list, and Home/End.
 *
 * It **does** flip upward when the sheet would run past a scrolling ancestor, which was not in the
 * plan and is here because the browser check measured it: on the item form's eighth skill-bonus
 * row, 191px of a 279px sheet fell below the edge of `Dialog`'s scrolling body. See
 * [Combobox.placement.ts](./Combobox.placement.ts). What it still does **not** do is portal to
 * `document.body`, which would escape clipping entirely at the cost of hand-positioning the sheet
 * against scroll and resize.
 *
 * **Validates: Requirements 21.1, 21.2, 21.3, 21.6, 21.7, 22.1, 22.2, 22.4, 22.6;
 * WAI-ARIA 1.2 combobox pattern**
 *
 * The medieval half is enumerated rather than written `22.1-22.4`, because **22.3** — *avoid modern
 * UI patterns that break immersion* — is about flat design, neon and sans-serif body type, and a
 * picker has no opinion on any of them. A range that quietly includes a criterion you did not mean
 * is the citation error this project keeps finding.
 */

import type React from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { type ComboboxOption, filterOptions } from './Combobox.filter';
import { type PlacementRoom, shouldOpenUpward } from './Combobox.placement';
import { ComboboxSheet, type ComboboxSheetState } from './Combobox.sheet';
import {
  anchorStyles,
  baseStyles,
  type ComboboxSizeName,
  placeholderStyles,
  triggerClassName,
} from './Combobox.style';

export type { ComboboxOption } from './Combobox.filter';

export interface ComboboxProps {
  /** The chosen option's value; `''` when nothing is chosen */
  value: string;
  /** Handed the chosen option's value — not an event, see the note above */
  onChange: (value: string) => void;
  options: ComboboxOption[];
  /** What the trigger says while nothing is chosen */
  placeholder?: string;
  /** Show the invalid-field treatment, mirroring `Input`'s and `Select`'s (CR-32) */
  error?: boolean;
  disabled?: boolean;
  /**
   * How much room the control takes; `md` when absent.
   *
   * A size rather than a `className`, for the reason `className` records below and `Button`'s `xs`
   * recorded first: type and padding sent from outside lose to the trigger's own.
   */
  size?: ComboboxSizeName;
  /** The control's id, for a `Label`'s `htmlFor` */
  id?: string;
  /** The control's name where there is no visible `Label` pointing at it */
  'aria-label'?: string;
  /**
   * Width and placement, as Requirement 21.6 intends — **and only those**.
   *
   * A divergence from `Select` worth knowing before you copy a call site across. `Select`'s
   * `className` lands on the `<select>` itself, so `text-xs` or `px-1` there reached the control. A
   * `Combobox` is a wrapper `div` around a trigger `button`, and `triggerStyles` sets
   * `font-body text-base` and its own padding explicitly, which beats anything inherited — so
   * **typography and padding passed here silently do nothing**. Sizing and margins work as expected,
   * because the trigger is `w-full` inside the wrapper.
   *
   * This already bit once: `EquipmentLayoutCell` was passing `text-xs` for its board tile, and that
   * class was dropped in the conversion rather than left in place doing nothing — which cost it
   * legibility until the review caught it. A caller that genuinely needs a smaller control passes
   * {@link ComboboxProps.size}, never a `className` that looks like it works.
   */
  className?: string;
}

/**
 * What a keystroke in the filter box means
 *
 * A named intent rather than a chain of `event.key ===` tests, so the handler below reads as five
 * one-line answers instead of five nested branches — which is the difference between a component
 * `fallow health` calls complex and one it does not.
 */
const FILTER_KEY_ACTION = {
  /** Escape — abandon, changing nothing */
  DISMISS: 'dismiss',
  /** Tab — leave, committing nothing */
  LEAVE: 'leave',
  /** Enter — take the highlighted option */
  COMMIT: 'commit',
  MOVE_DOWN: 'move-down',
  MOVE_UP: 'move-up',
  /** Everything else, typing included — the input's own business */
  IGNORE: 'ignore',
} as const;

/** One of {@link FILTER_KEY_ACTION} */
type FilterKeyAction = (typeof FILTER_KEY_ACTION)[keyof typeof FILTER_KEY_ACTION];

/** Which key means what. A table rather than a branch, so adding one is a row */
const FILTER_KEYS: Record<string, FilterKeyAction> = {
  Escape: FILTER_KEY_ACTION.DISMISS,
  Tab: FILTER_KEY_ACTION.LEAVE,
  Enter: FILTER_KEY_ACTION.COMMIT,
  ArrowDown: FILTER_KEY_ACTION.MOVE_DOWN,
  ArrowUp: FILTER_KEY_ACTION.MOVE_UP,
};

/**
 * What a key pressed in the filter box is asking for
 *
 * @param key - The `KeyboardEvent.key` that arrived
 * @returns The intent, or `IGNORE` for a key the sheet has no opinion about
 */
function filterKeyAction(key: string): FilterKeyAction {
  return FILTER_KEYS[key] ?? FILTER_KEY_ACTION.IGNORE;
}

/**
 * Where an arrow key should put the highlight, wrapping at both ends
 *
 * Arithmetic over the *filtered* list rather than over DOM nodes, which is the whole difference
 * from `Menu`'s version: focus never moves, so there is nothing to query.
 *
 * @param current - The index the highlight is on now
 * @param delta - 1 for down, -1 for up
 * @param length - How many options survived the filter
 * @returns The index to highlight
 */
function neighbourIndex(current: number, delta: number, length: number): number {
  if (length === 0) return 0;
  return (current + delta + length) % length;
}

/**
 * The nearest ancestor that would clip an absolutely positioned sheet
 *
 * `hidden` counts alongside `auto` and `scroll`: `Dialog`'s panel is `overflow-hidden` and its body
 * `overflow-y-auto`, and either one cuts the sheet off.
 *
 * @param from - The anchor the sheet hangs off
 * @returns The clipping ancestor, or null when nothing between here and the root clips
 */
function clippingAncestor(from: HTMLElement): HTMLElement | null {
  let node = from.parentElement;

  while (node) {
    const style = getComputedStyle(node);
    const clips = /auto|scroll|hidden/.test(`${style.overflowY} ${style.overflowX}`);
    if (clips) return node;
    node = node.parentElement;
  }

  return null;
}

/**
 * How much room there is on each side of the field
 *
 * Measured against the nearest clipping ancestor where there is one and the viewport otherwise,
 * which is what makes a picker inside a scrolling dialog answer differently from the same picker on
 * an open page.
 *
 * @param anchor - The element the sheet hangs off
 * @returns The space above and below it
 */
function roomAround(anchor: HTMLElement): PlacementRoom {
  const field = anchor.getBoundingClientRect();
  const clipper = clippingAncestor(anchor);
  const bounds = clipper ? clipper.getBoundingClientRect() : null;

  const ceiling = bounds ? bounds.top : 0;
  const floor = bounds ? bounds.bottom : window.innerHeight;

  return { above: field.top - ceiling, below: floor - field.bottom };
}

/**
 * Whether a press landed somewhere other than this control
 *
 * @param anchor - The element wrapping the trigger and the sheet, or null before it mounts
 * @param target - What the press landed on
 * @returns True when the press was outside, which is what dismisses the sheet
 */
function pressLandedOutside(anchor: HTMLElement | null, target: Node): boolean {
  if (!anchor) return false;
  return !anchor.contains(target);
}

/**
 * What the sheet can be told to do, which is all a keystroke ever needs
 *
 * **Four verbs and no data** (review). It briefly carried `visible` and `activeIndex` too, so that
 * `handleFilterKey` could look up `visible[activeIndex]` itself — which made the interface partly a
 * snapshot the caller had to keep in step, and made it readable as "whatever the handler happened to
 * touch". `commit()` owns that lookup now, because the hook already knows both. A pure command
 * interface is also the thing that makes this a defensible parameter object rather than a bag.
 */
interface SheetControls {
  /** Escape: close, restore focus, change nothing */
  dismiss: () => void;
  /** Tab: close, commit nothing, let focus go where it was going */
  leave: () => void;
  /** Enter: take whatever the highlight is on, or do nothing if the filter left nothing */
  commit: () => void;
  /** Move the highlight by one, wrapping */
  moveBy: (delta: number) => void;
}

/**
 * Act on a key pressed in the filter box
 *
 * Module scope rather than a closure inside the component, and taking a small command object:
 * `fallow health` called the combined component HIGH, and this branch set is the bulk of it. The
 * parameter object is the trade UI-02 declined for `Menu` and this one takes, and the reason the
 * two siblings answer differently is structural rather than a preference — `Menu`'s handler is
 * DOM-imperative (it reaches for refs, queries `[role="menuitem"]` and compares
 * `document.activeElement`), so hoisting it would buy indirection and nothing else, while this one
 * is pure dispatch over {@link SheetControls} and hoists cleanly.
 *
 * @param event - The keystroke
 * @param sheet - What the open sheet can be told to do
 */
function handleFilterKey(event: React.KeyboardEvent<HTMLInputElement>, sheet: SheetControls): void {
  const action = filterKeyAction(event.key);

  if (action === FILTER_KEY_ACTION.IGNORE) return;

  if (action === FILTER_KEY_ACTION.DISMISS) {
    // **Escape belongs to the sheet, not to the page.** `Dialog` closes on Escape from a listener
    // on `document`, and most of this component's call sites are fields inside one — so without
    // this, dismissing the dropdown would throw away the half-filled form behind it.
    //
    // **`stopImmediatePropagation`, and it has to be** (measured in the browser at TICKET-UI-03).
    // `event.stopPropagation()` looks right and does nothing here: this app is a TanStack Start
    // app, so React's root container is **`document` itself**, and React's delegated listener and
    // `Dialog`'s own listener are therefore two listeners on the *same node*. Stopping propagation
    // only stops the event reaching *ancestors*, of which `document` has none that matter. Only
    // stopping the immediate propagation keeps the sibling listener from running — and it works
    // because React's root listener is registered at hydration, before any dialog opens.
    event.nativeEvent.stopImmediatePropagation();
    sheet.dismiss();
    return;
  }

  // Tab leaves and commits nothing, and is *not* prevented: a dropdown is not a modal, and
  // swallowing Tab is how a sheet becomes inescapable by keyboard.
  if (action === FILTER_KEY_ACTION.LEAVE) {
    sheet.leave();
    return;
  }

  // Committing and moving are the sheet's; otherwise Enter submits the form around it and the
  // arrows scroll the page under it
  event.preventDefault();

  if (action === FILTER_KEY_ACTION.COMMIT) {
    sheet.commit();
    return;
  }

  const delta = action === FILTER_KEY_ACTION.MOVE_DOWN ? 1 : -1;
  sheet.moveBy(delta);
}

interface OpenSheetTargets {
  isOpen: boolean;
  activeIndex: number;
  /** Wraps the trigger and the sheet, so a press inside either is a press inside the control */
  anchorRef: React.RefObject<HTMLDivElement | null>;
  filterRef: React.RefObject<HTMLInputElement | null>;
  listRef: React.RefObject<HTMLDivElement | null>;
  onPressOutside: () => void;
}

/**
 * The three things an open sheet does to the DOM
 *
 * A hook rather than three `useEffect`s in the component body, because that nesting was most of the
 * cognitive complexity `fallow health` measured — and because these three are one idea: what
 * *opening* costs, as opposed to what the control renders. Not a reusable abstraction and not
 * exported; `Menu` keeps its own, since two callers is not three.
 *
 * @param targets - What is open, where the highlight is, and the elements involved
 */
function useOpenSheet({
  isOpen,
  activeIndex,
  anchorRef,
  filterRef,
  listRef,
  onPressOutside,
}: OpenSheetTargets): void {
  // Opening puts focus in the filter box, which cannot happen until the sheet is on screen
  useEffect(() => {
    if (!isOpen) return;
    filterRef.current?.focus();
  }, [isOpen, filterRef]);

  // Keep the highlight on screen as the arrows walk past the bottom of a 60-tall sheet. `?.()`
  // rather than a guard: not every DOM implementation defines it, and there is nothing to do when
  // it is missing.
  useEffect(() => {
    if (!isOpen) return;

    const drawn = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    drawn?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, activeIndex, listRef]);

  // The same dismissal `Menu` runs, whose comment carries the reasoning for `mousedown` over
  // `click` and for leaving focus where the press put it
  useEffect(() => {
    if (!isOpen) return;

    const handlePressAnywhere = (event: MouseEvent) => {
      const target = event.target as Node;
      const outside = pressLandedOutside(anchorRef.current, target);
      if (outside) onPressOutside();
    };

    document.addEventListener('mousedown', handlePressAnywhere);
    return () => document.removeEventListener('mousedown', handlePressAnywhere);
  }, [isOpen, anchorRef, onPressOutside]);
}

/**
 * Act on a key pressed on the closed (or open) trigger
 *
 * Only the arrows mean anything here: `Enter` and `Space` are the button's own, and everything else
 * belongs to the page. Module scope for the same reason {@link handleFilterKey} is.
 *
 * @param event - The keystroke
 * @param isOpen - Whether the sheet is already showing
 * @param open - What to call to show it
 */
function handleTriggerKey(
  event: React.KeyboardEvent<HTMLButtonElement>,
  isOpen: boolean,
  open: () => void
): void {
  const action = filterKeyAction(event.key);
  const opensIt = action === FILTER_KEY_ACTION.MOVE_DOWN || action === FILTER_KEY_ACTION.MOVE_UP;
  if (!opensIt) return;

  // Otherwise the page scrolls under the sheet that just opened
  event.preventDefault();
  if (!isOpen) open();
}

/**
 * The id `aria-activedescendant` should point at
 *
 * @param visible - What survived the filter
 * @param activeIndex - Which of them the highlight is on
 * @param optionId - How this instance names an option's element
 * @returns The highlighted option's id, or undefined when nothing survived
 */
function activeDescendantFor(
  visible: ComboboxOption[],
  activeIndex: number,
  optionId: (index: number) => string
): string | undefined {
  if (visible.length === 0) return undefined;
  return optionId(activeIndex);
}

/**
 * What the trigger says
 *
 * @param chosen - The chosen option, or undefined
 * @param placeholder - What to say instead, if the caller gave one
 * @returns The label, the placeholder, or nothing
 */
function triggerTextFor(chosen: ComboboxOption | undefined, placeholder?: string): string {
  return chosen?.label ?? placeholder ?? '';
}

/**
 * Everything a combobox *does*, which is everything {@link Combobox} itself does not draw
 *
 * Eight fields, one of which is the whole of what the open sheet needs. It used to be seventeen,
 * fourteen of which `Combobox` destructured only to re-pass into the sheet one at a time — a seam
 * kept in step by hand at both ends, for no reader's benefit (review).
 */
interface ComboboxBehaviour {
  isOpen: boolean;
  /** The chosen option, or undefined while nothing is chosen */
  chosen: ComboboxOption | undefined;
  anchorRef: React.RefObject<HTMLDivElement | null>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  /** Named on the trigger while the sheet is up, so `aria-controls` can point at it */
  listboxId: string;
  toggle: () => void;
  onTriggerKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  /** Assembled here rather than at the render site; see {@link ComboboxSheetState} */
  sheet: ComboboxSheetState;
}

/**
 * All of a combobox's state and handlers, so the component below is only markup
 *
 * The same split the configuration panels already use — *"panels don't hold logic; store selectors
 * and handlers live in the `useXManager` hook and the panel destructures it and renders"* — applied
 * to a base component, and for the same reason: a dozen handlers declared inside a render function
 * is what `fallow health` was measuring as complexity. Not exported and not reusable; this is
 * decomposition, not an abstraction looking for a second caller.
 *
 * @param options - Everything on offer
 * @param value - The chosen option's value
 * @param onChange - Told the value when the User picks one
 * @param listName - What to call the option list to a screen reader
 * @returns The state the markup reads and the handlers it hangs off elements
 */
function useCombobox(
  options: ComboboxOption[],
  value: string,
  onChange: (value: string) => void,
  listName: string
): ComboboxBehaviour {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState('');
  /** Which surviving option the arrow keys are standing on — an index into {@link visible} */
  const [activeIndex, setActiveIndex] = useState(0);
  /** Whether the sheet hangs above the field rather than below it; decided once, at open */
  const [opensUpward, setOpensUpward] = useState(false);

  const anchorRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const uid = useId();
  const listboxId = `${uid}-listbox`;
  const optionId = (index: number) => `${uid}-option-${index}`;

  const visible = filterOptions(options, filter);
  const chosen = options.find((option) => option.value === value);

  // `useCallback` because the dismissal effect depends on it: a fresh closure every render would
  // detach and re-attach the document listener on every keystroke into the filter box
  const close = useCallback(() => setIsOpen(false), []);

  useOpenSheet({ isOpen, activeIndex, anchorRef, filterRef, listRef, onPressOutside: close });

  /**
   * Open with a clean filter and the highlight on whatever is already chosen
   *
   * The filter resets every time rather than persisting: a stale term would hide the current value
   * from the list it is supposed to be showing, and "an empty filter shows every option" is the
   * behaviour that makes an untouched `Combobox` behave exactly like the `Select` it replaced.
   */
  const open = () => {
    const chosenIndex = options.findIndex((option) => option.value === value);
    const startAt = chosenIndex === -1 ? 0 : chosenIndex;

    // Decided here rather than after the sheet renders: the anchor is already on the page, and
    // measuring in an effect would draw the sheet in the wrong place for one frame first
    const anchor = anchorRef.current;
    const room = anchor ? roomAround(anchor) : null;
    const flips = room === null ? false : shouldOpenUpward(room);
    setOpensUpward(flips);

    setFilter('');
    setActiveIndex(startAt);
    setIsOpen(true);
  };

  const closeAndReturnFocus = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  /**
   * Close, hand focus back, *then* report the choice — in that order.
   *
   * The same ordering `Menu` documents, and for the same reason: a handler that opens a `Dialog` is
   * the common case, and `Dialog` remembers whatever held focus when it mounted. Acting first would
   * have it remember a control this render is about to unmount.
   *
   * @param option - The option the User landed on
   */
  const choose = (option: ComboboxOption) => {
    closeAndReturnFocus();
    onChange(option.value);
  };

  const controls: SheetControls = {
    dismiss: closeAndReturnFocus,
    leave: close,
    commit: () => {
      const landedOn = visible[activeIndex];
      if (landedOn) choose(landedOn);
    },
    moveBy: (delta) => {
      const next = neighbourIndex(activeIndex, delta, visible.length);
      setActiveIndex(next);
    },
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    handleTriggerKey(event, isOpen, open);
  };

  const handleFilterKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    handleFilterKey(event, controls);
  };

  const handleFilterChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFilter(event.target.value);
    // A narrowed list is a different list, so the highlight starts again at the top of it
    setActiveIndex(0);
  };

  const toggle = () => {
    if (isOpen) close();
    else open();
  };

  const sheet: ComboboxSheetState = {
    listboxId,
    opensUpward,
    listName,
    filterRef,
    listRef,
    filter,
    onFilterChange: handleFilterChange,
    onFilterKeyDown: handleFilterKeyDown,
    activeDescendant: activeDescendantFor(visible, activeIndex, optionId),
    visible,
    value,
    activeIndex,
    optionId,
    onChoose: choose,
  };

  return {
    isOpen,
    chosen,
    anchorRef,
    triggerRef,
    listboxId,
    toggle,
    onTriggerKeyDown: handleTriggerKeyDown,
    sheet,
  };
}

export function Combobox({
  value,
  onChange,
  options,
  placeholder,
  error = false,
  disabled = false,
  size = 'md',
  id,
  'aria-label': ariaLabel,
  className = '',
}: ComboboxProps) {
  const listName = ariaLabel ?? 'Options';
  const { isOpen, chosen, anchorRef, triggerRef, listboxId, toggle, onTriggerKeyDown, sheet } =
    useCombobox(options, value, onChange, listName);

  const rootClassName = [baseStyles, className].filter(Boolean).join(' ');
  const triggerClasses = triggerClassName(size, error, disabled);
  const triggerText = triggerTextFor(chosen, placeholder);
  const showsPlaceholder = chosen === undefined;

  return (
    <div className={rootClassName}>
      <div ref={anchorRef} className={anchorStyles}>
        <button
          ref={triggerRef}
          type="button"
          id={id}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          // Only while it exists: pointing at an absent id is a broken relationship, not an empty one
          aria-controls={isOpen ? listboxId : undefined}
          aria-label={ariaLabel}
          disabled={disabled}
          className={triggerClasses}
          onClick={toggle}
          onKeyDown={onTriggerKeyDown}
        >
          <span className={showsPlaceholder ? placeholderStyles : ''}>{triggerText}</span>
        </button>

        {isOpen && <ComboboxSheet sheet={sheet} />}
      </div>
    </div>
  );
}
