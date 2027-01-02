import { Effect, Layer } from 'effect';
import type { Duration, Scope } from 'effect';
import { Claude, type ClaudeService } from '../contract/index.js';
import { makeRouter } from '../shared/index.js';
import type { Reply } from '../../shared/index.ts';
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
      layerFake({
        recordings: options.recordings ?? recordings,
        answers: options.answers ?? answers,
        ...(options.reply && { reply: options.reply }),
      }),
    ),
  );

export const layer = (options: Options = {}) =>
  Layer.effect(Claude, makeClaude(options));

export type { Answers, RecordingEntry, Recording } from './recordings/index.js';

export interface Options {
  readonly linger?: Duration.Input;
  readonly recordings?: ReadonlyArray<Recording>;
  readonly answers?: Answers;
  /** What answers each prompt, in place of the recording named as it. */
  readonly reply?: Reply;
}
export type {
  Asked,
  Asking,
  Reply,
  Speaker,
  Use,
  Used,
} from '../../shared/index.ts';
