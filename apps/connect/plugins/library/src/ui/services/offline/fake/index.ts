import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { type Copy, Offline, OfflineFailed } from '../contract/index.ts';

const FAKE_SIZE = 48_000_000;

export const emptyDevice: FakeDevice = { copies: [], full: false, lost: [] };

const on = (computer: string) => (copy: Copy) =>
  copy.key.startsWith(`${computer}:`);

const others = (copies: ReadonlyArray<Copy>, key: string) =>
  copies.filter((each) => each.key !== key);

const kept = (
  device: SubscriptionRef.SubscriptionRef<FakeDevice>,
  { key, title }: Pick<Copy, 'key' | 'title'>,
) =>
  Effect.gen(function* () {
    const { full } = yield* SubscriptionRef.get(device);
    if (full)
      return yield* new OfflineFailed({
        why: 'There is no room left on this device',
      });
    const shown = (copy: Copy) =>
      SubscriptionRef.update(device, (now) => ({
        ...now,
        copies: [...others(now.copies, key), copy],
      }));
    yield* shown({
      key,
      title,
      state: 'keeping',
      progress: 0.5,
      size: null,
    });
    yield* Effect.sleep('20 millis');
    yield* shown({
      key,
      title,
      state: 'kept',
      progress: 1,
      size: FAKE_SIZE,
    });
  });

export const fakeOffline = (
  device: SubscriptionRef.SubscriptionRef<FakeDevice>,
): Layer.Layer<Offline> =>
  Layer.succeed(Offline, {
    copies: (computer) =>
      SubscriptionRef.changes(device).pipe(
        Stream.map(({ copies }) => copies.filter(on(computer))),
      ),
    keep: (copy) => kept(device, copy),
    remove: ({ key }) =>
      SubscriptionRef.update(device, (now) => ({
        ...now,
        copies: others(now.copies, key),
      })),
    open: ({ key }) =>
      Effect.flatMap(SubscriptionRef.get(device), ({ copies, lost }) =>
        !lost.includes(key) &&
        copies.some((each) => each.key === key && each.state === 'kept')
          ? Effect.succeed(`blob:fake/${key}`)
          : Effect.fail(
              new OfflineFailed({ why: 'This video is not kept here' }),
            ),
      ),
    close: () => Effect.void,
  });

export interface FakeDevice {
  readonly copies: ReadonlyArray<Copy>;
  readonly full: boolean;
  readonly lost: ReadonlyArray<string>;
}
