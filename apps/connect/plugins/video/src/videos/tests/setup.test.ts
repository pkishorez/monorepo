import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { type FakeOptions, fakeEdges } from '../../edges/fake.ts';
import type { SetupState, SetupStepName } from '../../plugin.ts';
import { openSetup, type Setup } from '../setup.ts';

const run = <A, E>(
  options: FakeOptions,
  test: (setup: Setup) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    openSetup.pipe(
      Effect.flatMap(test),
      Effect.provide(fakeEdges({ beat: '1 millis', ...options })),
      Effect.scoped,
    ),
  );

const finished = (state: SetupState) =>
  !state.running && state.steps.some(({ status }) => status._tag !== 'Pending');

const once = (setup: Setup) =>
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
});
