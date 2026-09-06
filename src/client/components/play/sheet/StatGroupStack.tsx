/**
 * Stat Group Stack
 *
 * The sheet's stats laid out under the ruleset's own group names (TICKET-STAT-04) — one group under
 * the next, heading then rows, with the rows themselves supplied by the caller.
 *
 * It exists because **both** stat sections need the identical frame and neither should own it:
 * `StatsSection` draws a `CountRow` per stat and `ResourcesSection` draws a `CountRow` plus a
 * `StatEditor` per pool, but the stack, the heading and the *which group* decision are the same
 * either way. `fallow` measured the two copies as a clone the moment they existed. The rows arrive
 * as a render prop, which is the shape `config/shared/StatRowsField` already uses for the same
 * reason: the container knows the arrangement, the caller knows the control.
 *
 * **The groups stack at every width, and that is the whole layout decision** (TICKET-STAT-05).
 * STAT-04 drew them as columns — `grid-flow-col` + `auto-cols-fr` above `md`, so three groups were
 * three equal columns — and in use that was the wrong axis: the groups have unequal row counts and
 * unrelated units, so the columns ended ragged and a stat's value no longer lined up with the one
 * above it. Stacked, a `CountRow`'s value column is the same column all the way down the card, which
 * is what makes a sheet readable down the page. No breakpoint names a number here because no
 * breakpoint changes anything; the only class is the gap between one group and the next.
 *
 * A ruleset that names **no** groups comes back from `groupByLabel` as one unlabelled group, and
 * that draws neither a stack nor a heading — it is the flat list the sheet has always shown, with
 * nothing between rows for a gap to open.
 *
 * **Validates: Requirements 21.1-21.5**
 */

import type { ReactNode } from 'react';
import type { LabelledGroup } from '../../shared/labelledGroups';
import { hasNamedGroups } from '../../shared/labelledGroups';
import { Text } from '../../ui/Text/Text';
import type { StatBreakdown } from './useCharacterSheet';

/** One group of the sheet's stats — the shared grouping, narrowed to what this draws */
export type StatGroup = LabelledGroup<StatBreakdown>;

export interface StatGroupStackProps {
  /** The groups to draw, as `groupByLabel` produced them */
  groups: StatGroup[];
  /** The rows for one group — a `CountRow` per stat, plus whatever else the section adds */
  children: (group: StatGroup) => ReactNode;
}

export function StatGroupStack({ groups, children }: StatGroupStackProps) {
  const isGrouped = hasNamedGroups(groups);

  return (
    // Blocks stack on their own, so the frame's only job is the breathing room between a group's
    // last row and the next group's heading — and the ungrouped list has no next group to space
    <div className={isGrouped ? 'flex flex-col gap-4' : undefined}>
      {groups.map((group) => (
        <div key={group.label ?? ''}>
          {/* An unnamed group carries no heading: it is the stats the ruleset grouped nowhere,
              and a blank label would be a group it never asked for */}
          {group.label !== null && (
            <Text variant="h5" as="h3" className="mb-1 border-b border-ink-700/30 pb-1">
              {group.label}
            </Text>
          )}

          {children(group)}
        </div>
      ))}
    </div>
  );
}
