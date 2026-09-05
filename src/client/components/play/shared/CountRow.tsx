/**
 * Count Row
 *
 * One tracked number on the sheet, inline: what the thing is **worth**, its name, and the points
 * the Player has **put in** — with the arithmetic between the two on hover.
 *
 * ```
 * [ 14 ]  Strenght (STR)          [−]  5  [+]
 *   ↑                                  ↑
 *   worth, and the hover target         spent, and what the buttons move
 * ```
 *
 * **The number between the controls is the one they change.** It read the composed value at first,
 * with the points hidden in a badge — so `−` and `+` flanked a number they moved indirectly and by
 * a varying amount, because an archetype's affinity decides what a point buys. Pressing `+` on a
 * non-type stat moved a `15` to a `15`. Now the buttons flank the points themselves, and the value
 * they buy sits apart where it can change by whatever the curve says.
 *
 * It replaced a two-row-per-stat arrangement — a breakdown row with every contribution spelled out
 * across it, and a whole second row underneath carrying a labelled number box. Ten stats came to
 * twenty rows and ten text fields, which is a form rather than a character sheet.
 *
 * **No text field.** The old box accepted a typed number, which needed a commit-on-blur draft to
 * stop `20` persisting as `2` on the way past (TICKET-RES-03). Stepping by one removes the whole
 * class of problem: every press is a complete, valid intent, so there is nothing to hold half-typed
 * and nothing to refuse.
 *
 * **The breakdown is hover-only**, on the value itself, with a help cursor — there is no separate
 * `?` control any more. The panel is nonetheless always in the DOM rather than mounted on hover, so
 * a screen reader meets the contributions in reading order instead of depending on a pointer. A
 * keyboard user with sight is the case this does not serve; it is a deliberate trade for a row that
 * carries no button it does not need, forty times over in the skills grid.
 *
 * **Validates: Requirements 11.3, 13.4, 16.6, 21.1-21.5, 22.1-22.6**
 */

import { Button } from '../../ui/Button/Button';
import { ErrorChip } from '../../ui/ErrorChip/ErrorChip';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Text } from '../../ui/Text/Text';
import type { DerivedValue } from './derivedValue';
import { readable, signed } from './readableNumber';
import type { SkillContribution } from './SkillBreakdownRow';

export interface CountRowProps {
  name: string;
  /** The short spelling beside the name, where the entity has one */
  code?: string;
  /**
   * What the thing is worth — a stat's composed value, a resource's maximum, a skill's level.
   *
   * Leads the row, carries the breakdown on hover, and chips in place when it cannot be computed.
   */
  total: DerivedValue;
  /** A second labelled number for the breakdown panel — a skill's bonus beside its level */
  secondary?: { label: string; value: DerivedValue };
  /** What makes up the total, revealed by hovering it */
  contributions: SkillContribution[];
  /** Points already spent here — the number the controls move, and what `−` at zero is zero of */
  invested?: number;
  /**
   * Whether another point can be afforded — `+` only. Ignored when `onAdjust` is absent.
   *
   * **`−` has no counterpart and deliberately no longer has one** (TICKET-RES-05). There used to be
   * a `canAdjust` beside this, closing *both* buttons when the pool had no number at all, on the
   * grounds that a ruleset with no `xp_thresholds` curve made the store refuse every write, refunds
   * included. RES-05 made that false: the Kernel now lets any change that **lowers** the total spend
   * through whatever state the sheet is in, so a disabled `−` was the UI refusing what the rule
   * allows. A point can always be taken back, and now that is true in both places.
   */
  canSpend?: boolean;
  /**
   * Spend or unspend a point. Absent for anything the Player cannot invest in — a derived stat
   * takes no points, so it gets no controls at all rather than disabled ones.
   *
   * **Also absent for the table's DM since TICKET-DM-05**, whose spend meets a 404: the buttons go
   * and {@link invested} stays, because *how many points are in this* is a number the DM is reading
   * the sheet to find out. See {@link investedStyles}' sibling below for where that split is drawn.
   */
  onAdjust?: (points: number) => void;
  /** `sm` for the skills grid, where there are forty-odd of these and they are secondary */
  size?: 'sm' | 'md';
  /**
   * What the section holding this row is filtered by, marked in the name; blank marks nothing
   *
   * The configuration cards' own prop, spelled the same way and doing the same thing
   * (TICKET-POL-05, TICKET-CHAR-05) — a row that survived a filter says *why* it survived. It is
   * the whole label that is marked, `code` included, rather than the name alone: with a blank term
   * `Highlight` returns the bare string, so an unsearched row holds exactly the one text node it
   * held before this prop existed and no caller's query changes shape.
   *
   * **A caller must search whatever it asks to have marked.** Today the one caller filters on
   * `skill.name` and passes no `code`, so the two cannot diverge — but a caller that matched on
   * name alone while passing a code would mark inside `(STR)` for a term its own predicate never
   * looked at, which is a mark claiming a match that did not happen. If a second surface wants a
   * narrower mark it passes a narrower `label`, rather than this prop growing a field to exclude.
   */
  searchTerm?: string;
}

