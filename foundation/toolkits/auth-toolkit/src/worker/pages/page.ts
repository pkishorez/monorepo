import { Clock, Effect, Queue, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Api } from './api/index.ts';
import type { Accounts } from './api/index.ts';
import { PagesGroup, accountsKey } from './reads.ts';
import type { Read } from './reads.ts';
import { routes } from './routes.ts';
import { Reloads } from './toasts.ts';

export type Query = Readonly<Record<string, string | undefined>>;

export interface Asking {
  readonly query?: Query;
  readonly search?: string;
}

export const askedOf = (props: Asking): string => {
  if (props.search !== undefined) return props.search;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(props.query ?? {}))
    if (value !== undefined) params.set(key, value);
  return params.toString();
};

interface PageReadDef<D> {
  readonly key: string;
  readonly refresh: (args: { readonly asked: string }) => Command<void, any>;
  readonly effect: {
    readonly refresh: (args: {
      readonly asked: string;
    }) => Effect.Effect<void, unknown, any>;
    readonly stream: (args: {
      readonly asked: string;
    }) => Stream.Stream<Read<D>, never, any>;
  };
}

export const pageFields = {
  accounts: Schema.NullOr(Schema.String),
  epoch: Schema.NullOr(Schema.Number),
};

export const pageMessages = {
  Retried: {},
  Shown: {},
  Redirected: { to: Schema.String },
  Asked: { epoch: Schema.Number },
  Seen: { accounts: Schema.String },
};

export const unread = { accounts: null, epoch: null } as const;

export const readyOf = <D>(read: Read<D>): D | undefined =>
  read._tag === 'Success'
    ? read.value
    : read._tag === 'Failure'
      ? (read.value ?? undefined)
      : undefined;

const redirectOf = (read: Read<unknown>) =>
  read._tag === 'Failure' && !read.fetching && read.error._tag === 'Redirected'
    ? read.error.to
    : undefined;

const freshAccountsOf = (read: Read<{ readonly accounts: Accounts }>) =>
  read._tag === 'Success' && !read.fetching && !read.stale
    ? accountsKey(read.value.accounts)
    : undefined;

const leave = Command.make('leave', {
  args: Schema.Struct({ to: Schema.String, forget: Schema.Boolean }),
  run: ({ to, forget }) =>
    Effect.gen(function* () {
      if (forget) yield* Effect.ignore(PagesGroup.effect.clear());
      const api = yield* Api;
      const here = yield* api.location;
      const url = new URL(to, here.origin);
      const read =
        url.origin === here.origin
          ? routes.read(url.pathname + url.search)
          : undefined;
      if (read?._tag === 'Found' || read?._tag === 'Redirect') {
        const navigation = yield* Navigation;
        return yield* navigation.replace(
          read._tag === 'Found' ? read.route : read.to,
        );
      }
      yield* api.leave(url.href);
    }),
});

const settledSince =
  (since: number) =>
  (read: Read<unknown>): boolean =>
    read._tag === 'Success'
      ? !read.fetching && read.at >= since
      : read._tag === 'Failure' && !read.fetching;

const makeReread = <D>(read: PageReadDef<D>) =>
  Command.make(`${read.key}.reread`, {
    args: Schema.Struct({ asked: Schema.String, epoch: Schema.Number }),
    run: ({ asked, epoch }) =>
      Effect.gen(function* () {
        const since = yield* Clock.currentTimeMillis;
        yield* Effect.ignore(read.effect.refresh({ asked }));
        yield* read.effect
          .stream({ asked })
          .pipe(
            Stream.filter(settledSince(since)),
            Stream.take(1),
            Stream.runDrain,
            Effect.timeoutOption('15 seconds'),
          );
        yield* (yield* Reloads).landed(epoch);
      }),
  });

interface PageSelf<Held, Message> {
  readonly get: Effect.Effect<Held>;
  readonly send: (message: Message) => Effect.Effect<unknown>;
}

interface Reading<D> {
  readonly data: { readonly page: { readonly value: Read<D> } };
}

