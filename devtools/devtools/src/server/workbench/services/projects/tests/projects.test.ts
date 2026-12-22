import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Projects } from '../contract/index.js';
import { projectsLayer } from '../real/index.js';

const git = (folder: string, ...args: Array<string>) =>
  execFileSync('git', ['-C', folder, ...args], { stdio: 'ignore' });

const project = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'projects-')));
  const main = join(root, 'shop');
  mkdirSync(join(main, 'apps', 'web'), { recursive: true });
  git(root, 'init', '-q', '-b', 'main', main);
  writeFileSync(join(main, 'apps', 'web', 'workbench.ts'), '');
  writeFileSync(join(main, 'not-a-workbench.ts'), '');
  writeFileSync(join(main, '.gitignore'), 'ignored/\n');
  git(main, 'add', '.');
  git(
    main,
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@kestack.dev',
    'commit',
    '-qm',
    'first',
  );
  mkdirSync(join(main, 'ignored'));
  writeFileSync(join(main, 'ignored', 'workbench.ts'), '');
  writeFileSync(join(main, 'workbench.ts'), '');
  const feature = join(root, 'shop-feature');
  git(main, 'worktree', 'add', '-q', '-b', 'feature', feature);
  return { root, main, feature };
};

const run = <A, E>(
  dataFolder: string,
  use: (projects: Projects['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Projects.use(use).pipe(Effect.provide(projectsLayer({ dataFolder }))),
  );

describe('Projects', () => {
  it('adds the project of any worktree once, and keeps it', async () => {
    const { root, main, feature } = project();
    const data = join(root, 'data');
    expect(await run(data, (projects) => projects.add(feature))).toEqual({
      path: main,
      name: 'shop',
    });
    await run(data, (projects) => projects.add(join(main, 'apps')));
    expect(await run(data, (projects) => projects.list)).toEqual([
      { path: main, name: 'shop' },
    ]);
  });

  it('lists each worktree with its workbench.ts files, tracked or new, never ignored', async () => {
    const { root, main, feature } = project();
    expect(
      await run(join(root, 'data'), (projects) => projects.listWorktrees(main)),
    ).toEqual([
      {
        path: main,
        branch: 'main',
        workbenches: [
          join(main, 'apps', 'web', 'workbench.ts'),
          join(main, 'workbench.ts'),
        ],
      },
      {
        path: feature,
        branch: 'feature',
        workbenches: [join(feature, 'apps', 'web', 'workbench.ts')],
      },
    ]);
  });

  it('refuses a folder outside git', async () => {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), 'plain-')));
    expect(
      await run(join(folder, 'data'), (projects) =>
        Effect.flip(projects.add(folder)),
      ),
    ).toMatchObject({ _tag: 'NotAProject', path: folder });
  });
});
