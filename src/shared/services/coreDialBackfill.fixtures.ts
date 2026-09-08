/**
 * A test ruleset that already states every core dial (TICKET-CORE-02)
 *
 * Eight fixtures across the two roots are written as *whole documents* that must survive a round
 * trip unchanged — export → import → export, LocalStorage in and out, the server's stored form and
 * back. The backfill deliberately completes any of them that is missing a dial, which would make
 * every one of those comparisons fail on entries nobody typed. Rather than teaching each assertion
 * to expect four constants and two curves it does not care about, each fixture is **completed
 * first**, so the round trip is an identity again and Req 1.4-1.6 is asserted on a ruleset that
 * holds all eight — which is exactly the case the ticket asks to be byte-identical.
 *
 * **The ids are stable**, which is the whole reason this exists rather than a bare
 * `backfillCoreDials` call at each site: the seed builders mint a fresh `crypto.randomUUID()` per
 * call, so a fixture completed twice would be two different documents and a `toEqual` between them
 * would fail on ids alone. Naming them after the dial makes a failing diff readable as well.
 */

import type { Configuration, Constant, Curve } from '../types/config';
import { backfillCoreDials } from './coreDialBackfill';

/** What a fixture's copy of a dial is called, so two completions of one fixture are one document */
function fixtureId(name: string): string {
  return `fixture-dial-${name}`;
}

/** The same dial, with an id a test can predict */
function stableConstant(constant: Constant): Constant {
  return { ...constant, id: fixtureId(constant.name) };
}

/** The same curve, with predictable ids on the table and on every column */
function stableCurve(curve: Curve): Curve {
  return {
    ...curve,
    id: fixtureId(curve.name),
    columns: curve.columns.map((column) => ({
      ...column,
      id: fixtureId(`${curve.name}-${column.name}`),
    })),
  };
}

/**
 * A configuration with every missing core dial added, at stable ids
 *
 * A dial the fixture already states is left exactly as it is, id included — the backfill adds only,
 * and this re-ids nothing it did not add, because a test that states its own `bonus_divider` is
 * usually stating it in order to assert something about that entry.
 *
 * @param config The fixture as it is written
 * @returns The same ruleset, complete
 */
export function withCoreDials(config: Configuration): Configuration {
  const stated = config.constants ?? [];
  const statedCurves = config.curves ?? [];
  const filled = backfillCoreDials(config);

  const constants = (filled.constants ?? []).map((constant) => {
    const wasStated = stated.some((existing) => existing.name === constant.name);
    return wasStated ? constant : stableConstant(constant);
  });

  const curves = (filled.curves ?? []).map((curve) => {
    const wasStated = statedCurves.some((existing) => existing.name === curve.name);
    return wasStated ? curve : stableCurve(curve);
  });

  return { ...filled, constants, curves };
}
