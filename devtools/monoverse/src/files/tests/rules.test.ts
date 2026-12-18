import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { plugins, rules } from '../oxlint/index.ts';

const root = mkdtempSync(join(tmpdir(), 'monoverse-rules-'));
afterAll(() => rmSync(root, { recursive: true }));

const oxlint = join(
  dirname(createRequire(import.meta.url).resolve('oxlint/package.json')),
  'bin/oxlint',
);

const specifier = fileURLToPath(new URL('../oxlint/index.ts', import.meta.url));

const rulesOn = (config: object): readonly string[] => {
  writeFileSync(join(root, 'config.json'), JSON.stringify(config));
  const printed = JSON.parse(
    execFileSync(
      process.execPath,
      [oxlint, '-c', 'config.json', '--print-config'],
      { cwd: root, encoding: 'utf8' },
    ),
  ) as { readonly rules: Readonly<Record<string, unknown>> };
  return Object.entries(printed.rules)
    .filter(([, level]) => level !== 'allow')
    .map(([name]) => name);
};

describe('rules', () => {
  it('turns on the rules it names and no other, and turns none off', () => {
    const before = rulesOn({});
    const after = rulesOn({
      plugins,
      jsPlugins: [{ name: 'monoverse', specifier }],
      rules,
    });
    expect(before.filter((name) => !after.includes(name))).toEqual([]);
    expect(after.filter((name) => !before.includes(name)).sort()).toEqual(
      Object.entries(rules)
        .filter(([, level]) => level !== 'off')
        .map(([name]) => name)
        .sort(),
    );
  });
});
