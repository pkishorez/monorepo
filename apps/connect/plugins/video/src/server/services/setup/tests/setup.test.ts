import { Effect, Fiber, Layer, Ref, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { SetupState, SetupStepName } from '../../../../plugin.ts';
import { type FakeOptions, fakeEdges } from '../../../fake.ts';
import { Setup, type SetupService } from '../contract/index.ts';
import { SetupReal } from '../real/index.ts';

const run = <A, E>(
  options: FakeOptions,
  test: (setup: SetupService) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Setup, test).pipe(
      Effect.provide(
        SetupReal.pipe(
          Layer.provide(fakeEdges({ beat: '1 millis', ...options })),
        ),
      ),
      Effect.scoped,
    ),
  );

const finished = (state: SetupState) =>
  !state.running && state.steps.some(({ status }) => status._tag !== 'Pending');

const once = (setup: SetupService) =>
  Effect.gen(function* () {
    const seen = yield* Effect.forkChild(
      Stream.runCollect(setup.changes.pipe(Stream.takeUntil(finished))),
    );
    yield* Effect.sleep('5 millis');
    yield* setup.retry;
    return Array.from(yield* Fiber.join(seen));
  });

const statusOf = (state: SetupState, name: SetupStepName) =>
  state.steps.find((step) => step.name === name)!.status;

describe('Setup', () => {
  it('is ready when every tool is there and the speech model is fetched', () =>
    run({ speechInstalled: true, cookies: true }, (setup) =>
      Effect.gen(function* () {
        const states = yield* once(setup);
        const last = states.at(-1)!;
        expect(last.ready).toBe(true);
        expect(last.steps.map(({ status }) => status._tag)).toEqual([
          'Done',
          'Done',
          'Done',
          'Done',
          'Done',
          'Done',
          'Done',
          'Done',
        ]);
      }),
    ));

  it('is blocked by a missing tool, with how to install it', () =>
    run(
      { missing: ['ffmpeg'], speechInstalled: true, cookies: true },
      (setup) =>
        Effect.gen(function* () {
          const last = (yield* once(setup)).at(-1)!;
          expect(last.ready).toBe(false);
          expect(statusOf(last, 'ffmpeg')).toEqual({
            _tag: 'Blocked',
            message: 'ffmpeg is not installed on this computer.',
            instruction: 'Install it with `brew install ffmpeg`, then retry.',
            command: 'brew install ffmpeg',
          });
          expect(statusOf(last, 'speech-model')._tag).toBe('Done');
          expect(statusOf(last, 'ready')._tag).toBe('Pending');
        }),
    ));

  it('warns, without blocking, when yt-dlp has no cookies, until it is given a browser', () =>
    run({ speechInstalled: true }, (setup) =>
      Effect.gen(function* () {
        const last = (yield* once(setup)).at(-1)!;
        expect(last.ready).toBe(true);
        expect(statusOf(last, 'cookies')).toMatchObject({
          _tag: 'Warning',
          browsers: ['chrome', 'firefox', 'safari'],
        });
        yield* setup.setCookies('firefox');
        expect(statusOf(yield* setup.current, 'cookies')).toEqual({
          _tag: 'Done',
          detail: '~/.config/yt-dlp/config',
        });
      }),
    ));

  it('downloads the speech runtime, then the model, with a percent', () =>
    run({ cookies: true }, (setup) =>
      Effect.gen(function* () {
        const states = yield* once(setup);
        const percents = (name: SetupStepName) =>
          states.flatMap((state) => {
            const status = statusOf(state, name);
            return status._tag === 'Running' && status.percent !== null
              ? [status.percent]
              : [];
          });
        expect(percents('speech-runtime')).toContain(50);
        expect(percents('speech-model').at(-1)).toBe(100);
        const firstModel = states.findIndex(
          (state) => statusOf(state, 'speech-model')._tag === 'Running',
        );
        expect(statusOf(states[firstModel]!, 'speech-runtime')._tag).toBe(
          'Done',
        );
        expect(states.at(-1)!.ready).toBe(true);
      }),
    ));

  it('says its downloads on the Status Line, then that it is ready', () =>
    run({ cookies: true }, (setup) =>
      Effect.gen(function* () {
        const seen = yield* Effect.forkChild(
          Stream.runCollect(
            setup.lines.pipe(
              Stream.takeUntil(({ text }) => text === 'Ready to make videos'),
            ),
          ),
        );
        yield* Effect.sleep('5 millis');
        yield* setup.retry;
        const lines = Array.from(yield* Fiber.join(seen));
        expect(lines[0]).toEqual({
          text: 'Downloading speech runtime 0%',
          kind: 'success',
        });
        expect(lines.map(({ text }) => text)).toContain(
          'Downloading speech model 50%',
        );
        expect(lines.at(-1)).toEqual({
          text: 'Ready to make videos',
          kind: 'success',
        });
      }),
    ));

  it('warns on the Status Line while a missing tool holds the videos back', () =>
    run(
      { missing: ['ffmpeg'], speechInstalled: true, cookies: true },
      (setup) =>
        Effect.gen(function* () {
          const seen = yield* Effect.forkChild(Stream.runHead(setup.lines));
          yield* Effect.sleep('5 millis');
          yield* setup.retry;
          expect(yield* Fiber.join(seen)).toMatchObject({
            _tag: 'Some',
            value: {
              text: 'Videos wait for Setup: ffmpeg is not installed on this computer.',
              kind: 'warning',
            },
          });
        }),
    ));

  it('says nothing on the Status Line when the Computer is set up already', () =>
    run({ speechInstalled: true, cookies: true }, (setup) =>
      Effect.gen(function* () {
        const said = yield* Ref.make<ReadonlyArray<string>>([]);
        yield* Effect.forkChild(
          Stream.runForEach(setup.lines, ({ text }) =>
            Ref.update(said, (all) => [...all, text]),
          ),
        );
        yield* Effect.sleep('5 millis');
        const states = yield* once(setup);
        expect(states.at(-1)!.ready).toBe(true);
        yield* Effect.sleep('5 millis');
        expect(yield* Ref.get(said)).toEqual([]);
      }),
    ));
});
