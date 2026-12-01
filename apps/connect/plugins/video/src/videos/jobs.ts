import { Cause, Effect, Fiber, FiberMap, Option, Semaphore } from 'effect';
import { Disk, type Edges } from '../edges/index.ts';
import {
  STEPS,
  type Step,
  type StepProgress,
  type StepState,
  type Video,
  type VideoState,
} from '../plugin.ts';
import type { Library } from './library.ts';
import type { Setup } from './setup.ts';
import {
  filesOf,
  type Job,
  type JobPatch,
  type Lane,
  makeClip,
  STEP_RUNS,
} from './steps/index.ts';

export const NETWORK_LANE = 3;

const HEAVY_LANE = 1;

const ACTIVE: ReadonlyArray<VideoState> = ['queued', 'running'];

const withStep = (
  steps: ReadonlyArray<StepProgress>,
  step: Step,
  change: Partial<StepProgress>,
) => steps.map((each) => (each.step === step ? { ...each, ...change } : each));

const settled = (steps: ReadonlyArray<StepProgress>) =>
  steps.map((each) =>
    each.state === 'running' ||
    each.state === 'waiting' ||
    each.state === 'failed'
      ? { ...each, state: 'pending' as StepState }
      : each,
  );

const where = (video: Video) => {
  const at = video.steps.find(
    ({ state }) => state === 'running' || state === 'waiting',
  );
  if (at === undefined) return null;
  return at.progress === null
    ? at.step
    : `${at.step} (${Math.round(at.progress * 100)}%)`;
};

const messageOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

type Clipping = ReturnType<typeof makeClip>;

