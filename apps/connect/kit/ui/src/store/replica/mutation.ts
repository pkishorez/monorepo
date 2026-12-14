import { Cause, Effect, Schema } from 'effect';
import type { Context } from 'effect';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import { nextUlid } from '@kestack/std-toolkit/core';
import {
  Replica,
  type ReplicaError,
  type ReplicaOf,
  type Wire,
} from '@kestack/std-toolkit/replica';
import type { Action, ArgsOf, Fields } from '@kestack/connect-plugin-contract';
import { client } from '../../client.js';
import type { Transport } from '../../shared/index.js';
import { definitionOf } from './replica.js';

type CollectionsOfReplica<R> =
  R extends ReplicaOf<any, any, infer C, any> ? C : never;

export type RowOf<R, K> = K extends keyof CollectionsOfReplica<R>
  ? CollectionsOfReplica<R>[K] extends {
      readonly schema: { readonly Type: infer T };
    }
    ? T
    : never
  : never;

type ActionInput<X> = X extends Action<any, infer I, any, any, any> ? I : never;

export type InputOf<X> =
  ArgsOf<ActionInput<X>> extends [input: infer I] ? I : undefined;

export type OutputOf<X> =
  X extends Action<any, any, infer O, any, any> ? O['Type'] : never;

export type ErrorOf<X> =
  X extends Action<any, any, any, infer E, any> ? E['Type'] : never;

export interface Answered<Row> {
  readonly put?: ReadonlyArray<Row>;
  readonly removed?: ReadonlyArray<string>;
}

type Base<R, X, K> = {
  readonly into: K;
  readonly optimistic?: (args: {
    readonly computer: string;
    readonly input: InputOf<X>;
    readonly pending: string;
  }) => void;
  readonly answer?: (args: {
    readonly output: OutputOf<X>;
    readonly input: InputOf<X>;
  }) => Answered<RowOf<R, K>>;
};

export type MutationOptions<R, X, K> = [OutputOf<X>] extends [RowOf<R, K>]
  ? Base<R, X, K>
  : Base<R, X, K> & { readonly answer: NonNullable<Base<R, X, K>['answer']> };

type IdOf<R> = R extends Context.Key<infer I, any> ? I : never;

export type PluginMutation<X, R> = (args: {
  readonly computer: string;
  readonly input: InputOf<X>;
}) => Effect.Effect<
  OutputOf<X>,
  ErrorOf<X> | RpcClientError | ReplicaError,
  Transport | IdOf<R>
>;

type Held = {
  readonly computer: string;
  readonly input: unknown;
  readonly pending: string;
  readonly askedAt: string;
  output?: unknown;
  before?: ReadonlyMap<string, unknown>;
};

type Rows = {
  readonly toArray: ReadonlyArray<Record<string, unknown>>;
};

const withoutMeta = (row: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(row).filter(
      ([field]) => field !== '_meta' && !field.startsWith('$'),
    ),
  );

export const mutation = <
  R extends ReplicaOf<string, string, any, any>,
  X extends Action<
    string,
    Fields | undefined,
    Schema.Top,
    Schema.Top,
    'rpc' | 'both'
  >,
  const K extends keyof CollectionsOfReplica<R> & string,
>(
  replica: R,
  action: X,
  options: MutationOptions<R, X, K>,
): PluginMutation<X, R> => {
  const { into, optimistic, answer } = options as Base<R, X, K>;
  const schema = (
    replica.options.collections as Record<
      string,
      {
        readonly schema: {
          readonly name: string;
          readonly latestVersion: string;
          readonly entity: Schema.Top;
        };
      }
    >
  )[into]!.schema;
  const encode = Schema.encodeEffect(
    schema.entity as unknown as Schema.Codec<unknown, Wire>,
  );
  const wireOf = (value: unknown, removed: boolean, _u: string) =>
    encode({
      value,
      meta: {
        _e: schema.name,
        _v: schema.latestVersion,
        _u,
        _d: removed,
      },
    }).pipe(Effect.orDie);
  const rowsAt = (computer: string) =>
    (replica.at(computer) as Record<string, unknown>)[into] as Rows;
  const definition = definitionOf(replica);
  const call = (computer: string, input: unknown) =>
    (
      client(definition).on(computer) as unknown as Record<
        string,
        (input: unknown) => Effect.Effect<unknown, unknown, Transport>
      >
    )[action.name]!(input);

  const changed = Replica.mutation(`${replica.name}.${action.name}`, {
    uses: [replica],
    optimistic: (held: Held) => {
      held.before = new Map(
        rowsAt(held.computer).toArray.map((row) => [String(row['id']), row]),
      );
      optimistic?.({
        computer: held.computer,
        input: held.input as InputOf<X>,
        pending: held.pending,
      });
    },
    into: (held) => [replica.at(held.computer)],
    run: (held) =>
      Effect.gen(function* () {
        const output = yield* call(held.computer, held.input);
        held.output = output;
        const { put = [], removed = [] } = answer
          ? answer({
              output: output as OutputOf<X>,
              input: held.input as InputOf<X>,
            })
          : { put: [output as RowOf<R, K>] };
        const putWires = yield* Effect.forEach(put, (row) =>
          wireOf(row, false, held.askedAt),
        );
        const removedWires = yield* Effect.forEach(
          removed.flatMap((id) => {
            const row = held.before?.get(id);
            return row === undefined ? [] : [row as Record<string, unknown>];
          }),
          (row) =>
            Effect.flatMap(nextUlid, (_u) =>
              wireOf(withoutMeta(row), true, _u),
            ),
        );
        return [...putWires, ...removedWires] as ReadonlyArray<Wire>;
      }),
  });

  return ({ computer, input }) =>
    Effect.gen(function* () {
      const askedAt = yield* nextUlid;
      const held: Held = {
        computer,
        input,
        pending: yield* nextUlid,
        askedAt,
      };
      yield* changed(held).pipe(
        Effect.catchCause((cause) =>
          'output' in held && !Cause.hasInterrupts(cause)
            ? Effect.logWarning(
                `${definition.name}.${action.name} changed ${computer}, and this device could not store its answer; the live list brings it`,
                cause,
              )
            : Effect.failCause(cause),
        ),
      );
      return held.output as OutputOf<X>;
    }) as never;
};
