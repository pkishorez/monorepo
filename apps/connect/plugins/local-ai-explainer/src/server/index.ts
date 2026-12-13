import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Entry } from '../actions.ts';
import { Director } from './actor-studio/index.ts';
import { Studio } from './services/studio/contract/index.ts';
import { benchmark } from './benchmark.ts';
import { record, history, clean } from './journal.ts';
import { queued, patchFor, ItemUnavailable, type Edit } from '../actions.ts';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  Cause,
  Context,
  Effect,
  Layer,
  Exit,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Models, Plugin } from '@kestack/connect-plugin/server';
import type { Series, CatalogItem, Setup } from '../actions.ts';
import { ExplainerPlugin } from '../plugin.ts';
import { migrate } from './migrations/index.ts';
import { load, change } from './store.ts';
import { forgetOldKey, keyState } from './key.ts';
import { production } from './production.ts';

class Queue extends Context.Service<
  Queue,
  {
    director: LiveInstance<typeof Director>;
    positions: SubscriptionRef.SubscriptionRef<readonly Entry[]>;
    journal: SubscriptionRef.SubscriptionRef<readonly Entry[]>;
    queue: SubscriptionRef.SubscriptionRef<readonly CatalogItem[]>;
    setup: SubscriptionRef.SubscriptionRef<Setup>;
  }
>()('Explainer/server/Queue') {}
const queueOf = Effect.map(Queue, (service) => service.queue);
const open = Layer.effect(
  Queue,
  Effect.gen(function* () {
    const root = process.env['PLUGIN_DATA'];
    if (!root) throw new Error('Missing Plugin data folder');
    mkdirSync(root, { recursive: true });
    yield* forgetOldKey(root);
    const files = yield* Plugin.files;
    yield* Plugin.status('Opening AI Explainer');
    yield* migrate(root, files);
    yield* benchmark(root);
    const saved = yield* SubscriptionRef.get(yield* history);
    const positions = yield* SubscriptionRef.make<readonly Entry[]>(
      saved.filter((x) => x.kind === 'position'),
    );
    const journal = yield* SubscriptionRef.make<readonly Entry[]>(
      saved.filter((x) => x.kind !== 'position'),
    );
    const queue = yield* SubscriptionRef.make<readonly CatalogItem[]>(
      yield* load(files),
    );
    const setup = yield* SubscriptionRef.make<Setup>({
      id: 'setup',
      phase: 'checking',
      message: 'Checking video tools',
    });
    const report = (phase: Setup['phase'], message: string) =>
      Effect.gen(function* () {
        yield* SubscriptionRef.set(setup, { id: 'setup', phase, message });
        yield* Plugin.status(
          message,
          phase === 'failed' ? 'warning' : 'success',
        );
      });
    const models = yield* Models;
    const studio = production(root, models.list);
    const work = (id: string) =>
      Effect.gen(function* () {
        const job = (yield* SubscriptionRef.get(queue)).find(
          (row) => row.id === id,
        );
        if (!job) return;
        const run = crypto.randomUUID();
        const db = yield* Effect.context<Effect.Services<typeof history>>();
        const log = (
          kind: Entry['kind'],
          title: string,
          detail: string,
          lesson = -1,
        ) =>
          record(journal, {
            id: crypto.randomUUID(),
            course: id,
            run,
            at: Date.now(),
            kind,
            title,
            detail,
            lesson,
          }).pipe(Effect.provide(db), Effect.asVoid);
        const edit = (patch: Partial<Series>) =>
          change(queue, (all) =>
            all.map((row) => (row.id === job.id ? { ...row, ...patch } : row)),
          );
        yield* Effect.gen(function* () {
          yield* edit({
            state: 'working',
            progress: 'Researching and planning lessons',
          });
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
          const plan = yield* studio.plan(job, (title, detail) =>
            log('agent', title, detail),
          );
          yield* log('artifact', 'Course storyboard', clean(plan));

          const lessons = plan.lessons.map(({ title, scenes }, i) => ({
            title,
            transcript: scenes.map((s) => s.narration).join('\n\n'),
            url: job.lessons[i]?.url ?? null,
          }));
          yield* edit({ sources: plan.sources, lessons: [...lessons] });
          for (const [i, lesson] of plan.lessons.entries()) {
            if (lessons[i]?.url) continue;
            const path = 'lessons/' + job.id + '/' + i + '.mp4';
            yield* edit({
              progress:
                'Narrating and rendering lesson ' +
                (i + 1) +
                ' of ' +
                lessons.length,
            });
            const output = files.onDisk
              ? yield* files.onDisk(path)
              : join(root, path);
            yield* log('stage', 'Narrating · ' + lesson.title, '', i);
            if (!existsSync(output))
              yield* studio.movie(
                job.voice,
                lesson,
                output,
                (title, detail) => log('stage', title, detail, i),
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
            lessons[i] = { ...lessons[i]!, url: files.url(path) };
            yield* edit({ lessons: [...lessons] });
          }
          yield* log('stage', 'Ready to watch', '');
          yield* edit({ state: 'ready', progress: 'Ready to watch' });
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
              edit({
                state: 'failed',
                progress: JSON.parse(
                  clean(error instanceof Error ? error.message : String(error)),
                ).slice(0, 400),
              }),
            );
          }),
        );
      });
    const start = Effect.gen(function* () {
      while (true) {
        yield* report('checking', 'Preparing Remotion, browser and Kokoro');
        const result = yield* Effect.exit(studio.setup());
        if (Exit.isSuccess(result)) break;
        if (Cause.hasInterruptsOnly(result.cause))
          return yield* Effect.interrupt;
        const error = Cause.squash(result.cause);
        yield* report(
          'failed',
          'Setup needs attention. ' +
            (error instanceof Error ? error.message : String(error)).slice(
              0,
              160,
            ) +
            ' · Retrying in one minute',
        );
        yield* Effect.sleep('1 minute');
      }
      yield* report('ready', 'Ready');
    });
    const context = yield* Effect.context<
      Effect.Services<typeof start> | Effect.Services<ReturnType<typeof work>>
    >();
    const running = yield* Runtime.scoped(Director, {
      layer: Layer.succeed(Studio, {
        setup: Effect.provide(start, context),
        next: SubscriptionRef.changes(queue).pipe(
          Stream.map((rows) => rows.findLast((row) => row.state === 'queued')),
          Stream.filter((row) => row !== undefined),
          Stream.runHead,
          Effect.map((item) => {
            if (item._tag === 'None') throw Error('Queue closed');
            return item.value.id;
          }),
        ),
        work: (id) => Effect.provide(work(id), context),
        edit: (edit) => Effect.provide(writeEdit(queue, edit), context),
      }),
    });
    return { queue, setup, positions, journal, director: running.root };
  }),
);
const all = Effect.flatMap(queueOf, SubscriptionRef.get);
const find = (id: string) =>
  Effect.map(all, (jobs) => jobs.find((job) => job.id === id) ?? null);
