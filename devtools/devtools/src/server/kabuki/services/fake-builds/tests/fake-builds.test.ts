import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Effect, Fiber, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { build } from '../real/build.js';
import { find } from '../real/find.js';
import { where } from '../real/where.js';

const BUILDS = `
import { writeFileSync } from 'node:fs';
const given = (flag) => process.argv[process.argv.indexOf(flag) + 1];
console.log('building for ' + given('--base'));
writeFileSync(given('--outDir') + '/index.html', given('--base'));
`;

describe('Fake builds', () => {
  let folder: string;
  beforeEach(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'sample-app-')));
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const sample = (script: string) => {
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify({
        name: 'sample',
        scripts: { 'build:fake': 'node build.mjs' },
      }),
    );
    writeFileSync(join(folder, 'build.mjs'), script);
  };
  const events = () =>
    Effect.runPromise(
      Stream.runCollect(
        build({ folder, base: '/fakes/sample/', into: join(folder, 'out') }),
      ),
    );
  const refusal = (effect: Effect.Effect<unknown, { message: string }>) =>
    Effect.runPromise(Effect.map(Effect.flip(effect), (one) => one.message));

  it('finds the app around a folder, and says why there is none', async () => {
    sample(BUILDS);
    mkdirSync(join(folder, 'src/deep'), { recursive: true });
    expect(await Effect.runPromise(find(join(folder, 'src/deep')))).toEqual({
      folder,
      name: 'sample',
    });
    expect(await refusal(find('src'))).toContain('absolute');
    expect(await refusal(find(join(folder, 'gone')))).toContain('no folder');
    writeFileSync(join(folder, 'package.json'), '{"name":"plain"}');
    expect(await refusal(find(folder))).toBe(
      'plain has no fake: its package.json has no build:fake script.',
    );
  });

  it('builds into the folder it is given, for the base it is given', async () => {
    sample(BUILDS);
    const told = await events();
    expect(told[0]).toEqual({
      _tag: 'Output',
      line: 'building for /fakes/sample/',
    });
    expect(told.at(-1)).toEqual({ _tag: 'Built', files: join(folder, 'out') });
    expect(readFileSync(join(folder, 'out', 'index.html'), 'utf8')).toBe(
      '/fakes/sample/',
    );
  });

  it('keeps the build before until a new one is done, then puts the new one in its place', async () => {
    sample(BUILDS);
    await events();
    sample('console.error("no such import"); process.exit(1);');
    await expect(events()).rejects.toThrow(/no such import/);
    expect(readFileSync(join(folder, 'out', 'index.html'), 'utf8')).toBe(
      '/fakes/sample/',
    );
    sample(BUILDS.replaceAll("given('--base')", "'again'"));
    await events();
    expect(readFileSync(join(folder, 'out', 'index.html'), 'utf8')).toBe(
      'again',
    );
    expect(
      readdirSync(folder).filter((name) => name.startsWith('out')),
    ).toEqual(['out']);
  });

  it('fails with what the build wrote, or when it wrote no page', async () => {
    sample('console.error("no such import"); process.exit(1);');
    await expect(events()).rejects.toThrow(/no such import/);
    sample('');
    await expect(events()).rejects.toThrow(/wrote no index.html/);
  });

  it('kills the build and deletes its folder when nobody waits for it', async () => {
    sample(`
import { writeFileSync } from 'node:fs';
const out = process.argv[process.argv.indexOf('--outDir') + 1];
writeFileSync('started', out + ' ' + process.pid);
setInterval(() => {}, 1000);
`);
    const building = Effect.runFork(
      Stream.runDrain(build({ folder, base: '/', into: join(folder, 'out') })),
    );
    while (!readdirSync(folder).includes('started'))
      await new Promise((done) => setTimeout(done, 20));
    const [out, pid] = readFileSync(join(folder, 'started'), 'utf8').split(' ');
    await Effect.runPromise(Fiber.interrupt(building));
    expect(existsSync(out!)).toBe(false);
    await vi.waitFor(() =>
      expect(() => process.kill(Number(pid), 0)).toThrow(),
    );
  });

  const at = (path: string) => Effect.runPromise(where(path));
  const made = (path: string, text?: string) => {
    mkdirSync(text === undefined ? path : join(path, '..'), {
      recursive: true,
    });
    if (text !== undefined) writeFileSync(path, text);
  };

  it('says where an app is in the main checkout of a repository', async () => {
    made(join(folder, 'repo/.git/HEAD'), 'ref: refs/heads/main\n');
    made(join(folder, 'repo/apps/shop'));
    expect(await at(join(folder, 'repo/apps/shop'))).toEqual({
      found: true,
      repo: 'repo',
      worktree: null,
      branch: 'main',
      path: 'apps/shop',
    });
  });

  it('says which worktree and branch an app is on', async () => {
    made(
      join(folder, 'repo/.git/worktrees/second/HEAD'),
      'ref: refs/heads/feat/second\n',
    );
    made(join(folder, 'repo/.git/worktrees/second/commondir'), '../..\n');
    made(
      join(folder, 'trees/second/.git'),
      `gitdir: ${join(folder, 'repo/.git/worktrees/second')}\n`,
    );
    made(join(folder, 'trees/second/apps/shop'));
    expect(await at(join(folder, 'trees/second/apps/shop'))).toEqual({
      found: true,
      repo: 'repo',
      worktree: 'second',
      branch: 'feat/second',
      path: 'apps/shop',
    });
  });

  it('gives the folder outside a repository, and says when it is gone', async () => {
    expect(await at(folder)).toMatchObject({
      found: true,
      repo: null,
      path: folder,
    });
    expect(await at(join(folder, 'gone'))).toMatchObject({
      found: false,
      repo: null,
      path: join(folder, 'gone'),
    });
  });
});
