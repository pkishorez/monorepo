import { Effect, Schema, Stream, Struct } from 'effect';
import type { Context, Duration } from 'effect';
import type { RpcClient, RpcClientError, RpcGroup } from 'effect/rpc';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type {
  CollectionDef,
  MutationDef,
  QueryDef,
  QueuedMutationDef,
  ReplicaStorage,
  SingleDef,
} from '@kestack/replica-toolkit';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';
import type { StdRow } from '@kestack/replica-toolkit/std-toolkit';
import type { Entity as Saved } from '@kestack/std-toolkit/core';
import { COMPUTER_GROUP } from '../../connect/index.ts';
import { Refused } from '../../app-contract/index.ts';
import type {
  AppContract,
  AppParts,
  Collection,
  Entity,
  Mutation,
  Single,
} from '../../app-contract/index.ts';
import { AppServers } from './app-servers.ts';
import type { Told } from './app-servers.ts';

/**
 * What a replica-toolkit definition of an App's own takes to be kept for each
 * Computer: its `group`, and the `gate` that waits for the Computer to be on.
 */
export const onComputer = {
  group: Replica.root().child(COMPUTER_GROUP),
  gate: ({ computerId }: { readonly computerId: string }) =>
    Stream.unwrap(
      Effect.map(AppServers, (servers) => servers.reachable(computerId)),
    ),
};

const OnComputer = Schema.Struct({ computerId: Schema.String });

type OnComputer = typeof OnComputer.Type;

type Calls<Parts extends AppParts> = RpcClient.RpcClient<
  RpcGroup.Rpcs<AppContract<Parts>['calls']>,
  RpcClientError.RpcClientError
>;

type Kind<Parts extends AppParts, Part> = {
  [Name in keyof Parts & string]: Parts[Name] extends Part ? Name : never;
}[keyof Parts & string];

type EntityOf<Part> =
  Part extends Collection<infer E>
    ? E
    : Part extends Mutation<any, infer E>
      ? E
      : never;

type RowOf<Part> = StdRow<(EntityOf<Part> & Entity)['Type']>;

type InputOf<Part> =
  Part extends Single<infer I, any, any>
    ? I
    : Part extends Mutation<infer I, any>
      ? I
      : never;

type OutputOf<Part> = Part extends Single<any, infer O, any> ? O : never;

type RefusalOf<Part> =
  Part extends Single<any, any, infer Live>
    ? Live extends true
      ? never
      : Refused
    : never;

type ArgsOf<Part> = {
  readonly computerId: string;
} & Schema.Struct<InputOf<Part>>['Type'];

type ArgsSchema<Part> = Schema.Codec<ArgsOf<Part>, any, never, never>;

/** The rows of one Computer, as `optimistic` changes them until its server answers. */
export interface OptimisticRows<E extends Entity> {
  readonly insert: (row: E['Type']) => void;
  readonly update: (
    id: string,
    change: (draft: {
      -readonly [Field in keyof E['Type']]: E['Type'][Field];
    }) => void,
  ) => void;
  readonly delete: (id: string) => void;
}

type RowsOf<E> = E extends Entity
  ? CollectionDef<any, StdRow<E['Type']>, OnComputer, any>
  : never;

type IdOf<Rows> = Rows extends Context.Key<infer Id, any> ? Id : never;

type ComputerRows<Name extends string, Row extends object> = CollectionDef<
  Name,
  Row,
  OnComputer,
  AppServers
>;

type AllRows<Name extends string, Row extends object> = QueryDef<
  `${Name}.all`,
  typeof OnComputer,
  Array<Row>,
  IdOf<ComputerRows<Name, Row>>,
  ComputerRows<Name, Row>
>;

interface ChangeOptions<Rows, Args, E> {
  readonly changes: Rows;
  readonly optimistic?: (
    input: Args,
    rows: OptimisticRows<E extends Entity ? E : never>,
  ) => void;
}

type Taken = Record<string, any>;

const optimisticRows = (at: {
  readonly insert: (row: any) => void;
  readonly update: (id: string, change: (draft: any) => void) => void;
  readonly delete: (id: string) => void;
}) => ({
  insert: (row: object) => at.insert({ ...row, _u: '', _d: false }),
  update: at.update,
  delete: at.delete,
});