const sizeStyles = {
  sm: { row: 'py-1', gap: 'gap-x-2', name: 'body-small', value: 'min-w-9 text-sm' },
  md: { row: 'py-2', gap: 'gap-x-3', name: 'body', value: 'min-w-11 text-base' },
} as const;

/**
 * The points the controls move
 *
 * A fixed minimum width so a 1 and a 12 keep the `+` in the same place down a column — the same
 * reason the value beside the name has one.
 */
const investedStyles = 'min-w-5 shrink-0 text-center font-mono text-xs tabular-nums text-ink-700';

/**
 * The points, drawn the same either way — with the buttons around them, or on their own
 *
 * **A function rather than a copied span** (TICKET-DM-05): the reading a DM is left with has to be
 * the *same* reading a Player sees between the controls, or the number would move by a pixel when
 * the buttons go and a reader would take it for a different figure.
 *
 * @param invested How many points are in this row's entity
 * @returns The digits for the eye and the whole phrase for a screen reader
 */
function investedReading(invested: number) {
  return (
    <span className={investedStyles}>
      <span className="sr-only">{`${invested} points spent`}</span>
      <span aria-hidden="true">{invested}</span>
    </span>
  );
}

export function CountRow({
  name,
  code,
  total,
  secondary,
  contributions,
  invested = 0,
  canSpend = true,
  onAdjust,
  size = 'md',
  searchTerm = '',
}: CountRowProps) {
  const scale = sizeStyles[size];
  const label = code === undefined ? name : `${name} (${code})`;

  const shown = contributions.filter(
    (contribution) => contribution.alwaysShow || contribution.value !== 0
  );

  return (
    <div
      className={`flex flex-wrap items-center justify-between ${scale.gap} gap-y-1 border-b border-ink-700/15 ${scale.row} last:border-b-0`}
    >
      <div className="flex min-w-0 grow items-center gap-2">
        {/*
          The value, in front of the name, and the thing the breakdown hangs off. Right-aligned
          with a fixed minimum so a 9 and a 130 leave their names on the same column: a ragged left
          edge down forty rows is harder to scan than the extra width costs.
        */}
        <span className="group/hint relative shrink-0">
          {total.error !== null ? (
            <ErrorChip label="unavailable" detail={total.error} />
          ) : (
            <Text
              variant="highlight"
              as="span"
              className={`cursor-help text-center tabular-nums ${scale.value}`}
            >
              {readable(total.value)}
            </Text>
          )}

          <span
            role="tooltip"
            className="pointer-events-none absolute left-0 top-full z-20 mt-1 flex w-max max-w-56 flex-wrap gap-x-2 gap-y-0.5 rounded border border-ink-700/40 bg-parchment-50 px-2 py-1.5 opacity-0 shadow-parchment-lg transition-opacity group-hover/hint:opacity-100"
          >
            {/* Keyed by position as well as label: two weight rows may name one stat at one weight */}
            {shown.map((contribution, index) => (
              <Text key={`${index}-${contribution.label}`} variant="caption" as="span">
                {contribution.label} {signed(contribution.value)}
              </Text>
            ))}
            {/* A failed secondary is left to the total's chip rather than chipping twice — the two
                come from one derivation, so one explanation is the honest count */}
            {secondary !== undefined && secondary.value.error === null && (
              <Text variant="caption" as="span">
                {secondary.label} {readable(secondary.value.value)}
              </Text>
            )}
            {shown.length === 0 && secondary === undefined && (
              <Text variant="caption" as="span">
                nothing contributes to this
              </Text>
            )}
          </span>
        </span>

        <Text variant={scale.name} as="span" className="min-w-0 truncate">
          <Highlight text={label} term={searchTerm} />
        </Text>
      </div>

      {onAdjust ? (
        <div className={`flex shrink-0 items-center ${scale.gap}`}>
          <Button
            variant="secondary"
            size="xs"
            aria-label={`Remove a point from ${name}`}
            disabled={invested <= 0}
            onClick={() => onAdjust(invested - 1)}
          >
            −
          </Button>

          {/* The whole phrase for a screen reader and the digits alone for the eye: a bare number
              between two unlabelled buttons is not self-describing out loud */}
          {investedReading(invested)}

          <Button
            variant="secondary"
            size="xs"
            aria-label={`Spend a point on ${name}`}
            disabled={!canSpend}
            onClick={() => onAdjust(invested + 1)}
          >
            +
          </Button>
        </div>
      ) : (
        /* No controls, but the spend is still a fact about the row (TICKET-DM-05).

           **`!== 0` suppresses two different things and both are wanted.** A **derived** stat has
           nothing invested by construction, so a `0` beside it would name a spend that cannot exist;
           and a **spendable** stat nobody has spent on yet reads as a plain row for the DM exactly as
           it does for the Player, because *nothing has been put in this* is what an absent badge
           already says. What the reading is for is the other case — a stat with points in it, whose
           count is a number the DM opened the sheet to find out. */
        invested !== 0 && investedReading(invested)
      )}
    </div>
  );
}
