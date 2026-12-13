import { Effect } from 'effect';
import type { Runner } from '@kestack/connect-protocol/heartbeat';
import {
  ConnectionNotFound,
  type PluginEntry,
  PluginNotFound,
  PluginTaken,
} from '@kestack/connect-protocol/hub';
import { isOfficial } from '@kestack/connect-protocol/forward';
import {
  isLocalName,
  nameOfSource,
  NotLocalName,
  parseSource,
  SourceInvalid,
  sourceText,
} from '@kestack/connect-protocol/package';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Run } from './computers.js';
import type { DatabaseError } from '@kestack/std-toolkit/db';
import type { PluginRecord } from './plugin.js';
import { cloudTable } from './table.js';

const entryOf = (record: PluginRecord): PluginEntry => ({
  name: record.name,
  source: record.source,
  official: isOfficial(record.source),
  off: record.off,
});

const rowsOf = (userId: string) =>
  Effect.gen(function* () {
    const found: Array<PluginRecord> = [];
    let after: Entity<PluginRecord> | undefined;
    while (true) {
      const { items, hasMore } = yield* cloudTable.entities.plugins.query(
        'primary',
        { pk: { userId }, '>=': null },
        after === undefined ? {} : { after },
      );
      found.push(
        ...items.filter(({ meta }) => !meta._d).map(({ value }) => value),
      );
      after = items.at(-1);
      if (!hasMore || after === undefined) return found;
    }
  });

export const listOf = (userId: string) =>
  rowsOf(userId).pipe(
    Effect.map((rows): ReadonlyArray<PluginEntry> => rows.map(entryOf)),
    Effect.orDie,
  );

const upsert = (userId: string, entry: PluginEntry) =>
  Effect.gen(function* () {
    const key = { userId, name: entry.name };
    const existing = yield* cloudTable.entities.plugins.get(key);
    if (existing === null) {
      const written = yield* cloudTable.entities.plugins.insert({
        ...entry,
        userId,
      });
      return entryOf(written.value);
    }
    if (existing.meta._d) yield* cloudTable.entities.plugins.restore(key);
    const written = yield* cloudTable.entities.plugins.getAndUpdate(
      key,
      () => ({
        source: entry.source,
        official: entry.official,
        off: entry.off,
      }),
    );
    return entryOf(written.value);
  }).pipe(Effect.orDie);

export interface Adding {
  readonly reserved: ReadonlyArray<string>;
  readonly off: ReadonlyArray<string>;
}

export const add = (userId: string, given: string, adding: Adding) =>
  Effect.gen(function* () {
    const source = yield* parseSource(given);
    const name = nameOfSource(source);
    if (name === null)
      return yield* new SourceInvalid({ text: sourceText(source) });
    if (source._tag === 'Folder' && !isLocalName(name))
      return yield* new NotLocalName({ name });
    if (
      source._tag !== 'Folder' &&
      (isLocalName(name) || adding.reserved.includes(name))
    )
      return yield* new PluginTaken({ name });
    const list = yield* listOf(userId);
    if (list.some((entry) => entry.name === name))
      return yield* new PluginTaken({ name });
    return yield* upsert(userId, {
      name,
      source,
      official: isOfficial(source),
      off: [...adding.off],
    });
  });

export interface Placing {
  readonly computer: string;
  readonly runner: Runner;
}

const DEFAULT_RUN = { runner: 'process', running: true } as const;

export const runsWith = (
  runs: ReadonlyArray<Run>,
  plugin: string,
  change: Partial<Omit<Run, 'plugin'>>,
) => {
  const kept = runs.find((run) => run.plugin === plugin) ?? {
    plugin,
    ...DEFAULT_RUN,
  };
  return [
    ...runs.filter((run) => run.plugin !== plugin),
    { ...kept, ...change },
  ] satisfies ReadonlyArray<Run>;
};

const offTurned = (
  off: ReadonlyArray<string>,
  computer: string,
  on: boolean,
): Array<string> => {
  const others = off.filter((id) => id !== computer);
  return on ? others : [...others, computer];
};

const isDatabaseError = (error: unknown): error is DatabaseError =>
  (error as { readonly _tag?: unknown } | null)?._tag === 'DatabaseError';

const failedOn = (error: DatabaseError, entity: string) =>
  error.reason._tag === 'TransactFailed' &&
  error.reason.operations.some(
    ({ status, op }) =>
      op.entityName === entity &&
      (status === 'missing' || status === 'refused'),
  );

const lostARace = (error: DatabaseError) =>
  error.reason._tag === 'ItemAlreadyExists' ||
  (error.reason._tag === 'TransactFailed' &&
    error.reason.operations.some(({ status }) => status === 'stale'));

const placedOn = (
  userId: string,
  plugin: string,
  { computer, runner }: Placing,
) =>
  cloudTable.entities.connections.tx.update(
    { id: computer },
    (current) => ({ plugins: runsWith(current.plugins, plugin, { runner }) }),
    {
      check: (current) =>
        current.userId === userId && current.removedAt === null,
    },
  );

