import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Layer, Option, Schema } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { contentHash } from '@kestack/connect-plugin-contract/package';
import {
  CliReleaseJson,
  type Release,
  ReleaseListJson,
} from '@kestack/connect-cloud-contract/releases';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { Build } from '../../services/build/contract/index.js';
import { unpack } from '../../services/releases/real/tar.js';
import { cleanUp, folder } from '../../tests/fixtures/folders.js';
import { release } from '../develop/release.js';
import { releases } from '../develop/releases.js';
import type { Wiring } from '../shared.js';

afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const packageOf = (
  name: string,
  source: string,
  permissions?: Readonly<Record<string, unknown>>,
) => {
  const files: Record<string, string> = {
    'server.mjs': `console.log(${JSON.stringify(source)});\n`,
    'tables.json': '[]\n',
  };
  files['plugin.json'] = JSON.stringify({
    name,
    title: `The ${name}`,
    about: `Keeps ${name}`,
    mcp: false,
    contracts: { hostApi: 1 },
    files: Object.fromEntries(
      Object.entries(files).map(([file, text]) => [file, sha256(text)]),
    ),
    ...(permissions === undefined ? {} : { permissions }),
  });
  return files;
};

const hashOf = (files: Readonly<Record<string, string>>) =>
  Effect.runPromise(
    contentHash(
      new Map(
        Object.entries(files).map(([file, text]) => [
          file,
          new TextEncoder().encode(text),
        ]),
      ),
    ),
  );

const PERMISSIONS_FILE = 'permissions.json';

const plugin = (
  root: string,
  name: string,
  source = 'one',
  permissions?: Readonly<Record<string, unknown>>,
) => {
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name }));
  writeFileSync(join(root, 'source.txt'), source);
  if (permissions !== undefined)
    writeFileSync(join(root, PERMISSIONS_FILE), JSON.stringify(permissions));
  return root;
};

const permissionsIn = (root: string) =>
  existsSync(join(root, PERMISSIONS_FILE))
    ? (JSON.parse(readFileSync(join(root, PERMISSIONS_FILE), 'utf8')) as Record<
        string,
        unknown
      >)
    : undefined;

const building = () => {
  const built: Array<string> = [];
  const layer = Layer.succeed(
    Build,
    Build.of({
      build: (root) =>
        Effect.sync(() => {
          built.push(root);
          const { name } = JSON.parse(
            readFileSync(join(root, 'package.json'), 'utf8'),
          ) as { readonly name: string };
          const files = packageOf(
            name,
            readFileSync(join(root, 'source.txt'), 'utf8'),
            permissionsIn(root),
          );
          const out = join(root, 'dist', 'package');
          mkdirSync(out, { recursive: true });
          for (const [file, text] of Object.entries(files))
            writeFileSync(join(out, file), text);
          return {
            out,
            name,
            entries: ['src/server.ts'],
            files: Object.entries(files).map(([file, text]) => ({
              file,
              bytes: text.length,
            })),
            tables: '[]\n',
          };
        }),
      typecheck: () => Effect.succeed({ _tag: 'Passed' }),
      test: () => Effect.succeed({ _tag: 'Passed' }),
    }),
  );
  return { built, wiring: { build: layer } as unknown as Wiring };
};

const said = () => {
  const lines: Array<string> = [];
  vi.spyOn(console, 'log').mockImplementation((...told: Array<unknown>) => {
    lines.push(told.join(' '));
  });
  return lines;
};

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const logIn = (root: string) =>
  JSON.parse(readFileSync(join(root, 'releases.json'), 'utf8')) as Array<{
    readonly hash: string;
    readonly note: string;
    readonly date: string;
  }>;

const noted = (note: string) => ({ message: Option.some(note), check: false });

const CHECK = { message: Option.none<string>(), check: true };

