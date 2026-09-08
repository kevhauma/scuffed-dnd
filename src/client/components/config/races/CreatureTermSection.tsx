/**
 * One creature vocabulary, as a headed section with its own Add button (TICKET-RACE-06)
 *
 * Types and Sizes were two near-identical blocks written out twice in `RacesConfigPanel`, differing
 * in four strings and which manager they were handed. TICKET-RACE-06 added a third surface to that
 * panel's `headerExtra` — the two core dials — and the panel crossed 180 lines, so the pair that was
 * already duplicated is the one that leaves: the instances differ in **data**, not behaviour, which
 * is the case the *abstract on the third instance* rule excludes.
 *
 * It renders the vocabulary's own sentence and the empty state as **the caller's words**, because
 * they are not the same sentence — a type is a kind and a size is an ordering, and RACE-05 made that
 * order an axis with its own ↑ ↓ controls. What is shared is the frame.
 *
 * A **feature** component: it owns its layout and composes `Button`, `Text` and `CreatureTermTable`.
 * The dialog stays on the panel, because both vocabularies share one dialog component and a section
 * that rendered its own would be two dialogs where the panel has two already.
 *
 * **Validates: Requirements 21.4, 21.5, 21.7**
 */

import { Button } from '../../ui/Button/Button';
import { Text } from '../../ui/Text/Text';
import { CreatureTermTable } from './CreatureTermTable';
import type { CreatureTermsManager } from './useCreatureTerms';

export interface CreatureTermSectionProps {
  /** What the section is called */
  heading: string;
  /** The sentence under the heading, in this vocabulary's own words */
  guidance: string;
  /** What the Add button says */
  addLabel: string;
  /** What the table is called, for its caption and its accessible name */
  subject: string;
  /** What to say when the vocabulary is empty */
  emptyMessage: string;
  /** The vocabulary's own manager, from `useCreatureTerms` */
  manager: CreatureTermsManager;
}

export function CreatureTermSection({
  heading,
  guidance,
  addLabel,
  subject,
  emptyMessage,
  manager,
}: CreatureTermSectionProps) {
  return (
    <section className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <Text variant="h5" as="h3">
            {heading}
          </Text>
          <Text variant="body-small-secondary" as="p">
            {guidance}
          </Text>
        </div>
        <Button variant="secondary" onClick={manager.handleAdd} className="shrink-0">
          {addLabel}
        </Button>
      </div>
      {/* Zero rows is the caller's sentence, never a header row over nothing — idiom rule 8 */}
      {manager.terms.length === 0 ? (
        <Text variant="body-small-secondary" as="p">
          {emptyMessage}
        </Text>
      ) : (
        <CreatureTermTable
          subject={subject}
          terms={manager.terms}
          onEdit={manager.handleEdit}
          onDelete={manager.handleDelete}
          onMove={manager.handleMove}
        />
      )}
    </section>
  );
}
