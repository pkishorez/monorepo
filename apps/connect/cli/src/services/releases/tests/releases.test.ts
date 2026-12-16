import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { contentHash } from '@kestack/connect-plugin-contract/package';
import { type PluginSource } from '@kestack/connect-plugin-contract/shared';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import { Releases, ReleaseUnavailable } from '../contract/index.js';
import { layer, type ReleasesOptions } from '../real/index.js';
import { pack } from '../real/tar.js';

afterEach(cleanUp);

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const TABLES = '[]';

const filesOf = (plugin: string, version: string, title = 'Notes') => {
  const server = `console.log(${JSON.stringify(`${plugin} ${version}`)});\n`;
  const ui = 'export const ui = 1;\n';
  const manifest = JSON.stringify({
    name: plugin,
    title,
    about: `Keeps ${plugin}`,
    reach: 'all',
    mcp: false,
    contracts: { hostApi: 1 },
    files: {
      'server.mjs': sha256(server),
      'ui.mjs': sha256(ui),
      'tables.json': sha256(TABLES),
    },
  });
  return {
    'plugin.json': manifest,
    'server.mjs': server,
    'ui.mjs': ui,
    'tables.json': TABLES,
  } as Record<string, string>;
};

const octal = (value: number, length: number) =>
  `${value.toString(8).padStart(length - 1, '0')}\0`;

const tarOf = (files: Readonly<Record<string, string>>, top = 'package') => {
  const blocks: Array<Uint8Array> = [];
  for (const [name, text] of Object.entries(files)) {
    const body = new TextEncoder().encode(text);
    const header = new Uint8Array(512);
    const put = (at: number, value: string) =>
      header.set(new TextEncoder().encode(value), at);
    put(0, `${top}/${name}`);
    put(100, octal(0o644, 8));
    put(108, octal(0, 8));
    put(116, octal(0, 8));
    put(124, octal(body.length, 12));
    put(136, octal(0, 12));
    put(148, '        ');
    put(156, '0');
    put(257, 'ustar\0');
    put(263, '00');
    const sum = header.reduce((total, byte) => total + byte, 0);
    put(148, `${sum.toString(8).padStart(6, '0')}\0 `);
    blocks.push(header);
    const padded = new Uint8Array(Math.ceil(body.length / 512) * 512);
    padded.set(body);
    blocks.push(padded);
  }
  blocks.push(new Uint8Array(1024));
  const tar = new Uint8Array(
    blocks.reduce((size, each) => size + each.length, 0),
  );
  let at = 0;
  for (const block of blocks) {
    tar.set(block, at);
    at += block.length;
  }
  return gzipSync(tar);
};

const DOWNLOADS = 'https://github.com/kestack/plugins/releases/download';

const downloadOf = (tag: string, name: string) =>
  `${DOWNLOADS}/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`;

const TAGS =
  'https://api.github.com/repos/kestack/plugins/git/matching-refs/tags/';

const gitHubWorld = () => {
  const asked: Array<{ readonly url: string; readonly etag: string | null }> =
    [];
  const assets = new Map<string, Uint8Array<ArrayBuffer>>();
  const state = {
    tags: [] as Array<string>,
    etag: '"one"',
    perPage: 100,
    limited: false,
    down: false,
  };
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    asked.push({ url, etag: headers.get('if-none-match') });
    if (state.down) throw new Error('no network');
    if (url.startsWith(DOWNLOADS)) {
      const bytes = assets.get(url);
      return bytes === undefined
        ? new Response('Not Found', { status: 404 })
        : new Response(bytes, { status: 200 });
    }
    if (state.limited)
      return new Response('limited', {
        status: 403,
        headers: {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600),
        },
      });
    if (headers.get('if-none-match') === state.etag)
      return new Response(null, { status: 304 });
    const at = new URL(url);
    const prefix = decodeURIComponent(at.pathname.split('/tags/')[1] ?? '');
    const page = Number(at.searchParams.get('page') ?? '1');
    const matching = state.tags.filter((tag) => tag.startsWith(prefix));
    const shown = matching.slice(
      (page - 1) * state.perPage,
      page * state.perPage,
    );
    const more = page * state.perPage < matching.length;
    return Response.json(
      shown.map((tag) => ({ ref: `refs/tags/${tag}`, object: { sha: tag } })),
      {
        headers: {
          etag: state.etag,
          ...(more
            ? {
                link: `<${at.origin}${at.pathname}?per_page=100&page=${page + 1}>; rel="next", <${at.origin}${at.pathname}?per_page=100&page=9>; rel="last"`,
              }
            : {}),
        },
      },
    );
  }) as typeof globalThis.fetch;
  const publish = (
    plugin: string,
    version: string,
    more: {
      readonly files?: Readonly<Record<string, string>>;
      readonly asset?: boolean;
    } = {},
  ) => {
    const tag = `${plugin}@${version}`;
    if (more.asset !== false)
      assets.set(
        downloadOf(tag, `${plugin}-${version}.tgz`),
        new Uint8Array(tarOf(more.files ?? filesOf(plugin, version))),
      );
    state.tags.push(tag);
  };
  const listed = () => asked.filter(({ url }) => url.startsWith(TAGS));
  return { fetch, state, asked, listed, publish };
};

