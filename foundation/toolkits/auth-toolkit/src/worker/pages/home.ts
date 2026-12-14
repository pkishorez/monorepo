import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/next/routing';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api, HomeData } from './api/index.ts';
import {
  loadFields,
  loadMessages,
  loadRules,
  pageWorkers,
  readyOf,
  reloaded,
  unloaded,
  type Loading,
} from './load.ts';
import { Reloads, Toasts } from './toasts.ts';

const failedAs =
  (id: string, userId: string) =>
  <A, R>(effect: Effect.Effect<A, { code: string; message: string }, R>) =>
    effect.pipe(
      Effect.catch((error) =>
        Effect.gen(function* () {
          yield* (yield* Toasts).show(error.message);
          return {
            _tag: 'ActionFailed' as const,
            id,
            userId,
            changed: error.code === 'account_changed',
          };
        }),
      ),
    );

export const othersOf = (userId: string | null | undefined) =>
  `others:${userId ?? ''}`;

const revokeSignIn = Command.make('revokeSignIn', {
  args: Schema.Struct({
    id: Schema.String,
    userId: Schema.String,
    name: Schema.String,
    current: Schema.Boolean,
  }),
  run: ({ id, userId, name, current }) =>
    Effect.gen(function* () {
      yield* (yield* Api).revokeSignIn(id, userId);
      yield* (yield* Toasts).show(
        current ? 'Signed out of this browser' : `Signed out of ${name}`,
      );
      return { _tag: 'SignInRevoked' as const, id, userId, current };
    }).pipe(failedAs(id, userId)),
});

const revokeOthers = Command.make('revokeOthers', {
  args: Schema.Struct({
    userId: Schema.String,
    ids: Schema.Array(Schema.String),
  }),
  run: ({ userId, ids }) =>
    Effect.gen(function* () {
      const revoked = yield* (yield* Api).revokeOtherSignIns(userId);
      yield* (yield* Toasts).show(
        revoked === 0
          ? 'You were only signed in here'
          : `Signed out of ${revoked} other ${revoked === 1 ? 'place' : 'places'}`,
      );
      return { _tag: 'OthersRevoked' as const, userId, ids };
    }).pipe(failedAs(othersOf(userId), userId)),
});

const revokeGrant = Command.make('revokeGrant', {
  args: Schema.Struct({
    id: Schema.String,
    userId: Schema.String,
    app: Schema.String,
  }),
  run: ({ id, userId, app }) =>
    Effect.gen(function* () {
      yield* (yield* Api).revokeGrant(id, userId);
      yield* (yield* Toasts).show(`Removed access for ${app}`);
      return { _tag: 'GrantRevoked' as const, id, userId };
    }).pipe(failedAs(id, userId)),
});

export const Home = Actor.define('Home', {
  requires: [Api, Toasts, Reloads, Navigation],
  props: { query: Schema.Struct({}) },
  model: {
    ...loadFields(HomeData),
    pending: Schema.Array(Schema.String),
    removed: Schema.Array(Schema.String),
    confirming: Schema.Boolean,
  },
  message: {
    ...loadMessages(HomeData),
    SignInRevokeChosen: { id: Schema.String },
    SignInRevoked: {
      id: Schema.String,
      userId: Schema.String,
      current: Schema.Boolean,
    },
    GrantRevokeChosen: { id: Schema.String },
    GrantRevoked: { id: Schema.String, userId: Schema.String },
    ActionFailed: {
      id: Schema.String,
      userId: Schema.String,
      changed: Schema.Boolean,
    },
    ConfirmOpened: {},
    ConfirmClosed: {},
    OthersRevokeConfirmed: {},
    OthersRevoked: {
      userId: Schema.String,
      ids: Schema.Array(Schema.String),
    },
  },
});

const without = (list: ReadonlyArray<string>, id: string) =>
  list.filter((each) => each !== id);

const showing = (model: Loading<HomeData>, userId: string) =>
  readyOf(model)?.accounts.active === userId;

const fresh: InstanceOf<typeof Home>['model'] = {
  ...unloaded,
  pending: [],
  removed: [],
  confirming: false,
};

export const HomeLive = Home.build({
  init: () => ({ model: fresh }),
  workers: pageWorkers('home', HomeData),
  on: {
    ...loadRules(fresh),
    SignInRevokeChosen: ({ id }, { model }) => {
      const data = readyOf(model);
      const signIn = data?.signIns.find((each) => each.id === id);
      const userId = data?.accounts.active;
      if (!signIn || !userId || model.pending.includes(id)) return {};
      return {
        model: { ...model, pending: [...model.pending, id] },
        command: revokeSignIn({
          id,
          userId,
          name: signIn.name,
          current: signIn.current,
        }),
      };
    },
    SignInRevoked: ({ id, userId, current }, { model }) =>
      showing(model, userId)
        ? {
            model: {
              ...reloaded(model, current),
              pending: without(model.pending, id),
              removed: [...model.removed, id],
            },
          }
        : { model: { ...model, pending: without(model.pending, id) } },
    GrantRevokeChosen: ({ id }, { model }) => {
      const data = readyOf(model);
      const grant = data?.grants.find((each) => each.id === id);
      const userId = data?.accounts.active;
      if (!grant || !userId || model.pending.includes(id)) return {};
      return {
        model: { ...model, pending: [...model.pending, id] },
        command: revokeGrant({ id, userId, app: grant.client.name }),
      };
    },
    GrantRevoked: ({ id, userId }, { model }) =>
      showing(model, userId)
        ? {
            model: {
              ...reloaded(model, false),
              pending: without(model.pending, id),
              removed: [...model.removed, id],
            },
          }
        : { model: { ...model, pending: without(model.pending, id) } },
    ActionFailed: ({ id, userId, changed }, { model }) =>
      showing(model, userId)
        ? {
            model: {
              ...(changed ? reloaded(model, true) : model),
              confirming: false,
              pending: without(model.pending, id),
            },
          }
        : { model: { ...model, pending: without(model.pending, id) } },
    ConfirmOpened: (_, { model }) => ({
      model: { ...model, confirming: true },
    }),
    ConfirmClosed: (_, { model }) =>
      model.pending.includes(othersOf(readyOf(model)?.accounts.active))
        ? {}
        : { model: { ...model, confirming: false } },
    OthersRevokeConfirmed: (_, { model }) => {
      const data = readyOf(model);
      const userId = data?.accounts.active;
      return !userId || model.pending.includes(othersOf(userId))
        ? {}
        : {
            model: { ...model, pending: [...model.pending, othersOf(userId)] },
            command: revokeOthers({
              userId,
              ids: data.signIns
                .filter((each) => !each.current)
                .map((each) => each.id),
            }),
          };
    },
    OthersRevoked: ({ userId, ids }, { model }) =>
      showing(model, userId)
        ? {
            model: {
              ...reloaded(model, false),
              confirming: false,
              pending: without(model.pending, othersOf(userId)),
              removed: [...model.removed, ...ids],
            },
          }
        : {
            model: {
              ...model,
              pending: without(model.pending, othersOf(userId)),
            },
          },
  },
});
