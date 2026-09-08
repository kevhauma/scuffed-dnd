/**
 * The core-dial registry, and the corpus walk that keeps it complete (TICKET-CORE-01)
 *
 * Two halves, and the second is the load-bearing one. The first states what the registry holds —
 * eight dials, four of them seeded, two deliberately not. The second **walks
 * `src/shared/engine/`** for every `namedConstant(` / `optionalConstant(` call site and every
 * curve-name lookup and fails on one naming a dial the registry does not register — and then sweeps
 * **the rest of `src/`** for the same thing, so the rule cannot be escaped by putting the reader one
 * directory over. Only `SOME_DIAL.name` resolves: a string literal is a failure even when it is
 * spelled correctly, because a second spelling is exactly the drift this ends. It is the
 * idiom of [`routeGuards.test.ts`](../../server/routes/routeGuards.test.ts) and
 * [`libraryConventions.test.ts`](../../client/components/ui/libraryConventions.test.ts): an
 * obligation about a *call site* is invisible to the typechecker and to dependency-cruiser, because
 * nothing about it is an import.
 *
 * Without that walk this registry would be documentation, and the ninth dial would arrive exactly
 * the way `race_count` did — a private name and a private fallback beside one calculator, seeded
 * nowhere, discoverable only by reading engine source.
 *
 * **The scan is a pure function over source text**, which is what lets the mutation case be proved
 * honestly: {@link unregisteredDialsIn} is run over a synthetic calculator that reads a ninth dial,
 * and it reports it. Editing a real calculator to prove the same thing would be a test that only
 * passes while somebody remembers to undo it.
 *
 * **Validates: Requirement 20.7 (as amended by TICKET-CORE-01); v3 Req 33.3**
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as registry from './coreDials';
import { CORE_DIALS, type CoreDial, DIAL_READER, SEEDED_CONSTANT_DIALS } from './coreDials';

const thisModule = fileURLToPath(import.meta.url);
const ENGINE_ROOT = dirname(thisModule);
const SRC_ROOT = resolve(ENGINE_ROOT, '..', '..');
const ENGINE_PREFIX = relative(SRC_ROOT, ENGINE_ROOT);

/**
 * The registry itself, which the walk does not judge
 *
 * `coreDials.ts` **is** the answer: the names its entries carry are compared by the compiler, and
 * its docblocks quote the call shape verbatim, which a text scan cannot tell from a call. This is
 * not an allow-list entry for a module that broke the rule — adding one of those is the thing this
 * file exists to make impossible.
 */
const REGISTRY_MODULE = 'coreDials.ts';

/**
 * Where the two readers are *defined*, and the one call that forwards a parameter rather than a dial
 *
 * Exempt as a file, and pinned as a file too — see *forwards one parameter and reads no dial*
 * below, which fails if a real dial read is ever added beside the definitions. A blanket exemption
 * on its own would have hidden that.
 */
const DEFINITION_SITE = join('formula', 'constants.ts');

const NOT_CALL_SITES = [REGISTRY_MODULE, DEFINITION_SITE];

/** Every non-test module under a root, as paths relative to it */
function modulesUnder(root: string, dir: string = root): string[] {
  const entries = readdirSync(dir);
  return entries.flatMap((entry) => {
    const full = join(dir, entry);
    const isDirectory = statSync(full).isDirectory();
    if (isDirectory) return modulesUnder(root, full);
    const isSource = full.endsWith('.ts') || full.endsWith('.tsx');
    if (!isSource || full.includes('.test.')) return [];
    return [relative(root, full)];
  });
}

/** Every non-test module under `src/shared/engine/`, as paths relative to that root */
function engineModules(): string[] {
  return modulesUnder(ENGINE_ROOT);
}

/**
 * The name argument of every `namedConstant(` / `optionalConstant(` call in a module
 *
 * Deliberately textual and deliberately loose: the argument is captured **as written**, so a
 * literal, a registry reference and anything else all come back and are judged by
 * {@link resolveCitation} rather than being silently skipped by a regex that only knew about the
 * good shape. The character class excludes commas and parentheses, which is what keeps a
 * multi-line call — the shape `skillCalculator.ts` uses — a single match.
 */
