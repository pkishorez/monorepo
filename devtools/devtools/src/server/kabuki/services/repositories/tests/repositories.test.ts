import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Repositories } from '../contract/index.js';
import { repositoriesLayer } from '../real/index.js';

const run = <A, E>(
  use: (repositories: Repositories['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Repositories, use).pipe(Effect.provide(repositoriesLayer)),
  );

const refusal = (
  use: (
    repositories: Repositories['Service'],
  ) => Effect.Effect<unknown, { readonly message: string }>,
) =>
  run((repositories) =>
    Effect.map(Effect.flip(use(repositories)), (one) => one.message),
  );

describe('Repositories', () => {
  let folder: string;
  beforeEach(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'repositories-')));
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const made = (path: string, text?: string) => {
    const at = join(folder, path);
    mkdirSync(text === undefined ? at : dirname(at), { recursive: true });
    if (text !== undefined) writeFileSync(at, text);
  };
  const json = (path: string, value: unknown) =>
    made(path, JSON.stringify(value));
  const linked = (name: string, at: string, branch: string) => {
    made(`repo/.git/worktrees/${name}/HEAD`, `ref: refs/heads/${branch}\n`);
    made(`repo/.git/worktrees/${name}/commondir`, '../..\n');
    made(`repo/.git/worktrees/${name}/gitdir`, `${join(folder, at)}/.git\n`);
    made(
      `${at}/.git`,
      `gitdir: ${join(folder, 'repo/.git/worktrees', name)}\n`,
    );
  };

  it('says where an app is in the main checkout of a repository', async () => {
    made('repo/.git/HEAD', 'ref: refs/heads/main\n');
    made('repo/apps/shop');
    expect(
      await run((repositories) =>
        repositories.where(join(folder, 'repo/apps/shop')),
      ),
    ).toEqual({
      found: true,
      repository: join(folder, 'repo'),
      repo: 'repo',
      worktree: null,
      branch: 'main',
      path: 'apps/shop',
    });
  });

  it('says which worktree and branch an app is on', async () => {
    made('repo/.git/HEAD', 'ref: refs/heads/main\n');
    linked('second', 'trees/second', 'feat/second');
    made('trees/second/apps/shop');
    expect(
      await run((repositories) =>
        repositories.where(join(folder, 'trees/second/apps/shop')),
      ),
    ).toEqual({
      found: true,
      repository: join(folder, 'repo'),
      repo: 'repo',
      worktree: 'second',
      branch: 'feat/second',
      path: 'apps/shop',
    });
  });

  it('gives the folder outside a repository, and says when it is gone', async () => {
    expect(
      await run((repositories) => repositories.where(folder)),
    ).toMatchObject({
      found: true,
      repository: null,
      path: folder,
    });
    expect(
      await run((repositories) => repositories.where(join(folder, 'gone'))),
    ).toMatchObject({ found: false, repository: null });
  });

  it('lists the main checkout first, then each linked worktree wherever it is, leaving out one whose folder is gone', async () => {
    made('repo/.git/HEAD', 'ref: refs/heads/main\n');
    linked('second', 'elsewhere/second', 'feat/second');
    linked('first', 'repo/.claude/worktrees/first', 'fix/first');
    linked('lost', 'lost', 'feat/lost');
    rmSync(join(folder, 'lost'), { recursive: true });
    expect(
      await run((repositories) => repositories.worktrees(join(folder, 'repo'))),
    ).toEqual([
      {
        name: 'repo',
        folder: join(folder, 'repo'),
        path: join(folder, 'repo'),
        branch: 'main',
        main: true,
      },
      {
        name: 'first',
        folder: join(folder, 'repo/.claude/worktrees/first'),
        path: join(folder, 'repo/.claude/worktrees/first'),
        branch: 'fix/first',
        main: false,
      },
      {
        name: 'second',
        folder: join(folder, 'elsewhere/second'),
        path: join(folder, 'elsewhere/second'),
        branch: 'feat/second',
        main: false,
      },
    ]);
  });

  it('knows a repository by its top folder, named by its package.json', async () => {
    made('repo/.git/HEAD', 'ref: refs/heads/main\n');
    linked('second', 'trees/second', 'feat/second');
    json('repo/package.json', { name: 'kestack' });
    expect(
      await run((repositories) =>
        repositories.repository(join(folder, 'repo')),
      ),
    ).toEqual({
      folder: join(folder, 'repo'),
      path: join(folder, 'repo'),
      name: 'kestack',
      worktrees: 2,
    });
    expect(
      await refusal((repositories) =>
        repositories.repository(join(folder, 'trees/second')),
      ),
    ).toContain('not the top folder');
  });

  it('finds the packages of pnpm globs, nested ones and negations included', async () => {
    made(
      'repo/pnpm-workspace.yaml',
      [
        'packages:',
        "  - 'apps/*'",
        '  - "apps/*/*"',
        '  - tools/**',
        "  - '!**/fixtures/**'",
        'catalog:',
        '  effect: 4.0.0',
      ].join('\n'),
    );
    json('repo/package.json', { name: 'root' });
    json('repo/apps/shop/package.json', {
      name: '@kestack/shop',
      scripts: { 'build:fake': 'vp build --mode fake' },
    });
    json('repo/apps/connect/ui/package.json', {
      name: '@kestack/connect-ui',
      scripts: { 'build:fake': 'vp build --mode fake' },
    });
    made('repo/apps/connect/notes');
    json('repo/tools/deep/lint/package.json', { name: 'lint' });
    json('repo/tools/fixtures/sample/package.json', { name: 'sample' });
    json('repo/apps/shop/node_modules/dep/package.json', { name: 'dep' });
    expect(
      await run((repositories) => repositories.packages(join(folder, 'repo'))),
    ).toEqual([
      {
        name: '@kestack/connect-ui',
        path: 'apps/connect/ui',
        folder: join(folder, 'repo/apps/connect/ui'),
        fakeApp: true,
      },
      {
        name: '@kestack/shop',
        path: 'apps/shop',
        folder: join(folder, 'repo/apps/shop'),
        fakeApp: true,
      },
      {
        name: 'lint',
        path: 'tools/deep/lint',
        folder: join(folder, 'repo/tools/deep/lint'),
        fakeApp: false,
      },
    ]);
  });

  it('falls back to the workspaces of package.json', async () => {
    json('repo/package.json', {
      name: 'root',
      workspaces: { packages: ['packages/*'] },
    });
    json('repo/packages/web/package.json', { name: 'web' });
    expect(
      await run((repositories) => repositories.packages(join(folder, 'repo'))),
    ).toEqual([
      {
        name: 'web',
        path: 'packages/web',
        folder: join(folder, 'repo/packages/web'),
        fakeApp: false,
      },
    ]);
  });

  it('takes a repository with no workspace as one package, its root', async () => {
    json('repo/package.json', {
      scripts: { 'build:fake': 'vite build --mode fake' },
    });
    expect(
      await run((repositories) => repositories.packages(join(folder, 'repo'))),
    ).toEqual([
      {
        name: 'repo',
        path: '.',
        folder: join(folder, 'repo'),
        fakeApp: true,
      },
    ]);
  });

  it('lists folders, leaving out node_modules, .git and dist, and marking the hidden ones and the repositories', async () => {
    made('repo/.git/HEAD', 'ref: refs/heads/main\n');
    made('repo/apps');
    made('repo/.claude');
    made('repo/dist');
    made('repo/node_modules');
    made('repo/README.md', 'read me');
    const list = await run((repositories) =>
      repositories.folders(join(folder, 'repo')),
    );
    expect(list).toEqual({
      path: join(folder, 'repo'),
      parent: folder,
      repository: { name: 'repo', worktrees: 1 },
      folders: [
        {
          name: 'apps',
          path: join(folder, 'repo/apps'),
          hidden: false,
          repository: false,
        },
        {
          name: '.claude',
          path: join(folder, 'repo/.claude'),
          hidden: true,
          repository: false,
        },
      ],
    });
    expect(
      (await run((repositories) => repositories.folders(folder))).folders,
    ).toEqual([
      {
        name: 'repo',
        path: join(folder, 'repo'),
        hidden: false,
        repository: true,
      },
    ]);
    expect(
      (
        await run((repositories) =>
          repositories.folders(join(folder, 'repo/apps')),
        )
      ).repository,
    ).toBeNull();
  });

  it('refuses a path that is not full, not there or not a folder, and follows links', async () => {
    made('file.txt', 'text');
    made('real');
    symlinkSync(join(folder, 'real'), join(folder, 'link'));
    expect(
      await refusal((repositories) => repositories.folders('relative/path')),
    ).toContain('not a full path');
    expect(
      await refusal((repositories) =>
        repositories.folders(join(folder, 'gone')),
      ),
    ).toContain('not there');
    expect(
      await refusal((repositories) =>
        repositories.packages(join(folder, 'file.txt')),
      ),
    ).toContain('not a folder');
    expect(
      (await run((repositories) => repositories.folders(join(folder, 'link'))))
        .path,
    ).toBe(join(folder, 'real'));
  });
});
