/**
 * Configuration Panel Shell
 *
 * The frame every configuration section shares: the no-ruleset notice, the header card carrying a
 * title, a description and the section's add controls, the amber notes saying what has to exist
 * elsewhere first, and the blocked-delete dialog every panel mounts.
 *
 * It was written out longhand in eight panels while `BaseSkillPanel` did the same job for two more
 * — and the two had already drifted apart (h3 against h4, `gap-6` against `space-y-6`), which is
 * the visual consistency Requirement 21.7 asks for going quietly wrong. One frame, eleven callers
 * (TICKET-DX-05).
 *
 * **This is a feature component, not a base one.** It composes `Card` / `Text` from
 * `components/ui` and owns every layout class here; no primitive gained a margin or a heading size
 * for it (Requirements 21.3, 21.5).
 *
 * What it deliberately does *not* own: the list, the cards, the form dialogs, and anything a
 * single section needs — those arrive as `children`, `actions` or `headerExtra`. A shell with a
 * boolean per panel would hide the differences rather than share the frame.
 *
 * **The search box is the one thing that went the other way, and the reason is worth stating**
 * (TICKET-POL-05). The rule above bans a prop named after *one* caller; a search box is the
 * opposite case — nearly every section wants the identical control in the identical
 * place, and the ones that pass nothing are the ones with no list to filter (`EquipmentLayoutPanel`
 * is a figure and `ProgressionConfigPanel` is two dials; each says so in its own
 * header). Left to `headerExtra` it would be a dozen-odd hand-written boxes each
 * drifting in width, label or placement, which is precisely the `BaseSkillPanel` divergence this
 * shell was written to end. So the shell owns the box, its placeholder and its layout; the panel
 * owns the term and what "matches" means for its own rows. See
 * {@link ConfigPanelShellProps.search}.
 *
 * **Validates: Requirements 21.4, 21.5, 21.7**
 */

import type { ReactNode } from 'react';
import type { SearchState } from '../../shared/useSearch';
import { Card } from '../../ui/Card/Card';
import { Input } from '../../ui/Input/Input';
import { Text } from '../../ui/Text/Text';
import { BlockedDeleteDialog } from './BlockedDeleteDialog';
import type { BlockedDelete } from './useGuardedDelete';

/**
 * Why a configuration section cannot be drawn
 *
 * Kept apart from the shell rather than folded into it as a flag, because a panel has to return
 * *before* building its children: `children` is evaluated at the call site, so a panel that reads
 * `config.materials` would still throw. The early return is also what narrows `config` for
 * TypeScript inside the panel.
 */
export function NoConfigurationNotice() {
  return (
    <Card className="p-6">
      <Text variant="body-secondary">
        No configuration loaded. Please initialize a configuration first.
      </Text>
    </Card>
  );
}

export interface ConfigPanelShellProps {
  /** The section's name — rendered as the page's `h2` */
  title: string;
  /** One line on what this section is for, beneath the title */
  description: ReactNode;
  /**
   * The section's own add controls, opposite the title.
   *
   * A `ReactNode` rather than a label/handler pair because Items offers two buttons, and one slot
   * that expresses both beats two props that express one each.
   */
  actions?: ReactNode;
  /**
   * What has to exist elsewhere before this section is usable — one amber note each.
   *
   * Strings rather than nodes: the box around them was itself copied seven times, so the shell
   * owns the box and the caller owns only the sentence.
   */
  prerequisites?: string[];
  /**
   * The section's search box — the term and the setter, or nothing (TICKET-POL-05).
   *
   * One object rather than two flat props, because neither half means anything without the other
   * and a shell handed only a term would draw a box nobody could type in. It is a `Pick` of
   * `useSearch`'s own state, so a panel writes `search={search}` and passes its whole search along.
   *
   * **Pass it only when there is something to search**, and judge that on the **unfiltered** list.
   * A box over a section with no rows is a control with nothing behind it; a box shown on the
   * *filtered* count disappears under the User's cursor at the first keystroke that matches
   * nothing, which is a trap rather than a tidy-up.
   *
   * There is no `placeholder` prop: the shell writes one from {@link ConfigPanelShellProps.title},
   * so every section spells its own hint the same way and none of them spells it at all.
   */
  search?: Pick<SearchState, 'term' | 'setTerm'>;
  /** Section-specific content inside the header card, below the title row */
  headerExtra?: ReactNode;
  /** A delete the store refused, or null (TICKET-REF-02) */
  blocked?: BlockedDelete | null;
  onCloseBlocked?: () => void;
  children?: ReactNode;
}

export function ConfigPanelShell({
  title,
  description,
  actions,
  prerequisites,
  search,
  headerExtra,
  blocked = null,
  onCloseBlocked,
  children,
}: ConfigPanelShellProps) {
  const searchLabel = `Search ${title.toLowerCase()}`;

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex flex-wrap justify-between items-start gap-4 mb-4">
          <div>
            <Text variant="h4" as="h2" className="mb-2">
              {title}
            </Text>
            <Text variant="body-secondary">{description}</Text>
          </div>
          {/* `shrink-0`: the description is the elastic half of this row. Without it the actions
              took the squeeze and "Add Stat" broke across two lines. The search box joins them on
              that side rather than between the title and the actions, so a long section name and a
              two-button add group cannot squeeze it to nothing; `flex-wrap` above drops the whole
              group onto its own line on a narrow viewport instead of stacking the buttons. */}
          {(search || actions) && (
            <div className="flex shrink-0 items-center gap-2">
              {search && (
                <Input
                  type="search"
                  // The placeholder is the visible affordance and an `aria-label` is what a screen
                  // reader gets, because a placeholder is not a label. Named for the section, so
                  // fourteen of these stay distinguishable — `Menu`'s rule for the same reason.
                  aria-label={searchLabel}
                  placeholder={searchLabel}
                  value={search.term}
                  onChange={(event) => search.setTerm(event.target.value)}
                  className="w-56"
                />
              )}
              {actions}
            </div>
          )}
        </div>

        {prerequisites?.map((prerequisite) => (
          <div
            key={prerequisite}
            className="mt-4 p-4 bg-amber/10 border border-amber rounded"
            role="note"
          >
            <Text variant="body-small" className="text-ink-700">
              {prerequisite}
            </Text>
          </div>
        ))}

        {headerExtra}
      </Card>

      {children}

      {onCloseBlocked && <BlockedDeleteDialog blocked={blocked} onClose={onCloseBlocked} />}
    </div>
  );
}
