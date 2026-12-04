import { Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import type {
  Step,
  Video,
} from '../../../../../../../../../../contract/index.ts';
import { Library } from '../../../../../../../../capabilities/library/contract/index.ts';
import { withStep } from '../../../../../../../../logic/shared/index.ts';
import { bytesOf } from '../../../../logic/shared/index.ts';
import type { Job, JobPatch } from './steps/job.ts';
import { STEP_RUNS } from './steps/runs.ts';

type InLane = (
  lane: 'network' | 'heavy',
) => <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;

const jobOf = (video: Video, step: Step) =>
  Effect.gen(function* () {
    const library = yield* Library;
    const { ref } = yield* Plugin.assets;
    const { id } = video;
    let shown = -1;
    const job: Job = {
      id,
      url: video.url,
      strength: video.strength,
      ref,
      say: (text, label) =>
        Effect.andThen(
          library.say(id, step, text, label ?? null),
          library.update(id, () => ({ latest: text })),
        ),
      progress: (fraction, text) => {
        const percent = Math.floor(Math.min(1, Math.max(0, fraction)) * 100);
        if (percent === shown && text === undefined) return Effect.void;
        shown = percent;
        return Effect.andThen(
          text === undefined ? Effect.void : library.say(id, step, text),
          library.update(id, (now) => ({
            steps: withStep(now.steps, step, { progress: percent / 100 }),
            ...(text === undefined ? {} : { latest: text }),
          })),
        );
      },
      update: (patch: JobPatch) =>
        library.update(id, (now) => ({
          ...patch,
          assets: { ...now.assets, ...patch.assets },
        })),
      detail: (patch) => library.detail(id, patch),
    };
    return job;
  });

export const makeStep = (id: string, step: Step, inLane: InLane) =>
  Effect.gen(function* () {
    const library = yield* Library;
    const video = yield* library.video(id);
    if (video === null) return yield* Effect.interrupt;
    const { lane, run } = STEP_RUNS[step];
    const running = Effect.andThen(
      library.update(id, (now) => ({
        state: 'running',
        waiting: null,
        steps: withStep(now.steps, step, { state: 'running', progress: null }),
      })),
      Effect.flatMap(jobOf(video, step), run),
    ).pipe(
      Effect.andThen(bytesOf(id)),
      Effect.flatMap((bytes) =>
        library.update(id, (now) => ({
          bytes,
          steps: withStep(now.steps, step, { state: 'done', progress: 1 }),
        })),
      ),
    );
    if (lane === 'free') return yield* running;
    yield* library.update(id, (now) => ({
      state: 'queued',
      waiting: 'lane',
      steps: withStep(now.steps, step, { state: 'waiting' }),
    }));
    return yield* inLane(lane)(running);
  });
