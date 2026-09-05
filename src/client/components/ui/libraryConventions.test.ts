/**
 * Base Component Library Convention Tests
 *
 * The library's rules stated as assertions rather than as a comment in `index.ts`, so a
 * regression fails the suite instead of passing review.
 *
 * **What this file covers and what `ui-primitives-are-leaves` covers** (TICKET-DX-08): the
 * dependency-cruiser rule owns the library's *imports* — no store, no service, no feature
 * component. Nothing here was ever import-shaped, so nothing moved out: every case below is about
 * styling, the presence of a `.style.ts`, or the completeness of the barrel, none of which
 * dependency-cruiser can see. The two are complementary rather than overlapping.
 *
 * **The last two blocks look *outside* `ui/`, which the rest of the file does not** (TICKET-UI-02,
 * TICKET-POL-05). Requirement 21.4 — feature components use the library exclusively — is a library
 * rule whose evidence lives in its consumers, so there is nowhere else it could be asserted; and it
 * was true with zero exceptions on the day it was written, which is the only moment a rule like
 * that is cheap to start enforcing. The markup-string case is there on the same argument, and
 * scans both roots because the primitive is where that temptation actually arises.
 *
 * **Validates: Requirements 21.2, 21.3, 21.4, 21.6, 21.7, 22.1, 22.4**
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const UI_ROOT = resolve(process.cwd(), 'src/client/components/ui');

/**
 * Every file under components/ui, recursively
 *
 * `boundaryFixtures/` is skipped: it holds the module that proves `ui-primitives-are-leaves`
 * fires (TICKET-DX-08), which is deliberately not a component and would fail every rule below on
 * the grounds of not being one.
 */
function uiFiles(dir: string = UI_ROOT): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === 'boundaryFixtures') return [];
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? uiFiles(full) : [full];
  });
}

const styleFiles = uiFiles().filter((file) => file.endsWith('.style.ts'));
const sourceFiles = uiFiles().filter(
  (file) => (file.endsWith('.ts') || file.endsWith('.tsx')) && !file.includes('.test.')
);

/**
 * The `.tsx` files that are *a component*, as opposed to a part of one
 *
 * A component is `Name.tsx` in a `Name/` folder. A **dotted part** — `Combobox.sheet.tsx` — is a
 * piece of that component split out for size, the way `Glyph.catalogue.ts` is (TICKET-UI-03, review:
 * `Combobox.tsx` was the only file here holding more than one component). A part owes no
 * `.style.ts`, because it draws with its component's, and owes no barrel entry, because the
 * library's public surface is the component rather than its innards.
 *
 * The two rules below therefore ask this rather than "every `.tsx`". Test files are already out.
 *
 * @param file - An absolute path under `ui/`
 * @returns True when the file is a component in its own right
 */
function isComponentFile(file: string): boolean {
  if (!file.endsWith('.tsx') || file.includes('.test.')) return false;

  const basename = file.split(/[\\/]/).pop() ?? '';
  const parts = basename.split('.');
  return parts.length === 2;
}

const relative = (file: string) => file.slice(UI_ROOT.length + 1).replace(/\\/g, '/');

/**
 * Style constants naming a component's outermost element. `Dialog`'s inner panel and
 * `FormulaEditor`'s popover own their own placement, which the library explicitly allows.
 *
 * The `export` is optional in the pattern: `Button.style.ts` keeps its pieces local behind
 * `buttonStyles` (CR-28), and a constant that stops being exported must not silently stop being
 * checked.
 */
const ROOT_STYLE_EXPORTS = /(?:export )?const (baseStyles|containerStyles|checkboxStyles)\b/;

