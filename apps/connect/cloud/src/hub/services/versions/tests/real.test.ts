import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Versions } from '../contract/index.ts';
import { versionsLayer } from '../real/index.ts';
import { Place } from '../../place/contract/index.ts';

const inBrowser = versionsLayer.pipe(
  Layer.provide(Layer.succeed(Place, Place.of({ phone: null, connect: '' }))),
);
import { type Reported, reported } from '../real/report.tsx';

vi.mock('@kestack/web-platform/pwa', () => ({ usePwa: () => undefined }));

const firstSeen = (now: Omit<Reported, 'lookForNewer'>, build?: string) => {
  const lookForNewer = vi.fn(() => Promise.resolve());
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ build, commit: 'new' })),
  );
  return Effect.gen(function* () {
    yield* SubscriptionRef.set(reported, { ...now, lookForNewer });
    const { seen } = yield* Versions;
    yield* seen.pipe(Stream.take(1), Stream.runDrain);
    return lookForNewer.mock.calls.length;
  }).pipe(Effect.provide(inBrowser), Effect.runPromise);
};

const running = { id: 'a', commit: 'old', at: null };

afterEach(() => vi.unstubAllGlobals());

describe('what Cloud serves now', () => {
  it('starts the download when Cloud serves a newer app', async () => {
    expect(await firstSeen({ running, update: 'Ready' }, 'b')).toBe(1);
  });

  it('leaves the app alone when Cloud serves the same one, or does not say', async () => {
    expect(await firstSeen({ running, update: 'Ready' }, 'a')).toBe(0);
    expect(await firstSeen({ running, update: 'Ready' })).toBe(0);
  });

  it('leaves an update already on its way alone', async () => {
    expect(await firstSeen({ running, update: 'Updating' }, 'b')).toBe(0);
  });
});
