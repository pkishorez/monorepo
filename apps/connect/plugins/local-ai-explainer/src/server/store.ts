import { Effect, SubscriptionRef } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { FilesService } from '@kestack/connect-plugin/server';
import type { CatalogItem } from '../actions.ts';
import { explainerTable, type Stored } from './db/index.ts';
const { series, responses } = explainerTable.entities;
const list = 'series';
const fields = ({ id, lessons, ...item }: CatalogItem) => ({
  ...item,
  direction: item.direction ?? null,
  lessons: lessons.map(({ title, transcript, url }, i) => ({
    title,
    transcript,
    path:
      url === null
        ? null
        : (url.split('/files/')[1] ?? 'lessons/' + id + '/' + i + '.mp4'),
  })),
});
export const load = (files: FilesService) =>
  Effect.gen(function* () {
    const output: CatalogItem[] = [];
    let after: Entity<Stored> | undefined;
    while (true) {
      const result = yield* series.query(
        'primary',
        { pk: { list }, '>=': null },
        after ? { after } : {},
      );
      for (const row of result.items) {
        if (row.meta._d) continue;
        const { list: _, lessons, direction, ...job } = row.value;
        const item: CatalogItem = {
          ...job,
          ...(direction ? { direction } : {}),
          lessons: lessons.map(({ title, transcript, path }) => ({
            title,
            transcript,
            url: path === null ? null : files.url(path),
          })),
        };
        if (item.state === 'working') {
          const resumed = {
            ...item,
            state: 'queued' as const,
            progress: 'Resuming',
          };
          yield* series.getAndUpdate(
            { list, id: item.id },
            { state: resumed.state, progress: resumed.progress },
          );
          output.push(resumed);
        } else output.push(item);
      }
      after = result.items.at(-1);
      if (!result.hasMore || !after) break;
    }
    return output.sort((a, b) => b.createdAt - a.createdAt);
  }).pipe(Effect.orDie);
export const change = (
  queue: SubscriptionRef.SubscriptionRef<readonly CatalogItem[]>,
  update: (rows: readonly CatalogItem[]) => readonly CatalogItem[],
) =>
  SubscriptionRef.updateEffect(queue, (rows) =>
    Effect.gen(function* () {
      const next = update(rows);
      const previous = new Map(rows.map((row) => [row.id, row]));
      for (const item of next) {
        const before = previous.get(item.id);
        if (item === before) continue;
        const key = { list, id: item.id };
        if (!before) yield* series.insert({ ...key, ...fields(item) });
        else yield* series.getAndUpdate(key, fields(item));
      }
      return next;
    }).pipe(Effect.orDie),
  );
export const answerOf = (id: string) =>
  Effect.map(
    responses.get({ series: id, id: 'plan' }),
    (row) => row?.value.answer,
  ).pipe(Effect.orDie);
export const remember = (series: string, status: string, answer: string) =>
  responses
    .insert({
      id: status === 'completed' ? 'plan' : crypto.randomUUID(),
      series,
      status,
      answer,
      createdAt: Date.now(),
    })
    .pipe(Effect.orDie);
