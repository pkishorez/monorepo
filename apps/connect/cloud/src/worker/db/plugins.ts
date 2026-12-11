import { Effect } from 'effect';
import {
  type PluginEntry,
  PluginNotFound,
  PluginTaken,
} from '@kestack/connect-protocol/hub';
import { isOfficial } from '@kestack/connect-protocol/forward';
import {
  nameOfSource,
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

export const add = (userId: string, given: string) =>
  Effect.gen(function* () {
    const source = yield* parseSource(given);
    const name = nameOfSource(source);
    if (name === null)
      return yield* new SourceInvalid({ text: sourceText(source) });
    const list = yield* listOf(userId);
    if (list.some((entry) => entry.name === name))
      return yield* new PluginTaken({ name });
    return yield* upsert(userId, {
      name,
      source,
      official: isOfficial(source),
      off: [],
    });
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
    yield* upsert(userId, { ...entry, off: on ? off : [...off, computer] });
  });
