import { Schema, Stream } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  Replica,
  type ReplicaOf,
  type Strategy,
  wholeList,
} from '@kestack/std-toolkit/replica';
import type {
  ActionsOf,
  AnyDefinition,
  StreamAction,
} from '@kestack/connect-plugin-contract';
import { client } from '../../client.js';
import type { Transport } from '../../shared/index.js';
import { usable } from '../../shared/index.js';
import type { Account } from '../../shared/index.js';
import { sessionHere } from '../../shared/index.js';

type Identified = Schema.Struct<{ readonly id: Schema.Codec<string, string> }>;

export type ListAction = StreamAction<
  string,
  undefined,
  Schema.$Array<Schema.Top & { readonly Type: { readonly id: string } }>,
  Schema.Top
>;

type ListsOf<D> =
  ActionsOf<D> extends infer A
    ? A extends StreamAction<any, undefined, infer O, any>
      ? O extends { readonly Type: ReadonlyArray<{ readonly id: string }> }
        ? A
        : never
      : never
    : never;

export interface Listed<D> {
  readonly from: ListsOf<D>;
}

type ElementOf<X> = X extends { readonly output: Schema.$Array<infer E> }
  ? E
  : never;

type FieldsOf<X> =
  ElementOf<X> extends Schema.Struct<infer F extends Record<string, Schema.Top>>
    ? F
    : Record<string, Schema.Top>;

export type RowSchemaOf<Name extends string, X> = EntityESchema<
  Name,
  'id',
  'v1',
  FieldsOf<X>
>;

type CollectionsOf<C> = {
  readonly [N in keyof C & string]: {
    readonly schema: RowSchemaOf<
      N,
      C[N] extends Listed<any> ? C[N]['from'] : never
    >;
    readonly sync: Strategy<string, any, Transport | Account>;
  };
};

export type PluginReplica<D extends AnyDefinition, C> = ReplicaOf<
  D['name'],
  string,
  CollectionsOf<C>,
  Transport | Account
>;

const rowSchemaOf = (name: string, action: ListAction) => {
  const element = (action.output as unknown as { readonly value: unknown })
    .value as Partial<Identified>;
  const fields = element?.fields as Schema.Struct.Fields | undefined;
  if (fields === undefined || fields['id'] === undefined)
    throw new Error(
      `[@kestack/connect-plugin] "${name}" follows ${action.name}, whose output must be Schema.Array of a Struct with an id`,
    );
  const { id: _id, ...rest } = fields;
  return (
    EntityESchema.make as unknown as (
      name: string,
      id: string,
      fields: Schema.Struct.Fields,
    ) => { readonly build: () => unknown }
  )(name, 'id', rest).build();
};

const usableOf = (computer: string) =>
  sessionHere.pipe(
    Stream.map(({ computers }) =>
      computers.some((each) => each.id === computer && usable(each)),
    ),
    Stream.changes,
  );

export const replica = <
  D extends AnyDefinition,
  const C extends Readonly<Record<string, Listed<D>>>,
>(
  definition: D,
  collections: C,
): PluginReplica<D, C> => {
  const on = client(definition).on as unknown as (
    computer: string,
  ) => Record<
    string,
    () => Stream.Stream<ReadonlyArray<unknown>, unknown, Transport>
  >;
  const made = Object.fromEntries(
    Object.entries(collections).map(([name, { from }]) => {
      const action = from as unknown as ListAction;
      const schema = rowSchemaOf(name, action) as never;
      return [
        name,
        {
          schema,
          sync: wholeList<string, any, Transport>({
            schema,
            read: ({ key }) => on(key)[action.name]!() as never,
          }),
        },
      ];
    }),
  );
  const followed = Replica.make(definition.name, {
    key: Schema.String,
    gate: ({ key }: { readonly key: string }) => usableOf(key),
    gcTime: '30 seconds',
    collections: made as never,
  });
  definitions.set(followed, definition);
  return followed as unknown as PluginReplica<D, C>;
};

const definitions = new WeakMap<object, AnyDefinition>();

export const definitionOf = (replica: object): AnyDefinition => {
  const found = definitions.get(replica);
  if (found === undefined)
    throw new Error(
      '[@kestack/connect-plugin] Plugin.mutation takes a Replica made by Plugin.replica',
    );
  return found;
};

export type AnyPluginReplica = PluginReplica<AnyDefinition, any>;
