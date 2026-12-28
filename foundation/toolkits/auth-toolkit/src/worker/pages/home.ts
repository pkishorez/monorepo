import { Clock, Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api } from './api/index.ts';
import type { HomeData, NoteOn } from './api/index.ts';
import {
  askedOf,
  pageFields,
  pageMessages,
  pageRules,
  pageWorkers,
  readyOf,
  unread,
} from './page.ts';
import { HomeRead, PagesGroup } from './reads.ts';
import type { Read } from './reads.ts';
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

export const noteOf = (id: string) => `note:${id}`;

const NoteOnSchema = Schema.Literals([
  'sign-ins',
  'grants',
]) satisfies Schema.Schema<NoteOn>;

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
      const at = yield* Clock.currentTimeMillis;
      return { _tag: 'SignInRevoked' as const, id, userId, current, at };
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
      const at = yield* Clock.currentTimeMillis;
      return { _tag: 'OthersRevoked' as const, userId, ids, at };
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
      const at = yield* Clock.currentTimeMillis;
      return { _tag: 'GrantRevoked' as const, id, userId, at };
    }).pipe(failedAs(id, userId)),
});

const writeNote = Command.make('writeNote', {
  args: Schema.Struct({
    on: NoteOnSchema,
    id: Schema.String,
    userId: Schema.String,
    note: Schema.String,
  }),
  run: (written) =>
    Effect.gen(function* () {
      const note = yield* (yield* Api).writeNote(written);
      return {
        _tag: 'NoteWritten' as const,
        id: written.id,
        userId: written.userId,
        note,
        at: yield* Clock.currentTimeMillis,
      };
    }).pipe(failedAs(noteOf(written.id), written.userId)),
});

export const Home = Actor.define('Home', {
  requires: [
    Api,
    Toasts,
    Reloads,
    Navigation,
    ...Replica.requires(HomeRead, PagesGroup),
  ],
  props: { query: Schema.Struct({}) },
  data: { page: HomeRead.data },
  model: {
    ...pageFields,
    pending: Schema.Array(Schema.String),
    removed: Schema.Record(Schema.String, Schema.Number),
    confirming: Schema.Boolean,
    open: Schema.NullOr(Schema.String),
    noting: Schema.NullOr(
      Schema.Struct({ on: NoteOnSchema, id: Schema.String }),
    ),
    notes: Schema.Record(
      Schema.String,
      Schema.Struct({
        note: Schema.NullOr(Schema.String),
        at: Schema.Number,
      }),
    ),
  },
  message: {
    ...pageMessages,
    Read: { at: Schema.Number },
    SignInRevokeChosen: { id: Schema.String },
    SignInRevoked: {
      id: Schema.String,
      userId: Schema.String,
      current: Schema.Boolean,
      at: Schema.Number,
    },
    GrantRevokeChosen: { id: Schema.String },
    GrantRevoked: {
      id: Schema.String,
      userId: Schema.String,
      at: Schema.Number,
    },
    ActionFailed: {
      id: Schema.String,
      userId: Schema.String,
      changed: Schema.Boolean,
    },
    Opened: { id: Schema.String },
    Closed: {},
    NoteAsked: { on: NoteOnSchema, id: Schema.String },
    NoteClosed: {},
    NoteChosen: { note: Schema.String },
    NoteWritten: {
      id: Schema.String,
      userId: Schema.String,
      note: Schema.NullOr(Schema.String),
      at: Schema.Number,
    },
    ConfirmOpened: {},
    ConfirmClosed: {},
    OthersRevokeConfirmed: {},
    OthersRevoked: {
      userId: Schema.String,
      ids: Schema.Array(Schema.String),
      at: Schema.Number,
    },
  },
});

const without = (list: ReadonlyArray<string>, id: string) =>
  list.filter((each) => each !== id);

const since = <A>(
  changes: Readonly<Record<string, A>>,
  atOf: (change: A) => number,
  read: number,
) =>
  Object.fromEntries(
    Object.entries(changes).filter(([, change]) => atOf(change) > read),
  );

const showing = (page: Read<HomeData>, userId: string) =>
  readyOf(page)?.accounts.active === userId;

const again = (props: {
  readonly query: Readonly<Record<string, string | undefined>>;
}) => HomeRead.refresh({ asked: askedOf(props) });

const fresh: InstanceOf<typeof Home>['model'] = {
  ...unread,
  pending: [],
  removed: {},
  confirming: false,
  open: null,
  noting: null,
  notes: {},
};

