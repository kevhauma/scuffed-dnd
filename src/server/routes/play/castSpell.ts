/**
 * `POST /api/characters/:id/cast-spell` — spend what a learned spell costs (TICKET-SPL-02)
 *
 * A **resource spend, not a roll**: no dice are involved, so server-resolved rolls are untouched,
 * and whatever a spell's effect text says about rolling stays a Player-driven roll on the existing
 * roll surface.
 *
 * This said the rule *"ends in the same `adjustResourceValue` a hand-typed deduction goes through"*
 * until TICKET-SPL-04, and it no longer does: a spell can name several pools, so
 * [`spendSpellCost`](../../../shared/services/playerActions.ts) checks every cost and then writes
 * **once**, rather than chaining a clamped adjustment per pool. The visible consequence is that a
 * pool standing above a fallen maximum is left where it is instead of being quietly pulled down by
 * casting — v3 Req 41.2's second clause, and the same rule RES-03 states for a hand-typed write.
 *
 * **The body names one id, and the server derives the rest** (TICKET-SPL-04). It used to carry a
 * `statId` as well, on the ruling that the Player picks the pool at cast time; a spell carries its
 * own `{ resourceStatId, amount }` costs now, so **which pools this cast spends and how much of each
 * is read off the session's Snapshot** — v3 Req 45.1, the server trusting no derived value in a
 * request body. The one id left is checked for *shape* here and for *meaning* by the Kernel, the
 * split `playPayloads` draws between "is this an id" and "is this id allowed".
 *
 * The Event's `target` is the spell, and `before`/`after` are the pools' values joined, which is what
 * makes the log read as *casting Fireball took Mana from 190 to 40*.
 *
 * **This module became a clone of its two siblings in TICKET-SPL-04, and stays one.** Dropping
 * `statId` left it reading the same `SpellRequest` behind the same guard as `learnSpell` and
 * `unlearnSpell`, which took `fallow`'s clone group from two instances to three — the point at which
 * the third-caller rule would normally say extract. It does not apply here, and the reason is a
 * **structural check**, not a taste: `playerRules.test.ts` asserts **one route module per
 * `PLAYER_ACTION` value**, so collapsing three into a shared factory fails outright. Where the
 * third-caller rule and a structural check disagree, the check wins and the docblock says which of
 * the two put the code there (the LIVE-04 precedent). `unlearnSpell` carries the same note.
 *
 * *(An earlier draft of this paragraph defended the duplication as keeping the guard visible to
 * `routeGuards.test.ts`'s per-module scan. That reasoning is wrong — a shared factory would contain
 * `defineHandler(` and call the guard, so that scan would stay green. `playerRules.test.ts` is the
 * check that actually forbids it.)*
 *
 * **Validates: v3 Req 41.2, 41.5, 41.6, 45.1; v4 systems/13 gap 3**
 */

import { spendSpellCost } from '#shared/services/playerActions';
import { PLAYER_ACTION, type SpellRequest } from '#shared/types/api';
import { requireAccount, requireCharacterPlayer } from '../../auth/guards';
import { defineHandler } from '../../http/pipeline';
import { characterIdFrom } from '../characters/characterPayloads';
import { applyPlayerAction, idFrom } from './playPayloads';

export const castSpell = defineHandler(async (context) => {
  const account = requireAccount(context);

  const body = await context.json<SpellRequest>();
  const spellId = idFrom(body?.spellId, 'spellId');

  // Guarded after the body so no `await` sits between this read and the write — see `playPayloads`
  const row = requireCharacterPlayer(context, characterIdFrom(context.url));

  return applyPlayerAction(account.id, row, PLAYER_ACTION.CAST_SPELL, spellId, (character, rules) =>
    spendSpellCost(character, rules, spellId)
  );
});