describe('ke-connect release', () => {
  it('logs the Plugin as it builds now, once per content, with its note and the day', async () => {
    const { wiring } = building();
    const root = plugin(folder(), 'notes');
    const lines = said();
    await run(release(wiring)(root, noted('First.')));
    const hash = await hashOf(packageOf('notes', 'one'));
    const text = readFileSync(join(root, 'releases.json'), 'utf8');
    expect(text.endsWith(']\n')).toBe(true);
    expect(text).toContain('\n  {\n    "hash"');
    expect(logIn(root)).toEqual([
      { hash, note: 'First.', date: new Date().toISOString().slice(0, 10) },
    ]);
    await run(release(wiring)(root, noted('Again.')));
    await run(release(wiring)(root, { message: Option.none(), check: false }));
    expect(readFileSync(join(root, 'releases.json'), 'utf8')).toBe(text);
    expect(lines[0]).toContain(`Released notes as ${hash.slice(0, 12)}`);
    expect(lines[1]).toContain('notes is released already');
    writeFileSync(join(root, 'source.txt'), 'two');
    await run(release(wiring)(root, noted('Second.')));
    expect(logIn(root).map(({ note }) => note)).toEqual(['First.', 'Second.']);
    expect(logIn(root)[1]?.hash).toBe(await hashOf(packageOf('notes', 'two')));
  });

  it('asks for a note when the Plugin changed, and writes nothing', async () => {
    const { wiring } = building();
    const root = plugin(folder(), 'notes');
    const failed = await run(
      Effect.flip(
        release(wiring)(root, { message: Option.none(), check: false }),
      ),
    );
    expect(failed.message).toContain('-m "<what changed>"');
    expect(existsSync(join(root, 'releases.json'))).toBe(false);
  });

  it('with --check fails on a Plugin that is not its newest release, and writes nothing', async () => {
    const { wiring } = building();
    const root = plugin(folder(), 'notes');
    const lines = said();
    const never = await run(Effect.flip(release(wiring)(root, CHECK)));
    expect(never.message).toContain('notes has no release yet');
    expect(existsSync(join(root, 'releases.json'))).toBe(false);
    await run(release(wiring)(root, noted('First.')));
    await run(release(wiring)(root, CHECK));
    expect(lines.at(-1)).toContain('notes is up to date');
    writeFileSync(join(root, 'source.txt'), 'two');
    const changed = await run(Effect.flip(release(wiring)(root, CHECK)));
    expect(changed.message).toContain('notes changed since its last release');
    expect(logIn(root)).toHaveLength(1);
  });
});