describe('base component library conventions', () => {
  it('should have a .style.ts beside every component', () => {
    const components = uiFiles().filter(isComponentFile).map(relative);

    for (const component of components) {
      const expected = component.replace(/\.tsx$/, '.style.ts');
      expect(styleFiles.map(relative), `${component} has no style file`).toContain(expected);
    }
  });

  it('should not impose parent-layout width on an outermost element', () => {
    for (const file of styleFiles) {
      const source = readFileSync(file, 'utf8');
      if (!ROOT_STYLE_EXPORTS.test(source)) continue;

      // Only inspect the root-element constant, not the component's inner pieces
      const match = source.match(
        /(?:export )?const (?:baseStyles|containerStyles|checkboxStyles)[\s\S]*?(?:\.join\(' '\);|';)/
      );
      const rootStyles = match?.[0] ?? '';

      expect(rootStyles, `${relative(file)} root element`).not.toMatch(/'w-full'/);
      expect(rootStyles, `${relative(file)} root element`).not.toMatch(/\bmax-w-/);
      expect(rootStyles, `${relative(file)} root element`).not.toMatch(/'m[trblxy]?-\d/);
    }
  });

  it('should use theme tokens rather than white or raw hex colours', () => {
    for (const file of sourceFiles) {
      const source = readFileSync(file, 'utf8');

      expect(source, relative(file)).not.toMatch(/\b(bg|text|border)-white\b/);
      // %23 is a URL-encoded '#' inside the Select's inline SVG arrow, which is not a class
      expect(source.replace(/%23[0-9a-fA-F]{6}/g, ''), relative(file)).not.toMatch(
        /#[0-9a-fA-F]{6}/
      );
    }
  });

  it('should keep every URL-encoded colour equal to a token it mirrors (CR-36)', () => {
    // Two glyphs are drawn as data URIs, which cannot reach a CSS variable, so their colour is
    // written out: the `Select`'s chevron in `ink-700` and the `Checkbox`'s tick in `parchment-50`.
    // Pinning them to those tokens means retuning the palette fails here rather than leaving an
    // off-theme arrow and an off-theme tick behind. `styles.css` is scanned alongside the library
    // because the tick's rule lives there — Tailwind will not emit it as a utility.
    const themePath = resolve(process.cwd(), 'src/client/styles.css');
    const theme = readFileSync(themePath, 'utf8');
    const tokenNames = ['--color-ink-700', '--color-parchment-50'];

    const pinned = tokenNames.map((name) => {
      const value = theme.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
      expect(value, `src/client/styles.css defines no ${name}`).toBeDefined();
      return value?.toLowerCase();
    });

    for (const file of [...sourceFiles, themePath]) {
      const encoded = readFileSync(file, 'utf8').match(/%23[0-9a-fA-F]{6}/g) ?? [];

      for (const colour of encoded) {
        expect(pinned, `${relative(file)} encoded colour ${colour}`).toContain(
          colour.replace('%23', '#').toLowerCase()
        );
      }
    }
  });

  it('should export every component from the barrel with export *', () => {
    const barrel = readFileSync(join(UI_ROOT, 'index.ts'), 'utf8');
    const exportLines = barrel.split('\n').filter((line) => line.trim().startsWith('export'));

    expect(exportLines.length).toBeGreaterThan(0);
    for (const line of exportLines) {
      expect(line, 'barrel must use export *').toMatch(/^export \* from/);
    }

    const components = uiFiles()
      .filter(isComponentFile)
      .map((file) => relative(file).replace(/\.tsx$/, ''));

    expect(components.length).toBeGreaterThan(0);
    for (const component of components) {
      expect(barrel, `${component} missing from the barrel`).toContain(`'./${component}'`);
    }
  });

  it('should keep a dotted part out of the barrel, and find at least one to check', () => {
    // The other half of `isComponentFile`: relaxing those two rules must not quietly relax them for
    // real components too, so this pins that a part exists, is recognised as one, and stays private.
    const parts = uiFiles().filter((file) => {
      const isPart = file.endsWith('.tsx') && !file.includes('.test.');
      return isPart && !isComponentFile(file);
    });

    expect(parts.length).toBeGreaterThan(0);

    const barrel = readFileSync(join(UI_ROOT, 'index.ts'), 'utf8');
    for (const part of parts) {
      const name = relative(part).replace(/\.tsx$/, '');
      expect(barrel, `${name} is a part and must not be exported`).not.toContain(`'./${name}'`);
    }
  });
});

const CLIENT_ROOT = resolve(process.cwd(), 'src/client');
const COMPONENTS_ROOT = join(CLIENT_ROOT, 'components');
const ROUTES_ROOT = join(CLIENT_ROOT, 'routes');
const LIBRARY_ROOT = join(COMPONENTS_ROOT, 'ui');

/**
 * Every feature component — everything under `components/` and `routes/` that is not the library
 *
 * `routes/` is in scope because a route file is feature code: Requirement 21.4 binds it exactly as
 * it binds a component, and a raw `<button>` reaches a User from either. It is clean today, so
 * extending the walk is free now and expensive after the first violation lands.
 *
 * Test files are excluded: a test may render a bare `<button>` as a fixture for the thing it is
 * exercising, which is arranging a scenario rather than building the app's UI out of raw elements.
 */
function featureFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (full === LIBRARY_ROOT) return [];
    if (statSync(full).isDirectory()) return featureFiles(full);
    const isSource = full.endsWith('.tsx') && !full.includes('.test.');
    return isSource ? [full] : [];
  });
}

