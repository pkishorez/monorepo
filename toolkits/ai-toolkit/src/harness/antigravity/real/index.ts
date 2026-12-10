import { NodeServices } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Antigravity, type AntigravityService } from '../contract/index.ts';
import { make, type Options as RouterOptions } from '../shared/index.ts';
import { layer as agyLayer, type Options as AgyOptions } from './agy.ts';

export const makeAntigravity = (
  options: Options = {},
): Effect.Effect<AntigravityService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* Layer.build(
      agyLayer(options).pipe(Layer.provide(NodeServices.layer)),
    );
    return yield* make(options).pipe(Effect.provide(driver));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Antigravity, makeAntigravity(options));

export type Options = RouterOptions & AgyOptions;
