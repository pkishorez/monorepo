import { Effect } from 'effect';
import {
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

export const install = (
  userId: string,
  name: string,
  computer: string,
  others: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const source = { _tag: 'Official', plugin: name } as const;
    const entry = (yield* listOf(userId)).find((each) => each.name === name);
    return yield* upsert(userId, {
      name,
      source,
      official: isOfficial(source),
      off:
        entry === undefined
          ? [...others]
          : entry.off.filter((id) => id !== computer),
    });
  });

export const startOff = (userId: string, computer: string) =>
  Effect.gen(function* () {
    const list = yield* listOf(userId);
    yield* Effect.forEach(
      list.filter((entry) => !entry.off.includes(computer)),
      (entry) => upsert(userId, { ...entry, off: [...entry.off, computer] }),
    );
  });

export const remove = (userId: string, name: string) =>
  Effect.gen(function* () {
    const list = yield* listOf(userId);
    if (!list.some((entry) => entry.name === name))
      return yield* new PluginNotFound({ name });
    yield* Effect.orDie(cloudTable.entities.plugins.delete({ userId, name }));
  });

export const turn = (
  userId: string,
  name: string,
  computer: string,
  on: boolean,
) =>
  Effect.gen(function* () {
    const list = yield* listOf(userId);
    const entry = list.find((each) => each.name === name);
    if (entry === undefined) return yield* new PluginNotFound({ name });
    const off = entry.off.filter((id) => id !== computer);
    return yield* upsert(userId, {
      ...entry,
      off: on ? off : [...off, computer],
    });
  });
