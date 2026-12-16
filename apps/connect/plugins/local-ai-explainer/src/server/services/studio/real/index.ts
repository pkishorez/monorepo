import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cause, Effect, Layer } from 'effect';
import { Models, Plugin } from '@kestack/connect-plugin/server';
import type { CatalogItem, Entry } from '../../../../actions.ts';
import { Key } from '../../key/contract/index.ts';
import { Studio, StudioFailed, type Told } from '../contract/index.ts';
import { benchmark } from './benchmark.ts';
import { clean } from './clean.ts';
import { production } from './production.ts';
import { isCounter, lessonLine, writingLine } from './progress.ts';
import { loadSeries, saveSeries } from './series.ts';

const WHY_MAX = 400;

export const studioAt = (root: string) =>
  Layer.effect(
    Studio,
    Effect.gen(function* () {
      yield* benchmark(root);
      const files = yield* Plugin.files;
      const models = yield* Models;
      const key = yield* Key;
      const tools = production(root, models.list, key.value);
      const context = yield* Effect.context<
        | Effect.Services<ReturnType<typeof loadSeries>>
        | Effect.Services<ReturnType<typeof Plugin.status>>
      >();
      const produce = (job: CatalogItem, told: Told) => {
        const run = crypto.randomUUID();
        const log = (
          kind: Entry['kind'],
          title: string,
          detail: string,
          lesson = -1,
        ) =>
          told.logged({
            id: crypto.randomUUID(),
            course: job.id,
            run,
            at: Date.now(),
            kind,
            title,
            detail,
            lesson,
          });
        return Effect.gen(function* () {
          yield* log(
            'stage',
            'Research started',
            clean({
              topic: job.topic,
              agent: job.agent,
              model: job.model,
              voice: job.voice,
            }),
          );
          const began = Date.now();
          const plan = yield* tools.plan(
            job,
            (title, detail) => log('agent', title, detail),
            Effect.suspend(() =>
              told.progress(writingLine(Date.now() - began)),
            ),
          );
          yield* log('artifact', 'Course storyboard', clean(plan));
          const lessons = plan.lessons.map(({ title, scenes }, i) => ({
            title,
            transcript: scenes.map((s) => s.narration).join('\n\n'),
            url: job.lessons[i]?.url ?? null,
          }));
          yield* told.planned(plan.sources, lessons);
          for (const [i, lesson] of plan.lessons.entries()) {
            if (lessons[i]?.url) continue;
            const path = 'lessons/' + job.id + '/' + i + '.mp4';
            yield* told.lesson(i, lessons.length);
            const output = files.onDisk
              ? yield* files.onDisk(path)
              : join(root, path);
            yield* log('stage', 'Narrating · ' + lesson.title, '', i);
            if (!existsSync(output))
              yield* tools.movie(
                job.voice,
                lesson,
                output,
                (title, detail) => {
                  const line = lessonLine(i, lessons.length, title);
                  return Effect.andThen(
                    line === null ? Effect.void : told.progress(line),
                    isCounter(title)
                      ? Effect.void
                      : log('stage', title, detail, i),
                  );
                },
                job.direction?.music,
              );
            if (existsSync(output + '.cover.json'))
              yield* log(
                'artifact',
                job.direction?.style || 'Illustrated story',
                readFileSync(output + '.cover.json', 'utf8'),
                i,
              );
            if (existsSync(output + '.words.json'))
              yield* log(
                'timing',
                'Timed transcript',
                readFileSync(output + '.words.json', 'utf8'),
                i,
              );
            yield* log(
              'stage',
              'Rendered · ' + lesson.title,
              clean({ path }),
              i,
            );
            if (!files.onDisk) yield* files.write(path, readFileSync(output));
            yield* told.rendered(i, files.url(path));
          }
          yield* log('stage', 'Ready to watch', '');
        }).pipe(
          Effect.catchCause((cause) => {
            if (Cause.hasInterruptsOnly(cause)) return Effect.interrupt;
            const error = Cause.squash(cause);
            return Effect.andThen(
              log(
                'stage',
                'Generation stopped',
                clean(String(error)).slice(0, 500),
              ).pipe(Effect.catchCause(() => Effect.void)),
              Effect.fail(
                new StudioFailed({
                  why: JSON.parse(
                    clean(
                      error instanceof Error ? error.message : String(error),
                    ),
                  ).slice(0, WHY_MAX),
                }),
              ),
            );
          }),
          Effect.provideContext(context),
        );
      };
      return Studio.of({
        load: loadSeries(files).pipe(Effect.provideContext(context)),
        save: (row, write) =>
          write === 'none'
            ? Effect.void
            : saveSeries(row, write).pipe(Effect.provideContext(context)),
        setup: tools.setup().pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.interrupt
              : Effect.fail(
                  new StudioFailed({
                    why: ((error) =>
                      error instanceof Error ? error.message : String(error))(
                      Cause.squash(cause),
                    ),
                  }),
                ),
          ),
        ),
        produce,
        said: (line, kind) =>
          Plugin.status(line, kind).pipe(Effect.provideContext(context)),
      });
    }),
  );
