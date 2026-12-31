import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Antigravity, type AntigravityService } from '../contract/index.ts';
import { make, type Options as RouterOptions } from '../shared/index.ts';
import {
  layer as driverLayer,
  type Options as DriverOptions,
} from './driver.ts';
import { agent, recordings } from './recordings/index.ts';

export { agent, recordings } from './recordings/index.ts';

export const makeAntigravity = (
  options: Options = {},
): Effect.Effect<AntigravityService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* Layer.build(
      driverLayer({ agent, recordings, ...options }),
    );
    return yield* make(options).pipe(Effect.provide(driver));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Antigravity, makeAntigravity(options));

export type { Agent, Recording, Step } from './recordings/index.ts';
export interface Options extends RouterOptions, Partial<DriverOptions> {}
export type { Asked, Reply, Speaker, Use, Used } from '../../shared/index.ts';