/** Both roots, as paths relative to `src/client` so a failure names something readable */
function featureSources(): { where: string; source: string }[] {
  const inComponents = featureFiles(COMPONENTS_ROOT);
  const inRoutes = featureFiles(ROUTES_ROOT);
  const everything = [...inComponents, ...inRoutes];

  return everything.map((file) => {
    const where = file.slice(CLIENT_ROOT.length + 1).replace(/\\/g, '/');
    const source = readFileSync(file, 'utf8');
    return { where, source };
  });
}

describe('feature components compose the library', () => {
  // Without this, a walk that silently stopped finding files would leave both cases below passing
  // green over an empty list — the failure mode of every source-scanning test.
  it('should actually find the feature code it claims to scan', () => {
    const scanned = featureSources();

    expect(scanned.length).toBeGreaterThan(100);
  });

  it('should build controls out of primitives rather than raw elements (Requirement 21.4)', () => {
    // `<select>` joined `<button>` at TICKET-UI-03, on the same argument: Requirement 21.4 names
    // selects explicitly, feature code contained exactly zero of them the day the case was written,
    // and a rule like this is cheap to start enforcing only while that is true.
    //
    // `<input>` and `<textarea>` are **not** here, and that is a decision rather than an oversight:
    // `ConfigTransferPanel` and `AccountRulesetHome` each carry a documented `<input type="file">`,
    // which cannot be styled through a wrapper, so covering those two elements needs an allow-list
    // and an argument about what belongs on it. That is its own ticket, not a line added in passing.
    for (const { where, source } of featureSources()) {
      expect(source, `${where} renders a raw <button> — compose ui/Button`).not.toMatch(/<button/);
      expect(
        source,
        `${where} renders a raw <select> — compose ui/Combobox or ui/Select`
      ).not.toMatch(/<select/);
    }
  });

  it('should leave the menu pattern to ui/Menu (TICKET-UI-02)', () => {
    // A second hand-rolled popover is how the keyboard and screen-reader contract gets halved:
    // eighteen call sites inherit `Menu`'s, and a `role="menu"` written anywhere else inherits
    // nothing. The pattern is loose on purpose — `role='menu'`, `role={MENU}` and `role="menubar"`
    // are the same mistake, and a narrow match would wave all three through.
    //
    // **A doc comment is source text too.** This fired on `AccountBadge`'s own header at NAV-04,
    // which quoted `role="menuitem"` while explaining why its items are buttons. The fix is to
    // reword the prose, never to narrow this pattern: any refinement that skips comments (requiring
    // a preceding `<`, ignoring `*`-prefixed lines) buys an evasion path on the real thing, since a
    // `role="menu"` inside a multi-line JSX attribute list is trivially made to look like the
    // excluded shape. Same rule as `routeGuards.test.ts` — move the word, don't exempt the module.
    for (const { where, source } of featureSources()) {
      expect(source, `${where} hand-rolls a menu — compose ui/Menu`).not.toMatch(
        /role=['"{]?\s*['"]?menu/
      );
    }
  });
});

describe('the client builds elements, never markup strings', () => {
  // React's raw-markup escape hatch, barred across the whole client the day it had zero uses —
  // the same argument the two cases above make for `<button>` and `role="menu"`, and the same
  // moment to make it (TICKET-POL-05).
  //
  // The trigger is `Highlight`, which puts elements around a matched substring. The obvious way to
  // write that is to build a string with a `<mark>` in it and set it as HTML — which would take
  // every name in the ruleset, all of it User-authored text, and evaluate it as markup. The
  // library version slices the string and returns React children instead.
  //
  // Both roots are scanned rather than only the features, because on this one the temptation lives
  // in a primitive rather than in a panel. A component that genuinely needs the escape hatch some
  // day changes this rule out loud rather than adding itself to an exemption list.
  it('should never set a string as a node’s HTML', () => {
    const inLibrary = sourceFiles.map((file) => {
      const source = readFileSync(file, 'utf8');
      return { where: relative(file), source };
    });
    const inFeatures = featureSources();
    const everywhere = [...inLibrary, ...inFeatures];

    expect(everywhere.length).toBeGreaterThan(100);
    for (const { where, source } of everywhere) {
      expect(source, `${where} sets markup as a string — build React children instead`).not.toMatch(
        /dangerouslySetInnerHTML/
      );
    }
  });
});
