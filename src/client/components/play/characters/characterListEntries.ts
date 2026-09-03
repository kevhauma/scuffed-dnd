/**
 * One row of *My Characters*, wherever the character lives (TICKET-CHAR-06)
 *
 * The page shows two kinds of character in one list — the ones in this browser and the ones on the
 * signed-in Account — and the whole of what makes a row different is here, as pure functions the
 * hook calls. Two of the differences are worth stating, because they are decisions rather than
 * details:
 *
 * **An Account row carries no level and no races.** Those are derived against the ruleset a
 * character is priced by, and this page holds only whichever ruleset the browser has open — which is
 * that character's table's Snapshot approximately never. A level derived against the wrong rules is
 * a *wrong number*, which is worse than a missing one, so the sheet computes them once it has the
 * right rules and the card says only where the character plays.
 *
 * **An Account character at no table cannot be opened**, and that is v4.1 D8's shape rather than an
 * oversight — see {@link CharacterListEntry.canOpen}.
 *
 * **Validates: v3 Req 40.7**
 */

import { calculateCharacterLevel } from '#shared/engine/characterSummary';
import { type CharacterDocument, type MyCharacterSession, SESSION_STATUS } from '#shared/types/api';
import type { Character } from '#shared/types/character';
import type { Configuration } from '#shared/types/config';
import { type DerivedValue, toDerivedValue } from '../shared/derivedValue';

/** What a card prints under the name when this browser holds the rules to derive it */
export interface CharacterListSummary {
  /** Curve-derived since TICKET-RES-01, so it can fail the way any derived value can */
  level: DerivedValue;
  raceNames: string[];
}

/**
 * A character as the list renders it, whichever home it came from
 *
 * **There is no `home` field**, and its absence is deliberate: a first draft carried one, `fallow`
 * reported it as an export nothing consumed, and it was right. Nothing renders *which store this row
 * came from* — what a reader wants is **where the character plays**, which {@link where} says in
 * words, and what the card can do about it, which the two flags say. A tag nobody reads is a second
 * fact to keep true.
 */
export interface CharacterListEntry {
  id: string;
  name: string;
  /** Which game it is in, in words — never a blank, because a blank is not an answer */
  where: string;
  /**
   * Whether there is a sheet to open
   *
   * True for a browser character and for one at a table; **false for an Account character at no
   * table**, which has no sheet to reach. `characterStore.openTableCharacter` refuses one
   * deliberately (v3 Req 36.5): its rules would be the browser's rather than a Snapshot, and every
   * write on the sheet would meet the routes' refusal. An honest *Not in a game* beats a page whose
   * every control fails. Playing one against the Ruleset it was built on is a feature, not a line in
   * this ticket.
   */
  canOpen: boolean;
  /** Only a browser character; the Account's are deleted on `/rulesets`, where the cascade is explained */
  canDelete: boolean;
  /** `null` for an Account row — see the header for why a wrong number is worse than none */
  summary: CharacterListSummary | null;
}

/** What a character in this browser says about where it lives */
const IN_THIS_BROWSER = 'In this browser';

/** …and what one on the Account that sits at no table says (v3 Req 40.7) */
const NOT_IN_A_GAME = 'Not in a game';

/** The fallback for a seated character whose table the listing did not name — belt and braces */
const IN_A_GAME = 'In a game';

/**
 * The characters in this browser, priced by whichever ruleset is open
 *
 * @param characters The roster `characterStore` holds
 * @param config The open ruleset, or `null` when there is none
 * @returns One entry each, in the order the store holds them
 */
export function browserEntries(
  characters: Character[],
  config: Configuration | null
): CharacterListEntry[] {
  const races = config?.races ?? [];

  return characters.map((character) => {
    // **Deliberately not `resolveRaces` (TICKET-RACE-04), and this is the only surface where that
    // is true.** The Kernel's resolver *drops* a pick naming a race the ruleset no longer defines
    // and caps the list at `const.race_count`, because it feeds the blend — and both are wrong for
    // a roster. A card is the one place a Player looks to find out that a character is stale, so it
    // names every id the character actually holds and says `Unknown race` where the ruleset can no
    // longer answer. Swapping this for `resolveRaces` would make a broken character look tidy.
    const raceNames = character.raceIds.map(
      (raceId) => races.find((race) => race.id === raceId)?.name ?? 'Unknown race'
    );
    const level = config ? calculateCharacterLevel(character, config) : undefined;

    return {
      id: character.id,
      name: character.name,
      where: IN_THIS_BROWSER,
      canOpen: true,
      canDelete: true,
      summary: { level: toDerivedValue(level), raceNames },
    };
  });
}

/**
 * The characters on the Account, each naming the game it plays in
 *
 * @param documents What `GET /api/characters` answered with
 * @param sessions The tables those characters sit at, named once each
 * @returns One entry per document, newest first as the server ordered them
 */
export function accountEntries(
  documents: CharacterDocument[],
  sessions: MyCharacterSession[]
): CharacterListEntry[] {
  return documents.map((row) => {
    const table = sessions.find((candidate) => candidate.id === row.sessionId) ?? null;

    return {
      id: row.id,
      name: row.name,
      where: whereItPlays(row.sessionId, table),
      canOpen: row.sessionId !== null,
      canDelete: false,
      summary: null,
    };
  });
}

/**
 * How a row says which game it is in
 *
 * An archived table is said out loud rather than hidden: the campaign is over, the sheet is still
 * readable, and a character that vanished from its Player's own roster would be the silent-missing
 * case v3 Req 40.7 exists to refuse.
 *
 * @param sessionId The table the character sits at, or `null` for one at none
 * @param table That table as the listing named it, or `null` when it named none
 * @returns The sentence the card prints
 */
function whereItPlays(sessionId: string | null, table: MyCharacterSession | null): string {
  if (sessionId === null) return NOT_IN_A_GAME;
  if (table === null) return IN_A_GAME;

  return table.status === SESSION_STATUS.ARCHIVED ? `${table.name} (archived)` : table.name;
}
