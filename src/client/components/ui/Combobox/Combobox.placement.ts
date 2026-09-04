/**
 * Which Way A Combobox Opens
 *
 * A dropdown belongs below the field it is attached to, and stays there whenever it fits. It flips
 * only where staying would put most of the list somewhere nobody can see.
 *
 * **This exists because of a measurement, not a worry** (TICKET-UI-03). `Dialog`'s panel is
 * `overflow-hidden` around an `overflow-y-auto` body, so a sheet hanging off a field near the
 * bottom of a long form is clipped at the body's edge rather than escaping it the way a native
 * `<select>`'s popup does. On the item form's eighth skill-bonus row, 191px of a 279px sheet was
 * below the fold — two thirds of the options, reachable only by scrolling the form. The decision
 * itself is arithmetic and lives here so it can be tested without a layout engine; the measuring is
 * the component's.
 *
 * **Validates: Requirement 21.3** — and only that one. 21.3 forbids a base component *positioning
 * itself*; this is how the popover places its own sub-element instead, which is the carve-out
 * `Menu` established. Not 21.2, whose "intrinsic styling" is enumerated as colours, borders,
 * padding, typography and states — placement is none of them.
 */

/**
 * How much room the sheet wants
 *
 * The filter box plus `max-h-60`'s 240px of list, rounded up a little. An estimate on purpose: the
 * question is "is there obviously not enough room", and being a few pixels out changes the answer
 * only in cases where either placement is equally cramped.
 */
export const SHEET_HEIGHT_ESTIMATE = 300;

/** What a combobox measured about the space around itself */
export interface PlacementRoom {
  /** Pixels between the top of the field and the top of whatever would clip the sheet */
  above: number;
  /** Pixels between the bottom of the field and the bottom of the same */
  below: number;
}

/**
 * Whether the sheet should open upward
 *
 * Two rules, in order. It stays **below** whenever the list fits below, because that is where a
 * reader expects a dropdown and a flip that fires on a near-miss is worse than a slightly short
 * list. When it does not fit, it flips only if there is genuinely *more* room above — in a box too
 * small either way, down is still the better guess.
 *
 * The height it measures against is {@link SHEET_HEIGHT_ESTIMATE} rather than a parameter: there is
 * one sheet and one `max-h`, so a caller-supplied height would have exactly one caller — the test
 * that invented it.
 *
 * @param room - What the component measured around the field
 * @returns True when the sheet should hang above the field
 */
export function shouldOpenUpward(room: PlacementRoom): boolean {
  if (room.below >= SHEET_HEIGHT_ESTIMATE) return false;
  return room.above > room.below;
}
