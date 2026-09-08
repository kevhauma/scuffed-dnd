/**
 * A link that navigates rather than acts (TICKET-STAT-06)
 *
 * One class string, four callers. It was written out three times — `rulesets.style.ts`'s
 * `openLinkStyles`, `StartSessionForm`'s private `linkStyles`, and inline in `JoinSessionPanel` —
 * and TICKET-STAT-06 was about to make it four when it sent `/config/stats` to `/config/archetypes`.
 * *The third caller is a debt the ticket that creates it pays*, so the fourth pays it here.
 *
 * It lives under `components/shared/` rather than in any one feature's `.style.ts` because that is
 * what it is: `rulesets/` cannot lend a style to `sessions/`, and `config/` cannot borrow one from
 * either. `modifierBadges.style.ts` beside it is the same idea for the same reason.
 *
 * **Why a link is not a `Button`.** A `Button variant="link"` would say *this acts* in the markup a
 * screen reader reads and *this navigates* in the styling a sighted reader sees. The medieval theme
 * gives a navigating link `royal` and an underline, and the base library deliberately has no `Link`
 * primitive — TanStack's `<Link>` is the element, and this is what it wears.
 *
 * **Validates: Requirements 21.4, 21.7; Requirement 22.4**
 */

/** A link that navigates rather than acts, so it is not dressed as a button */
export const inlineLinkStyles = 'font-heading text-sm text-royal underline underline-offset-4';