export const HomeLive = Home.build({
  init: () => ({ model: fresh }),
  data: {
    page: HomeRead.read(({ props }) => ({ asked: askedOf(props) })),
  },
  workers: {
    ...pageWorkers<HomeData>(),
    read: {
      each: ({ data }) =>
        data.page.value._tag === 'Success' ? [String(data.page.value.at)] : [],
      run: (self, at) => self.send({ _tag: 'Read', at: Number(at) }),
    },
  },
  on: {
    ...pageRules(HomeRead, { fresh: () => fresh, forgetOnRedirect: true }),
    Read: ({ at }, { model }) => ({
      model: {
        ...model,
        removed: since(model.removed, (removedAt) => removedAt, at),
        notes: since(model.notes, (written) => written.at, at),
      },
    }),
    SignInRevokeChosen: ({ id }, { model, data: read }) => {
      const data = readyOf(read.page.value);
      const signIn = data?.signIns.find((each) => each.id === id);
      const userId = data?.accounts.active;
      if (!signIn || !userId || model.pending.includes(id)) return {};
      return {
        model: { ...model, pending: [...model.pending, id] },
        command: revokeSignIn({
          id,
          userId,
          name: signIn.app?.name ?? signIn.name,
          current: signIn.current,
        }),
      };
    },
    SignInRevoked: ({ id, userId, current, at }, { model, data, props }) =>
      showing(data.page.value, userId)
        ? {
            model: {
              ...model,
              pending: without(model.pending, id),
              removed: { ...model.removed, [id]: at },
              open: null,
            },
            command: current ? PagesGroup.clear() : again(props),
          }
        : { model: { ...model, pending: without(model.pending, id) } },
    GrantRevokeChosen: ({ id }, { model, data: read }) => {
      const data = readyOf(read.page.value);
      const grant = data?.grants.find((each) => each.id === id);
      const userId = data?.accounts.active;
      if (!grant || !userId || model.pending.includes(id)) return {};
      return {
        model: { ...model, pending: [...model.pending, id] },
        command: revokeGrant({ id, userId, app: grant.client.name }),
      };
    },
    GrantRevoked: ({ id, userId, at }, { model, data, props }) =>
      showing(data.page.value, userId)
        ? {
            model: {
              ...model,
              pending: without(model.pending, id),
              removed: { ...model.removed, [id]: at },
              open: null,
            },
            command: again(props),
          }
        : { model: { ...model, pending: without(model.pending, id) } },
    ActionFailed: ({ id, userId, changed }, { model, data, props }) =>
      showing(data.page.value, userId)
        ? {
            model: {
              ...model,
              confirming: false,
              pending: without(model.pending, id),
            },
            command: changed ? [again(props)] : [],
          }
        : { model: { ...model, pending: without(model.pending, id) } },
    Opened: ({ id }, { model }) => ({ model: { ...model, open: id } }),
    Closed: (_, { model }) =>
      model.open !== null && model.pending.includes(model.open)
        ? {}
        : { model: { ...model, open: null } },
    NoteAsked: ({ on, id }, { model }) =>
      model.open !== null && model.pending.includes(model.open)
        ? {}
        : { model: { ...model, noting: { on, id } } },
    NoteClosed: (_, { model }) =>
      model.noting && model.pending.includes(noteOf(model.noting.id))
        ? {}
        : { model: { ...model, noting: null } },
    NoteChosen: ({ note }, { model, data }) => {
      const userId = readyOf(data.page.value)?.accounts.active;
      const { noting } = model;
      return !userId || !noting || model.pending.includes(noteOf(noting.id))
        ? {}
        : {
            model: { ...model, pending: [...model.pending, noteOf(noting.id)] },
            command: writeNote({ ...noting, userId, note }),
          };
    },
    NoteWritten: ({ id, userId, note, at }, { model, data, props }) => {
      const pending = without(model.pending, noteOf(id));
      return showing(data.page.value, userId)
        ? {
            model: {
              ...model,
              pending,
              noting: null,
              notes: { ...model.notes, [id]: { note, at } },
            },
            command: again(props),
          }
        : { model: { ...model, pending } };
    },
    ConfirmOpened: (_, { model }) => ({
      model: { ...model, confirming: true },
    }),
    ConfirmClosed: (_, { model, data }) =>
      model.pending.includes(
        othersOf(readyOf(data.page.value)?.accounts.active),
      )
        ? {}
        : { model: { ...model, confirming: false } },
    OthersRevokeConfirmed: (_, { model, data: read }) => {
      const data = readyOf(read.page.value);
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
    OthersRevoked: ({ userId, ids, at }, { model, data, props }) =>
      showing(data.page.value, userId)
        ? {
            model: {
              ...model,
              confirming: false,
              pending: without(model.pending, othersOf(userId)),
              removed: {
                ...model.removed,
                ...Object.fromEntries(ids.map((id) => [id, at])),
              },
            },
            command: again(props),
          }
        : {
            model: {
              ...model,
              pending: without(model.pending, othersOf(userId)),
            },
          },
  },
});
