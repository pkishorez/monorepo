import { type Duration, Effect, Layer, type Scope } from 'effect';
import {
  type Defaults,
  OpenCode,
  type OpenCodeService,
} from '../contract/index.js';
import { makeRouter } from '../shared/index.js';
import { type FakeOptions, layerFake } from './driver.js';

export { methods, recordings } from './recordings/index.js';

export const makeOpenCode = (
  options: Options = {},
): Effect.Effect<OpenCodeService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* Layer.build(layerFake(options));
    return yield* makeRouter({
      linger: options.linger,
      clean: options.defaults === 'none',
    }).pipe(Effect.provide(driver));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(OpenCode, makeOpenCode(options));

export type { Recording } from './recordings/index.js';
export interface Options extends FakeOptions {
  readonly linger?: Duration.Input;
  readonly defaults?: Defaults;
}
export type {
  Asked,
  Asking,
  Reply,
  Speaker,
  Use,
  Used,
} from '../../shared/index.ts';
