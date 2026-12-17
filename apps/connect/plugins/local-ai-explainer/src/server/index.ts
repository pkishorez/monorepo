import { mkdirSync } from 'node:fs';
import { Context, Duration, Effect, Layer, Stream } from 'effect';
import { Runtime, Stopped } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/server';
import {
  type CatalogItem,
  type Edit,
  type Entry,
  ItemUnavailable,
  type Setup,
} from '../actions.ts';
import { ExplainerPlugin } from '../plugin.ts';
import { Director } from './actor-director/index.ts';
import { migrate } from './migrations/index.ts';
import { Key } from './services/key/contract/index.ts';
import { keyAt } from './services/key/real/index.ts';
import { journal } from './services/journal/real/index.ts';
import { studioAt } from './services/studio/real/index.ts';

const ANSWER_WITHIN = Duration.seconds(30);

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

const RAW_ACTIVITY = 'Agent activity';

const sameRows = <A>(one: ReadonlyArray<A>, other: ReadonlyArray<A>) =>
  one.length === other.length && one.every((row, i) => row === other[i]);

class Explainer extends Context.Service<
  Explainer,
  {
    readonly director: LiveInstance<typeof Director>;
    readonly catalog: Stream.Stream<ReadonlyArray<CatalogItem>>;
    readonly setup: Stream.Stream<Setup>;
    readonly positions: Stream.Stream<ReadonlyArray<Entry>>;
    readonly journal: Stream.Stream<ReadonlyArray<Entry>>;
  }
>()('Director/server/Explainer') {}

const openedAt = (root: string) =>
  Layer.effect(
    Explainer,
    Effect.gen(function* () {
      yield* Plugin.status('Opening AI Explainer');
      yield* migrate(root, yield* Plugin.files);
      const services = yield* Layer.build(Layer.merge(studioAt(root), journal));
      const running = yield* Runtime.scoped(Director, {
        layer: Layer.succeedContext(services),
      });
      const settled = Stream.unwrap(
        Effect.map(running.changes, Stream.fromQueue),
      ).pipe(
        Stream.filter(({ root: director }) => director._tag !== 'Recovering'),
      );
      const entries = (kept: (entry: Entry) => boolean) =>
        settled.pipe(
          Stream.map(({ root: director }) => director.model.entries),
          Stream.changes,
          Stream.map((all) => all.filter(kept)),
          Stream.changesWith(sameRows),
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
        setup: Stream.unwrap(
          Effect.map(running.changes, Stream.fromQueue),
        ).pipe(
          Stream.map(({ root: director }) => setupOf(director.state)),
          Stream.changesWith(
            (one, other) =>
              one.phase === other.phase && one.message === other.message,
          ),
        ),
        positions: entries(({ kind }) => kind === 'position'),
        journal: entries(
          ({ kind, title }) => kind !== 'position' && title !== RAW_ACTIVITY,
        ),
      };
    }),
  );

const opened = Layer.unwrap(
  Effect.sync(() => {
    const root = process.env['PLUGIN_DATA'];
    if (!root) throw new Error('Missing Plugin data folder');
    mkdirSync(root, { recursive: true });
    return openedAt(root).pipe(Layer.provideMerge(keyAt(root)));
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
    const { director } = yield* Explainer;
    return yield* bounded(
      director.operations.note({
        entry: {
          id: kind === 'position' ? id + ':' + lesson : crypto.randomUUID(),
          course: id,
          lesson,
          run: 'viewer',
          at: Date.now(),
          kind,
          title: job.lessons[lesson].title,
          detail,
        },
      }),
    );
  });

const keyState = Effect.flatMap(Key, ({ state }) => state);

const followed = <A>(
  pick: (explainer: Explainer['Service']) => Stream.Stream<A>,
) => Stream.unwrap(Effect.map(Explainer, pick));

export default Plugin.server(ExplainerPlugin, {
  layer: opened,
  handlers: {
    positions: () => followed(({ positions }) => positions),
    journal: () => followed(({ journal }) => journal),
    playback_position: ({ id, lesson, seconds }) =>
      note(id, lesson, 'position', String(seconds)),
    lesson_feedback: ({ id, lesson, text }) =>
      note(id, lesson, 'feedback', text),
    catalog: () => followed(({ catalog }) => catalog),
    setup: () =>
      followed(({ setup }) => setup.pipe(Stream.map((row) => [row]))),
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
    watch: () => followed(({ catalog }) => catalog),
  },
});
