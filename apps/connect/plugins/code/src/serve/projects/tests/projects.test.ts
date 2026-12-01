import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { APP, inWorld, REPO } from './world.ts';

describe('Projects', () => {
  it('opens a folder below home as one Project however its path is written', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        expect(world.project).toMatchObject({ path: APP, name: 'app' });
        for (const path of [APP, `${APP}/`, 'app', '~/app/web/..'])
          expect((yield* world.projects.open(path)).value.id).toBe(
            world.project.id,
          );
        const listed = yield* Stream.runHead(world.projects.list(null));
        expect(
          listed._tag === 'Some' && listed.value.map(({ value }) => value.path),
        ).toEqual([APP]);
      }),
    ));

  it('never opens a folder outside home or one not there', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        expect((yield* Effect.flip(world.projects.open('/etc')))._tag).toBe(
          'OutsideHome',
        );
        expect((yield* Effect.flip(world.projects.open('~/gone')))._tag).toBe(
          'FolderNotFound',
        );
      }),
    ));
});
