import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Disk } from '../../services/disk/contract/index.ts';
import {
  diskInMemory,
  type FakeFolders,
} from '../../services/disk/memory/index.ts';
import { LIMIT, openFolders } from '../logic/operations/folders.ts';

const HOME = '/fake/home';

const run = <A, E>(
  given: FakeFolders,
  test: (folders: ReturnType<typeof openFolders>) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Effect.service(Disk), (disk) =>
      test(openFolders(disk)),
    ).pipe(Effect.provide(diskInMemory(given))) as Effect.Effect<A, E>,
  );

const names = (listing: { folders: ReadonlyArray<{ name: string }> }) =>
  listing.folders.map(({ name }) => name);

const home = (...folders: ReadonlyArray<string>) =>
  folders.map((folder) => `${HOME}/${folder}`);

describe('folders to open a Project from', () => {
  it('lists the folders in home as a person reads them, hidden ones only for a query starting with a dot', () =>
    run({ folders: home('b', 'a10', 'a2', '.config', 'A1') }, (folders) =>
      Effect.gen(function* () {
        const listing = yield* folders.list('~');
        expect(listing).toMatchObject({
          path: HOME,
          parent: null,
          truncated: false,
        });
        expect(names(listing)).toEqual(['A1', 'a2', 'a10', 'b']);
        expect(names(yield* folders.list('~', 'A'))).toEqual([
          'A1',
          'a2',
          'a10',
        ]);
        expect(yield* folders.list('~', '.c')).toMatchObject({
          folders: [{ name: '.config', hidden: true }],
        });
      }),
    ));

  it('reads a path as written: ~/…, relative to home or absolute', () =>
    run({ folders: home('code', 'code/app') }, (folders) =>
      Effect.gen(function* () {
        for (const path of [
          '~/code',
          'code',
          `${HOME}/code/`,
          `${HOME}/code/app/..`,
        ])
          expect(yield* folders.list(path)).toMatchObject({
            path: `${HOME}/code`,
            parent: HOME,
            folders: [{ name: 'app' }],
          });
      }),
    ));

  it('never leaves home, not even through a symlink', () =>
    run(
      {
        folders: ['/fake/other', ...home('code')],
        links: {
          [`${HOME}/out`]: '/fake/other',
          [`${HOME}/in`]: `${HOME}/code`,
        },
      },
      (folders) =>
        Effect.gen(function* () {
          expect(names(yield* folders.list('~'))).toEqual(['code', 'in']);
          for (const path of ['/fake/other', '~/..', '~/out'])
            expect((yield* Effect.flip(folders.list(path)))._tag).toBe(
              'OutsideHome',
            );
          expect((yield* folders.list('~/in')).path).toBe(`${HOME}/code`);
        }),
    ));

  it(`lists at most ${LIMIT} folders, and says there are more`, () =>
    run(
      {
        folders: home(
          ...Array.from({ length: LIMIT + 5 }, (_, at) => `f${at}`),
        ),
      },
      (folders) =>
        Effect.gen(function* () {
          const listing = yield* folders.list('~');
          expect(listing.folders).toHaveLength(LIMIT);
          expect(listing.truncated).toBe(true);
          expect((yield* folders.list('~', 'f10')).truncated).toBe(false);
        }),
    ));

  it('says why a folder cannot be listed', () =>
    run({ folders: home('locked'), denied: home('locked') }, (folders) =>
      Effect.gen(function* () {
        expect(yield* Effect.flip(folders.list('~/gone'))).toMatchObject({
          _tag: 'FolderNotFound',
        });
        expect(yield* Effect.flip(folders.list('~/locked'))).toMatchObject({
          _tag: 'FolderUnreadable',
          why: 'You may not read it.',
        });
      }),
    ));

  it('makes a folder in a folder below home and lists it, refusing names it cannot be', () =>
    run({ folders: home('code') }, (folders) =>
      Effect.gen(function* () {
        expect(yield* folders.create('~/code', 'app')).toEqual({
          path: `${HOME}/code/app`,
          parent: `${HOME}/code`,
          folders: [],
          truncated: false,
        });
        expect(names(yield* folders.list('~/code'))).toEqual(['app']);
        expect((yield* Effect.flip(folders.create('~/code', 'app')))._tag).toBe(
          'FolderExists',
        );
        for (const name of ['', ' app', 'a/b', '..'])
          expect(
            (yield* Effect.flip(folders.create('~/code', name)))._tag,
          ).toBe('InvalidFolderName');
        expect((yield* Effect.flip(folders.create('/fake', 'x')))._tag).toBe(
          'OutsideHome',
        );
      }),
    ));
});
