/**
 * Column Header
 *
 * One `<th scope="col">` of a configuration table, drawn the way every configuration table draws
 * one. `<th className={headerCellStyles} scope="col"><Text …>Label</Text></th>` was spelled eight
 * times across MAT-04's two tables and `fallow dupes` called it a clone; TICKET-MAT-04 left it
 * standing at two on the abstract-on-the-third-instance rule and named the ticket that would owe
 * it. TICKET-ITEM-03 is that ticket — its template table makes four, and at forty-eight skill
 * columns the fourth table alone spells the pattern fifty-two times.
 *
 * **It knows nothing about which column it draws.** The label is `children`, so the thing
 * [configTable.style.ts](./configTable.style.ts)'s idiom rule 1 insists stays literal — *which
 * columns a table has* — is still written out literally at each call site. What is shared is the
 * cell's clothing, which is the same thing `headerCellStyles` already shared; this only stops each
 * caller re-assembling it.
 *
 * `className` is appended rather than replacing, because ITEM-03's Name column is the same header
 * cell **plus** the sticky-left treatment that keeps a row identifiable at the right-hand end of a
 * forty-eight column scroll. That is placement — Requirement 21.6's own carve-out — rather than a
 * second opinion about how a header looks.
 *
 * **Validates: Requirements 21.4, 21.5, 21.7**
 */

import type { ReactNode } from 'react';
import { Text } from '../../ui/Text/Text';
import { headerCellStyles } from './configTable.style';

export interface ColumnHeaderProps {
  /** The column's name, as the reader sees it */
  children: ReactNode;
  /** Placement only — the sticky treatment ITEM-03's Name column carries */
  className?: string;
}

export function ColumnHeader({ children, className = '' }: ColumnHeaderProps) {
  return (
    <th className={`${headerCellStyles} ${className}`.trim()} scope="col">
      <Text variant="body-small-secondary">{children}</Text>
    </th>
  );
}
