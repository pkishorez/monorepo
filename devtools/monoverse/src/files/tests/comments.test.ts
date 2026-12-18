import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openRepo } from '../../index.ts';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true });
});

const unreachable = (
  files: Readonly<Record<string, string>>,
  manifest: object = {
    exports: { '.': { source: './src/index.ts', default: './dist/index.js' } },
  },
) => {
  const root = mkdtempSync(join(tmpdir(), 'monoverse-comments-'));
  made.push(root);
  const texts: Readonly<Record<string, string>> = {
    'package.json': JSON.stringify({ name: 'p', ...manifest }),
    ...files,
  };
  for (const [file, text] of Object.entries(texts)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  const [report] = openRepo({ root, files: Object.keys(texts) }).comments(['']);
  return report!.unreachable.map(
    ({ message }) => /is on (\S+),/.exec(message)?.[1],
  );
};

const doc = '/** Says it. */\n';

describe('a documentation comment is reachable', () => {
  it('through names, renames, stars, imports and namespaces, at any depth', () => {
    expect(
      unreachable({
        'src/index.ts': [
          "export { one, two as second } from './deep/index.ts';",
          "export * from './star.ts';",
          "export * as Space from './space.ts';",
          "import { passed } from './passed.ts';",
          'export { passed };',
          "export type { Shape } from './shape.ts';",
          "export { default as Main } from './main.ts';",
        ].join('\n'),
        'src/deep/index.ts': "export { one, two } from './parts.ts';",
        'src/deep/parts.ts': `${doc}export const one = 1;\n${doc}export const two = 2;\n${doc}export const three = 3;`,
        'src/star.ts': `${doc}export const starred = 1;\n${doc}export default 1;`,
        'src/space.ts': `${doc}export const within = 1;`,
        'src/passed.ts': `${doc}export const passed = 1;`,
        'src/shape.ts': `${doc}export interface Shape {\n  ${doc}  a: string;\n}`,
        'src/main.ts': `${doc}export default class Main {}`,
      }),
    ).toEqual(['three', 'default']);
  });

  it('as a member of an exported object', () => {
    expect(
      unreachable({
        'src/index.ts': "export { Actor } from './actor.ts';",
        'src/actor.ts': `import { child } from './child.ts';\n${doc}const define = () => 1;\n${doc}export const helper = 1;\nexport const Actor = { define, child };`,
        'src/child.ts': `${doc}export const child = 1;\n${doc}export const other = 1;`,
      }),
    ).toEqual(['helper', 'other']);
  });

  it('as a member of a type an exported function takes or gives', () => {
    expect(
      unreachable({
        'src/index.ts': "export { Page } from './page.ts';",
        'src/page.ts': `import type { Options, Made } from './options.ts';\nexport const Page = { define: (options: Options): Made => ({ options }) };`,
        'src/options.ts': `import type { Base } from './base.ts';\nexport interface Options extends Base {\n  ${doc}  path: string;\n}\nexport interface Made {\n  ${doc}  options: Options;\n}\nexport interface Unused {\n  ${doc}  never: string;\n}`,
        'src/base.ts': `export interface Base {\n  ${doc}  title: string;\n}`,
      }),
    ).toEqual(['Unused']);
  });

  it('through every entry point, a pattern of them included', () => {
    expect(
      unreachable(
        {
          'src/a.ts': `${doc}export const a = 1;`,
          'src/hooks/use-b.ts': `${doc}export const useB = 1;`,
          'src/c.ts': `${doc}export const c = 1;`,
        },
        {
          exports: {
            './a': './src/a.ts',
            './hooks/*': { source: './src/hooks/*.ts' },
          },
        },
      ),
    ).toEqual(['c']);
  });

  it('is not asked of a generated file', () => {
    expect(
      unreachable({
        'src/index.ts': '',
        'src/protocol.gen.ts': `${doc}export const hidden = 1;`,
      }),
    ).toEqual([]);
  });

  it('never in a package that exports nothing', () => {
    expect(
      unreachable({ 'src/index.ts': `${doc}export const a = 1;` }, {}),
    ).toEqual(['a']);
  });

  it('and is not asked of a private package, where the lint rule refuses it', () => {
    expect(
      unreachable(
        { 'src/index.ts': `${doc}export const a = 1;` },
        { private: true },
      ),
    ).toEqual([]);
  });
});
