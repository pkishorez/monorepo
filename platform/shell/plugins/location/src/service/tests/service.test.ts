import { Effect, Exit, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  GeolocationPlugin,
  Position,
  WatchCallback,
} from '../../contract/index.ts';
import { supportOf } from '../service.ts';

const at = (latitude: number): Position => ({
  timestamp: 1,
  coords: {
    latitude,
    longitude: 2,
    accuracy: 5,
    altitude: null,
    speed: null,
    heading: null,
  },
});

const fake = (state: string, overrides: Partial<GeolocationPlugin> = {}) => {
  let answer = state;
  const watches = new Map<string, WatchCallback>();
  const plugin: GeolocationPlugin = {
    checkPermissions: async () => ({ location: answer }) as never,
    requestPermissions: async () => {
      answer = 'granted';
      return { location: answer } as never;
    },
    getCurrentPosition: async () => at(1),
    watchPosition: async (_options, callback) => {
      watches.set('w1', callback);
      return 'w1';
    },
    clearWatch: async ({ id }) => {
      watches.delete(id);
    },
    ...overrides,
  };
  return { plugin, watches };
};

const phone = {
  on: { shell: 'android', os: 'android' },
  native: true,
  locates: true,
} as const;

describe('Location support', () => {
  it('asks first, then is Ready and reads a position', async () => {
    const { plugin } = fake('prompt');
    const first = await Effect.runPromise(supportOf(plugin, phone));
    if (first._tag !== 'NeedsPermission') throw new Error(first._tag);
    const then = await Effect.runPromise(first.request);
    if (then._tag !== 'Ready') throw new Error(then._tag);
    expect(await Effect.runPromise(then.current())).toEqual({
      timestamp: 1,
      latitude: 1,
      longitude: 2,
      accuracy: 5,
      altitude: null,
      speed: null,
      heading: null,
    });
  });

  it('watches positions until the stream stops, then clears the watch', async () => {
    const { plugin, watches } = fake('granted');
    const ready = await Effect.runPromise(supportOf(plugin, phone));
    if (ready._tag !== 'Ready') throw new Error(ready._tag);
    const seen = Effect.runPromise(
      Stream.runCollect(ready.watch().pipe(Stream.take(2))),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    watches.get('w1')?.(at(10));
    watches.get('w1')?.(at(11));
    expect((await seen).map((each) => each.latitude)).toEqual([10, 11]);
    expect(watches.size).toBe(0);
  });

  it('fails a watch with the reason the device gave', async () => {
    const { plugin, watches } = fake('granted');
    const ready = await Effect.runPromise(supportOf(plugin, phone));
    if (ready._tag !== 'Ready') throw new Error(ready._tag);
    const run = Effect.runPromiseExit(Stream.runDrain(ready.watch()));
    await new Promise((resolve) => setTimeout(resolve, 0));
    watches.get('w1')?.(null, { code: 3, message: 'Timeout expired' });
    const exit = await run;
    expect(Exit.isFailure(exit)).toBe(true);
    expect(JSON.stringify(exit)).toContain('Timeout');
  });

  it('is Denied, or Unavailable and why', async () => {
    expect(
      await Effect.runPromise(supportOf(fake('denied').plugin, phone)),
    ).toEqual({ _tag: 'Denied' });
    const off = fake('prompt', {
      checkPermissions: () =>
        Promise.reject(new Error('Location services are not enabled')),
    });
    expect(await Effect.runPromise(supportOf(off.plugin, phone))).toMatchObject(
      { _tag: 'Unavailable', reason: 'ServicesOff' },
    );
    expect(
      await Effect.runPromise(
        supportOf(fake('prompt').plugin, {
          on: { shell: 'web', os: 'linux' },
          native: false,
          locates: false,
        }),
      ),
    ).toMatchObject({ reason: 'BrowserLacksGeolocation' });
  });
});
