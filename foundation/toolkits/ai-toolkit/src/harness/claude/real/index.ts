import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import type { Duration, Scope } from 'effect';
import { Claude, type ClaudeService } from '../contract/index.js';
import { skillNames } from '../../shared/index.ts';
import { makeRouter } from '../shared/index.js';
import { layer as driverLayer } from './driver.js';

const installed = (path = ''): string | undefined =>
  path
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
    const env = { ...process.env, ...options.env };
    return yield* makeRouter({
      ...(options.linger === undefined ? {} : { linger: options.linger }),
      ...(options.home === undefined ? {} : { home: options.home }),
      env,
      skillNames,
      executable: options.executable ?? installed(env['PATH']),
    }).pipe(Effect.provide(driver));
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Claude, makeClaude(options));

export interface Options {
  readonly linger?: Duration.Input;
  readonly executable?: string;
  readonly home?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}
