import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Codex, type CodexService } from '../contract/index.ts';
import {
  make as makeRouter,
  type Options as RouterOptions,
} from '../shared/index.ts';
import { layer as driverLayer } from './driver.ts';
import {
  answers,
  recordings,
  type Answers,
  type Recording,
} from './recordings/index.ts';

export { answers, recordings } from './recordings/index.ts';

export const makeCodex = (
  options: Options = {},
): Effect.Effect<CodexService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const built = yield* Layer.build(
      driverLayer({
        recordings: options.recordings ?? recordings,
        answers: options.answers ?? answers,
      }),
    );
    return yield* makeRouter(options).pipe(Effect.provide(built));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Codex, makeCodex(options));

export type { Answers, Recording, Step } from './recordings/index.ts';
export interface Options extends RouterOptions {
  readonly recordings?: Readonly<Record<string, Recording>>;
  readonly answers?: Answers;
}
