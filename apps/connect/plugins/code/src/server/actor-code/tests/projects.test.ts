import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FAKE_HOME } from '../../services/disk/memory/index.ts';
import { inCode } from './code.ts';

const APP = `${FAKE_HOME}/code/app`;

describe('Projects', () => {
  it('opens a folder below home as one Project however its path is written', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        const project = yield* code.openProject({ path: '~/code/app' });
        expect(project.value).toMatchObject({ path: APP, name: 'app' });
        for (const path of [APP, `${APP}/`, 'code/app', '~/code/app/src/..'])
          expect((yield* code.openProject({ path })).value.id).toBe(
            project.value.id,
          );
        const listed = yield* Stream.runHead(code.projects({ after: null }));
        expect(
          listed._tag === 'Some' && listed.value.map(({ value }) => value.path),
        ).toEqual([APP]);
      }),
    ));

  it('opens one Project when asked twice at once', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        const both = yield* Effect.all(
          [
            code.openProject({ path: '~/code/app' }),
            code.openProject({ path: '~/code/app' }),
          ],
          { concurrency: 'unbounded' },
        );
        expect(both[0].value.id).toBe(both[1].value.id);
      }),
    ));

  it('tells a follower each Project opened after it began', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        const app = yield* code.openProject({ path: '~/code/app' });
        const next = yield* code
          .projects({ after: app })
          .pipe(Stream.take(2), Stream.runCollect, Effect.forkScoped);
        yield* Effect.sleep('10 millis');
        yield* code.openProject({ path: '~/code/site' });
        const batches = [...(yield* Fiber.join(next))];
        expect(
          batches.map((batch) => batch.map(({ value }) => value.name)),
        ).toEqual([[], ['site']]);
      }),
    ));

  it('never opens a folder outside home or one not there', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        expect(
          (yield* Effect.flip(code.openProject({ path: '/etc' })))._tag,
        ).toBe('OutsideHome');
        expect(
          (yield* Effect.flip(code.openProject({ path: '~/gone' })))._tag,
        ).toBe('FolderNotFound');
      }),
    ));
});

describe('git as the Project has it', () => {
  it('tells uncommitted changes in the main folder once git has them', () =>
    inCode(({ code, knob }) =>
      Effect.gen(function* () {
        const project = (yield* code.openProject({ path: '~/code/app' })).value;
        expect(yield* code.branches({ project: project.id })).toMatchObject({
          _tag: 'Git',
          changed: false,
        });
        yield* knob('git', 'SetChanged', { folder: APP, changed: true });
        expect(yield* code.branches({ project: project.id })).toMatchObject({
          _tag: 'Git',
          changed: true,
        });
      }),
    ));
});
