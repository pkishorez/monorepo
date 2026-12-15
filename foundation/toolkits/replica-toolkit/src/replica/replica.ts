import type { Schema } from 'effect';
import type {
  ReplicaSyncError,
  Requiring,
  StoredTable,
} from '../contract/index.js';
import { root } from './group.js';
import { kabuki } from './kabuki.js';
import {
  ReplicaResult,
  makeQuery,
  observe,
  resultSchema,
  settled,
} from './read/index.js';
import { makeCollection, makeSingle, reads, writes } from './tables/index.js';
import { makeMutation, makeTransactions } from './write/index.js';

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

export const makeReplica = (needs: ReplicaNeeds) => ({
  root,
  collection: makeCollection(kabuki),
  single: makeSingle({
    ...kabuki,
    results,
    observe,
    settled,
    memoryTable: needs.memoryTable,
  }),
  query: makeQuery({ ...kabuki, reads }),
  mutation: makeMutation({ ...kabuki, writes }),
  transactions: makeTransactions(kabuki),
  value,
  requires,
});
