import { Effect, Layer } from 'effect';
import type { Duration, Scope } from 'effect';
import { Claude, type ClaudeService } from '../contract/index.js';
import { makeRouter } from '../shared/index.js';
import { layerFake } from './driver.js';
import {
  answers,
  recordings,
  type Answers,
  type Recording,
} from './recordings/index.js';

export { answers, recordings } from './recordings/index.js';

export const makeClaude = (
  options: Options = {},
): Effect.Effect<ClaudeService, never, Scope.Scope> =>
  makeRouter({
    ...(options.linger === undefined ? {} : { linger: options.linger }),
    env: {},
    executable: 'claude',
  }).pipe(
    Effect.provide(
      layerFake(options.recordings ?? recordings, options.answers ?? answers),
    ),
  );

export const layer = (options: Options = {}) =>
  Layer.effect(Claude, makeClaude(options));

export type { Answers, Recording, RecordingEntry } from './recordings/index.js';

export interface Options {
  readonly linger?: Duration.Input;
  readonly recordings?: ReadonlyArray<Recording>;
  readonly answers?: Answers;
}
