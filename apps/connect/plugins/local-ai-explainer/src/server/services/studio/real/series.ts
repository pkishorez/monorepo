import { Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { FilesService } from '@kestack/connect-plugin/server';
import type { CatalogItem } from '../../../../actions.ts';
import { explainerTable, type Stored } from '../../../../tables.ts';
import { StudioFailed } from '../contract/index.ts';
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
export const loadSeries = (files: FilesService) =>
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
        output.push({
          ...job,
          ...(direction ? { direction } : {}),
          lessons: lessons.map(({ title, transcript, path }) => ({
            title,
            transcript,
            url: path === null ? null : files.url(path),
          })),
        });
      }
      after = result.items.at(-1);
      if (!result.hasMore || !after) break;
    }
    return output;
  }).pipe(Effect.orDie);
const exists = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'reason' in error &&
  typeof error.reason === 'object' &&
  error.reason !== null &&
  '_tag' in error.reason &&
  error.reason._tag === 'ItemAlreadyExists';
export const saveSeries = (item: CatalogItem, write: 'insert' | 'update') => {
  const updated = Effect.asVoid(
    series.getAndUpdate({ list, id: item.id }, fields(item)),
  );
  return (
    write === 'insert'
      ? Effect.asVoid(
          series.insert({ list, id: item.id, ...fields(item) }),
        ).pipe(Effect.catchIf(exists, () => updated))
      : updated
  ).pipe(
    Effect.mapError(
      (error) =>
        new StudioFailed({
          why: `The series could not be kept: ${error instanceof Error ? error.message : String(error)}`,
        }),
    ),
  );
};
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
