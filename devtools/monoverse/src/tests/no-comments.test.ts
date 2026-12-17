import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RuleTester } from 'oxlint/plugins-dev';
import { afterAll, describe, it } from 'vitest';
import plugin from '../oxlint/index.ts';

RuleTester.describe = describe;
RuleTester.it = it;

const rule = plugin.rules['no-comments']!;
const root = mkdtempSync(join(tmpdir(), 'monoverse-no-comments-'));
afterAll(() => rmSync(root, { recursive: true }));

const packageOf = (name: string, manifest: object) => {
  mkdirSync(join(root, name));
  writeFileSync(
    join(root, name, 'package.json'),
    JSON.stringify({ name, ...manifest }),
  );
  return join(root, name);
};

const own = packageOf('own', { private: true });
const published = {
  filename: join(packageOf('published', {}), 'file.ts'),
};
const ts = { filename: join(own, 'file.ts') };
const tsx = { filename: join(own, 'file.tsx') };

new RuleTester().run('no-comments', rule, {
  valid: [
    { ...ts, code: 'export const a = 1;' },
    { ...ts, code: '#!/usr/bin/env node\nexport const a = 1;' },
    {
      ...ts,
      code: '// oxlint-disable-next-line no-console -- the CLI prints\nconsole.log(1);',
    },
    {
      ...ts,
      code: 'console.log(1); // oxlint-disable-line no-console -- the CLI prints',
    },
    {
      ...ts,
      code: '/* oxlint-disable no-console, no-debugger -- a REPL */\nconsole.log(1);\n/* oxlint-enable no-console, no-debugger */',
    },
    {
      ...ts,
      code: '// @ts-expect-error the old lib has no types\nimport a from "a";',
    },
    { ...ts, code: '/// <reference types="vite/client" />\nexport {};' },
    {
      ...ts,
      code: 'export interface A {\n  // @internal\n  readonly b: 1;\n}',
    },
    { ...ts, code: 'await import(/* @vite-ignore */ path);' },
    { ...ts, code: 'export const a = /* #__PURE__ */ make();' },
    { ...ts, code: 'export const a = /* @__PURE__ */ make();' },
    { ...ts, code: '/* @jsxImportSource preact */\nexport {};' },
    { ...ts, code: 'export const shader = /* glsl */ `void main() {}`;' },
    { ...ts, code: 'export const shader = /* glsl */`void main() {}`;' },
    {
      ...ts,
      code: "export const url = 'https://example.com // not a comment';",
    },
  ],
  invalid: [
    {
      ...ts,
      code: '// narrated\nexport const a = 1;',
      errors: [{ messageId: 'comment', line: 1 }],
    },
    {
      ...ts,
      code: "export const shader = /* glsl */ 'void main() {}';",
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: '/* @jsxImportSource preact draws this */\nexport {};',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: 'export const shader = /* glsl */\n`void main() {}`;',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: 'export const shader = /* GLSL shader */ `void main() {}`;',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: '// @internal for now\nexport const a = 1;',
      errors: [{ messageId: 'comment', line: 1 }],
    },
    {
      ...ts,
      code: '/** doc */\nexport const a = 1;',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: '/* block */\nexport const a = 1;',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: 'export const a = 1; // trailing',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: '// TODO: later\nexport {};',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: '// eslint-disable-next-line no-console -- old style\nconsole.log(1);',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...tsx,
      code: 'export const A = () => <div>{/* slot */}</div>;',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...ts,
      code: '// oxlint-disable-next-line no-console\nconsole.log(1);',
      errors: [{ messageId: 'directiveWithoutReason' }],
    },
    {
      ...ts,
      code: '// oxlint-disable-next-line -- no rule named\nconsole.log(1);',
      errors: [{ messageId: 'directiveWithoutReason' }],
    },
    {
      ...ts,
      code: 'export {};\n/* oxlint-disable monoverse/no-comments -- keep these notes */',
      errors: [{ messageId: 'disablesItself', data: { line: '2' }, line: 1 }],
    },
    {
      ...ts,
      code: '// first\n// second\nexport {};',
      errors: [
        { messageId: 'comment', line: 1 },
        { messageId: 'comment', line: 2 },
      ],
    },
  ],
});

const doc = '/** Says it. */';
const place = [{ messageId: 'docPlace' }];
const shape = [{ messageId: 'docShape' }];

