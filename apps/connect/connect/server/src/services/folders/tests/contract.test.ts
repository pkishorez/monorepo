import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Folders } from '../contract/index.ts';
import { folders } from '../fake/index.ts';
import { nodeFoldersLayer } from '../real/index.ts';

const using = <A, E>(
  layer: Layer.Layer<Folders>,
  use: (folders: Folders['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(Effect.flatMap(Folders, use).pipe(Effect.provide(layer)));

interface Subject {
  readonly layer: Layer.Layer<Folders>;
  readonly apps: string;
  readonly habits: string;
}

const keepsTheContract = ({ layer, apps, habits }: Subject) => {
  it('lists the folders in a folder, with the Apps, and what an unready one misses', async () => {
    const { path, folders } = await using(layer, ({ list }) =>
      list(apps, { hidden: false }),
    );
    expect(path).toBe(apps);
    expect(folders).toMatchObject([
      { name: 'drafts', kind: { _tag: 'Plain' } },
      {
        name: 'habits',
        path: habits,
        kind: { _tag: 'App', app: { id: 'habits', output: 'dist' } },
      },
      {
        name: 'recipes',
        kind: { _tag: 'Unready', missing: 'Run pnpm install in it first' },
      },
    ]);
  });

  it('starts at home', async () => {
    const { path, home } = await using(layer, ({ list }) =>
      list(null, { hidden: false }),
    );
    expect(path).toBe(home);
  });

  it('says why a folder cannot be listed', () =>
    expect(
      using(layer, ({ list }) => Effect.flip(list('/gone', { hidden: false }))),
    ).resolves.toMatchObject({ message: '/gone is not there any more.' }));
};

const folder = realpathSync(mkdtempSync(join(tmpdir(), 'folders-')));

const write = (file: string, text: string) => {
  const path = join(folder, file);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
};

const packageOf = (id: string) =>
  JSON.stringify({
    connect: { id, name: id, icon: 'sprout', description: 'Days' },
    dependencies: { '@kestack/connect-sdk': '0.0.1' },
  });

const SHELL = 30_000;

describe('real', { timeout: SHELL }, () => {
  const layer = nodeFoldersLayer;
  const habits = join(folder, 'apps/habits');
  mkdirSync(join(folder, 'apps/drafts'), { recursive: true });
  mkdirSync(join(folder, 'apps/node_modules'), { recursive: true });
  write('apps/habits/package.json', packageOf('habits'));
  write('apps/habits/node_modules/@kestack/connect-sdk/package.json', '{}');
  write('apps/recipes/package.json', packageOf('recipes'));
  write('apps/recipes/pnpm-lock.yaml', '');

  keepsTheContract({ layer, apps: join(folder, 'apps'), habits });

  it('lists a folder that is a link to one', async () => {
    mkdirSync(join(folder, 'linked'));
    symlinkSync(habits, join(folder, 'linked/habits'));
    symlinkSync('/gone', join(folder, 'linked/lost'));
    const { folders } = await using(layer, ({ list }) =>
      list(join(folder, 'linked'), { hidden: false }),
    );
    expect(folders).toMatchObject([
      { name: 'habits', path: habits, kind: { _tag: 'App' } },
    ]);
  });

  it('finds the SDK above the folder a link leads to', async () => {
    write('mono/node_modules/@kestack/connect-sdk/package.json', '{}');
    write('mono/packages/shared/package.json', packageOf('shared'));
    mkdirSync(join(folder, 'links'));
    for (const name of ['one', 'other'])
      symlinkSync(
        join(folder, 'mono/packages/shared'),
        join(folder, 'links', name),
      );
    const { folders } = await using(layer, ({ list }) =>
      list(join(folder, 'links'), { hidden: false }),
    );
    expect(folders).toMatchObject([{ kind: { _tag: 'App' } }]);
  });
});

describe('fake', () => {
  keepsTheContract({
    layer: FakeWorld.make([folders]).layer,
    apps: '/Users/ada/local-apps',
    habits: '/Users/ada/local-apps/habits',
  });
});