function constantCitations(source: string): string[] {
  const calls = /\b(?:namedConstant|optionalConstant)\(\s*[^,()]*,\s*([^,()]+?)\s*,/g;
  const matches = source.matchAll(calls);
  return [...matches].map((match) => match[1]);
}

/**
 * The name compared against in every curve-name lookup in a module
 *
 * A curve dial is read as `(config.curves ?? []).find((curve) => curve.name === …)`, so the scan
 * anchors on `curves` and takes the next `.name ===` within a small window — which spans the
 * two-line form `characterSummary.ts` uses without reaching into unrelated code. A column lookup
 * (`curve.columns.find((column) => column.name === …)`) is not matched, because the collection it
 * walks is not `curves`.
 */
function curveCitations(source: string): string[] {
  const lookups = /\bcurves\b[\s\S]{0,160}?\.name === ([^\s)]+)/g;
  const matches = source.matchAll(lookups);
  return [...matches].map((match) => match[1]);
}

/** Every exported binding in the registry that is a dial, keyed by the name callers spell */
function dialBindings(): Map<string, CoreDial> {
  const readers = Object.values(DIAL_READER);
  const exported = Object.entries(registry);
  const dials = exported.filter(([, value]) => {
    const isObject = typeof value === 'object' && value !== null;
    if (!isObject) return false;
    const read = (value as { read?: unknown }).read;
    return readers.some((candidate) => candidate === read);
  });

  return new Map(dials as [string, CoreDial][]);
}

/**
 * Which dial a captured argument names, or `undefined` when it names none the registry knows
 *
 * **Exactly one spelling resolves**: `SOME_DIAL.name`, where the identifier is one of the registry's
 * own exports. A string literal does *not*, even a correct one — `namedConstant(constants,
 * 'bonus_divider', 7, …)` spells a registered dial's name a second time and carries a hand-written
 * fallback that can disagree with `BONUS_DIVIDER.seed`, which is the drift this ticket exists to
 * end. Everything else — a private `const`, a name built at runtime — is unresolvable for the same
 * reason: the registry cannot answer for a dial it is not asked about.
 */
function resolveCitation(
  expression: string,
  bindings: Map<string, CoreDial>
): CoreDial | undefined {
  const reference = expression.match(/^([A-Za-z_][A-Za-z0-9_]*)\.name$/);
  if (reference === null) return undefined;

  return bindings.get(reference[1]);
}

/** The citations that name no registered dial, as the sentences a failure prints */
function unregisteredAmong(module: string, cited: string[]): string[] {
  const bindings = dialBindings();

  return cited
    .filter((expression) => {
      const dial = resolveCitation(expression, bindings);
      return dial === undefined;
    })
    .map((expression) => `${module} reads a dial the registry does not register: ${expression}`);
}

/** One engine module's citations that name no registered dial */
function unregisteredDialsIn(module: string, source: string): string[] {
  const constants = constantCitations(source);
  const curves = curveCitations(source);
  const cited = [...constants, ...curves];

  return unregisteredAmong(module, cited);
}

/** Every dial the corpus actually reads, by name */
function dialsReadByTheEngine(): Set<string> {
  const bindings = dialBindings();
  const modules = engineModules();
  const read = new Set<string>();

  for (const module of modules) {
    if (NOT_CALL_SITES.includes(module)) continue;
    const path = join(ENGINE_ROOT, module);
    const source = readFileSync(path, 'utf8');
    const cited = [...constantCitations(source), ...curveCitations(source)];

    for (const expression of cited) {
      const dial = resolveCitation(expression, bindings);
      if (dial !== undefined) read.add(dial.name);
    }
  }

  return read;
}

