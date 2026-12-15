import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import {
  HostRefused,
  noPhone,
  PhoneDownload,
  type PhoneOffers,
  SharedLink,
  Touch,
} from '@kestack/connect-host-contract';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { type AppAt, Phone } from '../contract/index.ts';

const Where = Schema.Literals(['app', 'browser']);

const At = Schema.Struct({ plugin: Schema.String, account: Schema.String });

const PhoneFakeState = Schema.Struct({
  where: Where,
  felt: Schema.Array(Touch),
  notified: Schema.Array(
    Schema.Struct({
      title: Schema.String,
      body: Schema.String,
      plugin: Schema.String,
    }),
  ),
  waiting: Schema.Array(SharedLink),
  taken: Schema.Array(Schema.String),
  downloads: Schema.Array(Schema.Struct({ at: At, download: PhoneDownload })),
  downloadTakes: Schema.Finite,
  shared: Schema.Finite,
  opened: Schema.Array(
    Schema.Struct({ plugin: Schema.String, url: Schema.String }),
  ),
  saved: Schema.Array(
    Schema.Struct({
      plugin: Schema.String,
      name: Schema.String,
      type: Schema.String,
      size: Schema.Finite,
    }),
  ),
});
type PhoneFakeState = typeof PhoneFakeState.Type;

type Ref = SubscriptionRef.SubscriptionRef<PhoneFakeState>;

const FAKE_SIZE = 3 * 1024 * 1024;

const all: PhoneOffers = {
  feel: true,
  notify: true,
  download: true,
  links: true,
};

const offersOf = (now: PhoneFakeState) => (now.where === 'app' ? all : noPhone);

const same = (one: AppAt, other: AppAt) =>
  one.plugin === other.plugin && one.account === other.account;

const browserRefused = new HostRefused({
  why: 'Connect runs in a browser here',
});

const taking = (state: Ref) =>
  Effect.flatMap(FakeWorld.Playing, (playing) =>
    playing
      ? Effect.void
      : Effect.flatMap(SubscriptionRef.get(state), ({ downloadTakes }) =>
          Effect.sleep(downloadTakes),
        ),
  );

const finishing = (state: Ref, at: AppAt, id: string) =>
  Effect.andThen(
    taking(state),
    SubscriptionRef.update(state, (now) => ({
      ...now,
      downloads: now.downloads.map((each) =>
        same(each.at, at) && each.download.id === id
          ? {
              at,
              download: {
                ...each.download,
                state: 'done' as const,
                received: FAKE_SIZE,
                total: FAKE_SIZE,
              },
            }
          : each,
      ),
    })),
  );

export const phone = Fake.make({
  name: 'phone',
  state: PhoneFakeState,
  initial: {
    where: 'browser',
    felt: [],
    notified: [],
    waiting: [],
    taken: [],
    downloads: [],
    downloadTakes: 1000,
    shared: 0,
    opened: [],
    saved: [],
  },
  controls: {
    SetPhone: Fake.control(
      PhoneFakeState,
      Schema.Struct({ where: Where }).annotate({
        description:
          'Connect runs in the iPhone or Android app, which has haptics, notifications, background downloads and shared links, or in a browser that cannot vibrate, which has none of them.',
      }),
      ({ where }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, where })),
    ),
    SetDownloadTime: Fake.control(
      PhoneFakeState,
      Schema.Struct({
        millis: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
      }).annotate({
        description:
          'How many milliseconds a download takes on this phone. While a Story plays, none.',
      }),
      ({ millis }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          downloadTakes: millis,
        })),
    ),
    SharesLink: Fake.control(
      PhoneFakeState,
      Schema.Struct({ url: Schema.String }).annotate({
        description:
          'Another app on the phone shares a link to Connect through the system’s share sheet.',
      }),
      ({ url }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          shared: now.shared + 1,
          waiting: [
            ...now.waiting,
            { id: `shared-${now.shared + 1}`, url, at: now.shared + 1 },
          ],
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Phone,
      Phone.of({
        offers: Effect.map(SubscriptionRef.get(state), offersOf),
        state: (at) =>
          SubscriptionRef.changes(state).pipe(
            Stream.map((now) => ({
              offers: offersOf(now),
              downloads: now.downloads
                .filter((each) => same(each.at, at))
                .map(({ download }) => download),
            })),
          ),
        feel: (touch) =>
          SubscriptionRef.update(state, (now) =>
            now.where === 'app' ? { ...now, felt: [...now.felt, touch] } : now,
          ),
        notify: (at, { title, body }) =>
          SubscriptionRef.update(state, (now) =>
            now.where === 'app'
              ? {
                  ...now,
                  notified: [
                    ...now.notified,
                    { title, body, plugin: at.plugin },
                  ],
                }
              : now,
          ),
        download: (at, { id }) =>
          Effect.gen(function* () {
            const now = yield* SubscriptionRef.get(state);
            if (now.where === 'browser')
              return yield* Effect.fail(browserRefused);
            yield* SubscriptionRef.update(state, (then) => ({
              ...then,
              downloads: [
                ...then.downloads.filter(
                  (each) => !(same(each.at, at) && each.download.id === id),
                ),
                {
                  at,
                  download: {
                    id,
                    state: 'running' as const,
                    received: 0,
                    total: FAKE_SIZE,
                    error: null,
                  },
                },
              ],
            }));
            yield* Effect.forkDetach(finishing(state, at, id));
          }),
        readDownload: (_at, { offset, length }) =>
          Effect.flatMap(SubscriptionRef.get(state), (now) => {
            if (now.where === 'browser') return Effect.fail(browserRefused);
            const end = Math.min(FAKE_SIZE, offset + length);
            return Effect.succeed({
              bytes: new Uint8Array(Math.max(0, end - offset)),
              eof: end >= FAKE_SIZE,
            });
          }),
        removeDownload: (at, id) =>
          SubscriptionRef.update(state, (then) => ({
            ...then,
            downloads: then.downloads.filter(
              (each) => !(same(each.at, at) && each.download.id === id),
            ),
          })),
        openLink: (at, url) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            opened: [...now.opened, { plugin: at.plugin, url }],
          })),
        saveFile: (at, { name, type, bytes }) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            saved: [
              ...now.saved,
              { plugin: at.plugin, name, type, size: bytes.byteLength },
            ],
          })),
        shared: SubscriptionRef.changes(state).pipe(
          Stream.map((now) => (now.where === 'app' ? now.waiting : [])),
          Stream.changesWith(
            (one, other) =>
              one.map(({ id }) => id).join() ===
              other.map(({ id }) => id).join(),
          ),
        ),
        taken: (link) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            waiting: now.waiting.filter(({ id }) => id !== link),
            taken: [...now.taken, link],
          })),
        keepAccounts: (keep) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            downloads: now.downloads.filter(({ at }) =>
              keep.includes(at.account),
            ),
          })),
        keepComputers: (at, keep) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            downloads: now.downloads.filter(
              (each) =>
                !same(each.at, at) ||
                keep.includes(each.download.id.split('/')[0] ?? ''),
            ),
          })),
        tapped: Stream.empty,
        shown: Effect.void,
      }),
    ),
});
