import { Effect } from 'effect';
import {
  isInternalEntity,
  type ScanRequest,
  type StdTableContract,
  type StoredItem,
  type StoredKey,
  type TableDefinition,
  type TransactItem,
} from '../../../std-table/index.js';

const PREFIXED = /^__v([1-9]\d*)#/;

const prefixOf = (version: number) => `__v${version}#`;

export const versionOfRow = (entity: string): number =>
  Number(PREFIXED.exec(entity)?.[1] ?? 1);

export const versionContract = (
  contract: StdTableContract,
  table: Pick<TableDefinition, 'globalSecondaryIndexes'>,
  version: number,
): StdTableContract => {
  if (version === 1) return contract;
  const prefix = prefixOf(version);
  const partitions = new Set(
    Object.values(table.globalSecondaryIndexes).map(({ pk }) => pk),
  );
  const keyIn = <K extends StoredKey>(key: K): K => ({
    ...key,
    pk: prefix + key.pk,
  });
  const rename = (item: StoredItem, change: (text: string) => string) => ({
    ...item,
    pk: change(item.pk),
    meta: { ...item.meta, _e: change(item.meta._e) },
    keys: Object.fromEntries(
      Object.entries(item.keys).map(([name, value]) => [
        name,
        partitions.has(name) ? change(value) : value,
      ]),
    ),
  });
  const itemIn = (item: StoredItem) => rename(item, (text) => prefix + text);
  const itemOut = (item: StoredItem) =>
    rename(item, (text) => text.slice(prefix.length));
  const isOwn = (item: StoredItem) => item.meta._e.startsWith(prefix);
  const writeIn = (write: TransactItem): TransactItem =>
    write.kind === 'put'
      ? { ...write, item: itemIn(write.item) }
      : { ...write, key: keyIn(write.key) };

  const scanItems = (
    request: ScanRequest,
  ): ReturnType<StdTableContract['scanItems']> =>
    Effect.flatMap(contract.scanItems(request), ({ items, hasMore }) => {
      const own = items.filter(isOwn);
      const last = items.at(-1);
      return own.length === 0 && hasMore && last !== undefined
        ? scanItems({ ...request, startAfter: { pk: last.pk, sk: last.sk } })
        : Effect.succeed({ items: own.map(itemOut), hasMore });
    });

  return {
    getItem: (key, options) =>
      Effect.map(contract.getItem(keyIn(key), options), (item) =>
        item === null ? null : itemOut(item),
      ),
    queryItems: ({ startAfter, ...request }) =>
      Effect.map(
        contract.queryItems({
          ...request,
          pk: prefix + request.pk,
          ...(startAfter === undefined
            ? {}
            : { startAfter: keyIn(startAfter) }),
        }),
        ({ items, hasMore }) => ({ items: items.map(itemOut), hasMore }),
      ),
    scanItems: ({ startAfter, ...request }) =>
      scanItems({
        ...request,
        ...(startAfter === undefined ? {} : { startAfter: keyIn(startAfter) }),
      }),
    writeItem: (put) => contract.writeItem({ ...put, item: itemIn(put.item) }),
    transactWriteItems: (items) =>
      contract.transactWriteItems(items.map(writeIn)),
    hardDeleteItem: (key) => contract.hardDeleteItem(keyIn(key)),
    hardDeleteEntityItems: (entity) =>
      contract.hardDeleteEntityItems(prefix + entity),
    hardDeleteAllItems: () =>
      deleteEntities(
        contract,
        (entity) =>
          entity.startsWith(prefix) &&
          !isInternalEntity(entity.slice(prefix.length)),
      ),
  };
};

const PAGE = 100;

export const deleteEntities = (
  contract: StdTableContract,
  which: (entity: string) => boolean,
): ReturnType<StdTableContract['hardDeleteAllItems']> =>
  Effect.gen(function* () {
    let deleted = 0;
    let startAfter: StoredKey | undefined;
    for (;;) {
      const { items, hasMore } = yield* contract.scanItems({
        limit: PAGE,
        consistent: true,
        ...(startAfter === undefined ? {} : { startAfter }),
      });
      const rows = items.filter(({ meta }) => which(meta._e));
      if (rows.length > 0)
        yield* contract.transactWriteItems(
          rows.map(({ pk, sk }) => ({ kind: 'delete', key: { pk, sk } })),
        );
      deleted += rows.length;
      const last = items.at(-1);
      if (!hasMore || last === undefined) return deleted;
      startAfter = { pk: last.pk, sk: last.sk };
    }
  });
