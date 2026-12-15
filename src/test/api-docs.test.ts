import { describe, expect, it } from 'vitest';
import apiMd from '../../docs/api.md?raw';
import clipsTs from '../lib/clips.ts?raw';
import indexTs from '../lib/index.ts?raw';

/**
 * Every export of `src/lib/index.ts` must be mentioned in `docs/api.md`, so
 * the reference cannot fall behind the public API again (it once had no
 * signature for any clip-set export). The names are read from the source:
 * the named exports of `index.ts`, plus, for each `export * from …`, the
 * exported declarations of that module. The sources come in as Vite `?raw`
 * imports, since the tests have no Node types; a new `export *` module needs
 * its source added to `starSources` below, and the test says so when it is
 * missing.
 */
const starSources: Record<string, string> = {
  './clips.js': clipsTs,
};

/** The names one `export { … }` list exports (`type` markers and `as` aliases resolved). */
function listedNames(list: string): string[] {
  return list
    .split(',')
    .map((entry) => entry.trim().replace(/^type\s+/, ''))
    .filter(Boolean)
    .map((entry) =>
      entry
        .split(/\s+as\s+/)
        .pop()!
        .trim(),
    );
}

/** The exported names declared in one module's source. */
function declaredExports(source: string, specifier: string): string[] {
  const names: string[] = [];
  for (const match of source.matchAll(
    /^export\s+(?:declare\s+)?(?:async\s+)?(?:function|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm,
  )) {
    names.push(match[1]!);
  }
  for (const match of source.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}(?!\s+from)/gm)) {
    names.push(...listedNames(match[1]!));
  }
  // A re-export inside a star-exported module would slip past the two shapes
  // above; fail loudly instead of silently not checking those names.
  expect(
    source.match(/^export\s+(?:type\s+)?(?:\{[^}]*\}|\*)\s+from\s+/gm) ?? [],
    `${specifier} re-exports from another module: teach api-docs.test.ts to follow it`,
  ).toEqual([]);
  return names;
}

/** Every name `src/lib/index.ts` exports, following its `export *` re-exports. */
function publicExports(): string[] {
  const names: string[] = [];
  for (const match of indexTs.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'([^']+)'/gm)) {
    names.push(...listedNames(match[1]!));
  }
  for (const match of indexTs.matchAll(/^export\s+\*\s+from\s+'([^']+)'/gm)) {
    const source = starSources[match[1]!];
    expect(source, `add the source of ${match[1]} to starSources in api-docs.test.ts`).toBeDefined();
    names.push(...declaredExports(source!, match[1]!));
  }
  // Anything exported in a shape this does not parse must fail loudly, not slip past.
  const parsed = indexTs.match(/^export\b/gm)?.length ?? 0;
  const handled =
    [...indexTs.matchAll(/^export\s+(?:type\s+)?\{[^}]*\}\s+from\s+'[^']+'/gm)].length +
    [...indexTs.matchAll(/^export\s+\*\s+from\s+'[^']+'/gm)].length;
  expect(handled, 'an export in src/lib/index.ts is in a shape api-docs.test.ts does not parse').toBe(parsed);
  return [...new Set(names)];
}

describe('docs/api.md', () => {
  it('mentions every export of src/lib/index.ts', () => {
    const exports = publicExports();
    expect(exports.length).toBeGreaterThan(0);
    const missing = exports.filter((name) => !new RegExp(`\\b${name}\\b`).test(apiMd));
    expect(missing, 'exports not mentioned in docs/api.md').toEqual([]);
  });
});
