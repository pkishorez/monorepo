import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import type { FilesService } from '@kestack/connect-plugin/server';
import { explainerTable } from '../../../tables.ts';
import { Series } from './legacy.ts';
import { previews } from './previews.ts';

const id = '2026-12-13-import-series';
export const importSeries = (root: string, files: FilesService) =>
  Effect.gen(function* () {
    const { series, responses, migrations } = explainerTable.entities;
    if (yield* migrations.get({ id })) return;
    const path = join(root, 'series.json');
    const jobs = existsSync(path)
      ? Schema.decodeUnknownSync(Schema.Array(Series))(
          JSON.parse(readFileSync(path, 'utf8')),
        )
      : [];
    for (const job of [...jobs, ...previews(root, files)]) {
      if (!/^[a-zA-Z0-9_-]+$/.test(job.id))
        throw new Error('Invalid stored request ID');
      const key = { list: 'series', id: job.id };
      if (!(yield* series.get(key)))
        yield* series.insert({
          ...job,
          ...key,
          direction: null,
          watched: [],
          lessons: job.lessons.map(({ title, transcript, url }) => ({
            title,
            transcript,
            path: url === null ? null : (url.split('/files/')[1] ?? url),
          })),
        });
      const file = join(root, job.id + '.json');
      const response = { series: job.id, id: 'plan' };
      if (existsSync(file) && !(yield* responses.get(response)))
        yield* responses.insert({
          ...response,
          createdAt: job.createdAt,
          status: 'completed',
          answer: readFileSync(file, 'utf8'),
        });
    }
    yield* migrations.insert({ id, completedAt: Date.now() });
  }).pipe(Effect.orDie);
