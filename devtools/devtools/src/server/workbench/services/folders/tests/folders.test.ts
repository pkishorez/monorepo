import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { worktreesLayer } from '../../worktrees/real/index.js';
import { Folders } from '../contract/index.js';
import { foldersLayer } from '../real/index.js';

const git = (folder: string, ...args: Array<string>) =>
  execFileSync('git', ['-C', folder, ...args], { stdio: 'ignore' });

const run = <A, E>(use: (folders: Folders['Service']) => Effect.Effect<A, E>) =>
  Effect.runPromise(
    Folders.use(use).pipe(
      Effect.provide(foldersLayer.pipe(Layer.provide(worktreesLayer))),
    ),
  );

const code = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'folders-')));
  for (const name of ['notes', 'shop', 'photos', '.hidden', 'node_modules'])
    mkdirSync(join(root, name));
  writeFileSync(join(root, 'file.txt'), '');
  for (const name of ['notes', 'shop']) {
    git(join(root, name), 'init', '-q', '-b', 'main');
    git(
      join(root, name),
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@kestack.dev',
      'commit',
      '-qm',
      'first',
      '--allow-empty',
    );
  }
  git(
    join(root, 'shop'),
    'worktree',
    'add',
    '-q',
    '-b',
    'cart',
    join(root, 'shop-cart'),
  );
  writeFileSync(join(root, 'shop-cart', 'workbench.ts'), '');
  return root;
};

describe('Folders', () => {
  it('says which folder is a project, by a workbench.ts in any of its worktrees', async () => {
    const root = code();
    const list = await run((folders) => folders.list(root));
    expect(list).toMatchObject({ path: root, home: homedir() });
    expect(list.folders.map(({ name, kind }) => [name, kind])).toEqual([
      ['notes', { _tag: 'Repository' }],
      ['photos', { _tag: 'Plain' }],
      ['shop', { _tag: 'WithWorkbench', worktrees: ['cart'] }],
      ['shop-cart', { _tag: 'WorktreeFolder' }],
    ]);
  });

  it('has nothing above the top folder', async () => {
    expect((await run((folders) => folders.list('/'))).parent).toBeNull();
  });

  it('says a folder is gone', async () => {
    expect(
      await run((folders) => Effect.flip(folders.list('/not/there'))),
    ).toMatchObject({ message: '/not/there is not there any more.' });
  });
});