const notFound = (
  error: DatabaseError,
  name: string,
  computer: string | null,
): Effect.Effect<never, ConnectionNotFound | PluginNotFound> =>
  computer !== null && failedOn(error, 'Connection')
    ? Effect.fail(new ConnectionNotFound({ id: computer }))
    : failedOn(error, 'Plugin')
      ? Effect.fail(new PluginNotFound({ name }))
      : Effect.die(error);

const committed = <A, E, R>(
  write: Effect.Effect<A, E | DatabaseError, R>,
  name: string,
  computer: string | null,
) =>
  write.pipe(
    Effect.retry({
      times: 3,
      while: (error) => isDatabaseError(error) && lostARace(error),
    }),
    Effect.catchIf(isDatabaseError, (error) => notFound(error, name, computer)),
  );

interface RowRead {
  readonly meta: { readonly _d: boolean };
}

type Apply = (current: RowRead | null, version: string) => unknown;

interface Op {
  readonly apply: (current: never, version: string) => unknown;
}

const applyOf = (op: Op) => op.apply as unknown as Apply;

const refusedIfDeleted = <O extends Op>(op: O): O => ({
  ...op,
  apply: ((current, version) =>
    applyOf(op)(current?.meta._d === true ? null : current, version)) as Apply,
});

const liveOrRevived = <O extends Op>(live: O, fresh: O): O => ({
  ...live,
  apply: ((current, version) =>
    current?.meta._d === true
      ? applyOf(fresh)(
          { ...current, meta: { ...current.meta, _d: false } },
          version,
        )
      : applyOf(live)(current, version)) as Apply,
});

export const install = (
  userId: string,
  name: string,
  others: ReadonlyArray<string>,
  placing: Placing | null,
) =>
  committed(
    Effect.gen(function* () {
      const source = { _tag: 'Official', plugin: name } as const;
      const official = isOfficial(source);
      const key = { userId, name };
      const existing = yield* cloudTable.entities.plugins.get(key);
      const plugin =
        existing === null
          ? yield* cloudTable.entities.plugins.tx.insert({
              userId,
              name,
              source,
              official,
              off: [...others],
            })
          : liveOrRevived(
              yield* cloudTable.entities.plugins.tx.update(key, (current) => ({
                source,
                official,
                off: current.off.filter((id) => id !== placing?.computer),
              })),
              yield* cloudTable.entities.plugins.tx.update(key, () => ({
                source,
                official,
                off: [...others],
              })),
            );
      if (placing === null) {
        const [written] = yield* cloudTable.transact([plugin]);
        return entryOf(written.value);
      }
      const run = yield* placedOn(userId, name, placing);
      const [written] = yield* cloudTable.transact([plugin, run]);
      return entryOf(written.value);
    }),
    name,
    placing?.computer ?? null,
  );

export const turnOn = (
  userId: string,
  name: string,
  computer: string,
  runner: Runner | null,
) =>
  committed(
    Effect.gen(function* () {
      const plugin = refusedIfDeleted(
        yield* cloudTable.entities.plugins.tx.update(
          { userId, name },
          (current) => ({ off: offTurned(current.off, computer, true) }),
        ),
      );
      if (runner === null) {
        const [written] = yield* cloudTable.transact([plugin]);
        return entryOf(written.value);
      }
      const run = yield* placedOn(userId, name, { computer, runner });
      const [written] = yield* cloudTable.transact([plugin, run]);
      return entryOf(written.value);
    }),
    name,
    computer,
  );

const isLive = <A>(found: Entity<A> | null): found is Entity<A> =>
  found !== null && !found.meta._d;

export const turnOff = (
  userId: string,
  name: string,
  computer: string,
  every: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const key = { userId, name };
    if (!isLive(yield* cloudTable.entities.plugins.get(key)))
      return yield* new PluginNotFound({ name });
    const written = yield* cloudTable.entities.plugins.getAndUpdate(
      key,
      (current) => ({ off: offTurned(current.off, computer, false) }),
    );
    const offEverywhere = (off: ReadonlyArray<string>) =>
      every.every((id) => off.includes(id));
    if (!offEverywhere(written.value.off)) return entryOf(written.value);
    yield* cloudTable.entities.plugins
      .delete(key, { check: (current) => offEverywhere(current.off) })
      .pipe(
        Effect.catchIf(
          (error) => error.reason._tag === 'CheckRefused',
          () => Effect.void,
        ),
      );
    return entryOf(written.value);
  }).pipe(Effect.catchTag('DatabaseError', Effect.die));

export const startOff = (userId: string, computer: string) =>
  Effect.gen(function* () {
    const list = yield* listOf(userId);
    yield* Effect.forEach(
      list.filter((entry) => !entry.off.includes(computer)),
      (entry) =>
        cloudTable.entities.plugins.getAndUpdate(
          { userId, name: entry.name },
          (current) =>
            current.off.includes(computer)
              ? {}
              : { off: [...current.off, computer] },
        ),
      { discard: true },
    );
  }).pipe(Effect.orDie);

export const remove = (userId: string, name: string) =>
  Effect.gen(function* () {
    const list = yield* listOf(userId);
    if (!list.some((entry) => entry.name === name))
      return yield* new PluginNotFound({ name });
    yield* Effect.orDie(cloudTable.entities.plugins.delete({ userId, name }));
  });
