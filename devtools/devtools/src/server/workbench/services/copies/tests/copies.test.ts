import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { Copies } from '../contract/index.js';
import { worktreesLayer } from '../../worktrees/real/index.js';
import { copiesLayer } from '../real/index.js';

const git = (folder: string, ...args: ReadonlyArray<string>) =>
  execFileSync(
    'git',
    [
      '-C',
      folder,
      '-c',
      'user.name=a',
      '-c',
      'user.email=a@example.com',
      ...args,
    ],
    { encoding: 'utf8' },
  );

const makeShop = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'copies-')));
  const shop = join(root, 'shop');
  mkdirSync(shop);
  git(shop, 'init', '-q', '-b', 'main');
  writeFileSync(join(shop, '.gitignore'), 'dist\n');
  writeFileSync(join(shop, 'kept.ts'), 'one');
  writeFileSync(join(shop, 'gone.ts'), 'one');
  git(shop, 'add', '.');
  git(shop, 'commit', '-qm', 'one');
  return { shop, dataFolder: join(root, 'data') };
};

it('brings what is not committed, puts back what a Scenario changed, and leaves the worktree as it was', async () => {
  const { shop, dataFolder } = makeShop();
  writeFileSync(join(shop, 'kept.ts'), 'two');
  writeFileSync(join(shop, 'new.ts'), 'new');
  rmSync(join(shop, 'gone.ts'));
  const before = git(shop, 'status', '--porcelain');
  await Effect.runPromise(
    Effect.gen(function* () {
      const copies = yield* Copies;
      const folder = copies.folderFor({ project: 'shop', worktree: 'main' });
      const commit = yield* copies.take(shop);
      const asked = { worktree: shop, commit, folder };
      const bring = copies.bring(asked);
      expect(yield* copies.isSame(asked)).toBe(false);
      yield* bring;
      expect(yield* copies.isSame(asked)).toBe(true);
      const has = () => ({
        kept: readFileSync(join(folder, 'kept.ts'), 'utf8'),
        added: existsSync(join(folder, 'new.ts')),
        gone: existsSync(join(folder, 'gone.ts')),
      });
      expect(has()).toEqual({ kept: 'two', added: true, gone: false });
      mkdirSync(join(folder, 'dist'));
      writeFileSync(join(folder, 'kept.ts'), 'edited');
      writeFileSync(join(folder, 'left.ts'), 'left');
      expect(yield* copies.isSame(asked)).toBe(false);
      yield* bring;
      expect(has()).toEqual({ kept: 'two', added: true, gone: false });
      expect(existsSync(join(folder, 'left.ts'))).toBe(false);
      expect(existsSync(join(folder, 'dist'))).toBe(true);
      expect(copies.isCopy(folder)).toBe(true);
      expect(copies.isCopy(shop)).toBe(false);
    }).pipe(
      Effect.provide(
        copiesLayer({ dataFolder }).pipe(Layer.provide(worktreesLayer)),
      ),
    ),
  );
  expect(git(shop, 'status', '--porcelain')).toBe(before);
});
