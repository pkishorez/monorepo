import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { worktreesLayer } from '../../worktrees/real/index.js';
import { Projects } from '../contract/index.js';
import { projectsLayer } from '../real/index.js';

const git = (folder: string, ...args: Array<string>) =>
  execFileSync('git', ['-C', folder, ...args], { stdio: 'ignore' });

const newRepository = (main: string) => {
  mkdirSync(join(main, 'apps'), { recursive: true });
  git(main, 'init', '-q', '-b', 'main');
  git(
    main,
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@kestack.dev',
    'commit',
    '-qm',
    'first',
    '--allow-empty',
  );
};

const project = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'projects-')));
  const main = join(root, 'shop');
  newRepository(main);
  const feature = join(root, 'shop-feature');
  git(main, 'worktree', 'add', '-q', '-b', 'feat/cart', feature);
  writeFileSync(join(feature, 'workbench.ts'), '');
  return { root, main, feature, data: join(root, 'data') };
};

const run = <A, E>(
  dataFolder: string,
  use: (projects: Projects['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Projects.use(use).pipe(
      Effect.provide(
        projectsLayer({ dataFolder }).pipe(Layer.provide(worktreesLayer)),
      ),
    ),
  );

describe('Projects', () => {
  it('adds the project of any folder in it once, with its worktrees and which have a workbench.ts', async () => {
    const { main, feature, data } = project();
    const shop = {
      id: 'shop',
      path: main,
      problem: null,
      worktrees: [
        { id: 'main', name: 'main', path: main, hasWorkbench: false },
        {
          id: 'feat-cart',
          name: 'feat/cart',
          path: feature,
          hasWorkbench: true,
        },
      ],
    };
    expect(await run(data, (projects) => projects.add(feature))).toEqual(shop);
    await run(data, (projects) => projects.add(join(main, 'apps')));
    expect(await run(data, (projects) => projects.list)).toEqual([shop]);
  });

  it('leaves out a worktree whose folder is gone, also one git keeps locked', async () => {
    const { main, feature, data } = project();
    await run(data, (projects) => projects.add(main));
    git(main, 'worktree', 'lock', feature);
    rmSync(feature, { recursive: true });
    const [shop] = await run(data, (projects) => projects.list);
    expect(shop?.worktrees.map(({ id }) => id)).toEqual(['main']);
  });

  it('tells two worktrees with one short name apart', async () => {
    const { root, main, data } = project();
    git(main, 'worktree', 'add', '-q', '-b', 'feat-cart', join(root, 'other'));
    const { worktrees } = await run(data, (projects) => projects.add(main));
    expect(new Set(worktrees.map(({ id }) => id))).toEqual(
      new Set(['main', 'feat-cart', 'feat-cart-2']),
    );
  });

  it('keeps a project whose folder is gone, and says so', async () => {
    const { main, data } = project();
    await run(data, (projects) => projects.add(main));
    rmSync(main, { recursive: true });
    expect(await run(data, (projects) => projects.list)).toMatchObject([
      { id: 'shop', worktrees: [], problem: expect.stringContaining(main) },
    ]);
  });

  it('removes a project, and leaves its folder', async () => {
    const { main, data } = project();
    await run(data, (projects) => projects.add(main));
    await run(data, (projects) => projects.remove('shop'));
    expect(await run(data, (projects) => projects.list)).toEqual([]);
    await run(data, (projects) => projects.add(main));
  });

  it('refuses a second project of the same name', async () => {
    const { root, main, data } = project();
    const other = join(root, 'elsewhere', 'shop');
    newRepository(other);
    await run(data, (projects) => projects.add(main));
    expect(
      await run(data, (projects) => Effect.flip(projects.add(other))),
    ).toMatchObject({ message: expect.stringContaining(main) });
  });

  it('refuses a folder outside git', async () => {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), 'plain-')));
    expect(
      await run(join(folder, 'data'), (projects) =>
        Effect.flip(projects.add(folder)),
      ),
    ).toMatchObject({
      _tag: 'NotAProject',
      message: `${folder} is not a git repository.`,
    });
  });
});
