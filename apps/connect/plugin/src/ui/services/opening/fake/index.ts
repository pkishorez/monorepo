import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import {
  HostRefused,
  noPhone,
  zeroInsets,
} from '@kestack/connect-protocol/frame';
import { Fake } from '@kestack/kabuki/fake';
import { Host } from '../../host/contract/index.js';
import { Reach, Transports } from '../../../shared/index.js';
import { NotCleared, Opening } from '../contract/index.js';

const World = Schema.Struct({
  hubSlow: Schema.Boolean,
  hubAccount: Schema.NullOr(Schema.String),
  account: Schema.NullOr(Schema.String),
  reach: Reach,
  last: Schema.NullOr(Schema.String),
  clearFails: Schema.NullOr(Schema.String),
  cleared: Schema.Boolean,
  reloaded: Schema.Boolean,
});
type World = typeof World.Type;

const initial: World = {
  hubSlow: false,
  hubAccount: null,
  account: null,
  reach: { _tag: 'Answers' },
  last: null,
  clearFails: null,
  cleared: false,
  reloaded: false,
};

const told = <F extends Schema.Struct.Fields>(fields: F, description: string) =>
  Schema.Struct(fields).annotate({ description });

const changed = (
  state: SubscriptionRef.SubscriptionRef<World>,
  change: Partial<World>,
) => SubscriptionRef.update(state, (now) => ({ ...now, ...change }));

const refused = Effect.fail(
  new HostRefused({ why: 'The opening fake has no Hub for this' }),
);

const refusedStream = Stream.fail(
  new HostRefused({ why: 'The opening fake has no agent' }),
);

const hostOf = (state: SubscriptionRef.SubscriptionRef<World>) =>
  Layer.succeed(
    Host,
    Host.of({
      framed: true,
      agent: {
        choices: refused,
        chats: refused,
        start: () => refusedStream,
        send: () => refusedStream,
        open: () => refusedStream,
        respond: () => refused,
        cancel: () => refused,
        notes: () => refused,
      },
      fetch: async (path) =>
        Response.json(
          { why: `The opening fake has no door for ${path}.` },
          { status: 503 },
        ),
      page: Effect.succeed(null),
      state: SubscriptionRef.changes(state).pipe(
        Stream.filter(({ hubSlow }) => !hubSlow),
        Stream.map(({ hubAccount }) => ({
          insets: zeroInsets,
          offers: noPhone,
          downloads: [],
          links: [],
          ...(hubAccount === null ? {} : { account: hubAccount }),
        })),
      ),
      offers: Effect.succeed(noPhone),
      ready: Effect.void,
      setFills: () => Effect.void,
      feel: () => Effect.void,
      notify: () => Effect.void,
      links: Stream.empty,
      takeLink: () => Effect.void,
      downloads: Stream.make([]),
      download: () => refused,
      readDownload: () => refused,
      removeDownload: () => Effect.void,
      installed: Stream.make(null),
      checkForUpdate: refused,
      updateNow: refused,
      openSettings: () => refused,
    }),
  );

const transportOf = (state: SubscriptionRef.SubscriptionRef<World>) =>
  Transports.fake({
    session: SubscriptionRef.changes(state).pipe(
      Stream.flatMap(({ account }) =>
        account === null
          ? Stream.empty
          : Stream.make({ account, computers: [] }),
      ),
      Stream.changesWith((one, other) => one.account === other.account),
    ),
    reach: SubscriptionRef.changes(state).pipe(
      Stream.map(({ reach }) => reach),
      Stream.changesWith((one, other) => one._tag === other._tag),
    ),
    protocol: () => Layer.empty as never,
  });

const openingOf = (state: SubscriptionRef.SubscriptionRef<World>) =>
  Layer.succeed(
    Opening,
    Opening.of({
      lastAccount: Effect.map(SubscriptionRef.get(state), ({ last }) => last),
      remember: (account) => changed(state, { last: account }),
      clear: Effect.flatMap(SubscriptionRef.get(state), ({ clearFails }) =>
        clearFails === null
          ? changed(state, { cleared: true, last: null })
          : Effect.fail(new NotCleared({ why: clearFails })),
      ),
      reload: changed(state, { reloaded: true }),
    }),
  );

export const openingFake = Fake.make({
  name: 'opening',
  state: World,
  initial,
  controls: {
    HubSlowsDown: Fake.control(
      World,
      told({}, 'The Hub takes its time to say how the page sits on the screen'),
      (_, state) => changed(state, { hubSlow: true }),
    ),
    HubAnswers: Fake.control(
      World,
      told({}, 'The Hub says how the page sits on the screen'),
      (_, state) => changed(state, { hubSlow: false }),
    ),
    HubKnowsAccount: Fake.control(
      World,
      told(
        { account: Schema.String },
        'The Hub says which account it is signed in as',
      ),
      ({ account }, state) => changed(state, { hubAccount: account }),
    ),
    DeviceRemembersAccount: Fake.control(
      World,
      told(
        { account: Schema.String },
        'This device opened the app on this account before',
      ),
      ({ account }, state) => changed(state, { last: account }),
    ),
    SignsInAs: Fake.control(
      World,
      told(
        { account: Schema.String },
        'Connect answers that the person is signed in as this account',
      ),
      ({ account }, state) => changed(state, { account }),
    ),
    PhoneGoesOffline: Fake.control(
      World,
      told({}, 'This phone loses its network'),
      (_, state) => changed(state, { reach: { _tag: 'Offline' } }),
    ),
    ClearingFails: Fake.control(
      World,
      told(
        { why: Schema.String },
        'The browser refuses to clear what this device keeps',
      ),
      ({ why }, state) => changed(state, { clearFails: why }),
    ),
  },
  layer: (state) =>
    Layer.mergeAll(hostOf(state), transportOf(state), openingOf(state)),
});
