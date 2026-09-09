/**
 * A titled group of the engine's dials, on the panel that governs them (TICKET-RES-06)
 *
 * [`CoreDialField`](./CoreDialField.tsx) draws one box; this is the frame the boxes sit in — the
 * rule above them, the heading, the sentence that says what changing one does, and the grid the
 * fields are laid out on. It exists because
 * [v4.2 D2](../../../../../docs/v4.2_core_dials/overview.md#d2--the-dials-are-distributed-onto-the-panels-they-govern-user)
 * distributes six scalar dials across three panels, and all three want that frame.
 *
 * ## Why now, and not at TICKET-SKL-06
 *
 * TICKET-RACE-06 wrote the frame once and TICKET-SKL-06 wrote it twice more, forecasting that a
 * third *panel* would earn the extraction; TICKET-STAT-06 declined to be that caller and said so —
 * a curve section differs from a dial group in **behaviour**, not just in data, so folding the two
 * together would have been one component with two shapes. `points_per_level` on `/config/progression`
 * is the third caller the forecast meant, and this is that extraction: the house rule is *no
 * abstraction before its third caller exists*, and the third one now does.
 *
 * What was actually being copied is the part that rots quietly — `mt-6 border-t border-stone-200
 * pt-6` and `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-2xl`, plus an `h5`/`h3` pairing that had
 * already been written two different ways elsewhere in this folder. That is exactly the
 * `BaseSkillPanel` divergence `ConfigPanelShell` was written to end (Requirement 21.7), one layer in.
 *
 * ## The three shapes it has to cover, and how one component covers them
 *
 * Races opens a bordered section holding one group; Skills opens one holding two, the second a
 * **sub**-group a heading level down; Progression opens one holding one. So {@link CoreDialGroupProps.nested}
 * is the whole of the variation: a nested group is the inner block alone, and a top-level one wraps
 * it in the rule. A group's own sub-groups arrive as `children`, which is how Skills keeps its focus
 * pair under the same rule as `bonus_divider` rather than drawing a second horizontal line.
 *
 * **The dials arrive as a list and are still named literally by the panel.** `dials={[RACE_COUNT,
 * RACE_BLEND_DIVISOR]}` says *which two*, which is what the two panels' own comments asked for;
 * what it does not do is let a panel hand over "whatever the registry has", because the registry is
 * never the argument.
 *
 * **This is a feature component**: it owns all its own layout and composes `Text` from
 * `components/ui`. No primitive gained a margin for it (Requirements 21.4, 21.5).
 *
 * **Validates: Requirements 21.4, 21.5, 21.7; Requirement 23**
 */

import type { ReactNode } from 'react';
import type { ConstantDial } from '#shared/engine/coreDials';
import { Text } from '../../ui/Text/Text';
import { CoreDialField } from './CoreDialField';

export interface CoreDialGroupProps {
  /** What the group is called */
  heading: string;
  /** The sentence beneath the heading — what these dials do, and what changing one costs */
  guidance: ReactNode;
  /**
   * Which dials, named literally by the panel that owns them
   *
   * A list rather than `children` of `CoreDialField`s, because every caller wants the identical
   * grid and none of them wants anything else in it. A caller that one day needs something between
   * two boxes is a caller for a different component, not a `children` slot added on spec.
   */
  dials: readonly ConstantDial[];
  /**
   * Whether this group sits **inside** another one rather than opening its own section
   *
   * A nested group drops the rule and the top margin and steps its heading down a level, which is
   * what keeps Skills' focus pair reading as part of *Skill rules* instead of as a second section.
   * Not a prop named for one caller: it is the group's own relationship to the group above it, and
   * any panel with a sub-group states it the same way.
   */
  nested?: boolean;
  /** Sub-groups belonging under this one */
  children?: ReactNode;
}

export function CoreDialGroup({
  heading,
  guidance,
  dials,
  nested = false,
  children,
}: CoreDialGroupProps) {
  const headingVariant = nested ? 'h6' : 'h5';
  const headingTag = nested ? 'h4' : 'h3';

  const group = (
    <div className="space-y-2">
      <div>
        <Text variant={headingVariant} as={headingTag}>
          {heading}
        </Text>
        <Text variant="body-small-secondary" as="p">
          {guidance}
        </Text>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-2xl">
        {dials.map((dial) => (
          <CoreDialField key={dial.name} dial={dial} />
        ))}
      </div>
    </div>
  );

  // A sub-group is the block on its own — the rule and the spacing belong to the section it is in.
  // `children` is rendered in both arms rather than only the outer one: a sub-group with a
  // sub-group of its own is a shape nobody has today, and one that silently drew nothing would be
  // a bug nothing reports.
  if (nested) {
    return (
      <>
        {group}
        {children}
      </>
    );
  }

  return (
    <section className="mt-6 space-y-4 border-t border-stone-200 pt-6">
      {group}
      {children}
    </section>
  );
}