new RuleTester().run('no-comments, in a listed package', rule, {
  valid: [
    {
      ...ts,
      code: '// narrated\nexport const a = 1;',
      options: [{ exempt: ['own'] }],
    },
  ],
  invalid: [
    {
      ...ts,
      code: '// narrated\nexport const a = 1;',
      options: [{ exempt: ['other'] }],
      errors: [{ messageId: 'comment' }],
    },
  ],
});

new RuleTester().run('no-comments, documenting a published package', rule, {
  valid: [
    `${doc}\nexport const a = 1;`,
    `${doc}\nexport function a() {}`,
    `${doc}\nexport default function a() {}`,
    `${doc}\nexport type A = { ${doc} readonly a: { ${doc} b: 1 } };`,
    `${doc}\nexport interface A { ${doc} a(): void }`,
    `${doc}\nexport enum A { ${doc} B }`,
    `export class A { ${doc} a = 1; constructor(${doc} readonly b: number) {} }`,
    `export class A extends Context.Service<A, { ${doc} readonly get: 1 }>()('A') {}`,
    `export const a = (options: { ${doc} port: number }) => options;`,
    `interface Options { ${doc} port: number }\nexport const a = (options: Options) => options;`,
    `interface Base { ${doc} host: string }\ninterface Options extends Base { ${doc} port: number }\nexport const a = { define: (options: Options) => options };`,
    `type Options = { ${doc} port: number };\nexport function a(): Options { return { port: 1 }; }`,
    `interface Options { ${doc} port: number }\nexport type A = Partial<Options>;`,
    `export const a = { ${doc} b: 1, c: { ${doc} d() {} } } as const;`,
    `${doc}\nconst a = 1;\nexport { a as b };`,
    `${doc}\nconst define = 1;\nexport const Actor = { define };`,
    `${doc}\n// oxlint-disable-next-line no-var -- an old host\nexport var a = 1;`,
    '/** Reads a `package.json. Twice`, e.g. the root one. */\nexport const a = 1;',
    '/**\n * Adds two\n * numbers.\n *\n * More here. And here!\n *\n * @example\n * add(1, 2);\n * @deprecated Use plus. */\nexport const a = 1;',
    '/**\n * Adds.\n *\n * ```ts\n * @Service({ id: 1 })\n * ```\n */\nexport const a = 1;',
  ].map((code) => ({ ...published, code })),
  invalid: [
    ...[
      `${doc}\nconst a = 1;`,
      `${doc}\nimport a from 'a';`,
      `${doc}\nexport { a } from './a.ts';`,
      `${doc}\na();\nexport const b = 1;`,
      `export const a = () => { ${doc}\nconst b = 1; return b; };`,
      `export const a = () => ({ ${doc} b: 1 });`,
      `export const a = make({ ${doc} b: 1 });`,
      `export class A { ${doc} private a = 1; }`,
      `export class A { ${doc} #a = 1; }`,
      `interface A { ${doc} a: 1 }\nexport const b = 1;`,
      `interface A { ${doc} a: 1 }\nexport const b = () => { const c: A = { a: 1 }; return c; };`,
      `${doc}\n\n/* oxlint-enable no-var */\nconst a = 1;`,
      `export const a = 1; ${doc}`,
    ].map((code) => ({ ...published, code, errors: place })),
    {
      ...published,
      code: `${doc}\n${doc}\nexport const a = 1;`,
      errors: place,
    },
    ...[
      '/** Says it */',
      '/** says it. And more. */',
      '/** Says it! */',
      '/** */',
      '/** @deprecated Use b. */',
      '/**\n * Adds.\n * @param a the first\n */',
      '/**\n * Adds.\n * @returns the sum\n */',
      '/** Adds, as {@link plus}. */',
      `/**\n * Adds.\n *\n${' * more\n'.repeat(7)} */`,
    ].map((comment) => ({
      ...published,
      code: `${comment}\nexport const a = 1;`,
      errors: shape,
    })),
    {
      ...published,
      code: '// narrated\nexport const a = 1;',
      errors: [{ messageId: 'comment' }],
    },
    {
      ...published,
      code: '/* narrated */\nexport const a = 1;',
      errors: [{ messageId: 'comment' }],
    },
  ],
});
