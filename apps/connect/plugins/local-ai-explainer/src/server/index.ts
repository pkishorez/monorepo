import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  Cause,
  Context,
  Duration,
  Effect,
  Layer,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Runtime, Stopped } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import {
  type FilesService,
  Models,
  Plugin,
} from '@kestack/connect-plugin/server';
import {
  type CatalogItem,
  type Edit,
  type Entry,
  ItemUnavailable,
  type Setup,
} from '../actions.ts';
import { ExplainerPlugin } from '../plugin.ts';
import { Director } from './actor-director/index.ts';
import { benchmark } from './benchmark.ts';
import { clean, history, record } from './journal.ts';
import { forgetOldKey, keyState } from './key.ts';
import { migrate } from './migrations/index.ts';
import { production } from './production.ts';
import { loadSeries, saveSeries } from './store.ts';
import {
  Studio,
  StudioFailed,
  type Told,
} from './services/studio/contract/index.ts';

const ANSWER_WITHIN = Duration.seconds(30);

const WHY_MAX = 400;

type Journal = SubscriptionRef.SubscriptionRef<readonly Entry[]>;

const studioOver = (root: string, files: FilesService, journal: Journal) =>
  Effect.gen(function* () {
    const models = yield* Models;
    const tools = production(root, models.list);
    const context = yield* Effect.context<
      | Effect.Services<ReturnType<typeof loadSeries>>
      | Effect.Services<typeof history>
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
        Effect.asVoid(
          record(journal, {
            id: crypto.randomUUID(),
            course: job.id,
            run,
            at: Date.now(),
            kind,
            title,
            detail,
            lesson,
          }),
        ).pipe(Effect.provideContext(context));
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
        const plan = yield* tools.plan(job, (title, detail) =>
          log('agent', title, detail),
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
          yield* log('stage', 'Rendered · ' + lesson.title, clean({ path }), i);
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
                  clean(error instanceof Error ? error.message : String(error)),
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
  });

const setupOf = (state: LiveInstance<typeof Director>['state']): Setup => {
  switch (state._tag) {
    case 'Recovering':
      return {
        id: 'setup',
        phase: 'checking',
        message: 'Checking video tools',
      };
    case 'Preparing':
      return {
        id: 'setup',
        phase: 'checking',
        message: 'Preparing Remotion, browser and Kokoro',
      };
    case 'Retrying':
    case 'Broken':
      return { id: 'setup', phase: 'failed', message: state.why };
    case 'Open':
      return { id: 'setup', phase: 'ready', message: 'Ready' };
  }
};

const sameRows = (
  one: ReadonlyArray<CatalogItem>,
  other: ReadonlyArray<CatalogItem>,
) => one.length === other.length && one.every((row, i) => row === other[i]);

class Explainer extends Context.Service<
  Explainer,
  {
    readonly director: LiveInstance<typeof Director>;
    readonly catalog: Stream.Stream<ReadonlyArray<CatalogItem>>;
    readonly setup: Stream.Stream<Setup>;
    readonly positions: Journal;
    readonly journal: Journal;
  }
>()('Explainer/server/Explainer') {}

const open = Layer.effect(
  Explainer,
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
    const running = yield* Runtime.scoped(Director, {
      layer: Layer.succeed(Studio, yield* studioOver(root, files, journal)),
    });
    const settled = running.changes.pipe(
      Stream.filter(({ root: director }) => director._tag !== 'Recovering'),
    );
    return {
      director: running.root,
      catalog: settled.pipe(
        Stream.map(({ root: director }) =>
          director.children.courses.map((course) => course.model.row),
        ),
        Stream.map((rows) =>
          [...rows].sort((a, b) => b.createdAt - a.createdAt),
        ),
        Stream.changesWith(sameRows),
      ),
      setup: running.changes.pipe(
        Stream.map(({ root: director }) => setupOf(director.state)),
        Stream.changesWith(
          (one, other) =>
            one.phase === other.phase && one.message === other.message,
        ),
      ),
      positions,
      journal,
    };
  }),
);

const bounded = <A, E>(
  effect: Effect.Effect<A, E | Stopped>,
): Effect.Effect<A, Exclude<E, Stopped>> =>
  effect.pipe(
    Effect.timeoutOrElse({
      duration: ANSWER_WITHIN,
      orElse: () =>
        Effect.die(new Error('AI Explainer did not answer in time')),
    }),
    Effect.catchIf(
      (error): error is Stopped => error instanceof Stopped,
      (stopped) => Effect.die(stopped),
    ),
  ) as Effect.Effect<A, Exclude<E, Stopped>>;

const recovered = Effect.flatMap(Explainer, ({ director }) =>
  bounded(director.until((now) => now._tag !== 'Recovering')),
);

const all = Effect.map(recovered, (director) =>
  director.children.courses
    .map((course) => course.model.row)
    .sort((a, b) => b.createdAt - a.createdAt),
);

const find = (id: string) =>
  Effect.map(
    recovered,
    (director) => director.child('courses', id)?.model.row ?? null,
  );

const applyEdit = (edit: Edit) =>
  Effect.flatMap(recovered, (director) => {
    const course = director.child('courses', edit.id);
    if (edit._tag === 'Create')
      return course
        ? Effect.succeed<CatalogItem | null>(course.model.row)
        : bounded(director.operations.create(edit));
    if (!course) return Effect.succeed(null);
    return bounded(
      edit._tag === 'Retry'
        ? course.operations.retry({})
        : course.operations.mark({ lesson: edit.lesson, done: edit.done }),
    );
  });

const note = (
  id: string,
  lesson: number,
  kind: 'feedback' | 'position',
  detail: string,
) =>
  Effect.gen(function* () {
    const job = yield* find(id);
    if (!job?.lessons[lesson]) return yield* new ItemUnavailable({ id });
    const explainer = yield* Explainer;
    return yield* record(
      kind === 'position' ? explainer.positions : explainer.journal,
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
        Effect.map(Explainer, ({ positions }) =>
          SubscriptionRef.changes(positions),
        ),
      ),
    journal: () =>
      Stream.unwrap(
        Effect.map(Explainer, ({ journal }) =>
          SubscriptionRef.changes(journal),
        ),
      ),
    playback_position: ({ id, lesson, seconds }) =>
      note(id, lesson, 'position', String(seconds)),
    lesson_feedback: ({ id, lesson, text }) =>
      note(id, lesson, 'feedback', text),
    catalog: () =>
      Stream.unwrap(Effect.map(Explainer, ({ catalog }) => catalog)),
    setup: () =>
      Stream.unwrap(
        Effect.map(Explainer, ({ setup }) =>
          setup.pipe(Stream.map((row) => [row])),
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
      Effect.flatMap(
        applyEdit({ _tag: 'Create', id: crypto.randomUUID(), request }),
        (job) =>
          job ? Effect.succeed(job) : Effect.die(new Error('Not created')),
      ),
    list_explainers: () => all,
    explainer_status: ({ id }) => find(id),
    retry_explainer: ({ id }) => applyEdit({ _tag: 'Retry', id }),
    watch: () => Stream.unwrap(Effect.map(Explainer, ({ catalog }) => catalog)),
  },
});
