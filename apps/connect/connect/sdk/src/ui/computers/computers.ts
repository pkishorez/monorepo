import { Context, Effect, Equal, Layer, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import { ToldComputers } from '../connect-ui.ts';

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
});

const AppComputers = Schema.Struct({
  all: Schema.Array(Computer),
  chosen: Schema.NullOr(Schema.String),
});

/** One of the User's Computers that runs this App. */
export type Computer = typeof Computer.Type;

/** This App's Computers, and the one the User chose to see, or `null` for all. */
export type AppComputers = typeof AppComputers.Type;

/** The Computers to show: the chosen one, or all. */
export const shownComputers = (
  computers: AppComputers | null,
): ReadonlyArray<Computer> => {
  if (computers === null) return [];
  const { all, chosen } = computers;
  return chosen === null
    ? all
    : all.filter(({ computerId }) => computerId === chosen);
};

const CHOICE = 'choice';

const ChosenComputer = Replica.collection('connect-sdk-chosen-computer', {
  schema: Schema.Struct({
    id: Schema.Literal(CHOICE),
    computerId: Schema.NullOr(Schema.String),
  }),
  id: 'id',
});

const Choice = Replica.query('Choice', {
  requires: { chosen: ChosenComputer },
  query:
    (_, { chosen }) =>
    (q) =>
      q.from({ chosen: chosen.at() }).findOne(),
});

/** A Query whose one arg is the Computer it reads. */
interface QueryOnComputer<A, R> {
  readonly data: { readonly schema: Schema.Codec<ReplicaResult<A>, unknown> };
  readonly effect: {
    readonly stream: (args: {
      readonly computerId: string;
    }) => Stream.Stream<ReplicaResult<A>, never, R>;
  };
}

/** What a Query reads on one Computer shown. */
export interface ReadOnComputer<A> extends Computer {
  readonly read: ReplicaResult<A>;
}

const computerIds = (computers: ReadonlyArray<Computer>) =>
  computers.map(({ computerId }) => computerId);

export class Computers extends Context.Service<
  Computers,
  {
    /** This App's Computers and the choice, now and after each change. */
    readonly changes: Stream.Stream<AppComputers>;
    /** Shows one Computer, or all for `null`, from now on. */
    readonly choose: (computerId: string | null) => Effect.Effect<void>;
  }
>()('ConnectSdk/ui/Computers') {
  /** The Shape's `data` entry: `null` until Connect answers. */
  static readonly data = {
    schema: Schema.NullOr(AppComputers),
    initial: null,
  };

  /** The build's `data` entry. */
  static readonly read = () => ({
    read: ({
      set,
    }: {
      readonly set: (value: AppComputers | null) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Computers, ({ changes }) =>
        Stream.runForEach(changes, set),
      ),
  });

  /**
   * The Shape's `data` entry of a Query whose args are `{ computerId }`, read
   * on each Computer shown: `null` until Connect answers.
   */
  static readonly eachData = <A, R>(query: QueryOnComputer<A, R>) => ({
    schema: Schema.NullOr(
      Schema.Array(
        Schema.Struct({ ...Computer.fields, read: query.data.schema }),
      ),
    ) as Schema.Codec<ReadonlyArray<ReadOnComputer<A>> | null, unknown>,
    initial: null,
  });

  /** The build's `data` entry for `eachData`. */
  static readonly readEach = <A, R>(query: QueryOnComputer<A, R>) => ({
    read: ({
      set,
    }: {
      readonly set: (
        value: ReadonlyArray<ReadOnComputer<A>> | null,
      ) => Effect.Effect<void>;
    }): Effect.Effect<void, never, Computers | R> =>
      Effect.flatMap(Computers, ({ changes }) =>
        changes.pipe(
          Stream.map((computers) => computerIds(shownComputers(computers))),
          Stream.changesWith((left, right) => Equal.equals(left, right)),
          Stream.switchMap((ids) =>
            ids.length === 0
              ? Stream.succeed([])
              : Stream.zipLatestWith(
                  changes,
                  Stream.zipLatestAll(
                    ...ids.map((computerId) =>
                      query.effect.stream({ computerId }),
                    ),
                  ),
                  ({ all }, reads) =>
                    reads.flatMap((read, at) =>
                      all
                        .filter(({ computerId }) => computerId === ids[at])
                        .map((computer) => ({ ...computer, read })),
                    ),
                ),
          ),
          Stream.runForEach(set),
        ),
      ),
  });

  /** The Command an Update asks for when the User chose. */
  static readonly choose = Command.make('Computers.choose', {
    args: { computerId: Schema.NullOr(Schema.String) },
    run: ({ computerId }) =>
      Effect.flatMap(Computers, ({ choose }) => choose(computerId)),
  });
}

export const computersLayer = Layer.effect(
  Computers,
  Effect.gen(function* () {
    const told = yield* ToldComputers;
    const kept =
      yield* Effect.context<
        typeof ChosenComputer extends Context.Service<infer Id, infer _>
          ? Id
          : never
      >();
    const choice = Choice.effect.stream({}).pipe(
      Stream.provideContext(kept),
      Stream.filter(({ _tag }) => _tag !== 'Pending'),
      Stream.map((read) =>
        read._tag === 'Pending' ? null : (read.value?.computerId ?? null),
      ),
    );
    return {
      changes: Stream.zipLatestWith(
        told,
        choice,
        (computers, chosen): AppComputers => ({
          all: computers.map(({ computerId, name, server }) => ({
            computerId,
            name,
            reachable: server !== null,
          })),
          chosen: computers.some(({ computerId }) => computerId === chosen)
            ? chosen
            : null,
        }),
      ).pipe(Stream.changesWith((left, right) => Equal.equals(left, right))),
      choose: (computerId) =>
        ChosenComputer.effect.upsert([{ id: CHOICE, computerId }]).pipe(
          Effect.provideContext(kept),
          Effect.catch((error) =>
            Effect.logWarning('The chosen Computer was not kept', error),
          ),
        ),
    };
  }),
).pipe(Layer.provide(ChosenComputer.layer));

/** One row, and the Computer it is on. */
export interface RowOnComputer<Row> {
  readonly computer: Computer;
  readonly row: Row;
}

/**
 * The rows of every Computer shown, in one list to sort as the App likes.
 *
 * `status` says what an empty list means: `loading` while a Computer that can
 * be reached has not answered, `away` when none can be and this device knows
 * nothing, else `ready`.
 */
export const rowsTogether = <Row>(
  each: ReadonlyArray<ReadOnComputer<ReadonlyArray<Row>>> | null,
): {
  readonly rows: ReadonlyArray<RowOnComputer<Row>>;
  readonly status: 'loading' | 'away' | 'ready';
} => {
  if (each === null) return { rows: [], status: 'loading' };
  const rows = each.flatMap(({ read, ...computer }) =>
    read._tag === 'Pending'
      ? []
      : (read.value ?? []).map((row) => ({ computer, row })),
  );
  const unread = each.filter(({ read }) => read._tag === 'Pending');
  if (rows.length === 0 && unread.some(({ reachable }) => reachable))
    return { rows, status: 'loading' };
  return {
    rows,
    status:
      rows.length === 0 && each.every(({ reachable }) => !reachable)
        ? 'away'
        : 'ready',
  };
};