const SOURCE: PluginSource = {
  _tag: 'GitHub',
  owner: 'kestack',
  repo: 'plugins',
  plugin: 'notes',
};

const releasesWith = (options: Omit<ReleasesOptions, 'packages'>) => {
  const packages = folder();
  const run = <A, E>(effect: Effect.Effect<A, E, Releases>) =>
    Effect.runPromise(
      effect.pipe(Effect.provide(layer({ packages, ...options }))),
    );
  return { packages, run };
};

const clock = () => {
  let at = 1_000_000;
  return { now: () => at, pass: (ms: number) => void (at += ms) };
};

describe('a Plugin released on GitHub', () => {
  it('takes the newest Release tagged for the Plugin, skipping prereleases, and keeps it by version', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.9');
    github.publish('notes', '0.0.10');
    github.publish('todos', '9.0.0');
    github.publish('notes', '0.2.0-beta.1');
    github.publish('notes', 'latest');
    const { packages, run } = releasesWith({ fetch: github.fetch });
    const release = await run(
      Effect.flatMap(Releases, (releases) => releases.newest('notes', SOURCE)),
    );
    expect(release).toEqual({
      version: '0.0.10',
      folder: join(packages, 'notes', '0.0.10'),
      title: 'Notes',
      reach: 'all',
      hostApi: 1,
      tables: TABLES,
    });
    expect(readdirSync(join(packages, 'notes'))).toEqual(['0.0.10']);
    expect(
      readFileSync(join(packages, 'notes', '0.0.10', 'server.mjs'), 'utf8'),
    ).toContain('notes 0.0.10');
    expect(github.listed().map(({ url }) => url)).toEqual([
      `${TAGS}notes%40?per_page=100`,
    ]);
  });

  it('follows every page of the Plugin’s tags', async () => {
    const github = gitHubWorld();
    github.state.perPage = 2;
    for (const version of ['0.0.1', '0.0.2', '0.0.3', '0.0.4', '0.0.5'])
      github.publish('notes', version);
    const { run } = releasesWith({ fetch: github.fetch });
    const release = await run(
      Effect.flatMap(Releases, (releases) => releases.newest('notes', SOURCE)),
    );
    expect(release.version).toBe('0.0.5');
    expect(github.listed().map(({ url }) => url)).toEqual([
      `${TAGS}notes%40?per_page=100`,
      `${TAGS}notes%40?per_page=100&page=2`,
      `${TAGS}notes%40?per_page=100&page=3`,
    ]);
  });

  it('downloads a version once, and asks GitHub again only after checkEvery, with its ETag', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.1');
    const time = clock();
    const { run } = releasesWith({
      fetch: github.fetch,
      checkEvery: '10 minutes',
      now: time.now,
    });
    await run(
      Effect.gen(function* () {
        const releases = yield* Releases;
        yield* releases.newest('notes', SOURCE);
        yield* releases.newest('notes', SOURCE);
        expect(github.listed()).toHaveLength(1);
        time.pass(10 * 60_000);
        yield* releases.newest('notes', SOURCE);
        expect(github.listed().map(({ etag }) => etag)).toEqual([
          null,
          '"one"',
        ]);
        github.publish('notes', '0.0.2');
        github.state.etag = '"two"';
        time.pass(10 * 60_000);
        const newer = yield* releases.newest('notes', SOURCE);
        expect(newer.version).toBe('0.0.2');
      }),
    );
    expect(
      github.asked
        .filter(({ url }) => url.startsWith(DOWNLOADS))
        .map(({ url }) => url),
    ).toEqual([
      downloadOf('notes@0.0.1', 'notes-0.0.1.tgz'),
      downloadOf('notes@0.0.2', 'notes-0.0.2.tgz'),
    ]);
  });

  it('waits out GitHub’s rate limit, keeping what it listed before', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.1');
    const time = clock();
    const { run } = releasesWith({
      fetch: github.fetch,
      checkEvery: '1 minute',
      now: time.now,
    });
    await run(
      Effect.gen(function* () {
        const releases = yield* Releases;
        yield* releases.newest('notes', SOURCE);
        github.state.limited = true;
        time.pass(60_000);
        expect((yield* releases.newest('notes', SOURCE)).version).toBe('0.0.1');
        const asked = github.listed().length;
        time.pass(60_000);
        yield* releases.newest('notes', SOURCE);
        expect(github.listed()).toHaveLength(asked);
      }),
    );
  });

  it('says why when it is rate limited before it listed anything', async () => {
    const github = gitHubWorld();
    github.state.limited = true;
    const { run } = releasesWith({ fetch: github.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', SOURCE),
        ),
      ),
    );
    expect(failed).toBeInstanceOf(ReleaseUnavailable);
    expect(failed.why).toContain('rate limit');
  });

  it('refuses a Plugin an older kit built, whose plugin.json names no contracts, and says to rebuild it', async () => {
    const github = gitHubWorld();
    const files = filesOf('notes', '0.0.1');
    const { contracts: _contracts, ...old } = JSON.parse(files['plugin.json']!);
    github.publish('notes', '0.0.1', {
      files: {
        ...files,
        'plugin.json': JSON.stringify({ ...old, minCli: '0.0.1' }),
      },
    });
    const { run } = releasesWith({ fetch: github.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', SOURCE),
        ),
      ),
    );
    expect(failed.why).toBe(
      'its plugin.json names no contracts, so an older kit built it: rebuild the Plugin with the current kit',
    );
  });

  it('says why when no Release is tagged for the Plugin', async () => {
    const github = gitHubWorld();
    github.publish('todos', '0.0.1');
    const { run } = releasesWith({ fetch: github.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', SOURCE),
        ),
      ),
    );
    expect(failed.why).toContain('has no tag notes@<version>');
  });

  it('says why when the newest Release has no asset', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.1');
    github.publish('notes', '0.0.2', { asset: false });
    const { packages, run } = releasesWith({ fetch: github.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', SOURCE),
        ),
      ),
    );
    expect(failed.why).toContain(
      'the Release notes@0.0.2 has no asset notes-0.0.2.tgz',
    );
    expect(existsSync(join(packages, 'notes', '0.0.2'))).toBe(false);
  });

  it('refuses a package whose files do not match its plugin.json, and keeps nothing', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.1', {
      files: { ...filesOf('notes', '0.0.1'), 'server.mjs': 'tampered' },
    });
    const { packages, run } = releasesWith({ fetch: github.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', SOURCE),
        ),
      ),
    );
    expect(failed.why).toContain('server.mjs');
    expect(existsSync(join(packages, 'notes', '0.0.1'))).toBe(false);
  });

  it('refuses a package that names another Plugin', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.1', { files: filesOf('todos', '0.0.1') });
    const { run } = releasesWith({ fetch: github.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', SOURCE),
        ),
      ),
    );
    expect(failed.why).toContain('names todos');
  });

  it('gives back a Release it kept, and null for one it never kept', async () => {
    const github = gitHubWorld();
    github.publish('notes', '0.0.1');
    const { packages, run } = releasesWith({ fetch: github.fetch });
    await run(
      Effect.gen(function* () {
        const releases = yield* Releases;
        yield* releases.newest('notes', SOURCE);
        expect(yield* releases.kept('notes', '0.0.1')).toMatchObject({
          version: '0.0.1',
          folder: join(packages, 'notes', '0.0.1'),
        });
        expect(yield* releases.kept('notes', '0.0.2')).toBeNull();
      }),
    );
  });
});

