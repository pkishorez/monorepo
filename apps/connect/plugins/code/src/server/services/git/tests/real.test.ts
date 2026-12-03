import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Git } from '../contract/index.ts';
import { kindOf, GitReal } from '../real/index.ts';

const hasGit = (() => {
  try {
    execFileSync('git', ['--version']);
    return true;
  } catch {
    return false;
  }
})();

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const git = (cwd: string, ...args: ReadonlyArray<string>) =>
  execFileSync('git', [...args], {
    cwd,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Ada',
      GIT_AUTHOR_EMAIL: 'ada@example.com',
      GIT_COMMITTER_NAME: 'Ada',
      GIT_COMMITTER_EMAIL: 'ada@example.com',
    },
  }).toString();

const repository = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'code-git-')));
  folders.push(root);
  const repo = join(root, 'repo');
  git(root, 'init', '--quiet', '--initial-branch=main', repo);
  writeFileSync(join(repo, 'a.txt'), 'one\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'one');
  git(repo, 'branch', 'fix');
  git(repo, 'switch', '--quiet', 'fix');
  writeFileSync(join(repo, 'a.txt'), 'fixed\n');
  git(repo, 'commit', '--quiet', '-am', 'fix');
  git(repo, 'switch', '--quiet', 'main');
  const clone = join(root, 'clone');
  git(root, 'clone', '--quiet', repo, clone);
  return { root, repo, clone };
};

const run = <A, E>(effect: Effect.Effect<A, E, Git>) =>
  Effect.runPromise(Effect.provide(effect, GitReal));

describe.skipIf(!hasGit)('git on PATH', () => {
  it('reads a repository: its branch, changes, branches, remote ones and worktrees', async () => {
    const { root, clone } = repository();
    const state = await run(
      Effect.flatMap(Effect.service(Git), (g) => g.read(clone)),
    );
    expect(state).toMatchObject({
      top: clone,
      branch: 'main',
      changed: false,
      local: [{ name: 'main', upstream: 'origin/main' }],
      remote: ['origin/fix', 'origin/main'],
      worktrees: [{ path: clone, branch: 'main' }],
    });
    writeFileSync(join(clone, 'new.txt'), 'new\n');
    const changed = await run(
      Effect.flatMap(Effect.service(Git), (g) => g.read(clone)),
    );
    expect(changed?.changed).toBe(true);
    expect(
      await run(Effect.flatMap(Effect.service(Git), (g) => g.read(root))),
    ).toBeNull();
  });

  it('switches, makes and takes away worktrees and branches, and sorts what git says', () => {
    const { root, clone } = repository();
    const at = join(root, 'worktrees', 'p', 's1');
    return run(
      Effect.gen(function* () {
        const g = yield* Effect.service(Git);
        yield* g.addWorktree(clone, at, {
          create: 'fix',
          from: 'origin/fix',
          track: true,
        });
        const state = yield* g.read(clone);
        expect(state?.worktrees).toEqual([
          { path: clone, branch: 'main' },
          { path: realpathSync(at), branch: 'fix' },
        ]);
        expect(state?.local).toContainEqual(
          expect.objectContaining({ name: 'fix', upstream: 'origin/fix' }),
        );
        const busy = yield* Effect.flip(g.switchTo(clone, { branch: 'fix' }));
        expect(busy.kind).toBe('busy');
        const exists = yield* Effect.flip(
          g.addWorktree(clone, join(root, 'other'), {
            create: 'fix',
            from: 'main',
            track: false,
          }),
        );
        expect(exists.kind).toBe('exists');

        yield* g.removeWorktree(clone, at);
        expect((yield* g.read(clone))?.worktrees).toHaveLength(1);
        writeFileSync(join(clone, 'a.txt'), 'mine\n');
        const changes = yield* Effect.flip(
          g.switchTo(clone, { branch: 'fix' }),
        );
        expect(changes.kind).toBe('changes');
        git(clone, 'checkout', '--', 'a.txt');

        const before = (yield* g.read(clone))!;
        yield* g.switchTo(clone, {
          create: 'made',
          from: 'main',
          track: false,
        });
        expect((yield* g.read(clone))?.branch).toBe('made');
        yield* g.renameBranch(clone, 'made', 'code/named');
        expect((yield* g.read(clone))?.branch).toBe('code/named');
        yield* g.dropBranch(clone, 'code/named', before.commit!);
        expect((yield* g.read(clone))?.local.map(({ name }) => name)).toContain(
          'code/named',
        );
        yield* g.switchTo(clone, { commit: before.commit! });
        expect((yield* g.read(clone))?.branch).toBeNull();
        yield* g.switchTo(clone, { branch: 'main' });
        yield* g.dropBranch(clone, 'code/named', before.commit!);
        expect((yield* g.read(clone))?.local.map(({ name }) => name)).toEqual([
          'fix',
          'main',
        ]);

        expect(yield* g.isBranchName(clone, 'code/fix-login')).toBe(true);
        for (const name of ['bad name', '-x', 'a..b', '@{-1}'])
          expect(yield* g.isBranchName(clone, name)).toBe(false);
      }),
    );
  });

  it('sorts the words of failures it has no test for here', () => {
    expect(
      kindOf("fatal: Unable to create '/r/.git/index.lock': File exists."),
    ).toBe('locked');
    expect(kindOf('fatal: invalid reference: nope')).toBe('missing');
    expect(kindOf("fatal: 'x y' is not a valid branch name")).toBe('badName');
    expect(kindOf('fatal: something new')).toBe('other');
  });
});
