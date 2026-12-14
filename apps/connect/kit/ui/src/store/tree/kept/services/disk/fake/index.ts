import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { KeepFailed, fileOf } from '../../../shared/index.js';
import { Disk } from '../contract/index.js';

const Held = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  path: Schema.String,
});

const OnDevice = Schema.Struct({
  kept: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      title: Schema.String,
      size: Schema.Finite,
    }),
  ),
  left: Schema.Array(Held),
  online: Schema.Boolean,
  storage: Schema.Literals(['answers', 'slow', 'blocked']),
  computer: Schema.Literals(['answers', 'slow', 'refuses']),
});
type OnDevice = typeof OnDevice.Type;

const SIZE = 48_000;

const set =
  (change: Partial<OnDevice>) =>
  (_: unknown, state: SubscriptionRef.SubscriptionRef<OnDevice>) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...change }));

const none = Schema.Struct({});

const once = (
  state: SubscriptionRef.SubscriptionRef<OnDevice>,
  test: (now: OnDevice) => boolean,
) =>
  Stream.runHead(Stream.filter(SubscriptionRef.changes(state), test)).pipe(
    Effect.flatMap(() => SubscriptionRef.get(state)),
  );

export const diskFake = Fake.make({
  name: 'disk',
  state: OnDevice,
  initial: {
    kept: [],
    left: [],
    online: true,
    storage: 'answers',
    computer: 'answers',
  },
  controls: {
    PageClosedMidKeep: Fake.control(OnDevice, none, (_, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        left: [
          ...now.left,
          { key: 'talk', title: 'Talk', path: 'videos/talk.mp4' },
        ],
      })),
    ),
    GoesOffline: Fake.control(OnDevice, none, set({ online: false })),
    ComesOnline: Fake.control(OnDevice, none, set({ online: true })),
    StorageSlows: Fake.control(OnDevice, none, set({ storage: 'slow' })),
    StorageAnswers: Fake.control(OnDevice, none, set({ storage: 'answers' })),
    StorageBlocked: Fake.control(OnDevice, none, set({ storage: 'blocked' })),
    ComputerSlows: Fake.control(OnDevice, none, set({ computer: 'slow' })),
    ComputerAnswers: Fake.control(OnDevice, none, set({ computer: 'answers' })),
    ComputerRefuses: Fake.control(OnDevice, none, set({ computer: 'refuses' })),
  },
  layer: (state) => {
    const storage = once(state, (now) => now.storage !== 'slow');
    const forget = (key: string) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        kept: now.kept.filter((each) => each.key !== key),
        left: now.left.filter((each) => each.key !== key),
      }));
    return Layer.succeed(Disk, {
      reachable: Stream.map(
        SubscriptionRef.changes(state),
        (now) => now.online,
      ),
      scan: Effect.map(storage, (now) => ({
        found: now.kept,
        left: now.left.map(({ key, title, path }) => ({
          record: { key, title, path, file: fileOf(key, path) },
          ready: false,
        })),
      })),
      sweep: Effect.void,
      prepare: ({ key, title, path }) =>
        Effect.flatMap(storage, (now) =>
          now.storage === 'blocked'
            ? Effect.fail(
                new KeepFailed({ why: 'This browser can’t keep files' }),
              )
            : Effect.as(
                SubscriptionRef.update(state, (was) => ({
                  ...was,
                  left: [
                    ...was.left.filter((each) => each.key !== key),
                    { key, title, path },
                  ],
                })),
                { key, title, path, file: fileOf(key, path) },
              ),
        ),
      transfer: (record, progressed) =>
        Effect.gen(function* () {
          yield* progressed(0.5);
          const now = yield* once(state, (each) => each.computer !== 'slow');
          if (now.computer === 'refuses')
            return yield* new KeepFailed({
              why: 'The Computer answered 403, so nothing was kept',
            });
          const found = { key: record.key, title: record.title, size: SIZE };
          yield* SubscriptionRef.update(state, (was) => ({
            ...was,
            kept: [
              ...was.kept.filter((each) => each.key !== record.key),
              found,
            ],
            left: was.left.filter((each) => each.key !== record.key),
          }));
          return found;
        }),
      clear: forget,
      get: (key) =>
        Effect.flatMap(SubscriptionRef.get(state), (now) =>
          now.kept.some((each) => each.key === key)
            ? Effect.succeed(new File([new Uint8Array(SIZE)], key))
            : Effect.fail(
                new KeepFailed({ why: 'This file is not kept here' }),
              ),
        ),
      link: (path) => Effect.succeed(`fake-files://fake/${encodeURI(path)}`),
    });
  },
});
