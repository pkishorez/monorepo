import { Effect, Queue, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/next/routing';
import { Answer, Api } from './api/index.ts';
import type { Accounts, PageName } from './api/index.ts';
import { routes } from './routes.ts';
import { Reloads } from './toasts.ts';

export type Query = Readonly<Record<string, string | undefined>>;

export interface Asking {
  readonly query?: Query;
  readonly search?: string;
}

const askedOf = (props: Asking): Query | string =>
  props.search ?? props.query ?? {};

export type LoadOf<D> =
  | { readonly _tag: 'Pending' }
  | { readonly _tag: 'Failure'; readonly key: string }
  | { readonly _tag: 'Success'; readonly key: string; readonly value: D };

export interface Loading<D> {
  readonly load: LoadOf<D>;
  readonly asked: number;
  readonly anew: boolean;
  readonly epoch: number | null;
}

export type AnswerOf<D> =
  | { readonly _tag: 'Ready'; readonly data: D }
  | { readonly _tag: 'Redirect'; readonly to: string };

export type Shown<D> =
  | { readonly _tag: 'Pending' }
  | { readonly _tag: 'Failure'; readonly fetching: boolean }
  | { readonly _tag: 'Success'; readonly value: D; readonly fetching: boolean };

const Load = <D extends Schema.Top>(data: D) =>
  Schema.TaggedUnion({
    Pending: {},
    Failure: { key: Schema.String },
    Success: { key: Schema.String, value: data },
  });

export const loadFields = <D extends Schema.Top>(data: D) => ({
  load: Load(data),
  asked: Schema.Number,
  anew: Schema.Boolean,
  epoch: Schema.NullOr(Schema.Number),
});

export const loadMessages = <D extends Schema.Top>(data: D) => ({
  Read: { key: Schema.String, answer: Answer(data) },
  ReadFailed: { key: Schema.String },
  Reloaded: { anew: Schema.Boolean },
  Retried: {},
  Asked: { epoch: Schema.Number },
});

export const unloaded = {
  load: { _tag: 'Pending' },
  asked: 0,
  anew: false,
  epoch: null,
} as const;

export const keyOf = (asked: number, props: Asking) =>
  `${asked}:${JSON.stringify(askedOf(props))}`;

export const readyOf = <D>(model: Loading<D>): D | undefined =>
  model.load._tag === 'Success' ? model.load.value : undefined;

export const shownOf = <D>(model: Loading<D>, props: Asking): Shown<D> => {
  const { load } = model;
  if (load._tag === 'Pending') return load;
  const fetching = load.key !== keyOf(model.asked, props);
  return load._tag === 'Success'
    ? { _tag: 'Success', value: load.value, fetching }
    : { _tag: 'Failure', fetching };
};

const leave = Command.make('leave', {
  args: Schema.Struct({ to: Schema.String }),
  run: ({ to }) =>
    Effect.gen(function* () {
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

const landed = Command.make('landed', {
  args: Schema.Struct({ epoch: Schema.Number }),
  run: ({ epoch }) =>
    Effect.gen(function* () {
      yield* (yield* Reloads).landed(epoch);
    }),
});

export const reloaded = <M extends Loading<unknown>>(
  model: M,
  anew: boolean,
): M => ({ ...model, asked: model.asked + 1, anew: model.anew || anew });

export const askedBy = <M extends Loading<unknown>>(
  model: M,
  epoch: number,
): M =>
  model.epoch === null || model.epoch === epoch
    ? { ...model, epoch }
    : reloaded({ ...model, epoch }, true);

export const readFailed = <M extends Loading<unknown>>(
  model: M,
  key: string,
  props: Asking,
): M =>
  key !== keyOf(model.asked, props)
    ? model
    : {
        ...model,
        load:
          model.load._tag === 'Success'
            ? { ...model.load, key }
            : { _tag: 'Failure', key },
      };

const landedIf = (model: Loading<unknown>) =>
  model.anew && model.epoch !== null ? [landed({ epoch: model.epoch })] : [];

export const read = <D, M extends Loading<D>>(
  model: M,
  fresh: M,
  key: string,
  props: Asking,
  answer: AnswerOf<D>,
) => {
  if (key !== keyOf(model.asked, props)) return undefined;
  const { anew, asked, epoch } = model;
  if (answer._tag === 'Redirect')
    return {
      anew: false,
      model,
      command: [leave({ to: answer.to }), ...landedIf(model)],
    };
  const next: M = {
    ...(anew ? fresh : model),
    asked,
    epoch,
    anew: false,
    load: { _tag: 'Success', key, value: answer.data },
  };
  return { anew, model: next, command: landedIf(model) };
};

interface PageHeld<D> {
  readonly model: Loading<D>;
  readonly props: Asking;
}

interface PageSelf<D, Message> {
  readonly get: Effect.Effect<PageHeld<D>>;
  readonly changes: Stream.Stream<PageHeld<D>>;
  readonly send: (message: Message) => Effect.Effect<unknown>;
}

type ReadMessage<D> =
  | {
      readonly _tag: 'Read';
      readonly key: string;
      readonly answer: AnswerOf<D>;
    }
  | { readonly _tag: 'ReadFailed'; readonly key: string };

const sameAccounts = (
  shown: Accounts,
  now: {
    readonly active: string | null;
    readonly accounts: ReadonlyArray<{ readonly id: string }>;
  },
) =>
  shown.active === now.active &&
  shown.list.length === now.accounts.length &&
  shown.list.every((account) =>
    now.accounts.some(({ id }) => id === account.id),
  );

export const pageWorkers = <S extends Schema.Top>(name: PageName, data: S) => {
  const answer = Answer(data);
  return {
    read: {
      each: ({
        model,
        props,
      }: {
        readonly model: Loading<S['Type']>;
        readonly props: Asking;
      }) => [keyOf(model.asked, props)],
      run: (self: PageSelf<S['Type'], ReadMessage<S['Type']>>, key: string) =>
        Effect.gen(function* () {
          const { props } = yield* self.get;
          const raw = yield* (yield* Api).page(name, askedOf(props));
          const decoded = yield* Schema.decodeUnknownEffect(answer)(raw);
          yield* self.send({
            _tag: 'Read',
            key,
            answer: decoded as AnswerOf<S['Type']>,
          });
        }).pipe(
          Effect.catch(() => self.send({ _tag: 'ReadFailed', key })),
          Effect.asVoid,
        ),
    },
    accounts: {
      run: (
        self: PageSelf<
          { readonly accounts: Accounts },
          { readonly _tag: 'Reloaded'; readonly anew: boolean }
        >,
      ) =>
        Effect.gen(function* () {
          const api = yield* Api;
          const shown = yield* Queue.sliding<void>(1);
          yield* Effect.acquireRelease(
            Effect.sync(() =>
              api.onShown(() => void Queue.offerUnsafe(shown, undefined)),
            ),
            (stop) => Effect.sync(stop),
          );
          const drawn = self.changes.pipe(
            Stream.map(({ model }) => readyOf(model)?.accounts),
            Stream.filter((accounts) => accounts !== undefined),
          );
          const check = Effect.gen(function* () {
            const shownNow = yield* Stream.runHead(drawn);
            if (shownNow._tag === 'None') return;
            const now = yield* api.accounts;
            if (!sameAccounts(shownNow.value, now))
              yield* self.send({ _tag: 'Reloaded', anew: true });
          }).pipe(Effect.ignore);
          return yield* Effect.forever(
            Effect.andThen(Queue.take(shown), check),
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
  };
};

type DataOf<M> = M extends Loading<infer D> ? D : never;

export const loadRules = <M extends Loading<any>, S = never>(
  fresh: M,
  freshState?: S,
) => ({
  Read: (
    {
      key,
      answer,
    }: { readonly key: string; readonly answer: AnswerOf<DataOf<M>> },
    { model, props }: { readonly model: M; readonly props: Asking },
  ) => {
    const landed = read<DataOf<M>, M>(model, fresh, key, props, answer);
    if (!landed) return {};
    const { anew, ...next } = landed;
    return anew && freshState !== undefined
      ? { ...next, state: freshState }
      : next;
  },
  ReadFailed: (
    { key }: { readonly key: string },
    { model, props }: { readonly model: M; readonly props: Asking },
  ) => ({
    model: readFailed(model, key, props),
    command: key === keyOf(model.asked, props) ? landedIf(model) : [],
  }),
  Reloaded: (
    { anew }: { readonly anew: boolean },
    { model }: { readonly model: M },
  ) => ({ model: reloaded(model, anew) }),
  Retried: (_: unknown, { model }: { readonly model: M }) => ({
    model: reloaded(model, false),
  }),
  Asked: (
    { epoch }: { readonly epoch: number },
    { model }: { readonly model: M },
  ) => ({ model: askedBy(model, epoch) }),
});