describe('a Plugin built from a local folder', () => {
  const sourceFolder = () => {
    const at = folder();
    writeFileSync(join(at, 'index.ts'), 'export {};\n');
    mkdirSync(join(at, 'node_modules', 'x'), { recursive: true });
    writeFileSync(join(at, 'node_modules', 'x', 'a.js'), '1');
    return at;
  };

  const building = () => {
    const built: Array<string> = [];
    const build = (root: string) =>
      Effect.sync(() => {
        built.push(root);
        const out = join(root, 'dist', 'package');
        mkdirSync(out, { recursive: true });
        for (const [name, text] of Object.entries(
          filesOf('notes', `build ${built.length}`),
        ))
          writeFileSync(join(out, name), text);
        return out;
      });
    return { built, build };
  };

  it('builds it once per content, as local-<hash>', async () => {
    const root = sourceFolder();
    const { built, build } = building();
    const { packages, run } = releasesWith({ build });
    const source: PluginSource = { _tag: 'Folder', path: root };
    await run(
      Effect.gen(function* () {
        const releases = yield* Releases;
        const first = yield* releases.newest('notes', source);
        expect(first.version).toMatch(/^local-[0-9a-f]{12}$/);
        expect(first.folder).toBe(join(packages, 'notes', first.version));
        expect(yield* releases.newest('notes', source)).toEqual(first);
        writeFileSync(join(root, 'node_modules', 'x', 'a.js'), '2');
        expect((yield* releases.newest('notes', source)).version).toBe(
          first.version,
        );
        expect(built).toHaveLength(1);
        writeFileSync(join(root, 'index.ts'), 'export const x = 1;\n');
        const second = yield* releases.newest('notes', source);
        expect(second.version).not.toBe(first.version);
        expect(
          readFileSync(join(second.folder, 'server.mjs'), 'utf8'),
        ).toContain('build 2');
        expect(built).toEqual([root, root]);
      }),
    );
  });

  it('builds it again when a workspace package it is built from changes, not an installed one', async () => {
    const root = sourceFolder();
    const kit = folder();
    writeFileSync(join(kit, 'index.ts'), 'export const kit = 1;\n');
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ dependencies: { kit: 'workspace:*', x: '1.0.0' } }),
    );
    symlinkSync(kit, join(root, 'node_modules', 'kit'));
    const { built, build } = building();
    const { run } = releasesWith({ build });
    const source: PluginSource = { _tag: 'Folder', path: root };
    await run(
      Effect.gen(function* () {
        const releases = yield* Releases;
        const first = yield* releases.newest('notes', source);
        writeFileSync(join(root, 'node_modules', 'x', 'a.js'), '2');
        expect((yield* releases.newest('notes', source)).version).toBe(
          first.version,
        );
        writeFileSync(join(kit, 'index.ts'), 'export const kit = 2;\n');
        expect((yield* releases.newest('notes', source)).version).not.toBe(
          first.version,
        );
        expect(built).toHaveLength(2);
      }),
    );
  });

  it('says why when the build fails', async () => {
    const root = sourceFolder();
    const { run } = releasesWith({
      build: () =>
        Effect.fail(new ReleaseUnavailable({ why: 'the build broke' })),
    });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', { _tag: 'Folder', path: root }),
        ),
      ),
    );
    expect(failed.why).toBe('the build broke');
  });
});

