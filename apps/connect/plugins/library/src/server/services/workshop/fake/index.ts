import { Deferred, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import {
  type Probe,
  type SoundRate,
  WorkFailed,
  Workshop,
} from '../contract/index.ts';

const RATE: SoundRate = 16_000;

const talkSound = (
  talk: ReadonlyArray<{ readonly start: number; readonly end: number }>,
  length: number,
) => {
  const pcm = new Int16Array(Math.ceil(length * RATE));
  let seed = 7;
  for (let i = 0; i < pcm.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    pcm[i] = Math.round(((seed / 0x7fffffff) * 2 - 1) * 30);
  }
  for (const word of talk) {
    const from = Math.round(word.start * RATE);
    const to = Math.round(word.end * RATE);
    for (let i = from; i < to && i < pcm.length; i++)
      pcm[i] = Math.round(Math.sin((2 * Math.PI * 190 * i) / RATE) * 9000);
  }
  return pcm;
};

const probeOf = (length: number): Probe => ({
  duration: length,
  fps: 30,
  videoStart: 0,
  audioStart: 0,
  bitrate: 2_000_000,
  soundBitrate: 128_000,
  sampleRate: 48_000,
  channels: 2,
  hasSound: true,
  videoDuration: length,
  audioDuration: length,
});

export const fakeWorkshop = (state: WorkshopKnobs, spoken: Spoken) =>
  Layer.effect(
    Workshop,
    Effect.map(Plugin.files, (files) => ({
      probe: () =>
        Effect.sync(() => ({
          ...probeOf(spoken.full),
          duration: spoken.length(),
          hasSound: !state.noSound,
        })),
      sound: (
        _file: string,
        progress: (fraction: number) => Effect.Effect<void>,
      ) =>
        Effect.gen(function* () {
          yield* progress(0.5);
          yield* progress(1);
          return state.silent
            ? new Int16Array(RATE * 4)
            : talkSound(spoken.words(), spoken.length());
        }),
      render: (
        job: Parameters<Workshop['Service']['render']>[0],
        progress: (fraction: number) => Effect.Effect<void>,
      ) =>
        Effect.gen(function* () {
          yield* progress(0.3);
          if (state.cutting !== null) yield* Deferred.await(state.cutting);
          if (state.cutFails !== null)
            return yield* new WorkFailed({ why: state.cutFails });
          yield* progress(0.9);
          const bytes = new TextEncoder().encode(`trimmed ${job.file}`);
          yield* Effect.mapError(
            files.write(job.out, bytes),
            ({ why }) => new WorkFailed({ why }),
          );
          state.rendered.push({ file: job.file, kept: job.plan.kept.length });
          return {
            size: bytes.length,
            probe: { ...probeOf(spoken.full), duration: job.plan.length },
          };
        }),
    })),
  );

export interface WorkshopKnobs {
  readonly noSound: boolean;
  readonly silent: boolean;
  readonly cutting: Deferred.Deferred<void> | null;
  readonly cutFails: string | null;
  readonly rendered: Array<{ readonly file: string; readonly kept: number }>;
}

export interface Spoken {
  readonly words: () => ReadonlyArray<{
    readonly start: number;
    readonly end: number;
  }>;
  readonly length: () => number;
  readonly full: number;
}