describe('ke-connect releases', () => {
  const flags = (
    out: string,
    more: { readonly requireLogged?: boolean } = {},
  ) => ({
    out,
    baseUrl: Option.some('/releases/'),
    github: Option.none<string>(),
    requireLogged: more.requireLogged ?? false,
    cli: Option.none<string>(),
  });

  const listIn = (out: string): ReadonlyArray<Release> =>
    Schema.decodeUnknownSync(ReleaseListJson)(
      readFileSync(join(out, 'releases.json'), 'utf8'),
    );

  const twoPlugins = () => {
    const root = folder();
    plugin(join(root, 'todos'), 'todos');
    plugin(join(root, 'notes'), 'notes');
    mkdirSync(join(root, 'docs'));
    writeFileSync(join(root, 'README.md'), 'Plugins');
    return root;
  };

  it('builds every Plugin in the folder, packs each as its asset and lists them by name', async () => {
    const { built, wiring } = building();
    const root = twoPlugins();
    const out = join(folder(), 'out');
    const lines = said();
    await run(release(wiring)(join(root, 'notes'), noted('Notes, first.')));
    const before = Date.now();
    await run(releases(wiring)(root, flags(out)));
    const notes = await hashOf(packageOf('notes', 'one'));
    const todos = await hashOf(packageOf('todos', 'one'));
    const assets = [
      `notes-${notes.slice(0, 12)}.tgz`,
      `todos-${todos.slice(0, 12)}.tgz`,
    ];
    expect(readdirSync(out).sort()).toEqual(
      [...assets, 'releases.json'].sort(),
    );
    expect(built.slice(1)).toEqual([join(root, 'notes'), join(root, 'todos')]);
    const list = listIn(out);
    expect(list.map((each) => ({ ...each, builtAt: null }))).toEqual([
      {
        name: 'notes',
        title: 'The notes',
        about: 'Keeps notes',
        builtAt: null,
        note: 'Notes, first.',
        from: { _tag: 'Archive', hash: notes, url: `/releases/${assets[0]}` },
      },
      {
        name: 'todos',
        title: 'The todos',
        about: 'Keeps todos',
        builtAt: null,
        note: 'Built from this branch; not released yet.',
        from: { _tag: 'Archive', hash: todos, url: `/releases/${assets[1]}` },
      },
    ]);
    expect(list[0]?.builtAt).toBeGreaterThanOrEqual(before);
    expect(readFileSync(join(out, 'releases.json'), 'utf8')).toMatch(
      /^\[\n  \{\n[^]*\]\n$/,
    );
    const unpacked = unpack(
      new Uint8Array(readFileSync(join(out, assets[0]!))),
    );
    expect(await Effect.runPromise(contentHash(unpacked))).toBe(notes);
    expect(lines.at(-1)).toMatch(
      new RegExp(
        `^notes  ${notes.slice(0, 12)}  [0-9.]+ kB\\ntodos  ${todos.slice(0, 12)}  [0-9.]+ kB$`,
      ),
    );
  });

  it('carries the permissions each Plugin asks for in its plugin.json, and none when it names none', async () => {
    const { wiring } = building();
    const root = folder();
    const permissions = { keys: ['openrouter'], agents: true, network: true };
    plugin(join(root, 'explainer'), 'explainer', 'one', permissions);
    plugin(join(root, 'todos'), 'todos');
    const out = join(folder(), 'out');
    said();
    await run(releases(wiring)(root, flags(out)));
    const [explainer, todos] = listIn(out);
    expect(explainer?.permissions).toEqual(permissions);
    expect(todos).not.toHaveProperty('permissions');
  });

  it('leaves out a Local Plugin, which runs only on the Computer that builds it', async () => {
    const { built, wiring } = building();
    const root = twoPlugins();
    plugin(join(root, 'local-notes'), 'local-notes');
    const out = join(folder(), 'out');
    said();
    await run(releases(wiring)(root, flags(out)));
    expect(built).toEqual([join(root, 'notes'), join(root, 'todos')]);
    expect(listIn(out).map((each) => each.name)).toEqual(['notes', 'todos']);
  });

  it('names each asset in a GitHub release tagged <plugin>@<version>', async () => {
    const { wiring } = building();
    const root = twoPlugins();
    const out = folder();
    said();
    await run(
      releases(wiring)(root, {
        ...flags(out),
        baseUrl: Option.none(),
        github: Option.some('kestack/plugins'),
      }),
    );
    const version = (await hashOf(packageOf('notes', 'one'))).slice(0, 12);
    expect(listIn(out)[0]?.from).toMatchObject({
      url: `https://github.com/kestack/plugins/releases/download/notes%40${version}/notes-${version}.tgz`,
    });
  });

  it('with --cli builds the Runtime too, named by the sha256 of its archive, beside the list, leaving to npm only what cannot be bundled', async () => {
    const { wiring } = building();
    const root = twoPlugins();
    const out = join(folder(), 'out');
    said();
    const cli = fileURLToPath(new URL('../../..', import.meta.url));
    await run(releases(wiring)(root, { ...flags(out), cli: Option.some(cli) }));
    const listed = Schema.decodeUnknownSync(CliReleaseJson)(
      readFileSync(join(out, 'cli.json'), 'utf8'),
    );
    const version = listed.sha256.slice(0, 12);
    expect(listed.url).toBe(`/releases/ke-connect-${version}.tgz`);
    const archive = readFileSync(join(out, `ke-connect-${version}.tgz`));
    expect(createHash('sha256').update(archive).digest('hex')).toBe(
      listed.sha256,
    );
    const runtime = JSON.parse(
      new TextDecoder().decode(unpack(archive).get('package.json')),
    );
    expect(runtime).toMatchObject({
      version: listed.version,
      bin: { 'ke-connect': 'dist/ke-connect.js' },
      contracts: CLI_CONTRACTS,
    });
    expect(Object.keys(runtime.dependencies)).toEqual([
      '@opencode/sdk',
      '@tailwindcss/vite',
      '@vitejs/plugin-react',
      'cloudflared',
      'tailwindcss',
      'vite',
    ]);
    const locked = JSON.parse(
      new TextDecoder().decode(unpack(archive).get('package-lock.json')),
    );
    expect(locked.packages[''].dependencies).toEqual(runtime.dependencies);
    expect(locked.packages['node_modules/cloudflared']).toMatchObject({
      version: runtime.dependencies.cloudflared,
      integrity: expect.stringMatching(/^sha512-/),
    });
    expect(
      locked.packages['node_modules/@anthropic-ai/claude-agent-sdk'],
    ).toBeUndefined();
  }, 180_000);

  it('with --require-logged names every Plugin that is not its newest release, and writes nothing', async () => {
    const { wiring } = building();
    const root = twoPlugins();
    const out = join(folder(), 'out');
    said();
    await run(release(wiring)(join(root, 'notes'), noted('Notes, first.')));
    await run(release(wiring)(join(root, 'todos'), noted('Todos, first.')));
    writeFileSync(join(root, 'notes', 'source.txt'), 'two');
    const failed = await run(
      Effect.flip(releases(wiring)(root, flags(out, { requireLogged: true }))),
    );
    expect(failed.message).toContain('notes changed since its last release');
    expect(failed.message).not.toContain('todos');
    expect(existsSync(out)).toBe(false);
    await run(release(wiring)(join(root, 'notes'), noted('Notes, second.')));
    await run(releases(wiring)(root, flags(out, { requireLogged: true })));
    expect(listIn(out).map(({ note }) => note)).toEqual([
      'Notes, second.',
      'Todos, first.',
    ]);
  });

  it('needs one of --base-url and --github', async () => {
    const { built, wiring } = building();
    const failed = await run(
      Effect.flip(
        releases(wiring)(twoPlugins(), {
          ...flags(folder()),
          baseUrl: Option.none(),
        }),
      ),
    );
    expect(failed.message).toContain('--base-url');
    expect(built).toEqual([]);
  });
});
