import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Codex, type CodexService } from '../contract/index.ts';
import {
  make as makeRouter,
  type Options as RouterOptions,
} from '../shared/index.ts';
import {
  layer as appServerLayer,
  type Options as AppServerOptions,
} from './app-server.ts';

export const driver = appServerLayer;

export const makeCodex = (
  options: Options = {},
): Effect.Effect<CodexService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const built = yield* Layer.build(appServerLayer(options));
    return yield* makeRouter(options).pipe(Effect.provide(built));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Codex, makeCodex(options));

export type Options = RouterOptions & AppServerOptions;
