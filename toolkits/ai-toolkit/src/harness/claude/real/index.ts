import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import type { Duration, Scope } from 'effect';
import { Claude, type ClaudeService } from '../contract/index.js';
import { makeRouter } from '../shared/index.js';
import { layer as driverLayer } from './driver.js';

const installed = (): string | undefined =>
  (process.env['PATH'] ?? '')
    .split(delimiter)
    .filter((dir) => dir !== '')
    .map((dir) =>
      join(dir, process.platform === 'win32' ? 'claude.exe' : 'claude'),
    )
    .find(existsSync);

export const makeClaude = (
  options: Options = {},
): Effect.Effect<ClaudeService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* Layer.build(
      driverLayer(options.home).pipe(Layer.provide(NodeServices.layer)),
    );
    return yield* makeRouter({
      ...(options.linger === undefined ? {} : { linger: options.linger }),
      ...(options.home === undefined ? {} : { home: options.home }),
      env: process.env,
      executable: options.executable ?? installed(),
    }).pipe(Effect.provide(driver));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Claude, makeClaude(options));

export interface Options {
  readonly linger?: Duration.Input;
  readonly executable?: string;
  readonly home?: string;
}
