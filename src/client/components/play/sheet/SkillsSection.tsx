/**
 * Skills Section
 *
 * Each skill's two numbers together (Concept 02, TICKET-SKL-03): the **level** it derives to, and
 * the **bonus** — the integer a Player actually adds to a roll — with the terms that produced them
 * spelled out beside the name.
 *
 * The weighted stats *are* itemised here, unlike before this ticket. They are a property of the
 * ruleset rather than something the Player changed, but a Player reading `+3` has no way to tell a
 * high stat from spent points without them, which is the question the breakdown exists to answer.
 * Every number comes from the calculator; this section multiplies nothing and — since
 * TICKET-SKL-04 moved the level's ceiling into the engine — rounds nothing either.
 *
 * **The spend handler is optional since TICKET-DM-05**, `StatsSection`'s change out of the same pool:
 * `invest-skill-points` is behind `requireCharacterPlayer`, so the table's DM reads all forty-odd
 * levels and bonuses with no way to move any of them.
 *
 * **The grid is searched, and the search is this component's own** (TICKET-CHAR-05). Three columns
 * were the answer to forty-eight rows and the User's feedback says they are not enough, so the
 * heading row carries a box: the term is `useSearch`'s, the marking is `ui/Highlight`, and the
 * sentence for a term that matches nothing is `noMatchesMessage` — the same three modules the
 * fifteen configuration sections use, reached from `components/shared/` and `components/ui/` rather
 * than from `components/config/`. What is deliberately *not* reused is `ConfigPanelShell`, which
 * owns the box on those pages: the sheet is not a configuration panel and has no shell, so this
 * section draws its own `Input` in its own heading row. One control, two frames — the shared thing
 * is what "matches" means and what a match looks like, which is the part that could drift.
 *
 * **The filter stops at this card.** `FocusSkillsSection` above is handed the ruleset's skills by
 * `CharacterSheet` and never sees this term, so filtering the grid cannot empty the three focus
 * pickers of options a Player still has to be able to choose from.
 *
 * **Nothing about a surviving row moves.** Level, bonus, contributions and the spend controls are
 * the same `CountRow` they were, filtered or not — and the budget those controls read is a prop, so
 * a point spent on a visible row closes `+` on the hidden ones exactly as it closes them on the
 * visible ones.
 *
 * **13.4 is struck** (TICKET-CHAR-05 review). It reads *"display equipment bonuses separately from
 * base values on the Character sheet"*, and this section does the opposite: a skill's equipment term
 * is folded inside `calculated.skillBonuses` by `calculateEquipmentSkillBonuses` and drawn as one
 * pre-summed secondary, never as its own contribution. `CountRow` **does** validate 13.4 and keeps
 * the citation — `StatsSection` hands it an `equipment` row of its own — which is the distinction
 * that made this one look right for as long as it did.
 *
 * **Validates: Concept 02; Requirements 21.1-21.5; v3 Req 42.7, 49.10; v4 systems/06 gap 3**
 */

import { noMatchesMessage } from '../../shared/searchEmptyMessage';
import { useSearch } from '../../shared/useSearch';
import { Card } from '../../ui/Card/Card';
import { Input } from '../../ui/Input/Input';
import { Text } from '../../ui/Text/Text';
import { CountRow } from '../shared/CountRow';
import { NoControlsNotice, POINTS_ARE_THE_PLAYERS } from '../shared/NoControlsNotice';
import type { PointBudgetView } from '../shared/pointBudgetView';
import type { SkillBreakdown } from './useCharacterSheet';

export interface SkillsSectionProps {
  skills: SkillBreakdown[];
  /**
   * The pool a point spent here comes out of — the very same one the stats spend (TICKET-RES-05)
   *
   * Null when there is none to show. It is *stated* in the sheet header rather than here, for
   * `StatsSection`'s reason: one pool governing three sections cannot sit inside one of them.
   */
  budget: PointBudgetView | null;
  /**
   * Spend or unspend a point on one skill, or absent when this reader may not (TICKET-DM-05)
   *
   * Budgeted since TICKET-RES-05, so these rows carry the same `canSpend` the stats do — the note
   * that used to stand here said this would happen the moment a ticket gave skills a pool, and this
   * is that ticket. **Absent for the table's DM**, for `StatsSection`'s reason and out of the same
   * pool: one budget pays for both, and neither half of it is the DM's to spend.
   */
  onChangeInvestedPoints?: (skillId: string, points: number) => void;
}

/**
 * The box's own name, and the hint inside it
 *
 * `ConfigPanelShell` writes this sentence from its section title; there is no shell here, so the
 * section writes it — the same words in the same order, because a Player who has searched the
 * configuration pages should meet the control they already know.
 */
