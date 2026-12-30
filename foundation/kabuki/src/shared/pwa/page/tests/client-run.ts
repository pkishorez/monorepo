import { Effect, SubscriptionRef } from 'effect';
import { TestClock } from 'effect/testing';
import { PwaClient as Pwa } from '../status/index.ts';
import { settle } from './fake-browser.ts';
import type { ClientBuildInfo } from '../../build/index.ts';

export const config = (
  overrides: Partial<ClientBuildInfo> = {},
): ClientBuildInfo => ({
  enabled: true,
  swUrl: '/sw.js',
  scope: '/',
  update: { checkIntervalMinutes: 60 },
  buildId: null,
  builtAt: null,
  commit: null,
  name: 'App',
  title: 'App',
  splash: false,
  manifestUrl: '/manifest.webmanifest',
  appleTouchIconUrl: null,
  ...overrides,
});

export const run = <A>(
  program: Effect.Effect<A, never, Pwa>,
  info: ClientBuildInfo = config(),
) =>
  Effect.runPromise(
    settle.pipe(
      Effect.andThen(program),
      Effect.provide(Pwa.layer(info)),
      Effect.provide(TestClock.layer()),
    ),
  );

export const statusTag = Effect.gen(function* () {
  const pwa = yield* Pwa;
  return (yield* SubscriptionRef.get(pwa.status))._tag;
});
