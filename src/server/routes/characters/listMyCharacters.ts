/**
 * `GET /api/characters` — every character of yours, and where each one plays (v3 Req 40.7)
 *
 * **IO-04's uploads finally have a surface.** That ticket wrote `character` rows with no table and
 * its own review flagged what it had left behind: nothing listed them, nothing deleted them, and the
 * cascade from `game_session` could never fire for a row at no table. They were counted once in the
 * upload's answer and then invisible. This route is the *readable* half of closing that; the
 * `ruleset_id` column added in migration 0005 is the *deletable* half.
 *
 * **Scoped by the caller, so there is no id to guard** — `listRulesets` and `listSessions` are the
 * precedent, and the scoping is the repository's `WHERE owner_account_id = ?` rather than a filter
 * applied after a broader read.
 *
 * ## It used to answer only the unseated ones, and here is why it no longer does
 *
 * The decision this route was written with is worth stating before it is answered, because it was
 * made deliberately and the reader deserves the argument rather than the conclusion. It read: *a
 * character at a table is read through that table (`GET /api/sessions/:id/characters`), where the
 * answer includes the other players' — and a combined "everything of mine everywhere" list would be
 * a fourth way to reach a session character with a fourth set of visibility rules to keep in step.*
 *
 * [v4.1 D8](../../../../docs/v4.1_feedback/overview.md#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user)
 * overturns it, and the answer is that **listing a character is not reading one**. Nothing about how
 * a sheet is fetched has moved: a seated character is still read through its session — one document
 * by `readCharacter` under `requireCharacterWriter`, the table's roster by `listCharacters` under
 * `requireMember` — and this route still hands back no character it does not own. What it adds is one owner-scoped query — *which characters are mine, and where do
 * they play* — and one owner-scoped query is **one** visibility rule, not a fourth. The worry was
 * right about the risk and wrong about the count: four *reads* of a session character would indeed be
 * four rule sets to keep in step; a roster of my own rows is the same rule the unseated list already
 * applied, with one predicate fewer.
 *
 * The limit that keeps that true: this must never grow into a session-character read. It answers
 * with the caller's **own** rows and a table name each, never another Member's character and never a
 * fuller document than a list needs — {@link MyCharacterListing} is the shape that says so.
 *
 * **Validates: v3 Req 32.1, 36.5, 40.7**
 */

import type { MyCharacterListing } from '#shared/types/api';
import { requireAccount } from '../../auth/guards';
import { defineHandler } from '../../http/pipeline';
import {
  listCharactersForAccount,
  listTablesOfAccountCharacters,
} from '../../repositories/characterRepository';
import { toCharacterDocument, toMyCharacterSession } from './characterPayloads';

export const listMyCharacters = defineHandler((context): MyCharacterListing => {
  const account = requireAccount(context);

  // Both halves go through a mapper, so what reaches the wire is what this module named rather than
  // whatever column the row happens to carry
  const rows = listCharactersForAccount(account.id);
  const tables = listTablesOfAccountCharacters(account.id);

  return { characters: rows.map(toCharacterDocument), sessions: tables.map(toMyCharacterSession) };
});