const SEARCH_LABEL = 'Search skills';

/**
 * Why the grid has nothing in it, or null when it has something
 *
 * Two different facts and deliberately two different sentences (`useSearch`'s own argument): a
 * ruleset with no skills at all is a ruleset to go and configure, while a term matching none of
 * forty-eight is a term to retype. Telling a Player the first when the second is true says their
 * character has no skills, which is alarming and false.
 *
 * @param total How many skills the ruleset holds
 * @param shown How many survived the search
 * @param term What the User typed, for naming it back to them
 * @returns The sentence to draw instead of the grid, or null to draw the grid
 */
function emptyMessage(total: number, shown: number, term: string): string | null {
  if (total === 0) return 'This ruleset defines no skills.';
  if (shown === 0) return noMatchesMessage('skills', term);

  return null;
}

export function SkillsSection({ skills, budget, onChangeInvestedPoints }: SkillsSectionProps) {
  const search = useSearch();

  // Matched on the name and nothing else — `useSkillManager`'s predicate one mode over, for its
  // reason: a skill's other facts are numbers, and a Player hunting *Persuasion* mid-scene is
  // typing the word on the row rather than the level beside it
  const matching = skills.filter((skill) => search.matches(skill.name));
  const empty = emptyMessage(skills.length, matching.length, search.term);

  return (
    <Card className="p-6">
      {/* The heading and the box share a row, `ConfigPanelShell`'s placement: `flex-wrap` drops the
          box onto its own line on a narrow viewport rather than squeezing the heading, and `w-56`
          on the `Input` is the parent's width to give (Requirement 21.6) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Text variant="h4" as="h2">
          Skills
        </Text>

        {/* Judged on the **unfiltered** list, `ConfigPanelShell`'s rule: a box that vanished at the
            first keystroke matching nothing would take the cursor with it */}
        {skills.length > 0 && (
          <Input
            type="search"
            // The placeholder is the affordance and the `aria-label` is what a screen reader gets,
            // because a placeholder is not a label
            aria-label={SEARCH_LABEL}
            placeholder={SEARCH_LABEL}
            value={search.term}
            onChange={(event) => search.setTerm(event.target.value)}
            className="w-56"
          />
        )}
      </div>

      {/* `StatsSection`'s sentence from `StatsSection`'s constant — the pool is one pool */}
      {onChangeInvestedPoints === undefined && (
        <NoControlsNotice message={POINTS_ARE_THE_PLAYERS} />
      )}

      {empty !== null ? (
        <Text variant="body-small-secondary">{empty}</Text>
      ) : (
        // A grid, because the sheet keeps its skills as a table and a ruleset has a lot of them —
        // the Ducklets sheet has 48, which as one column is most of a page of scrolling to find
        // one row. `gap-x-8` and the rows' own rules keep the columns readable as columns.
        <div className="grid gap-x-8 md:grid-cols-2 xl:grid-cols-3">
          {matching.map((skill) => (
            <CountRow
              key={skill.id}
              size="sm"
              name={skill.name}
              // Why this row survived, marked in it — the highlighter the configuration cards use
              searchTerm={search.term}
              // The **level** leads the row, and it arrives whole: `STR × 0.2 + DEX × 0.1` lands on
              // 2.4 and the engine rounds it up to 3, because the sheet's own formula does
              // (`ROUNDUP(…) + invested`, TICKET-SKL-04). This row used to do that ceiling itself,
              // at the display edge, while the engine kept the fraction — the note that stood here
              // said moving it into the engine would be a rules change rather than a formatting
              // one, and SKL-04 is that rules change. **Nothing is rounded here.**
              total={skill.total}
              // The bonus is in the breakdown rather than on the row. It is the integer a Player
              // adds to a roll, but it is also `ceil(level / 5)` — so on a page of forty skills
              // it is a column of small numbers, where the level is what actually moves.
              secondary={{ label: 'bonus', value: skill.bonus }}
              invested={skill.invested}
              // No budget to spend from, or no standing to spend it — two reasons, one absence
              onAdjust={
                budget && onChangeInvestedPoints
                  ? (points) => onChangeInvestedPoints(skill.id, points)
                  : undefined
              }
              // `StatsSection`'s line, for the same pool and the same reason: an empty pool closes
              // `+` and leaves `−` open, because a point can always be taken back
              canSpend={(budget?.pointsRemaining.value ?? 0) > 0}
              contributions={[
                ...skill.statContributions,
                { label: 'invested', value: skill.invested, alwaysShow: true },
              ]}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
