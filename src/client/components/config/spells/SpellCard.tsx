/**
 * Spell Card
 *
 * One entry of the compendium: what it is called, what it costs, how far it reaches and what it
 * does (v4 systems/13, TICKET-SPL-01).
 *
 * **Deliberately one flat card rather than an expander.** `InlayCard` and `MaterialCard` collapse
 * because a family hides a ten-rung ladder; a spell has four short fields and nothing nested, and a
 * list of four hundred collapsed rows would hide the very text a User is scanning for. What keeps
 * that list usable is the panel's search and paging, not a fold.
 *
 * **An unstated field is drawn as unstated.** A blank range and an unpriced spell are real states
 * of the source workbook — six range cells are empty and one row's cost column holds a distance —
 * so the card says so instead of drawing a zero the ruleset does not contain.
 *
 * **The cost names the ruleset's own pools since TICKET-SPL-04** — `90 Mana`, or `90 Mana · 2
 * Stamina` for a spell priced in two. The phrase is `spellCostLabel`'s, resolved by `useSpellManager`
 * because the pool's *name* is a fact about the ruleset rather than about this spell.
 *
 * **Validates: v4 systems/13; v4.1 D3; Requirements 21.1-21.5**
 */

import type { Spell } from '#shared/types';
import { Card } from '../../ui/Card/Card';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { editAndDelete } from '../shared/rowActionItems';

interface SpellCardProps {
  spell: Spell;
  /** What this ruleset prices it at — `90 Mana`, `90 Mana · 2 Stamina`, or `unpriced` */
  cost: string;
  /** What the compendium is filtered by, marked in the name; blank marks nothing (TICKET-POL-05) */
  searchTerm?: string;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** What a field the ruleset leaves empty reads as — a statement of absence, not a substitute value */
const UNSTATED_LABEL = 'Not stated';

export function SpellCard({ spell, cost, searchTerm = '', onEdit, onDelete }: SpellCardProps) {
  const reach = spell.rangeTime === '' ? UNSTATED_LABEL : spell.rangeTime;

  return (
    <Card variant="elevated" className="p-3">
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1">
          <div className="flex items-baseline gap-3 flex-wrap">
            <Text variant="body" className="font-semibold">
              <Highlight text={spell.name} term={searchTerm} />
            </Text>
            <Text variant="body-small-secondary">{cost}</Text>
            <Text variant="body-small-secondary">{reach}</Text>
          </div>

          {spell.description && (
            <Text variant="body-small-secondary" as="p" className="mt-1">
              {spell.description}
            </Text>
          )}

          {/* Raw text until TICKET-SPL-03 turns its numbers into formula placeholders (v4 D4), so
              it is rendered rather than interpreted — and its absence is a state, not a blank */}
          {spell.effectTemplate === '' ? (
            <Text variant="body-small-secondary" as="p" className="mt-2 italic">
              No effect text.
            </Text>
          ) : (
            <Text variant="body-small" as="p" className="mt-2 whitespace-pre-wrap">
              {spell.effectTemplate}
            </Text>
          )}
        </div>

        {/* Four hundred rows, so the menu's name carries the spell's — what the two `aria-label`s
            were doing before it */}
        <Menu
          label={`Actions for ${spell.name}`}
          items={editAndDelete({
            onEdit: () => onEdit(spell.id),
            onDelete: () => onDelete(spell.id),
          })}
          className="shrink-0"
        />
      </div>
    </Card>
  );
}
