import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { type Copy, Offline, OfflineFailed } from '../contract/index.ts';

const FAKE_SIZE = 48_000_000;

const heard = { id: '', ready: false, why: null, language: 'en', lines: [] };

const FAKE_TEXT = JSON.stringify({
  summary: {
    id: '',
    ready: true,
    why: null,
    overview: 'Kept on this device, to read anywhere.',
    points: [],
    chapters: [],
  },
  original: {
    ...heard,
    version: 'original',
    ready: true,
    lines: [{ start: 0, end: 3, text: 'Read where there is no signal.' }],
  },
  trimmed: { ...heard, version: 'trimmed' },
  cuts: { id: '', ready: false, cuts: [] },
  text: {
    id: '',
    ready: true,
    why: null,
    blocks: [{ kind: 'text', text: 'Read where there is no signal.' }],
  },
});

export const emptyDevice: FakeDevice = {
  copies: [],
  full: false,
  lost: [],
  unlinked: false,
};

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

const here = (
  device: SubscriptionRef.SubscriptionRef<FakeDevice>,
  key: string,
) =>
  Effect.flatMap(SubscriptionRef.get(device), ({ copies, lost }) =>
    !lost.includes(key) &&
    copies.some((each) => each.key === key && each.state === 'kept')
      ? Effect.void
      : Effect.fail(new OfflineFailed({ why: 'This is not kept here' })),
  );

export const fakeOffline = (
  device: SubscriptionRef.SubscriptionRef<FakeDevice>,
  video: string,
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
    open: ({ key }) => Effect.as(here(device, key), video),
    read: ({ key }) => Effect.as(here(device, key), FAKE_TEXT),
    close: () => Effect.void,
    link: () =>
      Effect.flatMap(SubscriptionRef.get(device), ({ unlinked }) =>
        unlinked
          ? Effect.fail(
              new OfflineFailed({ why: 'Connect would not link this file' }),
            )
          : Effect.succeed(video),
      ),
  });

export interface FakeDevice {
  readonly copies: ReadonlyArray<Copy>;
  readonly full: boolean;
  readonly lost: ReadonlyArray<string>;
  readonly unlinked: boolean;
}
