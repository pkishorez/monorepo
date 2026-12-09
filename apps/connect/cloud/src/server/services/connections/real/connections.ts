import { Clock, Effect, Layer, Result } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import type { Entity } from '@kestack/std-toolkit/core';
import {
  ConnectionRemoved,
  ConnectionTaken,
  type Report,
} from '@kestack/connect/heartbeat';
import { ConnectionNotFound } from '../../../rpc/app/contract/index.js';
import {
  Connections,
  type InstancesChange,
  type KeptConnection,
} from '../contract/index.js';
import {
  cloudTable,
  type CloudTable,
  type ConnectionRecord,
} from '../../../db/index.js';

const callerOf = (principal: Principal) => ({
  userId: principal.user.id,
  signInId: principal.kind === 'session' ? principal.session.id : null,
});

const kept = (record: ConnectionRecord): KeptConnection => ({
  id: record.id,
  name: record.name,
  displayName: record.displayName,
  version: record.version,
  url: record.url,
  key: record.key,
  lastSeen: record.lastSeen,
  instances: record.instances,
  deletedDefaults: record.deletedDefaults,
  statuses: record.statuses,
  trusted: record.trusted,
  locals: record.locals,
});

const everyOwnedBy = (userId: string) =>
  Effect.gen(function* () {
    const found: Array<Entity<ConnectionRecord>> = [];
    let after: Entity<ConnectionRecord> | undefined;
    while (true) {
      const { items, hasMore } = yield* cloudTable.connections.query(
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

const report = (principal: Principal, input: Report) =>
  Effect.gen(function* () {
    const { userId, signInId } = callerOf(principal);
    const existing = yield* cloudTable.connections.get({ id: input.id });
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
      statuses: input.statuses,
      locals: input.locals,
    };
    const written =
      existing === null
        ? yield* cloudTable.connections.insert({
            id: input.id,
            ...reported,
            userId,
            signInId,
            removedAt: null,
            displayName: null,
            instances: [],
            deletedDefaults: [],
            trusted: [],
          })
        : yield* cloudTable.connections.getAndUpdate(
            { id: input.id },
            (current) => ({
              ...reported,
              signInId: signInId ?? current.signInId,
            }),
          );
    return kept(written.value);
  }).pipe(
    Effect.retry({ times: 2, while: lostARace }),
    Effect.catchTag('DatabaseError', Effect.die),
  );

const ownedLive = (principal: Principal, id: string) =>
  Effect.map(cloudTable.connections.get({ id }), (existing) =>
    existing === null ||
    existing.value.userId !== callerOf(principal).userId ||
    existing.value.removedAt !== null
      ? null
      : existing.value,
  );

const find = (principal: Principal, id: string) =>
  Effect.flatMap(Effect.orDie(ownedLive(principal, id)), (found) =>
    found === null
      ? Effect.fail(new ConnectionNotFound({ id }))
      : Effect.succeed(kept(found)),
  );

const list = (principal: Principal) =>
  everyOwnedBy(callerOf(principal).userId).pipe(
    Effect.map((found) =>
      found
        .filter(({ value }) => value.removedAt === null)
        .map(({ value }) => kept(value)),
    ),
    Effect.orDie,
  );

const remove = (principal: Principal, id: string) =>
  Effect.gen(function* () {
    if ((yield* ownedLive(principal, id)) === null) return;
    const removedAt = yield* Clock.currentTimeMillis;
    yield* cloudTable.connections.getAndUpdate({ id }, (current) =>
      current.removedAt === null ? { removedAt } : {},
    );
  }).pipe(Effect.orDie);

const rename = (principal: Principal, id: string, displayName: string | null) =>
  Effect.gen(function* () {
    yield* find(principal, id);
    const named = displayName?.trim() || null;
    yield* Effect.orDie(
      cloudTable.connections.getAndUpdate({ id }, () => ({
        displayName: named,
      })),
    );
  });

const trust = (
  principal: Principal,
  id: string,
  plugin: string,
  trusted: boolean,
) =>
  Effect.gen(function* () {
    yield* find(principal, id);
    yield* Effect.orDie(
      cloudTable.connections.getAndUpdate({ id }, (current) => {
        const others = current.trusted.filter((name) => name !== plugin);
        return { trusted: trusted ? [...others, plugin].sort() : others };
      }),
    );
  });

const change = <E>(
  principal: Principal,
  id: string,
  rule: InstancesChange<E>,
) =>
  Effect.gen(function* () {
    yield* Effect.fromResult(rule(yield* find(principal, id)));
    yield* Effect.orDie(
      cloudTable.connections.getAndUpdate({ id }, (current) =>
        Result.getOrElse(rule(current), () => ({})),
      ),
    );
  });

const make = Effect.gen(function* () {
  const table = yield* Effect.context<CloudTable>();
  const over = <A, E>(effect: Effect.Effect<A, E, CloudTable>) =>
    Effect.provideContext(effect, table);
  return Connections.of({
    report: (principal, input) => over(report(principal, input)),
    list: (principal) => over(list(principal)),
    find: (principal, id) => over(find(principal, id)),
    rename: (principal, id, displayName) =>
      over(rename(principal, id, displayName)),
    remove: (principal, id) => over(remove(principal, id)),
    trust: (principal, id, plugin, trusted) =>
      over(trust(principal, id, plugin, trusted)),
    change: (principal, id, rule) => over(change(principal, id, rule)),
  });
});

export const connectionsOver = <E, R>(table: Layer.Layer<CloudTable, E, R>) =>
  Layer.effect(Connections, make).pipe(Layer.provide(table));