describe('the core-dial registry', () => {
  it('names exactly the eight dials the engine reads by name', () => {
    const names = CORE_DIALS.map((dial) => dial.name);

    expect(names).toEqual([
      'bonus_divider',
      'points_per_level',
      'race_blend_divisor',
      'race_count',
      'focus_chosen',
      'focus_other',
      'point_buy',
      'xp_thresholds',
    ]);
  });

  it('registers each dial once, under a name a formula could also spell', () => {
    const names = CORE_DIALS.map((dial) => dial.name);
    const unique = new Set(names);

    expect(unique.size).toBe(names.length);
    for (const name of names) {
      expect(name, name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  it('seeds exactly the dials read through namedConstant', () => {
    // The seeding rule falls out of *how* a dial is read rather than being a second field that can
    // disagree with the first: a reader with a fallback must have a stated value behind it.
    const seededNames = SEEDED_CONSTANT_DIALS.map((dial) => dial.name);
    const namedReaders = CORE_DIALS.filter((dial) => dial.read === DIAL_READER.NAMED_CONSTANT);
    const namedReaderNames = namedReaders.map((dial) => dial.name);

    expect(seededNames).toEqual(namedReaderNames);
    expect(seededNames).toEqual([
      'bonus_divider',
      'points_per_level',
      'race_blend_divisor',
      'race_count',
    ]);
  });

  it('exempts the two focus dials from seeding, and says so in their reader (v4.2 D4)', () => {
    const exempt = CORE_DIALS.filter((dial) => dial.read === DIAL_READER.OPTIONAL_CONSTANT);
    const exemptNames = exempt.map((dial) => dial.name);
    const seededNames = SEEDED_CONSTANT_DIALS.map((dial) => dial.name);

    expect(exemptNames).toEqual(['focus_chosen', 'focus_other']);
    for (const name of exemptNames) {
      expect(seededNames, name).not.toContain(name);
    }
  });

  it('gives every dial a sentence a configuration field can carry', () => {
    // The four panel tickets of v4.2 render these; a dial registered without one would ship a
    // labelled box with nothing saying what turning it does
    for (const dial of CORE_DIALS) {
      expect(dial.displayName.length, dial.name).toBeGreaterThan(0);
      expect(dial.description.length, dial.name).toBeGreaterThan(0);
    }
  });

  it('accepts and rejects values the way each reader needs', () => {
    const dividerRejectsZero = registry.BONUS_DIVIDER.accepts(0);
    const grantAcceptsZero = registry.POINTS_PER_LEVEL.accepts(0);
    const countRejectsHalf = registry.RACE_COUNT.accepts(2.5);
    const countAcceptsNone = registry.RACE_COUNT.accepts(0);
    const focusAcceptsPenalty = registry.FOCUS_CHOSEN.accepts(-1);

    expect(dividerRejectsZero).toBe(false);
    expect(grantAcceptsZero).toBe(true);
    expect(countRejectsHalf).toBe(false);
    expect(countAcceptsNone).toBe(true);
    expect(focusAcceptsPenalty).toBe(true);
  });
});

describe('every dial the engine reads is registered', () => {
  const modules = engineModules();

  it('walks a corpus that actually contains the readers', () => {
    // A scan that matched nothing would pass every case below while proving nothing at all
    const scanned = modules.filter((module) => !NOT_CALL_SITES.includes(module));

    expect(scanned.length).toBeGreaterThan(10);
    expect(scanned).toContain(join('calculators', 'skillCalculator.ts'));
    expect(scanned).toContain('focusSkills.ts');
    expect(scanned).toContain('characterSummary.ts');
  });

  it.each(modules)('%s names only registered dials', (module) => {
    if (NOT_CALL_SITES.includes(module)) return;

    const path = join(ENGINE_ROOT, module);
    const source = readFileSync(path, 'utf8');
    const findings = unregisteredDialsIn(module, source);

    expect(findings).toEqual([]);
  });

  it('forwards one parameter and reads no dial at the definition site', () => {
    // `formula/constants.ts` is exempt as a file, and this is what keeps that exemption honest: the
    // only citation in it is `namedConstant`'s forward of its own `name` parameter. A real dial read
    // added beside the definitions changes this list rather than slipping past the walk.
    const path = join(ENGINE_ROOT, DEFINITION_SITE);
    const source = readFileSync(path, 'utf8');
    const constants = constantCitations(source);
    const curves = curveCitations(source);

    // Three citations, and none of them is a dial: the two `name: string` are the parameter
    // *declarations* — the scan is textual and matches a signature the same way it matches a call —
    // and the bare `name` is `namedConstant` forwarding its own parameter to `optionalConstant`.
    expect(constants).toEqual(['name: string', 'name: string', 'name']);
    expect(curves).toEqual([]);
  });

  it('finds no unregistered dial read anywhere else in src/ either', () => {
    // D1 puts the readers in the engine, so the walk above is where the subjects are. This closes
    // the escape it leaves open — a reader added one directory over, with a private name beside it,
    // which the engine-only corpus would never see. It passes today because there is no
    // `namedConstant` call outside `src/shared/engine/` at all.
    //
    // **Constants only, on purpose.** A curve found by name is what the Curves panel does for a
    // living — `useCurveManager.ts` looks one up by whatever the User typed — so out here a
    // curve-name lookup is ordinary code rather than a dial read, and judging it would make the
    // check fire on the feature it is meant to protect.
    const everything = modulesUnder(SRC_ROOT);
    const outside = everything.filter((module) => !module.startsWith(ENGINE_PREFIX));
    const findings = outside.flatMap((module) => {
      const path = join(SRC_ROOT, module);
      const source = readFileSync(path, 'utf8');
      const cited = constantCitations(source);
      return unregisteredAmong(module, cited);
    });

    expect(findings).toEqual([]);
  });

  it('finds a reader for every dial it registers', () => {
    // The drift in the other direction: a dial registered here that nothing reads is no longer a
    // *core* dial, and would be an ordinary constant with a privileged entry
    const read = dialsReadByTheEngine();
    const registered = CORE_DIALS.map((dial) => dial.name);

    for (const name of registered) {
      expect(read.has(name), `${name} is registered but nothing in the engine reads it`).toBe(true);
    }
  });

  it('fails on a calculator that reads a ninth dial nobody registered', () => {
    // The mutation case, run over a synthetic module rather than by editing a real one — a scan
    // that cannot be shown to fire is a scan nobody should trust
    const ninthDial = [
      "import { namedConstant } from './formula/constants';",
      'function critWindow(config: Configuration): number {',
      "  return namedConstant(config.constants, 'crit_window', 20, (value) => value > 0);",
      '}',
    ].join('\n');

    const findings = unregisteredDialsIn('calculators/critCalculator.ts', ninthDial);

    expect(findings).toEqual([
      "calculators/critCalculator.ts reads a dial the registry does not register: 'crit_window'",
    ]);
  });

  it('fails on a curve looked up by a name nobody registered', () => {
    const ninthCurve = [
      'function encumbrance(config: Configuration): Curve | undefined {',
      "  return (config.curves ?? []).find((curve) => curve.name === 'carry_capacity');",
      '}',
    ].join('\n');

    const findings = unregisteredDialsIn('calculators/carryCalculator.ts', ninthCurve);

    expect(findings).toEqual([
      "calculators/carryCalculator.ts reads a dial the registry does not register: 'carry_capacity'",
    ]);
  });

  it('fails on a registered dial spelled as a literal, seed and all', () => {
    // The subtle one, and the reason a correct literal is not accepted: the name resolves, but the
    // module now carries its own `7` beside `BONUS_DIVIDER.seed`'s `5`, and a fresh ruleset would be
    // seeded with one number and computed with the other. Silently.
    const secondSpelling = [
      'function bonusDivider(config: Configuration): number {',
      "  return namedConstant(config.constants, 'bonus_divider', 7, (value) => value > 0);",
      '}',
    ].join('\n');

    const findings = unregisteredDialsIn('calculators/skillCalculator.ts', secondSpelling);

    expect(findings).toEqual([
      "calculators/skillCalculator.ts reads a dial the registry does not register: 'bonus_divider'",
    ]);
  });

  it('fails on a dial named by a private const rather than by the registry', () => {
    // How `race_count` was actually added: a private name beside its reader, which the registry
    // cannot answer for and a literal-only scan would not have caught either
    const privateName = [
      "const BONUS_DIVIDER_NAME = 'bonus_divider';",
      'function bonusDivider(config: Configuration): number {',
      '  return namedConstant(config.constants, BONUS_DIVIDER_NAME, 5, (value) => value > 0);',
      '}',
    ].join('\n');

    const findings = unregisteredDialsIn('calculators/skillCalculator.ts', privateName);

    expect(findings).toEqual([
      'calculators/skillCalculator.ts reads a dial the registry does not register: BONUS_DIVIDER_NAME',
    ]);
  });
});