const writeEdit = (
  queue: SubscriptionRef.SubscriptionRef<readonly CatalogItem[]>,
  edit: Edit,
) =>
  Effect.gen(function* () {
    yield* change(queue, (rows) => {
      if (edit._tag === 'Create')
        return rows.some((row) => row.id === edit.id)
          ? rows
          : [queued(edit.id, edit.request), ...rows];
      return rows.map((row) => {
        if (row.id !== edit.id) return row;
        const patch = patchFor(row, edit);
        return patch ? { ...row, ...patch } : row;
      });
    });
    const job =
      (yield* SubscriptionRef.get(queue)).find((row) => row.id === edit.id) ??
      null;
    return edit._tag === 'Mark' && !job?.lessons[edit.lesson]?.url ? null : job;
  });
const applyEdit = (edit: Edit) =>
  Effect.flatMap(Queue, ({ director }) =>
    director.operations.edit({ edit }).pipe(Effect.orDie),
  );
const note = (
  id: string,
  lesson: number,
  kind: 'feedback' | 'position',
  detail: string,
) =>
  Effect.gen(function* () {
    const job = yield* find(id);
    if (!job?.lessons[lesson]) return yield* new ItemUnavailable({ id });
    return yield* record(
      (yield* Queue)[kind === 'position' ? 'positions' : 'journal'],
      {
        id: kind === 'position' ? id + ':' + lesson : crypto.randomUUID(),
        course: id,
        lesson,
        run: 'viewer',
        at: Date.now(),
        kind,
        title: job.lessons[lesson].title,
        detail,
      },
    );
  });
export default Plugin.server(ExplainerPlugin, {
  layer: open,
  handlers: {
    positions: () =>
      Stream.unwrap(
        Effect.map(Queue, ({ positions }) =>
          SubscriptionRef.changes(positions),
        ),
      ),
    journal: () =>
      Stream.unwrap(
        Effect.map(Queue, ({ journal }) => SubscriptionRef.changes(journal)),
      ),
    playback_position: ({ id, lesson, seconds }) =>
      note(id, lesson, 'position', String(seconds)),
    lesson_feedback: ({ id, lesson, text }) =>
      note(id, lesson, 'feedback', text),
    catalog: () => Stream.unwrap(Effect.map(queueOf, SubscriptionRef.changes)),
    setup: () =>
      Stream.unwrap(
        Effect.map(Queue, ({ setup }) =>
          SubscriptionRef.changes(setup).pipe(Stream.map((row) => [row])),
        ),
      ),
    edit_catalog: ({ edit }) =>
      Effect.flatMap(applyEdit(edit), (row) =>
        row
          ? Effect.succeed(row)
          : Effect.fail(new ItemUnavailable({ id: edit.id })),
      ),
    mark_watched: (input) =>
      Effect.map(applyEdit({ _tag: 'Mark', ...input }), Boolean),
    openrouter_status: () => keyState,
    set_openrouter_key: () => keyState,
    create_explainer: (request) =>
      Effect.map(
        applyEdit({ _tag: 'Create', id: crypto.randomUUID(), request }),
        (job) => job!,
      ),
    list_explainers: () => all,
    explainer_status: ({ id }) => find(id),
    retry_explainer: ({ id }) => applyEdit({ _tag: 'Retry', id }),
    watch: () => Stream.unwrap(Effect.map(queueOf, SubscriptionRef.changes)),
  },
});