const keep = (
  at: {
    readonly upsert: (rows: ReadonlyArray<any>) => void;
    readonly remove: (ids: ReadonlyArray<string>) => void;
  },
  entity: Entity | null,
  saved: Saved<object>,
) => {
  const row = stdRow(saved);
  if (row._d && entity !== null)
    at.remove([String((row as Taken)[entity.idField])]);
  else at.upsert([row]);
};

/**
 * An App's contract on every Computer of the User, as replica-toolkit
 * definitions that need no more to work: kept on the device, followed as they
 * change, and changed at once.
 *
 * Every read and change names its Computer with `computerId`.
 */
export const appReplica = <const Parts extends AppParts>(
  contract: AppContract<Parts>,
) => {
  const servers = Effect.flatMap(AppServers, (found) =>
    found.contract === contract
      ? Effect.succeed(found)
      : Effect.die(
          new Error(
            'appReplica was given another contract than defineAppUi: an App has one',
          ),
        ),
  );

  const ask = <A, E, R>(
    computerId: string,
    call: (server: Calls<Parts>) => Effect.Effect<A, E, R>,
  ): Effect.Effect<A, Told<E>, R | AppServers> =>
    Effect.flatMap(servers, (found) => found.ask(computerId, call));

  const follow = <A>(computerId: string, name: string, input: () => object) =>
    Stream.unwrap(
      Effect.map(servers, (found) =>
        found.follow(computerId, (server: Taken): Stream.Stream<A, Refused> =>
          server[name](input()),
        ),
      ),
    );

  const argsOf = <Part>(input: Schema.Struct.Fields) =>
    Schema.Struct({
      ...OnComputer.fields,
      ...input,
    }) as unknown as ArgsSchema<Part>;

  const collection = <const Name extends Kind<Parts, Collection>>(
    name: Name,
  ): ComputerRows<Name, RowOf<Parts[Name]>> & {
    readonly all: AllRows<Name, RowOf<Parts[Name]>>;
  } => {
    type E = EntityOf<Parts[Name]> & Entity;
    type OneRow = RowOf<Parts[Name]>;
    const { entity } = contract.parts[name] as unknown as Collection<E>;
    const definition: ComputerRows<Name, OneRow> = Replica.collection(name, {
      ...(stdEntity(entity) as {
        readonly schema: Schema.Codec<OneRow, unknown>;
        readonly id: keyof OneRow & string;
        readonly version: (row: OneRow) => string;
        readonly deleted: (row: OneRow) => boolean;
      }),
      ...onComputer,
      sync: ({ computerId }) =>
        Sync.oldToNew<OneRow, AppServers>({
          subscribe: ({ after }) => {
            let newest = after?._u ?? null;
            return follow<ReadonlyArray<Saved<E['Type']>>>(
              computerId,
              name,
              () => ({ after: newest }),
            ).pipe(
              Stream.map((saved) => {
                for (const { meta } of saved)
                  if (newest === null || meta._u > newest) newest = meta._u;
                return saved.map(stdRow) as ReadonlyArray<OneRow>;
              }),
            );
          },
        }),
    });
    const all: AllRows<Name, OneRow> = Replica.query(`${name}.all`, {
      requires: { rows: definition },
      args: OnComputer,
      query:
        ({ computerId }, { rows }) =>
        (q) =>
          q.from({ row: rows.at({ computerId }) }),
    }) as never;
    return Object.assign(definition, { all });
  };

  const single = <const Name extends Kind<Parts, Single>>(
    name: Name,
    options: {
      readonly staleTime?: Duration.Input;
      readonly persist?: boolean;
    } = {},
  ): SingleDef<
    Name,
    OutputOf<Parts[Name]>['Type'],
    RefusalOf<Parts[Name]>,
    OnComputer,
    Schema.Struct<InputOf<Parts[Name]>>['Type'],
    AppServers
  > => {
    const { input, output, live } = contract.parts[name] as unknown as Single;
    const withoutComputer = (args: Taken) => Struct.omit(args, ['computerId']);
    const asked = {
      ...options,
      ...onComputer,
      args: Schema.Struct(input) as unknown as Schema.Codec<object, any>,
      schema: output,
    };
    return Replica.single(
      name,
      live
        ? {
            ...asked,
            sync: (args) =>
              Sync.snapshot<object, AppServers>({
                subscribe: () =>
                  Stream.map(
                    follow<object>(args.computerId, name, () =>
                      withoutComputer(args),
                    ),
                    (value) => [value],
                  ),
              }),
          }
        : {
            ...asked,
            error: Refused,
            fetch: (args) =>
              ask(args.computerId, (server): Effect.Effect<object, Refused> =>
                (server as Taken)[name](withoutComputer(args)),
              ),
          },
    ) as never;
  };

  const mutation = <
    const Name extends Kind<Parts, Mutation<any, any>>,
    Rows extends RowsOf<EntityOf<Parts[Name]>> = never,
  >(
    name: Name,
    ...[options]: EntityOf<Parts[Name]> extends Entity
      ? [ChangeOptions<Rows, ArgsOf<Parts[Name]>, EntityOf<Parts[Name]>>]
      : []
  ): MutationDef<
    Name,
    ArgsSchema<Parts[Name]>,
    EntityOf<Parts[Name]> extends Entity
      ? Saved<EntityOf<Parts[Name]>['Type']>
      : void,
    Refused,
    AppServers | ReplicaStorage | IdOf<Rows>,
    Rows | typeof ReplicaStorage
  > => {
    const { input, changes: entity } = contract.parts[
      name
    ] as unknown as Mutation;
    const { changes, optimistic } = (options ?? {}) as {
      readonly changes?: RowsOf<Entity>;
      readonly optimistic?: (input: unknown, rows: unknown) => void;
    };
    return Replica.mutation(name, {
      requires: (changes === undefined ? {} : { rows: changes }) as {
        readonly rows: RowsOf<Entity>;
      },
      args: argsOf<Parts[Name]>(input),
      error: Refused,
      optimistic: (args, { rows }) => {
        if (optimistic === undefined) return;
        optimistic(
          args,
          optimisticRows(rows.at({ computerId: args.computerId })),
        );
      },
      run: ({ computerId, ...rest }) =>
        ask(computerId, (server): Effect.Effect<Saved<object>, Refused> =>
          (server as Taken)[name](rest),
        ),
      commit: (saved, { computerId }, { rows }) => {
        if (changes !== undefined) keep(rows.at({ computerId }), entity, saved);
      },
    }) as never;
  };

  const offlineMutation = <
    const Name extends {
      [One in Kind<Parts, Mutation<any, any>>]: EntityOf<
        Parts[One]
      > extends Entity
        ? One
        : never;
    }[Kind<Parts, Mutation<any, any>>],
    Rows extends RowsOf<EntityOf<Parts[Name]>>,
  >(
    name: Name,
    {
      changes,
      optimistic,
    }: Required<
      ChangeOptions<Rows, ArgsOf<Parts[Name]>, EntityOf<Parts[Name]>>
    >,
  ): QueuedMutationDef<
    Name,
    ArgsSchema<Parts[Name]>,
    Refused,
    AppServers | ReplicaStorage | IdOf<Rows>,
    Rows | typeof ReplicaStorage
  > => {
    const { input, changes: entity } = contract.parts[
      name
    ] as unknown as Mutation;
    return Replica.mutation(name, {
      requires: { rows: changes as RowsOf<Entity> },
      args: argsOf<Parts[Name]>(input),
      error: Refused,
      queue: ({ computerId }) => computerId,
      optimistic: (args, { rows }) =>
        optimistic(
          args,
          optimisticRows(rows.at({ computerId: args.computerId })) as never,
        ),
      run: ({ computerId, ...rest }) =>
        Effect.flatMap(servers, ({ askOnceThere }) =>
          askOnceThere(
            computerId,
            (server): Effect.Effect<Saved<object>, Refused> =>
              (server as Taken)[name](rest),
          ),
        ),
      commit: (saved, { computerId }, { rows }) =>
        keep(rows.at({ computerId }), entity, saved),
    }) as never;
  };

  return { ask, collection, single, mutation, offlineMutation };
};
