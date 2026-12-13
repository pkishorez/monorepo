import { Clock, Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import {
  type ComputerKind,
  ConnectionRemoved,
  ConnectionTaken,
  type Report,
  type ReportedPlugin,
  type Runner,
  type Statuses,
} from '@kestack/connect-protocol/heartbeat';
import type { ConnectionRecord } from './connection.js';
import { startOff } from './plugins.js';
import { cloudTable } from './table.js';

export interface Signer {
  readonly userId: string;
  readonly signInId: string | null;
}

export interface Run {
  readonly plugin: string;
  readonly runner: Runner;
  readonly running: boolean;
}

export interface Computer {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly version: string;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly kind: ComputerKind | null;
  readonly reported: Readonly<Record<string, ReportedPlugin>>;
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
  readonly runs: ReadonlyArray<Run>;
  readonly rank: number | null;
}

const statusesOf = (reported: ConnectionRecord['reported']): Statuses =>
  Object.fromEntries(
    Object.entries(reported).map(([plugin, { status }]) => [plugin, status]),
  );

const versionsOf = (reported: ConnectionRecord['reported']) =>
  Object.fromEntries(
    Object.entries(reported).flatMap(([plugin, { version }]) =>
      version === '' ? [] : [[plugin, version]],
    ),
  );

const computerOf = (record: ConnectionRecord): Computer => ({
  id: record.id,
  name: record.name,
  displayName: record.displayName,
  version: record.version,
  url: record.url,
  key: record.key,
  lastSeen: record.lastSeen,
  kind: record.kind,
  reported: record.reported,
  statuses: statusesOf(record.reported),
  versions: versionsOf(record.reported),
  runs: record.plugins,
  rank: record.rank,
});

const byRank = (
  one: { readonly rank: number | null },
  other: { readonly rank: number | null },
) =>
  one.rank === null
    ? other.rank === null
      ? 0
      : 1
    : other.rank === null
      ? -1
      : one.rank - other.rank;

const everyOwnedBy = (userId: string) =>
  Effect.gen(function* () {
    const found: Array<Entity<ConnectionRecord>> = [];
    let after: Entity<ConnectionRecord> | undefined;
    while (true) {
      const { items, hasMore } = yield* cloudTable.entities.connections.query(
        'byOwner',
        { pk: { userId }, '>=': null },
        after === undefined ? {} : { after },
      );
      found.push(...items);
      after = items.at(-1);
      if (!hasMore || after === undefined) return found;
    }
  });

const lostARace = (error: unknown) => {
  const { _tag, reason } = error as {
    _tag?: unknown;
    reason?: { _tag?: unknown };
  };
  return (
    _tag === 'DatabaseError' &&
    (reason?._tag === 'ItemAlreadyExists' || reason?._tag === 'TransactFailed')
  );
};

export const report = ({ userId, signInId }: Signer, input: Report) =>
  Effect.gen(function* () {
    const existing = yield* cloudTable.entities.connections.get({
      id: input.id,
    });
    if (existing !== null && existing.value.userId !== userId)
      return yield* new ConnectionTaken({ id: input.id });
    if (existing !== null && existing.value.removedAt !== null)
      return yield* new ConnectionRemoved({ id: input.id });
    if (signInId !== null) {
      const removed = (yield* everyOwnedBy(userId)).filter(
        ({ value }) => value.removedAt !== null,
      );
      if (removed.some(({ value }) => value.signInId === signInId))
        return yield* new ConnectionRemoved({ id: input.id });
    }
    const lastSeen = yield* Clock.currentTimeMillis;
    const reported = {
      name: input.name,
      version: input.version,
      url: input.url,
      key: input.key,
      lastSeen,
      kind: input.kind,
      reported: input.plugins,
    };
    if (existing === null) yield* startOff(userId, input.id);
    const written =
      existing === null
        ? yield* cloudTable.entities.connections.insert({
            id: input.id,
            ...reported,
            userId,
            signInId,
            removedAt: null,
            displayName: null,
            plugins: [],
            turnedOff: [],
            rank: null,
          })
        : yield* cloudTable.entities.connections.getAndUpdate(
            { id: input.id },
            (current) => ({
              ...reported,
              signInId: signInId ?? current.signInId,
            }),
          );
    return computerOf(written.value);
  }).pipe(
    Effect.retry({ times: 2, while: lostARace }),
    Effect.catchTag('DatabaseError', Effect.die),
  );

const ownedLive = (userId: string, id: string) =>
  Effect.map(cloudTable.entities.connections.get({ id }), (existing) =>
    existing === null ||
    existing.value.userId !== userId ||
    existing.value.removedAt !== null
      ? null
      : existing.value,
  );

export const find = (userId: string, id: string) =>
  ownedLive(userId, id).pipe(
    Effect.map((found) => (found === null ? null : computerOf(found))),
    Effect.orDie,
  );

export const list = (userId: string) =>
  everyOwnedBy(userId).pipe(
    Effect.map((found) =>
      found
        .filter(({ value }) => value.removedAt === null)
        .map(({ value }) => computerOf(value))
        .toSorted(byRank),
    ),
    Effect.orDie,
  );

export const reorder = (userId: string, ids: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const owned = new Set(
      (yield* everyOwnedBy(userId))
        .filter(({ value }) => value.removedAt === null)
        .map(({ value }) => value.id),
    );
    const ranked = [...new Set(ids)].filter((id) => owned.has(id));
    yield* Effect.forEach(
      ranked,
      (id, rank) =>
        cloudTable.entities.connections.getAndUpdate({ id }, () => ({ rank })),
      { discard: true },
    );
  }).pipe(Effect.orDie);

export const remove = (userId: string, id: string) =>
  Effect.gen(function* () {
    if ((yield* ownedLive(userId, id)) === null) return;
    const removedAt = yield* Clock.currentTimeMillis;
    yield* cloudTable.entities.connections.getAndUpdate({ id }, (current) =>
      current.removedAt === null ? { removedAt } : {},
    );
  }).pipe(Effect.orDie);

export const rename = (
  userId: string,
  id: string,
  displayName: string | null,
) =>
  Effect.gen(function* () {
    if ((yield* ownedLive(userId, id)) === null) return false;
    const named = displayName?.trim() || null;
    yield* cloudTable.entities.connections.getAndUpdate({ id }, () => ({
      displayName: named,
    }));
    return true;
  }).pipe(Effect.orDie);

const DEFAULT_RUN = { runner: 'process', running: true } as const;

export const setRun = (
  userId: string,
  id: string,
  plugin: string,
  change: Partial<Omit<Run, 'plugin'>>,
) =>
  Effect.gen(function* () {
    if ((yield* ownedLive(userId, id)) === null) return false;
    yield* cloudTable.entities.connections.getAndUpdate({ id }, (current) => {
      const kept = current.plugins.find((run) => run.plugin === plugin) ?? {
        plugin,
        ...DEFAULT_RUN,
      };
      return {
        plugins: [
          ...current.plugins.filter((run) => run.plugin !== plugin),
          { ...kept, ...change },
        ],
      };
    });
    return true;
  }).pipe(Effect.orDie);
