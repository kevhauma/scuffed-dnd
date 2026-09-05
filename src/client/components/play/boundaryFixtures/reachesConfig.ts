/**
 * A play-mode module reaching into `components/config/` — the crossing `play-does-not-reach-into-config`
 * refuses (TICKET-CHAR-05 review)
 *
 * Not real code and never imported by anything: `boundaryFixtures/` is excluded from the enforcing
 * config and exists so [`architecture/boundaries.test.ts`](../../../../../architecture/boundaries.test.ts)
 * can prove the rule fires rather than trusting that it would. Without a fixture a rule that matches
 * nothing and a rule that is written wrong look identical from the outside.
 *
 * The import below is deliberately the exact one CHAR-05 declined to write: the sheet wanted
 * `noMatchesMessage`, found it under `config/`, and the answer was to **move** the module to
 * `components/shared/` rather than to reach across. That reasoning lived in four documents and was
 * enforced by nothing until this fixture and its rule.
 */

import { ConfigEmptyState } from '../../config/shared/ConfigEmptyState';

export const reaches = ConfigEmptyState;
