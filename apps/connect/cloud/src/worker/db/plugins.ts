import { Effect } from 'effect';
import {
  OfficialPlugin,
  type PluginEntry,
  PluginNotFound,
  PluginTaken,
} from '@kestack/connect-protocol/hub';
import {
  nameOfSource,
  parseSource,
  type PluginSource,
  SourceInvalid,
  sourceText,
} from '@kestack/connect-protocol/package';
import type { Entity } from '@kestack/std-toolkit/core';
import type { PluginRecord } from './plugin.js';
import { cloudTable } from './table.js';

export type Official = ReadonlyMap<string, PluginSource>;

const entryOf = (record: PluginRecord): PluginEntry => ({
  name: record.name,
  source: record.source,
  official: record.official,
  off: record.off,
});

const rowsOf = (userId: string) =>
  Effect.gen(function* () {
    const found: Array<PluginRecord> = [];
    let after: Entity<PluginRecord> | undefined;
    while (true) {
      const { items, hasMore } = yield* cloudTable.plugins.query(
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

export const listOf = (official: Official, userId: string) =>
  rowsOf(userId).pipe(
    Effect.map((rows): ReadonlyArray<PluginEntry> => {
      const kept = new Map(rows.map((row) => [row.name, row]));
      const officials = [...official].map(([name, source]): PluginEntry => ({
        name,
        source,
        official: true,
        off: kept.get(name)?.off ?? [],
      }));
      const added = rows.filter((row) => !official.has(row.name)).map(entryOf);
      return [...officials, ...added];
    }),
    Effect.orDie,
  );

const upsert = (userId: string, entry: PluginEntry) =>
  Effect.gen(function* () {
    const key = { userId, name: entry.name };
    const existing = yield* cloudTable.plugins.get(key);
    if (existing === null) {
      const written = yield* cloudTable.plugins.insert({ ...entry, userId });
      return entryOf(written.value);
    }
    if (existing.meta._d) yield* cloudTable.plugins.restore(key);
    const written = yield* cloudTable.plugins.getAndUpdate(key, () => ({
      source: entry.source,
      official: entry.official,
      off: entry.off,
    }));
    return entryOf(written.value);
  }).pipe(Effect.orDie);

export const add = (official: Official, userId: string, given: string) =>
  Effect.gen(function* () {
    const source = yield* parseSource(given);
    const name = nameOfSource(source);
    if (name === null)
      return yield* new SourceInvalid({ text: sourceText(source) });
    if (official.has(name)) return yield* new OfficialPlugin({ name });
    const list = yield* listOf(official, userId);
    if (list.some((entry) => entry.name === name))
      return yield* new PluginTaken({ name });
    return yield* upsert(userId, { name, source, official: false, off: [] });
  });

export const remove = (official: Official, userId: string, name: string) =>
  Effect.gen(function* () {
    if (official.has(name)) return yield* new OfficialPlugin({ name });
    const list = yield* listOf(official, userId);
    if (!list.some((entry) => entry.name === name))
      return yield* new PluginNotFound({ name });
    yield* Effect.orDie(cloudTable.plugins.delete({ userId, name }));
  });

export const turn = (
  official: Official,
  userId: string,
  name: string,
  computer: string,
  on: boolean,
) =>
  Effect.gen(function* () {
    const list = yield* listOf(official, userId);
    const entry = list.find((each) => each.name === name);
    if (entry === undefined) return yield* new PluginNotFound({ name });
    const off = entry.off.filter((id) => id !== computer);
    yield* upsert(userId, { ...entry, off: on ? off : [...off, computer] });
  });
