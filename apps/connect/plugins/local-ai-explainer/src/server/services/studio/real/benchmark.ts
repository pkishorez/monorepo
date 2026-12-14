import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { Entry } from '../../../../actions.ts';
import { explainerTable } from '../../../../tables.ts';
const manifest = Schema.Struct({
  at: Schema.Finite,
  revision: Schema.optional(
    Schema.String.check(Schema.isPattern(/^[a-f0-9]{12}$/)),
  ),
  lessons: Schema.Array(
    Schema.Struct({ title: Schema.String, transcript: Schema.String }),
  ),
  entries: Schema.Array(Entry),
});
const importCourse = (root: string, id: string, topic: string) =>
  Effect.gen(function* () {
    const edition = join(root, id + '-cut2.json');
    const revised = existsSync(edition);
    if (!revised && id !== 'art-of-explanation') return;
    const file = revised ? edition : join(root, 'benchmark.json');
    if (!existsSync(file)) return;
    const { series, journal } = explainerTable.entities;
    const key = { id, list: 'series' };
    const existing = yield* series.get(key);
    if (existing && (!revised || existing.meta._d)) return;
    const { at, lessons, entries, revision } = Schema.decodeUnknownSync(
      manifest,
    )(JSON.parse(readFileSync(file, 'utf8')));
    const folder = revision ? 'cut2-' + revision : 'cut2';
    const prefix = 'lessons/' + id + '/' + (revised ? folder + '/' : '');
    if (existing?.value.lessons[0]?.path === prefix + '0.mp4') return;
    const contents = lessons.map((lesson, i) => ({
      ...lesson,
      path: prefix + i + '.mp4',
    }));
    if (
      revised &&
      (contents.length !== (id === 'retry-stories' ? 3 : 10) ||
        entries.some(
          (entry) =>
            entry.course !== id ||
            entry.lesson < 0 ||
            entry.lesson >= contents.length,
        ) ||
        contents.some((l) => !existsSync(join(root, 'files', l.path))))
    )
      return;
    for (const entry of entries)
      if (!(yield* journal.get({ list: 'journal', id: entry.id })))
        yield* journal.insert({ ...entry, list: 'journal' });
    const model = revised ? 'Second cut · 60 fps' : 'Director’s edition';
    if (existing) {
      yield* series.getAndUpdate(key, { model, lessons: contents });
      return;
    }
    yield* series.insert({
      ...key,
      direction: null,
      topic,
      model,
      voice: 'kokoro',
      agent: 'codex',
      createdAt: at,
      watched: [],
      state: 'ready',
      progress: 'Ready to watch',
      sources: [],
      lessons: contents,
    });
  }).pipe(Effect.orDie);
export const benchmark = (root: string) =>
  Effect.gen(function* () {
    yield* importCourse(root, 'art-of-explanation', 'The Art of Explanation');
    yield* importCourse(
      root,
      'retry-stories',
      'How retries work in Effect TS · Three visual stories',
    );
  });
