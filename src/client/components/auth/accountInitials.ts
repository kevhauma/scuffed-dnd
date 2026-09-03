/**
 * The two letters on the account avatar (TICKET-NAV-04)
 *
 * The beam carries the Account as a circle rather than as a spelled-out address
 * ([v4.1 D8](../../../../docs/v4.1_feedback/overview.md#d8--the-account-badge-is-a-menu-and-play-mode-has-two-destinations-user)),
 * and this is what goes inside the circle. Pure, and separate from the badge, because the interesting
 * part is the addresses that are not `ada@example.com`: a one-letter local part, a leading digit, a
 * non-Latin script, an address longer than the beam.
 *
 * **Alphanumerics only, and code points rather than UTF-16 units.** The naive reading of *"the first
 * two letters of the address"* is `email.slice(0, 2)`, which draws `A@` for `a@example.com`, `A.` for
 * `a.hopper@…`, and half a surrogate pair for an address starting outside the BMP. Filtering to
 * `\p{L}`/`\p{N}` skips the punctuation an address is full of, and `Array.from` splits on code points
 * so one glyph stays one glyph.
 *
 * **Uppercasing happens before the split, not after.** `ß`.toUpperCase() is `SS` — two glyphs from
 * one — so uppercasing a two-glyph result could hand back three. Uppercasing first means the slice
 * is the last word on how many glyphs the circle gets.
 *
 * No `Validates:` line, deliberately: 30.8 is about the *shell* making the address available, and
 * `AccountBadge` is the module that answers it. This one turns an address into two glyphs and would
 * read, wrongly, as the validator for a criterion whose whole subject it hides.
 */

/** A letter or a digit in any script — everything an email address separates with is neither */
const ALPHANUMERIC = /\p{L}|\p{N}/u;

/** How many glyphs the circle holds */
const GLYPH_COUNT = 2;

/**
 * The initials for an email address
 *
 * @param email - The signed-in Account's address
 * @returns Up to two uppercase glyphs; fewer only when the address holds fewer alphanumerics
 */
export function accountInitials(email: string): string {
  const uppercased = email.toUpperCase();
  const characters = Array.from(uppercased);
  const glyphs = characters.filter((character) => ALPHANUMERIC.test(character));
  const firstTwo = glyphs.slice(0, GLYPH_COUNT);

  return firstTwo.join('');
}
