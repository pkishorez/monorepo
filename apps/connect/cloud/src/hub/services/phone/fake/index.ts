import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import {
  noPhone,
  type PhoneAnswer,
  PhoneDownload,
  type PhoneOffers,
  SharedLink,
  Touch,
} from '@kestack/connect-protocol/frame';
import { Fake } from '@kestack/kabuki/fake';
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
  handed: Schema.Array(Schema.Struct({ link: SharedLink, at: At })),
  taken: Schema.Array(Schema.String),
  downloads: Schema.Array(Schema.Struct({ at: At, download: PhoneDownload })),
  shared: Schema.Finite,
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

const done: PhoneAnswer = { _tag: 'Done' };

const finishing = (state: Ref, at: AppAt, id: string) =>
  Effect.andThen(
    Effect.sleep('60 millis'),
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

const answerOf =
  (state: Ref) => (at: AppAt, ask: Parameters<Phone['Service']['answer']>[1]) =>
    Effect.gen(function* () {
      const now = yield* SubscriptionRef.get(state);
      if (ask._tag === 'Hello')
        return { _tag: 'Phone', offers: offersOf(now) } as PhoneAnswer;
      if (now.where === 'browser')
        return {
          _tag: 'Refused',
          why: 'Connect runs in a browser here',
        } as PhoneAnswer;
      switch (ask._tag) {
        case 'Feel':
          yield* SubscriptionRef.update(state, (then) => ({
            ...then,
            felt: [...then.felt, ask.touch],
          }));
          return done;
        case 'Notify':
          yield* SubscriptionRef.update(state, (then) => ({
            ...then,
            notified: [
              ...then.notified,
              { title: ask.title, body: ask.body, plugin: at.plugin },
            ],
          }));
          return done;
        case 'Download':
          yield* SubscriptionRef.update(state, (then) => ({
            ...then,
            downloads: [
              ...then.downloads.filter(
                (each) => !(same(each.at, at) && each.download.id === ask.id),
              ),
              {
                at,
                download: {
                  id: ask.id,
                  state: 'running' as const,
                  received: 0,
                  total: FAKE_SIZE,
                  error: null,
                },
              },
            ],
          }));
          yield* Effect.forkDetach(finishing(state, at, ask.id));
          return done;
        case 'Downloads':
          return {
            _tag: 'Downloads',
            downloads: now.downloads
              .filter((each) => same(each.at, at))
              .map(({ download }) => download),
          } as PhoneAnswer;
        case 'Read': {
          const end = Math.min(FAKE_SIZE, ask.offset + ask.length);
          return {
            _tag: 'Piece',
            bytes: new Uint8Array(Math.max(0, end - ask.offset)),
            eof: end >= FAKE_SIZE,
          } as PhoneAnswer;
        }
        case 'Remove':
          yield* SubscriptionRef.update(state, (then) => ({
            ...then,
            downloads: then.downloads.filter(
              (each) => !(same(each.at, at) && each.download.id === ask.id),
            ),
          }));
          return done;
        case 'Links':
          return {
            _tag: 'Links',
            links: now.handed
              .filter((each) => same(each.at, at))
              .map(({ link }) => link),
          } as PhoneAnswer;
        case 'LinkTaken':
          yield* SubscriptionRef.update(state, (then) => ({
            ...then,
            handed: then.handed.filter(({ link }) => link.id !== ask.id),
            taken: [...then.taken, ask.id],
          }));
          return done;
      }
    });

export const phone = Fake.make({
  name: 'phone',
  state: PhoneFakeState,
  initial: {
    where: 'browser',
    felt: [],
    notified: [],
    waiting: [],
    handed: [],
    taken: [],
    downloads: [],
    shared: 0,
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
        answer: answerOf(state),
        news: (at) =>
          SubscriptionRef.changes(state).pipe(
            Stream.flatMap((now) =>
              Stream.fromIterable([
                ...now.downloads
                  .filter((each) => same(each.at, at))
                  .map(({ download }) => ({
                    _tag: 'DownloadChanged' as const,
                    download,
                  })),
                ...now.handed
                  .filter((each) => same(each.at, at))
                  .map(({ link }) => ({ _tag: 'LinkShared' as const, link })),
              ]),
            ),
          ),
        feel: (touch) =>
          SubscriptionRef.update(state, (now) =>
            now.where === 'app' ? { ...now, felt: [...now.felt, touch] } : now,
          ),
        shared: SubscriptionRef.changes(state).pipe(
          Stream.map((now) => (now.where === 'app' ? now.waiting : [])),
          Stream.changesWith(
            (one, other) =>
              one.map(({ id }) => id).join() ===
              other.map(({ id }) => id).join(),
          ),
        ),
        hand: (link, at) =>
          SubscriptionRef.update(state, (now) => {
            const found = now.waiting.find(({ id }) => id === link);
            return found === undefined
              ? now
              : {
                  ...now,
                  waiting: now.waiting.filter(({ id }) => id !== link),
                  handed: [...now.handed, { link: found, at }],
                };
          }),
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
      }),
    ),
});
