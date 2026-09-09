/**
 * Progression Configuration Panel
 *
 * The two ends of the growth loop, on one page: **`xp_thresholds`** says what a level costs and
 * **`points_per_level`** says what a level is worth. XP buys levels, levels buy points, and until
 * TICKET-RES-06 neither number had a home — `points_per_level` funds stat *and* skill investment
 * from one shared budget (TICKET-RES-05), so it belongs to neither `/config/stats` nor
 * `/config/skills`, and the XP curve sat in a generic Curves list under a name the User had to know
 * until TICKET-CORE-02 took it off that list entirely.
 *
 * **This is the one section with no list of its own**, which is why it composes `ConfigPanelShell`
 * with no `actions` and no `search`: there is nothing here to add or to filter. It is still the
 * shell, because a section that drew its own header card would be the `BaseSkillPanel` divergence
 * again — and because the shell owns the no-ruleset notice and the one blocked-delete dialog, which
 * this page needs for a refused column removal on the curve.
 *
 * **The field is in `headerExtra` and the grid is in `children`**, which is
 * [`CoreCurveSection`](../curves/CoreCurveSection.tsx)'s rule 3 rather than a choice made here: a
 * scalar dial group sits in the header card beside the section's own description, and a table is a
 * full-width thing with its own controls and its own dialog.
 *
 * **Nothing on this page computes a level.** `characterSummary.ts` derives one from experience
 * through this very curve, at read time, and there is no stored level anywhere (v3 Req 42.2). What
 * the page edits is the ruleset; every open sheet re-derives.
 *
 * Its store reads go through [`useProgressionManager`](./useProgressionManager.ts), which is four
 * lines and is still a hook: *panels don't hold logic* has no *unless it is small* arm, and one
 * panel subscribing directly is the exception the next reader copies.
 *
 * **Validates: Requirements 19.4, 21.4, 21.5, 21.7, 23; Concept 06; Concept 20**
 */

import { Link } from '@tanstack/react-router';
import { POINTS_PER_LEVEL, XP_THRESHOLDS_CURVE } from '#shared/engine/coreDials';
import { inlineLinkStyles } from '../../shared/link.style';
import { Text } from '../../ui/Text/Text';
import { CoreCurveSection } from '../curves/CoreCurveSection';
import { ConfigPanelShell, NoConfigurationNotice } from '../shared/ConfigPanelShell';
import { CoreDialGroup } from '../shared/CoreDialGroup';
import { useProgressionManager } from './useProgressionManager';

export function ProgressionConfigPanel() {
  const { config, blocked, attemptDelete, dismissBlocked } = useProgressionManager();

  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Progression"
      description="What a level costs, and what a level is worth. Experience buys levels through the table below; each level buys the points a character spends on stats and skills alike."
      headerExtra={
        <CoreDialGroup
          heading="Level rules"
          guidance="The number the engine reads when it works out what a character may spend. Zero is a ruleset where levels grant nothing at all."
          dials={[POINTS_PER_LEVEL]}
        />
      }
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      {/* The other end of the loop, below the header rather than in it, because a table is not a
          field (CoreCurveSection rule 3) */}
      <CoreCurveSection dial={XP_THRESHOLDS_CURVE} attemptDelete={attemptDelete}>
        <Text variant="body-small-secondary" as="p">
          The rows are cumulative totals, not what the level itself cost: a character sits at the
          highest level their experience has reached. Nothing stores a level — every{' '}
          <Link to="/play" className={inlineLinkStyles}>
            character
          </Link>{' '}
          derives theirs from this table each time it is read, so an edit here re-levels the whole
          table at once.
        </Text>
      </CoreCurveSection>
    </ConfigPanelShell>
  );
}
