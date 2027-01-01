import { eq } from '@tanstack/db';
import { Schema } from 'effect';
import type { Layer } from 'effect';
import type {
  ReplicaStorage,
  ReplicaSyncError,
  Requiring,
  StoredTable,
} from '../contract/index.js';
import { root } from './group.js';
import { kabuki } from './kabuki.js';
import { makePreference } from './preferences/index.js';
import {
  ReplicaResult,
  makeQuery,
  observe,
  resultSchema,
  settled,
} from './read/index.js';
import {
  makeCollection,
  makeSingle,
  reads,
  waitToRetry,
  writes,
} from './tables/index.js';
import {
  QUEUED,
  keepLines,
  makeMutation,
  makeOutbox,
  makeTransactions,
} from './write/index.js';
import type { QueuedMutationDef } from './write/index.js';

type ServicesOf<D> = D extends Requiring<infer Key> ? Key : never;

type Stripped<Row> = {
  readonly [
    Field in keyof Row as Field extends `$${string}` ? never : Field
  ]: Row[Field];
};

type Codec<T> = Schema.Codec<T, any, never, never>;

export interface ReplicaNeeds {
  readonly memoryTable: () => StoredTable;
}

const value = <Row extends object>(row: Row): Stripped<Row> =>
  Object.fromEntries(
    Object.entries(row).filter(([field]) => !field.startsWith('$')),
  ) as Stripped<Row>;

const requires = <const D extends ReadonlyArray<Requiring<unknown>>>(
  ...definitions: D
): ReadonlyArray<ServicesOf<D[number]>> => {
  const seen = new Set<unknown>();
  for (const definition of definitions)
    for (const service of definition.services) seen.add(service);
  return [...seen] as ReadonlyArray<ServicesOf<D[number]>>;
};

const results = <A, E>(schema: Codec<A>, error: Codec<E> | undefined) => ({
  data: kabuki.data<A, E | ReplicaSyncError>(
    resultSchema(schema, error) as never,
  ),
  error: ReplicaResult.errorFrom(error),
});

const collection = makeCollection(kabuki);

const query = makeQuery({ ...kabuki, reads });

const Preferences = collection('preferences', {
  schema: Schema.Struct({ name: Schema.String, value: Schema.Unknown }),
  id: 'name',
});

const Preference = query('Preference', {
  requires: { preferences: Preferences },
  args: Schema.Struct({ name: Schema.String }),
  query:
    ({ name }, { preferences }) =>
    (q) =>
      q
        .from({ kept: preferences.at() })
        .where(({ kept }) => eq(kept.name, name))
        .findOne(),
});

const preference = makePreference({
  services: Preferences.services,
  layer: Preferences.layer,
  kept: (name) => Preference.effect.stream({ name }),
  keep: (kept) => Preferences.effect.upsert([kept]),
  command: kabuki.command,
});

type AnyQueued = QueuedMutationDef<any, any, any, any, any>;
type IdsOf<M> =
  M extends QueuedMutationDef<any, any, any, infer Ids, any> ? Ids : never;

const sendQueued = makeOutbox({ unsent: writes.unsent, wait: waitToRetry });

const outbox = <const M extends ReadonlyArray<AnyQueued>>(
  mutations: M,
): Layer.Layer<never, never, IdsOf<M[number]> | ReplicaStorage> =>
  sendQueued(mutations.map((mutation) => mutation[QUEUED]));

export const makeReplica = (needs: ReplicaNeeds) => ({
  root,
  collection,
  single: makeSingle({
    ...kabuki,
    results,
    observe,
    settled,
    memoryTable: needs.memoryTable,
  }),
  query,
  preference,
  mutation: makeMutation({ ...kabuki, writes }),
  outbox,
  keepLines,
  transactions: makeTransactions(kabuki),
  value,
  requires,
});
