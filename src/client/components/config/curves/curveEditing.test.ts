/**
 * Curve editing rules (TICKET-RES-06)
 *
 * The pure half of what both grid hosts share, tested where it lives rather than through either
 * panel. Two subjects here, and both are **copy the User reads**, which is why they are worth
 * pinning at all: {@link readModeSentence} says how the engine reads a table, and
 * {@link regenerationSentence} says what a regeneration did. Neither is a rule the engine enforces,
 * so nothing else would catch them drifting into saying something untrue.
 *
 * The read-mode case matters most for the reason TICKET-RES-06's D8 gives: the two curve dials'
 * lookup settings are *shown and deliberately not offered*, so this sentence is the only place a
 * User learns that `xp_thresholds` reads backwards and extrapolates — and the only thing that would
 * notice if it stopped matching the stored curve.
 *
 * **Validates: Requirement 23.8c; Concept 06**
 */

import { describe, expect, it } from 'vitest';
import type { Curve } from '#shared/types';
import type { FormulaError } from '#shared/types/formula';
import { readModeSentence, regenerationSentence } from './curveEditing';

/** A curve with nothing in it but the three read modes, which is all the sentence reads */
function readAs(
  lookupDirection: Curve['lookupDirection'],
  interpolation: Curve['interpolation'],
  outOfRange: Curve['outOfRange']
): Curve {
  return {
    id: 'curve1',
    name: 'sample',
    displayName: 'Sample',
    description: '',
    keyName: 'key',
    lookupDirection,
    interpolation,
    outOfRange,
    columns: [],
    rows: [],
  };
}

describe('readModeSentence', () => {
  it('describes how the XP curve is read, which is what makes a level derivable', () => {
    // `reverse` + `extrapolate` are the pair TICKET-RES-06's D8 refuses to put behind a select:
    // *which level has this XP* is a backwards read, and a character past the last row still has a
    // level. A sentence that stopped matching those would be the only thing telling the User so.
    const xpThresholds = readAs('reverse', 'step', 'extrapolate');

    const sentence = readModeSentence(xpThresholds);

    expect(sentence).toContain('Read backwards');
    expect(sentence).toContain('holding each row until the next one');
    expect(sentence).toContain('extrapolated beyond them');
  });

  it('describes a forwards, clamped, interpolating table too', () => {
    // The other live combination — the phrases the point-buy section can reach, and the half the
    // first pass left unexercised
    const forwards = readAs('forward', 'linear', 'clamp');

    const sentence = readModeSentence(forwards);

    expect(sentence).toContain('Read forwards');
    expect(sentence).toContain('interpolating between rows');
    expect(sentence).toContain('clamped to the ends beyond them');
  });

  it('says that changing the modes takes an import, because no field offers them', () => {
    const anyCurve = readAs('forward', 'step', 'error');

    const sentence = readModeSentence(anyCurve);

    expect(sentence).toContain('refused beyond them');
    expect(sentence).toContain('takes an import');
  });
});

describe('regenerationSentence', () => {
  it('pluralises all three counts, which is what a hand-copy gets wrong', () => {
    const one = regenerationSentence({ written: 1, kept: 1, errors: [] });
    const many = regenerationSentence({ written: 51, kept: 0, errors: [] });

    expect(one).toBe('Regenerated: 1 cell written, 1 kept as override.');
    expect(many).toBe('Regenerated: 51 cells written, 0 kept as overrides.');
  });

  it('names what could not be generated, and only when something could not', () => {
    const clean = regenerationSentence({ written: 4, kept: 0, errors: [] });
    // `FormulaErrorKind` is one of the bare unions CLAUDE.md leaves for a sweep, so the literal is
    // what every other call site writes
    const unresolved: FormulaError = {
      formulaError: true,
      kind: 'undefined-variable',
      message: 'Undefined variable: x',
    };
    const failed = regenerationSentence({
      written: 4,
      kept: 0,
      errors: [{ key: 3, column: 'main', error: unresolved }],
    });

    expect(clean).not.toContain('could not be generated');
    expect(failed).toContain('1 could not be generated');
  });
});
