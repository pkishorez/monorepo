import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Fiber, Layer, Option } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { AppData } from '@kestack/connect-sdk/server';
import { FakeWorld } from '@kestack/kabuki/fake';
import { filesLayer } from '../../../../files/real/index.ts';
import { programsLayer } from '../../../../programs/real/index.ts';
import { Media } from '../../media/contract/index.ts';
import type { Levels } from '../../media/contract/index.ts';
import { mediaLayer } from '../../media/real/index.ts';
import { Speech, SpeechFailed } from '../contract/index.ts';
import { speech, TALK } from '../fake/index.ts';
import { speechLayer } from '../real/index.ts';

const dataFolder = process.env['LIBRARY_SPEECH_DATA'];
const canSay = spawnSync('which', ['say']).status === 0;

const SAID = 'Keep the bees in a quiet place.';

type Sound = { readonly file: string; readonly levels: Levels };

const quiet = { getting: () => Effect.void, hearing: () => Effect.void };

const keepsTheContract = (
  layer: Layer.Layer<Speech>,
  sound: Effect.Effect<Sound, unknown>,
  said: string,
) => {
  it('hears the words in order, each with its time', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { hear } = yield* Speech;
        const told: Array<number> = [];
        const words = yield* hear(yield* sound, {
          ...quiet,
          hearing: (fraction) => Effect.sync(() => void told.push(fraction)),
        });
        const plain = (text: string) =>
          text.toLowerCase().replace(/[^a-z ]/g, '');
        expect(plain(words.map(({ text }) => text).join(' '))).toBe(
          plain(said),
        );
        for (const [at, word] of words.entries()) {
          expect(word.end).toBeGreaterThanOrEqual(word.start);
          expect(word.start).toBeGreaterThanOrEqual(words[at - 1]?.start ?? 0);
        }
        expect(told.at(-1)).toBe(1);
      }).pipe(Effect.provide(layer)),
    ));
};

describe.skipIf(dataFolder === undefined || !canSay)(
  'real',
  { timeout: 600_000 },
  () => {
    const sound = Effect.gen(function* () {
      const file = join(mkdtempSync(join(tmpdir(), 'speech-')), 'said');
      execFileSync('say', ['-o', `${file}.aiff`, SAID]);
      const { probe, sound: heard } = yield* Media;
      const seen = yield* probe(`${file}.aiff`);
      const levels = yield* heard(
        { file: `${file}.aiff`, probe: seen, out: file },
        () => Effect.void,
      );
      return { file, levels };
    }).pipe(Effect.provide(Layer.provide(mediaLayer, programsLayer)));
    keepsTheContract(
      speechLayer.pipe(
        Layer.provide(filesLayer),
        Layer.provide([
          Layer.succeed(AppData)({ folder: dataFolder ?? '' }),
          NodeServices.layer,
        ]),
      ),
      sound,
      SAID,
    );
  },
);

describe('fake', () => {
  const world = FakeWorld.make([speech()]);
  const layer = Layer.provide(world.layer, NodeServices.layer);
  const press = (control: string, payload: unknown = {}) =>
    world.control('speech', control, payload);
  const sound: Sound = {
    file: 'sound',
    levels: { rate: 16_000, step: 0.01, start: 0, db: new Float32Array() },
  };

  keepsTheContract(layer, Effect.succeed(sound), TALK);

  it('fails, holds and lets go', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { hear } = yield* Speech;
        const asked: Effect.Effect<
          ReadonlyArray<unknown>,
          SpeechFailed,
          Scope.Scope
        > = hear(sound, quiet);
        yield* press('Break', { why: 'The model is broken' });
        expect(yield* Effect.flip(asked)).toBeInstanceOf(SpeechFailed);
        yield* press('Mend');
        yield* press('Hold', { call: 'hear' });
        const held = yield* Effect.forkScoped(asked);
        expect(
          yield* Effect.timeoutOption(Fiber.await(held), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetGo');
        expect(yield* Fiber.join(held)).not.toEqual([]);
      }).pipe(Effect.scoped, Effect.provide(layer)),
    ));
});