export const pageWorkers = <D extends { readonly accounts: Accounts }>() => ({
  redirect: {
    each: ({ data }: Reading<D>) => {
      const to = redirectOf(data.page.value);
      return to === undefined ? [] : [to];
    },
    run: (
      self: PageSelf<
        unknown,
        { readonly _tag: 'Redirected'; readonly to: string }
      >,
      to: string,
    ) => self.send({ _tag: 'Redirected', to }),
  },
  seen: {
    each: ({ data }: Reading<D>) => {
      const key = freshAccountsOf(data.page.value);
      return key === undefined ? [] : [key];
    },
    run: (
      self: PageSelf<
        unknown,
        { readonly _tag: 'Seen'; readonly accounts: string }
      >,
      accounts: string,
    ) =>
      Effect.gen(function* () {
        yield* (yield* Reloads).seen(accounts);
        yield* self.send({ _tag: 'Seen', accounts });
      }),
  },
  back: {
    run: (self: PageSelf<unknown, { readonly _tag: 'Shown' }>) =>
      Effect.gen(function* () {
        const api = yield* Api;
        const back = yield* Queue.sliding<void>(1);
        yield* Effect.acquireRelease(
          Effect.sync(() =>
            api.onShown(() => void Queue.offerUnsafe(back, undefined)),
          ),
          (stop) => Effect.sync(stop),
        );
        return yield* Effect.forever(
          Effect.andThen(Queue.take(back), self.send({ _tag: 'Shown' })),
        );
      }),
  },
  asked: {
    run: (
      self: PageSelf<
        unknown,
        { readonly _tag: 'Asked'; readonly epoch: number }
      >,
    ) =>
      Effect.gen(function* () {
        const reloads = yield* Reloads;
        yield* Stream.runForEach(reloads.asked, (epoch) =>
          self.send({ _tag: 'Asked', epoch }),
        );
      }),
  },
});

interface PageModel {
  readonly accounts: string | null;
  readonly epoch: number | null;
}

interface Held<M> {
  readonly model: M;
  readonly props: Asking;
}

export const pageRules = <M extends PageModel, S = never>(
  read: PageReadDef<any>,
  options: {
    readonly fresh: (model: M) => M;
    readonly freshState?: S;
    readonly forgetOnRedirect?: boolean;
  },
) => {
  const reread = makeReread(read);
  const again = ({ props }: Held<M>) => ({
    command: read.refresh({ asked: askedOf(props) }),
  });
  return {
    Retried: (_: unknown, held: Held<M>) => again(held),
    Shown: (_: unknown, held: Held<M>) => again(held),
    Redirected: ({ to }: { readonly to: string }) => ({
      command: leave({ to, forget: options.forgetOnRedirect === true }),
    }),
    Asked: ({ epoch }: { readonly epoch: number }, { model, props }: Held<M>) =>
      model.epoch === null || model.epoch === epoch
        ? { model: { ...model, epoch } }
        : {
            model: { ...model, epoch },
            command: reread({ asked: askedOf(props), epoch }),
          },
    Seen: ({ accounts }: { readonly accounts: string }, { model }: Held<M>) => {
      if (model.accounts === null || model.accounts === accounts)
        return { model: { ...model, accounts } };
      const anew: M = { ...options.fresh(model), accounts, epoch: model.epoch };
      return options.freshState === undefined
        ? { model: anew }
        : { model: anew, state: options.freshState };
    },
  };
};

export interface Trouble {
  readonly offline: boolean;
  readonly message: string;
}

export type Shown<D> =
  | { readonly _tag: 'Pending' }
  | ({ readonly _tag: 'Failure'; readonly retrying: boolean } & Trouble)
  | {
      readonly _tag: 'Success';
      readonly value: D;
      readonly refreshing: boolean;
      readonly trouble: Trouble | null;
    };

const troubleOf = (error: Read<unknown> & { readonly _tag: 'Failure' }) =>
  error.error._tag === 'Unreached'
    ? { offline: error.error.offline, message: error.error.message }
    : {
        offline: false,
        message:
          error.error._tag === 'ReplicaSyncError'
            ? error.error.message
            : "This page didn't load.",
      };

const isFresh = (read: Read<unknown>) =>
  read._tag === 'Success' && !read.fetching && !read.stale;

export const shownOf = <D extends { readonly accounts: Accounts }>(
  read: Read<D>,
  known: string | null,
  held: D | null = null,
): Shown<D> => {
  if (read._tag === 'Failure' && read.error._tag === 'Redirected')
    return { _tag: 'Pending' };
  const theirs = (value: D | null | undefined) =>
    value !== null &&
    value !== undefined &&
    (known === null || isFresh(read) || accountsKey(value.accounts) === known);
  const value = readyOf(read);
  if (read._tag === 'Success' && theirs(value))
    return {
      _tag: 'Success',
      value: read.value,
      refreshing: read.fetching,
      trouble: null,
    };
  if (read._tag === 'Failure' && theirs(value))
    return {
      _tag: 'Success',
      value: value as D,
      refreshing: read.fetching,
      trouble: troubleOf(read),
    };
  if (read._tag === 'Failure')
    return { _tag: 'Failure', retrying: read.fetching, ...troubleOf(read) };
  return theirs(held)
    ? { _tag: 'Success', value: held as D, refreshing: true, trouble: null }
    : { _tag: 'Pending' };
};