export const openJobs = (
  library: Library,
  setup: Setup,
  ref: (file: string) => string,
) =>
  Effect.gen(function* () {
    const edges = yield* Effect.context<Edges>();
    const disk = yield* Disk;
    const runs = yield* FiberMap.make<string>();
    const clips = yield* FiberMap.make<
      string,
      Effect.Success<Clipping>,
      Effect.Error<Clipping>
    >();
    const clipLock = yield* Semaphore.make(1);
    const heavy = yield* Semaphore.make(HEAVY_LANE);
    const lanes: Record<Lane, Semaphore.Semaphore | null> = {
      network: yield* Semaphore.make(NETWORK_LANE),
      heavy,
      free: null,
    };

    const update = (id: string, change: (video: Video) => Partial<Video>) =>
      Effect.asVoid(library.update(id, change)).pipe(Effect.orDie);

    const jobOf = (video: Video, step: Step): Job => {
      let shown = -1;
      return {
        id: video.id,
        url: video.url,
        strength: video.strength,
        ref,
        say: (text, label) =>
          Effect.andThen(
            library.say(video.id, step, text, label ?? null),
            update(video.id, () => ({ latest: text })),
          ),
        progress: (fraction, text) => {
          const percent = Math.floor(Math.min(1, Math.max(0, fraction)) * 100);
          if (percent === shown && text === undefined) return Effect.void;
          shown = percent;
          return Effect.andThen(
            text === undefined
              ? Effect.void
              : library.say(video.id, step, text),
            update(video.id, (now) => ({
              steps: withStep(now.steps, step, { progress: percent / 100 }),
              ...(text === undefined ? {} : { latest: text }),
            })),
          );
        },
        update: (patch: JobPatch) =>
          update(video.id, (now) => ({
            ...patch,
            assets: { ...now.assets, ...patch.assets },
          })),
        detail: (patch) => library.setDetail(video.id, patch),
      };
    };

    const bytesOf = (id: string) => {
      const files = filesOf(id);
      return Effect.zipWith(
        disk.size(files.work),
        disk.size(files.assets),
        (work, assets) => work + assets,
      );
    };

    const runStep = (video: Video, step: Step, laned = true) => {
      const { lane, run } = STEP_RUNS[step];
      const permits = laned ? lanes[lane] : null;
      const running = Effect.andThen(
        update(video.id, (now) => ({
          state: 'running',
          waiting: null,
          steps: withStep(now.steps, step, {
            state: 'running',
            progress: null,
          }),
        })),
        run(jobOf(video, step)),
      ).pipe(
        Effect.andThen(bytesOf(video.id)),
        Effect.flatMap((bytes) =>
          update(video.id, (now) => ({
            bytes,
            steps: withStep(now.steps, step, { state: 'done', progress: 1 }),
          })),
        ),
      );
      if (permits === null) return running;
      return Effect.andThen(
        update(video.id, (now) => ({
          state: 'queued',
          waiting: 'lane',
          steps: withStep(now.steps, step, { state: 'waiting' }),
        })),
        permits.withPermits(1)(running),
      );
    };

    const failed = (id: string, step: Step, message: string) =>
      Effect.andThen(
        library.say(id, 'fail', message),
        update(id, (now) => ({
          state: 'failed',
          waiting: null,
          steps: withStep(now.steps, step, { state: 'failed' }),
          error: { step, message },
          latest: message,
        })),
      );

    const finished = (id: string) =>
      Effect.andThen(
        library.say(
          id,
          'done',
          'The short video, its transcripts and its summary are ready',
        ),
        update(id, () => ({
          state: 'done',
          waiting: null,
          error: null,
          latest: 'Done',
        })),
      );

    const stopped = (id: string, video: Video) => {
      const during = where(video);
      const line = during === null ? 'stopped' : `stopped during ${during}`;
      return Effect.andThen(
        library.say(id, 'stop', line),
        update(id, (now) => ({
          state: 'stopped',
          waiting: null,
          steps: settled(now.steps),
          latest: line,
        })),
      );
    };

    const job = (id: string) =>
      Effect.gen(function* () {
        let video = yield* library.get(id).pipe(Effect.orDie);
        let current: Step = STEPS[0];
        const ready = yield* setup.current;
        if (!ready.ready) {
          yield* update(id, () => ({
            state: 'queued',
            waiting: 'setup',
            latest: 'Waiting for Setup to finish',
          }));
          yield* setup.ready;
        }
        const exit = yield* Effect.exit(
          Effect.gen(function* () {
            for (const step of STEPS) {
              video = yield* library.get(id).pipe(Effect.orDie);
              if (
                video.steps.find((each) => each.step === step)?.state === 'done'
              )
                continue;
              current = step;
              yield* runStep(video, step);
            }
          }).pipe(Effect.provideContext(edges)),
        );
        if (exit._tag === 'Success') return yield* finished(id);
        if (Cause.hasInterruptsOnly(exit.cause)) return yield* Effect.interrupt;
        yield* failed(id, current, messageOf(exit.cause));
      });

    const launch = (id: string) =>
      Effect.asVoid(FiberMap.run(runs, id, job(id), { onlyIfMissing: true }));

    const halt = <A, E>(map: FiberMap.FiberMap<string, A, E>, key: string) =>
      Effect.gen(function* () {
        const fiber = yield* FiberMap.get(map, key);
        if (Option.isNone(fiber)) return false;
        yield* Fiber.interrupt(fiber.value);
        yield* FiberMap.remove(map, key);
        return true;
      });

    const haltClips = (id: string) =>
      Effect.gen(function* () {
        const video = yield* library.found(id);
        const count = video?.result?.cuts ?? 0;
        for (let n = 0; n < count; n++) yield* halt(clips, `${id}/${n}`);
      });

    const left = yield* library.all;
    for (const video of left.filter(({ state }) => ACTIVE.includes(state))) {
      yield* update(video.id, (now) => ({
        state: 'queued',
        steps: settled(now.steps),
      }));
      yield* launch(video.id);
    }

    return {
      start: launch,
      stop: (id: string) =>
        Effect.gen(function* () {
          const video = yield* library.get(id);
          yield* halt(runs, id);
          if (!ACTIVE.includes(video.state)) return yield* library.entity(id);
          yield* stopped(id, video);
          return yield* library.entity(id);
        }),
      resume: (id: string) =>
        Effect.gen(function* () {
          const video = yield* library.get(id);
          const live = yield* FiberMap.has(runs, id);
          if (live || video.state === 'done') return yield* library.entity(id);
          yield* library.say(id, 'resume', 'resumed');
          yield* update(id, (now) => ({
            state: 'queued',
            waiting: null,
            error: null,
            steps: settled(now.steps),
            latest: 'resumed',
          }));
          yield* launch(id);
          return yield* library.entity(id);
        }),
      remove: (id: string) =>
        Effect.gen(function* () {
          yield* library.get(id);
          yield* halt(runs, id);
          yield* haltClips(id);
          const files = filesOf(id);
          yield* disk.remove(files.work);
          yield* disk.remove(files.assets);
          yield* library.remove(id);
        }),
      clip: (id: string, n: number) =>
        Effect.gen(function* () {
          yield* library.get(id);
          const key = `${id}/${n}`;
          const fiber = yield* clipLock.withPermits(1)(
            Effect.flatMap(FiberMap.get(clips, key), (running) =>
              Option.isSome(running)
                ? Effect.succeed(running.value)
                : FiberMap.run(
                    clips,
                    key,
                    heavy
                      .withPermits(1)(makeClip(id, n, ref))
                      .pipe(Effect.provideContext(edges)),
                  ),
            ),
          );
          const clip = yield* Fiber.join(fiber);
          const bytes = yield* bytesOf(id);
          yield* update(id, () => ({ bytes }));
          return clip;
        }),
      seed: (seed: Seed) =>
        Effect.gen(function* () {
          const video = yield* library.get(seed.id).pipe(Effect.orDie);
          if (seed.state === 'queued' || seed.state === 'running')
            return yield* launch(seed.id);
          const upTo =
            seed.state === 'done'
              ? STEPS
              : seed.state === 'stopped'
                ? STEPS.slice(0, STEPS.indexOf('clean-up'))
                : STEPS.slice(0, STEPS.indexOf('download'));
          for (const step of upTo)
            yield* runStep(video, step, false).pipe(
              Effect.provideContext(edges),
              Effect.orDie,
            );
          if (seed.state === 'done') return yield* finished(seed.id);
          const now = yield* library.get(seed.id).pipe(Effect.orDie);
          if (seed.state === 'stopped')
            return yield* stopped(seed.id, {
              ...now,
              steps: withStep(now.steps, 'clean-up', {
                state: 'running',
                progress: null,
              }),
            });
          yield* failed(seed.id, 'download', seed.failure ?? 'It failed');
        }),
    };
  });

export interface Seed {
  readonly id: string;
  readonly state: VideoState;
  readonly failure?: string;
}

export type Jobs = Effect.Success<ReturnType<typeof openJobs>>;
