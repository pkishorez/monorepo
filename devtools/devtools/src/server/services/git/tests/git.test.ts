import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Git } from '../contract/index.js';
import { gitLayer } from '../real/index.js';

const run = <A, E>(use: (git: Git['Service']) => Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.flatMap(Git, use).pipe(Effect.provide(gitLayer)));

describe('Git', () => {
  let place: string;
  let repo: string;
  const git = (...args: ReadonlyArray<string>) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  const write = (path: string, text: string, at = repo) => {
    mkdirSync(dirname(join(at, path)), { recursive: true });
    writeFileSync(join(at, path), text);
  };
  const commit = (message: string) => {
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD');
  };

  beforeEach(() => {
    place = realpathSync(mkdtempSync(join(tmpdir(), 'git-')));
    repo = join(place, 'repo');
    mkdirSync(repo);
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Ada');
    git('config', 'user.email', 'ada@kestack.dev');
    git('config', 'remote.origin.url', 'git@github.com:kestack/repo.git');
    write('src/app/index.ts', 'export {};\n');
    write('src/app/view.ts', 'one\ntwo\n');
    write('src/other.ts', 'x\n');
    write('README.md', 'hi\n');
    commit('first');
  });
  afterEach(() => rmSync(place, { recursive: true, force: true }));

  it('reads owner and repository from origin', async () => {
    expect(await run((one) => one.origin(repo))).toBe('kestack/repo');
  });

  it('lists the uncommitted changes of a worktree, new files included, with the hash of each', async () => {
    write('src/app/view.ts', 'one\nthree\nfour\n');
    write('src/app/new.ts', 'a\nb\n');
    rmSync(join(repo, 'src/other.ts'));
    const changes = await run((one) =>
      one.changes(repo, { _tag: 'Worktree', folder: repo }),
    );
    expect(changes.summary).toBe('3 files · 2 folders');
    expect(
      changes.files.map(({ path, status, added, removed }) => ({
        path,
        status,
        added,
        removed,
      })),
    ).toEqual([
      { path: 'src/app/new.ts', status: 'added', added: 2, removed: 0 },
      { path: 'src/app/view.ts', status: 'modified', added: 2, removed: 1 },
      { path: 'src/other.ts', status: 'deleted', added: 0, removed: 1 },
    ]);
    const view = changes.files.find(({ path }) => path === 'src/app/view.ts')!;
    expect(view.hash).toBe(git('hash-object', 'src/app/view.ts'));
    expect(changes.files.find(({ status }) => status === 'deleted')!.hash).toBe(
      'deleted',
    );
    expect(changes.context).toEqual(['README.md', 'src/app/index.ts']);
    expect(await run((one) => one.tally(repo))).toEqual({
      files: 3,
      folders: 2,
      added: 4,
      removed: 2,
    });
    const patch = await run((one) =>
      one.diff(repo, { _tag: 'Worktree', folder: repo }, 'src/app/new.ts'),
    );
    expect(patch.patches.map(({ path }) => path)).toEqual(['src/app/new.ts']);
    expect(patch.patches[0]?.patch).toContain('+a');
    const folder = await run((one) =>
      one.diff(repo, { _tag: 'Worktree', folder: repo }, 'src'),
    );
    expect(folder.patches.map(({ path }) => path)).toEqual(
      changes.files
        .map(({ path }) => path)
        .filter((one) => one.startsWith('src/')),
    );
  });

  it('reads a file at a commit or in a worktree, and only says the size of a binary or a big one', async () => {
    const head = git('rev-parse', 'HEAD');
    const range = { _tag: 'Between', base: head, head } as const;
    const worktree = { _tag: 'Worktree', folder: repo } as const;
    expect(
      await run((one) => one.file(repo, range, 'src/app/view.ts')),
    ).toEqual({ _tag: 'Text', text: 'one\ntwo\n' });
    write('src/app/view.ts', 'changed\n');
    expect(
      await run((one) => one.file(repo, worktree, 'src/app/view.ts')),
    ).toEqual({ _tag: 'Text', text: 'changed\n' });
    writeFileSync(join(repo, 'logo.png'), Buffer.from([137, 80, 0, 1, 2]));
    write('big.txt', 'x'.repeat(1024 * 1024 + 1));
    commit('binary and big');
    const tip = git('rev-parse', 'HEAD');
    const after = { _tag: 'Between', base: tip, head: tip } as const;
    for (const at of [after, worktree]) {
      expect(await run((one) => one.file(repo, at, 'logo.png'))).toEqual({
        _tag: 'Binary',
        size: 5,
      });
      expect(await run((one) => one.file(repo, at, 'big.txt'))).toEqual({
        _tag: 'TooBig',
        size: 1024 * 1024 + 1,
      });
    }
    const refused = await run((one) =>
      Effect.flip(one.file(repo, worktree, '../outside.txt')),
    );
    expect(refused.message).toContain('outside the project');
  });

  it('lists what a branch changed since it left another, and the patch of one file', async () => {
    git('switch', '-q', '-c', 'feat/a');
    write('src/app/view.ts', 'one\ntwo\nthree\n');
    commit('three');
    write('docs/a.md', 'a\n');
    const tip = commit('docs');
    git('switch', '-q', 'main');
    write('README.md', 'hello\n');
    commit('main moves on');
    const range = { _tag: 'Between', base: 'main', head: 'feat/a' } as const;
    const changes = await run((one) => one.changes(repo, range));
    expect(changes.summary).toBe('2 commits · 2 files');
    expect(changes.commits).toEqual({
      base: git('merge-base', 'main', 'feat/a'),
      head: tip,
    });
    expect(changes.context).toEqual([
      'README.md',
      'src/app/index.ts',
      'src/other.ts',
    ]);
    expect(changes.files).toEqual([
      {
        path: 'docs/a.md',
        status: 'added',
        added: 1,
        removed: 0,
        hash: git('rev-parse', `${tip}:docs/a.md`),
      },
      {
        path: 'src/app/view.ts',
        status: 'modified',
        added: 1,
        removed: 0,
        hash: git('rev-parse', `${tip}:src/app/view.ts`),
      },
    ]);
    const one = await run((git) => git.diff(repo, range, 'src/app/view.ts'));
    expect(one.patches).toHaveLength(1);
    expect(one.patches[0]?.patch).toContain('+three');
    expect(
      (await run((git) => git.diff(repo, range, 'docs'))).patches.map(
        ({ path }) => path,
      ),
    ).toEqual(['docs/a.md']);
    expect(
      (await run((one) => one.commits(repo, 'feat/a'))).commits.map(
        ({ subject }) => subject,
      ),
    ).toEqual(['docs', 'three', 'first']);
  });

  it('says what each branch grew from, how far apart they are, and where each is checked out', async () => {
    git('switch', '-q', '-c', 'feat/a');
    write('a.txt', '1\n');
    commit('a1');
    git('switch', '-q', '-c', 'feat/b');
    write('b.txt', '1\n');
    commit('b1');
    write('b.txt', '2\n');
    commit('b2');
    git('switch', '-q', 'main');
    write('README.md', 'later\n');
    commit('main moves on');
    git('branch', 'done', 'HEAD~1');
    git('worktree', 'add', '-q', join(place, 'tree-b'), 'feat/b');
    const { base, branches } = await run((one) => one.branches(repo, false));
    expect(base).toBe('main');
    const by = new Map(branches.map((branch) => [branch.name, branch]));
    expect(by.get('feat/a')).toMatchObject({
      parent: 'done',
      ahead: 1,
      behind: 0,
      merged: false,
    });
    expect(by.get('feat/b')).toMatchObject({
      parent: 'feat/a',
      ahead: 2,
      behind: 0,
      worktree: { name: 'tree-b', main: false },
    });
    expect(by.get('main')).toMatchObject({
      parent: 'done',
      main: true,
      merged: false,
      worktree: { name: 'repo', main: true },
    });
    expect(by.get('done')).toMatchObject({ parent: null, merged: true });
  });

  it('says when it last fetched, and what git said when it could not', async () => {
    git('config', 'remote.origin.url', join(place, 'nowhere'));
    const refused = await run((one) => Effect.flip(one.fetch(repo)));
    expect(refused.message).toContain('does not appear to be a git repository');
    execFileSync('git', [
      'init',
      '-q',
      '--bare',
      '--initial-branch=main',
      join(place, 'origin'),
    ]);
    git('config', 'remote.origin.url', join(place, 'origin'));
    git('push', '-q', 'origin', 'main');
    const { fetchedAt } = await run((one) => one.fetch(repo));
    expect(fetchedAt).toBeGreaterThan(Date.now() - 60_000);
    git('remote', 'remove', 'origin');
    expect(await run((one) => one.fetch(repo))).toEqual({ fetchedAt });
  });
});
