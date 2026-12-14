import { IR } from '@tanstack/db';
import { Effect } from 'effect';
import type { Scope } from 'effect';
import { ReplicaPlanError } from '../../contract/index.js';
import type { ReplicaStorageError, SyncStatus } from '../../contract/index.js';

export interface Read {
  readonly alias: string;
  readonly collection: unknown;
  readonly where: ReadonlyArray<IR.BasicExpression>;
}

export interface Leased {
  readonly status: () => SyncStatus;
  readonly listen: (tell: () => void) => () => void;
}

export interface Reads {
  readonly describe: (collection: unknown) =>
    | {
        readonly name: string;
        readonly cachedOnly: boolean;
        readonly canSync: boolean;
      }
    | undefined;
  readonly lease: (
    reads: ReadonlyArray<Read>,
  ) => Effect.Effect<
    Leased,
    ReplicaPlanError | ReplicaStorageError,
    Scope.Scope
  >;
  readonly refresh: (
    reads: ReadonlyArray<Read>,
  ) => Effect.Effect<void, ReplicaPlanError | ReplicaStorageError>;
  readonly loadOlder: (
    reads: ReadonlyArray<Read>,
  ) => Effect.Effect<void, ReplicaPlanError | ReplicaStorageError>;
}

export interface Plan {
  readonly query: IR.QueryIR;
  readonly reads: ReadonlyArray<Read>;
}

const readsIn = (
  query: IR.QueryIR,
  isSource: (collection: unknown) => boolean,
): ReadonlyArray<Read> => {
  const where = (query.where ?? []).map(IR.getWhereExpression);
  const readOf = (
    ref: IR.CollectionSourceRef | IR.QueryRef,
  ): ReadonlyArray<Read> => {
    if (ref.type === 'queryRef') return readsIn(ref.query, isSource);
    if (ref.type !== 'collectionRef' || !isSource(ref.collection)) return [];
    return [{ alias: ref.alias, collection: ref.collection, where }];
  };
  const from =
    query.from.type === 'unionAll'
      ? query.from.queries.flatMap((each) => readsIn(each, isSource))
      : IR.getFromSources(query.from).flatMap(readOf);
  return [
    ...from,
    ...(query.join ?? []).flatMap(({ from: ref }) => readOf(ref)),
  ];
};

const checked =
  (describe: Reads['describe']) =>
  (read: Read): Read => {
    const facts = describe(read.collection);
    if (facts !== undefined && !facts.cachedOnly && !facts.canSync)
      throw new ReplicaPlanError({
        message: `${facts.name} (as ${read.alias}): a Single read across many keys never fetches one per row; pin its args with .at(...) or read it .cachedOnly()`,
      });
    return read;
  };

export const planOf = (
  built: unknown,
  describe: Reads['describe'],
): Effect.Effect<Plan, ReplicaPlanError> =>
  Effect.try({
    try: () => {
      const query = (
        built as { readonly _getQuery: () => IR.QueryIR }
      )._getQuery();
      const isSource = (collection: unknown) =>
        describe(collection) !== undefined;
      return {
        query,
        reads: readsIn(query, isSource).map(checked(describe)),
      };
    },
    catch: (cause) =>
      cause instanceof ReplicaPlanError
        ? cause
        : new ReplicaPlanError({
            message: cause instanceof Error ? cause.message : String(cause),
          }),
  });
