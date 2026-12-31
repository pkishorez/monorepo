import type { Layer } from 'effect';
import { Effect } from 'effect';
import {
  ConditionFailure,
  OperationFailure,
  checkFailed,
  conditionFailed,
  conditionHolds,
  contractLayer,
  isInternalEntity,
  transactItemKey,
  type QueryRequest,
  type StoredKey,
  type StoredItem,
  type StdTableContract,
  type StdTableService,
} from '../shared/table-contract/index.js';

const target = ({ pk, sk }: StoredKey): string => `${pk}\0${sk}`;

const matchesSort = (sortKey: string, sort: QueryRequest['sort']): boolean => {
  if (sort === undefined) return true;
  if (sort.operator === 'between') {
    return sortKey >= sort.value[0] && sortKey <= sort.value[1];
  }
  if (sort.operator === 'beginsWith') return sortKey.startsWith(sort.value);
  if (sort.operator === '=') return sortKey === sort.value;
  if (sort.operator === '<') return sortKey < sort.value;
  if (sort.operator === '<=') return sortKey <= sort.value;
  if (sort.operator === '>') return sortKey > sort.value;
  return sortKey >= sort.value;
};

interface TopologySource {
  readonly localSecondaryIndexes: Readonly<
    Record<string, { readonly sk: string }>
  >;
  readonly globalSecondaryIndexes: Readonly<
    Record<string, { readonly pk: string; readonly sk: string }>
  >;
}

export interface DeterministicRuntime<Name extends string> {
  readonly contract: StdTableContract;
  readonly layer: Layer.Layer<StdTableService<Name>>;
  readonly items: ReadonlyMap<string, StoredItem>;
}

const indexKey = (
  item: StoredItem,
  slot: string,
  topology: TopologySource | undefined,
): StoredKey | undefined => {
  const lsi = topology?.localSecondaryIndexes[slot];
  if (lsi !== undefined) {
    const sk = item.keys[lsi.sk];
    return sk === undefined ? undefined : { pk: item.pk, sk };
  }
  const gsi = topology?.globalSecondaryIndexes[slot];
  if (gsi !== undefined) {
    const pk = item.keys[gsi.pk];
    const sk = item.keys[gsi.sk];
    return pk === undefined || sk === undefined ? undefined : { pk, sk };
  }
  return undefined;
};

export const makeDeterministicContract = <Name extends string>(
  logicalName: Name,
  topology?: TopologySource,
  pageSize = 2,
): DeterministicRuntime<Name> => {
  const items = new Map<string, StoredItem>();

  const contract: StdTableContract = {
    getItem: (key) => Effect.sync(() => items.get(target(key)) ?? null),
    writeItem: (request) =>
      Effect.try({
        try: () => {
          if (
            !conditionHolds(
              request.condition,
              items.get(target(request.item))?.meta,
            )
          )
            throw conditionFailed();
          items.set(target(request.item), request.item);
        },
        catch: (cause) =>
          cause instanceof ConditionFailure
            ? cause
            : new OperationFailure({ cause }),
      }),
    transactWriteItems: (requests) =>
      Effect.try({
        try: () => {
          const pending = new Map(items);
          for (const [index, request] of requests.entries()) {
            if (
              !conditionHolds(
                request.condition,
                pending.get(target(transactItemKey(request)))?.meta,
              )
            )
              throw checkFailed(requests.length, index, request.condition);
            if (request.kind === 'put')
              pending.set(target(request.item), request.item);
            if (request.kind === 'delete') pending.delete(target(request.key));
          }
          items.clear();
          for (const [key, item] of pending) items.set(key, item);
        },
        catch: (cause) =>
          cause instanceof ConditionFailure
            ? cause
            : new OperationFailure({ cause }),
      }),
    hardDeleteItem: (key) => Effect.sync(() => void items.delete(target(key))),
    hardDeleteEntityItems: (entity) =>
      Effect.sync(() => {
        let removed = 0;
        for (const [key, item] of items) {
          if (item.meta._e !== entity) continue;
          items.delete(key);
          removed++;
        }
        return removed;
      }),
    hardDeleteAllItems: () =>
      Effect.sync(() => {
        let removed = 0;
        for (const [key, item] of items) {
          if (isInternalEntity(item.meta._e)) continue;
          items.delete(key);
          removed++;
        }
        return removed;
      }),
    scanItems: (request) =>
      Effect.sync(() => {
        if (request.segment !== undefined && request.segment > 0)
          return { items: [], hasMore: false };
        const all = [...items.values()];
        const startIndex =
          request.startAfter === undefined
            ? 0
            : all.findIndex(
                (item) =>
                  item.pk === request.startAfter?.pk &&
                  item.sk === request.startAfter?.sk,
              ) + 1;
        const selected = all.slice(startIndex, startIndex + request.limit + 1);
        return {
          items: selected.slice(0, request.limit),
          hasMore: selected.length > request.limit,
        };
      }),
    queryItems: (request) =>
      Effect.sync(() => {
        const matching = [...items.values()]
          .map((item) => ({
            item,
            key:
              request.index === undefined
                ? item
                : indexKey(item, request.index, topology),
          }))
          .filter(
            (entry): entry is { item: StoredItem; key: StoredKey } =>
              entry.key !== undefined &&
              entry.key.pk === request.pk &&
              matchesSort(entry.key.sk, request.sort),
          )
          .sort(
            (left, right) =>
              left.key.sk.localeCompare(right.key.sk) ||
              left.item.pk.localeCompare(right.item.pk) ||
              left.item.sk.localeCompare(right.item.sk),
          );
        if (request.descending) matching.reverse();
        const startAfter = request.startAfter;
        const offset =
          startAfter === undefined
            ? 0
            : matching.findIndex(
                ({ item }) =>
                  item.pk === startAfter.pk && item.sk === startAfter.sk,
              ) + 1;
        const end = Math.min(
          offset + Math.min(pageSize, request.limit),
          matching.length,
        );
        return {
          items: matching.slice(offset, end).map(({ item }) => item),
          hasMore: end < matching.length,
        };
      }),
  };

  return {
    contract,
    layer: contractLayer(logicalName, contract),
    items,
  };
};
