import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { buildPackage } from '../real/package.js';
import { buildUi, sandboxProblems } from '../real/ui.js';

const CLI = fileURLToPath(new URL('../../../../', import.meta.url));

const TODOS = fileURLToPath(
  new URL('../../../../../plugins/todos', import.meta.url),
);

const made: Array<string> = [];

afterEach(() => {
  for (const folder of made.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const PLUGIN = `import { Schema } from 'effect';
import { Action, Plugin } from '@kestack/connect-plugin';

export const ping = Action.query('ping', {
  about: 'Answers pong.',
  output: Schema.String,
});

export const forget = Action.mutation('forget', {
  about: 'Forgets every pong.',
  output: Schema.Number,
  risk: 'danger',
});

export const PingPlugin = Plugin.define({
  name: 'ping',
  title: 'Ping',
  about: 'Answers pong.',
  minCli: '0.0.6',
  tables: [],
  actions: [ping, forget],
  keys: ['openrouter'],
  network: true,
});
`;

const SERVER = `import { Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import { PingPlugin } from '../plugin.ts';
import { pong } from './pong.ts';

export default Plugin.server(PingPlugin, {
  handlers: { ping: () => Effect.succeed(pong), forget: () => Effect.succeed(0) },
});
`;

const pluginWithServerFolder = () => {
  const root = mkdtempSync(join(CLI, 'node_modules', '.kc-build-'));
  made.push(root);
  mkdirSync(join(root, 'src', 'server'), { recursive: true });
  writeFileSync(join(root, 'package.json'), '{"name":"ping","type":"module"}');
  writeFileSync(
    join(root, 'tsconfig.json'),
    '{"compilerOptions":{"allowImportingTsExtensions":true,"noEmit":true}}',
  );
  writeFileSync(join(root, 'src', 'plugin.ts'), PLUGIN);
  writeFileSync(join(root, 'src', 'server', 'index.ts'), SERVER);
  writeFileSync(
    join(root, 'src', 'server', 'pong.ts'),
    `export const pong = 'pong';\n`,
  );
  return root;
};

describe('a built Plugin', () => {
  it('builds a server kept in src/server/ as a folder', async () => {
    const root = pluginWithServerFolder();
    const { out, pkg } = await buildPackage(root);
    expect(pkg.name).toBe('ping');
    expect(pkg.mcp).toBe(true);
    expect(existsSync(join(out, 'server.mjs'))).toBe(true);
    expect(existsSync(join(out, 'ui.mjs'))).toBe(false);
  }, 120_000);

  it('writes each tool with its risk and the old changes and confirm, what it asks to use, and ships its skill.md', async () => {
    const root = pluginWithServerFolder();
    writeFileSync(join(root, 'skill.md'), '# Ping\n\nAnswers pong.\n');
    const { out, pkg } = await buildPackage(root);
    expect(pkg.tools).toEqual([
      {
        name: 'ping',
        about: 'Answers pong.',
        changes: false,
        confirm: false,
        risk: 'safe',
      },
      {
        name: 'forget',
        about: 'Forgets every pong.',
        changes: true,
        confirm: true,
        risk: 'danger',
      },
    ]);
    expect(pkg.permissions).toEqual({ keys: ['openrouter'], network: true });
    expect(readFileSync(join(out, 'skill.md'), 'utf8')).toBe(
      '# Ping\n\nAnswers pong.\n',
    );
    expect(
      JSON.parse(readFileSync(join(out, 'plugin.json'), 'utf8')).tools[1].risk,
    ).toBe('danger');
  }, 120_000);

  it('stamps the generations of the contracts it was built against', async () => {
    const root = pluginWithServerFolder();
    const bare = await buildPackage(root);
    expect(Object.keys(bare.pkg.contracts ?? {})).toEqual(['hostApi']);
    writeFileSync(
      join(root, 'actions.snapshot.json'),
      JSON.stringify({ format: 1, generation: 3, rpcs: {} }),
    );
    const { out, pkg } = await buildPackage(root);
    expect(pkg.contracts).toEqual({
      hostApi: bare.pkg.contracts?.['hostApi'],
      actions: 3,
    });
    expect(pkg.minCli).toBe('0.0.6');
    expect(
      JSON.parse(readFileSync(join(out, 'plugin.json'), 'utf8')).contracts,
    ).toEqual(pkg.contracts);
  }, 120_000);

  it('refuses a folder with neither src/server.ts nor src/server/index.ts', async () => {
    const root = mkdtempSync(join(tmpdir(), 'kc-build-'));
    made.push(root);
    await expect(buildPackage(root)).rejects.toThrow(
      'src/server.ts or src/server/index.ts',
    );
  });

  it('carries the theme in ui.css, light and dark, and React for production in ui.mjs', async () => {
    const out = mkdtempSync(join(tmpdir(), 'kc-build-ui-'));
    made.push(out);
    await buildUi({ root: TODOS, out });
    const css = readFileSync(join(out, 'ui.css'), 'utf8');
    for (const theme of ['light', 'dark'])
      expect(
        new RegExp(
          `\\[data-ui-theme=["']?${theme}["']?\\]\\{[^}]*--background:`,
        ).test(css),
      ).toBe(true);
    expect(/:root\{--hairline:1px/.test(css)).toBe(true);
    expect(/\.bg-background[,{]/.test(css)).toBe(true);
    expect(css.includes('.text-\\[1\\.625rem\\]\\/8')).toBe(true);
    expect(/@font-face\{font-family:Inter Variable/.test(css)).toBe(true);
    const js = readFileSync(join(out, 'ui.mjs'), 'utf8');
    const callsDevelopmentJsx = /\bjsxDEV\)?\(/;
    expect(callsDevelopmentJsx.test(js)).toBe(false);
    expect(js.includes('react-jsx-dev-runtime.development')).toBe(false);
  }, 120_000);

  it('refuses a UI a Hub frame can’t run: two scripts, an import, or a file beside it', () => {
    const chunk = (fileName: string, imports: ReadonlyArray<string> = []) =>
      ({ type: 'chunk', fileName, imports, dynamicImports: [] }) as never;
    const asset = (fileName: string) => ({ type: 'asset', fileName }) as never;
    expect(sandboxProblems([chunk('ui.mjs'), asset('ui.css')])).toEqual([]);
    expect(
      sandboxProblems([chunk('ui.mjs'), chunk('chunk-a.mjs'), asset('ui.css')]),
    ).toEqual([
      'its UI is 2 scripts, not one: a Hub frame runs only ui.mjs',
      'its UI needs chunk-a.mjs beside ui.mjs: a Hub frame fetches nothing, so inline it',
    ]);
    expect(sandboxProblems([chunk('ui.mjs', ['react'])])).toEqual([
      'ui.mjs imports react: a Hub frame fetches nothing',
    ]);
    expect(
      sandboxProblems([chunk('ui.mjs'), asset('assets/worker-1.js')]),
    ).toEqual([
      'its UI needs assets/worker-1.js beside ui.mjs: a Hub frame fetches nothing, so inline it',
    ]);
  });
});