describe('a Plugin released by Cloud', () => {
  const CLOUD = 'https://connect.example';

  const released = async (plugin: string, text: string) => {
    const files = new Map(
      Object.entries(filesOf(plugin, text)).map(
        ([name, body]) => [name, new TextEncoder().encode(body)] as const,
      ),
    );
    const hash = await Effect.runPromise(contentHash(files));
    return { hash, tgz: pack(files) };
  };

  const cloudWorld = (assets: Readonly<Record<string, Uint8Array>>) => {
    const asked: Array<string> = [];
    const fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      asked.push(url);
      const bytes = assets[url];
      return bytes === undefined
        ? new Response('Not Found', { status: 404 })
        : new Response(new Uint8Array(bytes), { status: 200 });
    }) as typeof globalThis.fetch;
    return { asked, fetch };
  };

  const sourceOf = (url: string, hash: string): PluginSource => ({
    _tag: 'Release',
    plugin: 'notes',
    url,
    hash,
  });

  it('downloads it once, checks it is what Cloud listed, and keeps it by the start of its hash', async () => {
    const { hash, tgz } = await released('notes', 'one');
    const url = 'https://assets.example/notes.tgz';
    const cloud = cloudWorld({ [url]: tgz });
    const { packages, run } = releasesWith({ fetch: cloud.fetch });
    const version = hash.slice(0, 12);
    await run(
      Effect.gen(function* () {
        const releases = yield* Releases;
        const first = yield* releases.newest('notes', sourceOf(url, hash));
        expect(first).toEqual({
          version,
          folder: join(packages, 'notes', version),
          title: 'Notes',
          reach: 'all',
          hostApi: 1,
          tables: TABLES,
        });
        expect(yield* releases.newest('notes', sourceOf(url, hash))).toEqual(
          first,
        );
        expect(yield* releases.kept('notes', version)).toEqual(first);
      }),
    );
    expect(cloud.asked).toEqual([url]);
    expect(
      readFileSync(join(packages, 'notes', version, 'server.mjs'), 'utf8'),
    ).toContain('notes one');
  });

  it('refuses one whose files are not the hash Cloud listed, naming both, and keeps nothing', async () => {
    const { tgz } = await released('notes', 'one');
    const listed = (await released('notes', 'two')).hash;
    const url = 'https://assets.example/notes.tgz';
    const { packages, run } = releasesWith({
      fetch: cloudWorld({ [url]: tgz }).fetch,
    });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', sourceOf(url, listed)),
        ),
      ),
    );
    expect(failed).toBeInstanceOf(ReleaseUnavailable);
    expect(failed.why).toContain((await released('notes', 'one')).hash);
    expect(failed.why).toContain(listed);
    expect(existsSync(join(packages, 'notes'))).toBe(false);
  });

  it('refuses one that names another Plugin, and keeps nothing', async () => {
    const { hash, tgz } = await released('todos', 'one');
    const url = 'https://assets.example/notes.tgz';
    const { packages, run } = releasesWith({
      fetch: cloudWorld({ [url]: tgz }).fetch,
    });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', sourceOf(url, hash)),
        ),
      ),
    );
    expect(failed.why).toContain('names todos');
    expect(existsSync(join(packages, 'notes'))).toBe(false);
  });

  it('asks the Cloud it talks to for a URL that starts with /', async () => {
    const { hash, tgz } = await released('notes', 'one');
    const cloud = cloudWorld({ [`${CLOUD}/releases/notes.tgz`]: tgz });
    const { run } = releasesWith({ fetch: cloud.fetch, cloud: `${CLOUD}/` });
    const release = await run(
      Effect.flatMap(Releases, (releases) =>
        releases.newest('notes', sourceOf('/releases/notes.tgz', hash)),
      ),
    );
    expect(release.version).toBe(hash.slice(0, 12));
    expect(cloud.asked).toEqual([`${CLOUD}/releases/notes.tgz`]);
  });

  it('says why when the download fails', async () => {
    const { hash } = await released('notes', 'one');
    const url = 'https://assets.example/gone.tgz';
    const { run } = releasesWith({ fetch: cloudWorld({}).fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', sourceOf(url, hash)),
        ),
      ),
    );
    expect(failed.why).toBe(`Could not download ${url}: it answered 404`);
  });

  it('has no Release of an official Plugin that Cloud has not released', async () => {
    const cloud = cloudWorld({});
    const { run } = releasesWith({ fetch: cloud.fetch });
    const failed = await run(
      Effect.flip(
        Effect.flatMap(Releases, (releases) =>
          releases.newest('notes', { _tag: 'Official', plugin: 'notes' }),
        ),
      ),
    );
    expect(failed).toBeInstanceOf(ReleaseUnavailable);
    expect(failed.why).toBe('this Cloud has no release of notes yet');
    expect(cloud.asked).toEqual([]);
  });
});
