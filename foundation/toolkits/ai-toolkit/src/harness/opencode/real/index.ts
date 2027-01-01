import { type Duration, Effect, Layer, type Scope } from 'effect';
import {
  type Defaults,
  type HostOptions,
  OpenCode,
  type OpenCodeService,
} from '../contract/index.js';
import { skillNames } from '../../shared/index.ts';
import { makeRouter } from '../shared/index.js';
import { layerReal } from './driver.js';

export const makeOpenCode = (
  options: Options = {},
): Effect.Effect<OpenCodeService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* Layer.build(layerReal(options));
    return yield* makeRouter({
      linger: options.linger,
      clean: options.defaults === 'none',
      skillNames,
    }).pipe(Effect.provide(driver));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(OpenCode, makeOpenCode(options));

export interface Options {
  readonly linger?: Duration.Input;
  readonly host?: HostOptions;
  readonly home?: string;
  readonly defaults?: Defaults;
  /**
   * Where OpenCode puts its own files, instead of in the user's folders.
   *
   * OpenCode reads it once, as it loads, so the first host of a process decides.
   */
  readonly files?: string;
}
