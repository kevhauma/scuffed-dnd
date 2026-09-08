/**
 * A ruleset missing a core dial gains it on read (TICKET-CORE-02)
 *
 * Every export written before v4.2, every hand-edited file, and every ruleset row stored before the
 * registry landed can arrive without one of the numbers a calculator reads by name. Until now that
 * was silent: `namedConstant`'s fallback filled the gap, so `skillCalculator.ts` divided by 5 and
 * `races.ts` blended two lineages because those literals happened to be in the source, with nothing
 * on any screen saying so. This is the other half of
 * [`coreDialProtection.ts`](../engine/coreDialProtection.ts): the store refuses to *take* a dial
 * away, and this puts back the ones a document never had, so what the User sees on the page and
 * what the engine computes with are the same number.
 *
 * ## Three rules, and the third is the one to read twice
 *
 * - **It adds only.** A dial the document already states is left exactly as it is — the same value
 *   the User set, even when that value equals the seed, and the same id, display name, description
 *   and unit. Nothing is normalised, repaired or reordered.
 * - **It never invents.** The values come from
 *   [`freshConfiguration.ts`](./freshConfiguration.ts)'s own builders, so a backfilled ruleset and a
 *   fresh one state the identical number and there is no second seed table to drift.
 *
 *   It does, in exactly one case, **change what the engine computes**. The four constant seeds each
 *   equal the fallback their reader was already using, so completing a document moves no number. The
 *   `point_buy` curve is the exception: `pointBuy.ts` priced a missing curve **1:1**, and the seed is
 *   Concept 06's table, so a pre-v4.2 ruleset that never had the curve opens repriced. That is the
 *   accepted consequence of D1 rather than an oversight — a dial the engine reads should not be
 *   absent — and it is recorded on TICKET-ARC-02, whose note documented the 1:1 fallback as
 *   permanent.
 * - **A dial set to an *unusable* value is not a missing dial.** `race_count: 2.5` stays 2.5 and is
 *   [reported by `validateConfiguration`](../engine/validator.ts) rather than silently overwritten:
 *   the reader falls back for it, which is a defect the User can see and fix, where a rewrite would
 *   be the app changing a number they typed without asking.
 *
 * ## What is deliberately *not* backfilled
 *
 * **The two focus dials**
 * ([v4.2 D4](../../../docs/v4.2_core_dials/overview.md#d4--the-focus-dials-are-exempt-from-seeding-because-unset-is-a-real-answer)).
 * They are read through `optionalConstant`, whose whole purpose is telling *unset* from *set to
 * whatever the neutral value would have been*, so seeding them would switch focus skills on for
 * every ruleset that has never mentioned them — a change to what characters compute, dressed as a
 * repair. `SEEDED_CONSTANT_DIALS` already excludes them, so this needs no rule of its own: the
 * exemption is expressed once, in the registry, by *how the dial is read*.
 *
 * **`apt_value`**, for the mirror-image reason: no calculator reads it, so a ruleset without it is
 * a ruleset whose author deleted a constant they were entitled to delete (v4.2 D1).
 *
 * **A Game_Session's pinned Snapshot.** A Snapshot is what a table agreed to play by
 * ([v3 D7](../../../docs/v3.0_backend/overview.md#d7--a-game-session-plays-against-a-pinned-snapshot)),
 * and quietly adding a dial to it would change what every character at that table computes without
 * the DM asking for it. Refreshing the Snapshot from a (backfilled) ruleset is the deliberate act
 * that already exists for that.
 *
 * ## No schema-version bump, and why
 *
 * Decided against the `data-model` skill's *bump **or** migrate; a change cannot do both* rule, and
 * this is the second branch. A bump makes `loadConfiguration` **refuse** the document — which is
 * exactly the data this conversion exists to keep readable — and the change is additive-optional in
 * both directions besides: an older build reads a backfilled ruleset as one that simply states a
 * constant it already tolerated, and this build reads an un-backfilled one by adding the entry. The
 * shape of `Constant`, `Curve` and `Configuration` is untouched, so there is no field that *moved*,
 * which is what the skill says a bump is for. Recorded on TICKET-CORE-02.
 *
 * **Validates: Requirement 23; Requirements 1.4, 1.5, 1.6, 20.7 (as amended); v3 Req 33.3**
 */

import { CORE_DIALS, DIAL_READER, SEEDED_CONSTANT_DIALS } from '../engine/coreDials';
import type { Configuration } from '../types/config';
import { createCoreDialConstants, createCoreDialCurves } from './freshConfiguration';

/**
 * The registered dials that live among a ruleset's curves rather than among its constants
 *
 * Derived from the registry rather than naming the two, so a third curve dial is covered by being
 * registered — `SEEDED_CONSTANT_DIALS`' rule one collection over.
 */
const CORE_CURVE_DIALS = CORE_DIALS.filter((dial) => dial.read === DIAL_READER.CURVE_LOOKUP);

/** Whether a collection already states an entry under a name */
function statesName(entries: readonly { name: string }[], name: string): boolean {
  return entries.some((entry) => entry.name === name);
}

/**
 * The entries of a freshly seeded set that a document does not already state
 *
 * Generic over constants and curves, because *which of these is missing* is one question about two
 * collections. The seeded set is built by the caller and passed in, so the builders run only on the
 * path that is actually going to append something — `createCoreDialCurves()` regenerates
 * `point_buy` through the formula engine, and doing that on every read of every complete ruleset
 * would be work performed to discover there is no work.
 *
 * @param seeded What a fresh ruleset would hold
 * @param stated What this document holds
 * @returns The seeded entries to append, in seed order
 */
function absentFrom<T extends { name: string }>(
  seeded: readonly T[],
  stated: readonly { name: string }[]
): T[] {
  return seeded.filter((candidate) => {
    const alreadyStated = statesName(stated, candidate.name);
    return !alreadyStated;
  });
}

/**
 * Give a configuration every core dial it is missing, at its seed value
 *
 * Applied at each of the three read boundaries and nowhere else —
 * [`client/services/storage.ts`](../../client/services/storage.ts) for LocalStorage,
 * [`importExport.ts`](./importExport.ts) for a file or an imported document, and the server's
 * `rulesetPayloads.displayDocumentOf` for a stored row — so a document reaches a store, a route or a
 * calculator with the set already complete however it arrived.
 *
 * **Returns the same object when nothing is missing**, which is what keeps the common path free of
 * a pointless copy and lets a caller assert *this ruleset was untouched* by identity.
 *
 * Appends rather than inserting in registry order: a constant's position carries no meaning
 * (`constantsNamespace` resolves by name) and rewriting the order of a User's list would be a
 * visible change nobody asked for.
 *
 * @param config The document as it arrived
 * @returns The same document with the missing dials appended, or the identical object
 */
export function backfillCoreDials(config: Configuration): Configuration {
  const constants = config.constants ?? [];
  const curves = config.curves ?? [];

  // The registry answers *is anything missing* on its own, before either builder runs
  const absentConstantDials = absentFrom(SEEDED_CONSTANT_DIALS, constants);
  const absentCurveDials = absentFrom(CORE_CURVE_DIALS, curves);
  if (absentConstantDials.length === 0 && absentCurveDials.length === 0) return config;

  const seededConstants = createCoreDialConstants();
  const seededCurves = createCoreDialCurves();
  const addedConstants = absentFrom(seededConstants, constants);
  const addedCurves = absentFrom(seededCurves, curves);

  return {
    ...config,
    constants: [...constants, ...addedConstants],
    curves: [...curves, ...addedCurves],
  };
}
