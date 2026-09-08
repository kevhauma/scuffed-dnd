/**
 * Stats Configuration Panel
 *
 * The one place every numeric axis is defined (Concept 01, TICKET-STAT-02). Stats replaced the
 * v1 main-skill/stat split, so "add a Sanity stat" is one record here rather than two records in
 * two sections.
 *
 * Reordering is offered twice on purpose: dragging is what the concept page describes, and the
 * per-card arrows are the same operation for anyone not using a mouse. Both end in the hook's
 * `handleReorder` and so in the one store action, which is what keeps `order` and the array from
 * drifting apart.
 *
 * **The page ends with the `point_buy` table** (TICKET-STAT-06, v4.2 D2). It is the exchange rate
 * between points spent and stat levels gained — the one dial the engine reads about the stats above
 * it — and it lived in a generic Curves list under a name the User had to know until CORE-02 took it
 * off that list entirely. `CoreCurveSection` draws it: the same `CurveGrid`, the same store actions,
 * and the archetype connection stated, because the three columns are affinity *names* rather than a
 * scale and are meaningless without it.
 *
 * **It is in `children`, below the list, rather than in `headerExtra`** — which is where Races and
 * Skills put their *scalar* dial fields. A grid is a full-width table with its own controls and its
 * own dialog; the header card already carries a title, a description, a search box and an add
 * button. `CoreCurveSection`'s docblock records that as rule 3 of the idiom TICKET-RES-06 follows.
 *
 * **Validates: Concept 01; Concept 03; Concept 06; Requirements 3.1, 21.1-21.5, 23**
 */

import { Link } from '@tanstack/react-router';
import { POINT_BUY_CURVE } from '#shared/engine/coreDials';
import { inlineLinkStyles } from '../../shared/link.style';
import { noMatchesMessage } from '../../shared/searchEmptyMessage';
import { Button } from '../../ui/Button/Button';
import { Text } from '../../ui/Text/Text';
import { CoreCurveSection } from '../curves/CoreCurveSection';
import { ConfigEmptyState } from '../shared/ConfigEmptyState';
import { ConfigPanelShell, NoConfigurationNotice } from '../shared/ConfigPanelShell';
import { StatCard } from './StatCard';
import { StatFormDialog } from './StatFormDialog';
import { useStatManager } from './useStatManager';

export function StatsConfigPanel() {
  const {
    config,
    currentStats,
    matchingStats,
    search,
    availableSkillCodes,
    isDialogOpen,
    closeDialog,
    editingStatId,
    form,
    isDerived,
    warnings,
    handleAdd,
    handleEdit,
    handleDelete,
    handleSave,
    handleMove,
    dragHandlers,
    attemptDelete,
    blocked,
    dismissBlocked,
  } = useStatManager();

  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Stats"
      description="Every numeric axis a character is measured on. A stat takes invested points, or derives its value from a formula — and a resource stat's value is a maximum the character spends against."
      actions={
        <Button variant="primary" onClick={handleAdd}>
          Add Stat
        </Button>
      }
      search={currentStats.length > 0 ? search : undefined}
      headerExtra={
        currentStats.length > 1 && (
          <Text variant="muted">
            Drag a stat, or use its arrows, to change the order it appears in everywhere.
          </Text>
        )
      }
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      {currentStats.length === 0 && (
        <ConfigEmptyState message="No stats configured yet. Click 'Add Stat' to create your first stat." />
      )}

      {currentStats.length > 0 && matchingStats.length === 0 && (
        <ConfigEmptyState message={noMatchesMessage('stats', search.term)} />
      )}

      {matchingStats.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* `index` is the stat's place in the **whole** list, not in what survived the search —
              reordering means the same thing filtered as unfiltered, or the arrows would move a
              different stat depending on what was typed (TICKET-POL-05) */}
          {matchingStats.map(({ stat, index }) => {
            const { isDragging, ...drag } = dragHandlers(index);
            return (
              // The wrapper carries no role: dragging is the mouse path, and the card's own
              // move buttons are the keyboard one
              <div key={stat.id} {...drag} className={isDragging ? 'opacity-50' : ''}>
                <StatCard
                  stat={stat}
                  searchTerm={search.term}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onMove={handleMove}
                  canMoveUp={index > 0}
                  canMoveDown={index < currentStats.length - 1}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* The one dial the engine reads about the stats above, on the page it governs (v4.2 D2).
          Below the list rather than in `headerExtra`, because a table is not a field. */}
      <CoreCurveSection dial={POINT_BUY_CURVE} attemptDelete={attemptDelete}>
        <Text variant="body-small-secondary" as="p">
          The three columns are archetype affinities, not a scale: a character's{' '}
          <Link to="/config/archetypes" className={inlineLinkStyles}>
            archetype
          </Link>{' '}
          tags each stat <span className="font-mono">main</span>,{' '}
          <span className="font-mono">sub</span> or <span className="font-mono">non</span>, and that
          tag names the column their spent points are priced through.
        </Text>
      </CoreCurveSection>

      <StatFormDialog
        isOpen={isDialogOpen}
        isEditing={!!editingStatId}
        form={form}
        availableSkillCodes={availableSkillCodes}
        config={config}
        isDerived={isDerived}
        warnings={warnings}
        onClose={closeDialog}
        onSave={handleSave}
      />
    </ConfigPanelShell>
  );
}
