/**
 * What a searched list says when its term matched nothing
 *
 * Fifteen sections filter a list and fourteen of them showed the same sentence with a different
 * noun in it. That is the `NoControlsNotice` shape again — copies differing in **data** rather than
 * behaviour — and the third-caller rule obliges the ticket that creates the debt to pay it, so this
 * is the one copy (TICKET-POL-05, review).
 *
 * It matters more than deduplication usually does, because `fallow`'s clone detector cannot see a
 * one-line duplicate and the drift had already started: one panel said *"No materials match"* about
 * a filter that ran over **categories**, and another spelled the sentence twice off two differently
 * named terms.
 *
 * **It lives beside {@link useSearch} rather than under `config/` since TICKET-CHAR-05**, which put
 * the same search over the character sheet's skills grid. The sentence was never configuration-
 * specific — it names a noun and a term — and a play component reaching into `components/config/`
 * for one line would have been the first cross-mode import in the tree. Its neighbour was already
 * here for exactly that reason: `useSearch`'s own header calls itself the thing both modes call.
 *
 * **Not a component.** The configuration panels render `ConfigEmptyState`, which owns how an empty
 * card looks, and the sheet's skills grid renders a `Text`; this owns only the words, so a section
 * with its own shape (Items narrows twice) can compose the sentence rather than inherit a layout.
 */

/**
 * "No <noun> match "<term>"."
 *
 * @param noun - What the section lists, plural and lower case, as a User would say it — `items`,
 *   `dice ladders`, `passive abilities`. Name what was actually *filtered*: a page that searches
 *   categories and shows their materials says `categories`.
 * @param term - What the User typed, trimmed or not — this trims it
 * @returns The sentence for the empty card
 */
export function noMatchesMessage(noun: string, term: string): string {
  const wanted = term.trim();

  return `No ${noun} match "${wanted}".`;
}
