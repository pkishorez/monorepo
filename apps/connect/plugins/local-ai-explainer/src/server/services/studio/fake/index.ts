import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { CatalogItem } from '../../../../actions.ts';
import { Studio, StudioFailed } from '../contract/index.ts';

const World = Schema.Struct({
  series: Schema.Array(CatalogItem),
  setup: Schema.Literals(['works', 'fails']),
  render: Schema.Literals(['works', 'holds', 'fails', 'breaks']),
  rendered: Schema.Number,
});

type World = typeof World.Type;

const LESSONS = ['What it is', 'How it works'];

const left: CatalogItem = {
  id: 'left',
  topic: 'How HTTPS keeps a connection private',
  agent: 'claude',
  model: '',
  voice: 'kokoro',
  createdAt: 1,
  state: 'working',
  progress: 'Lesson 2 of 2 · starting',
  sources: ['https://example.com'],
  watched: [],
  lessons: LESSONS.map((title, i) => ({
    title,
    transcript: title,
    url: i === 0 ? '/files/lessons/left/0.mp4' : null,
  })),
};

const set = (change: Partial<World>) =>
  Fake.control(World, Schema.Struct({}), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...change })),
  );

const rendering = (state: SubscriptionRef.SubscriptionRef<World>) =>
  Effect.flatMap(
    Stream.runHead(
      Stream.filter(
        SubscriptionRef.changes(state),
        ({ render }) => render !== 'holds',
      ),
    ),
    (now) =>
      now._tag === 'None' || now.value.render === 'works'
        ? Effect.void
        : now.value.render === 'fails'
          ? Effect.fail(new StudioFailed({ why: 'The render failed' }))
          : Effect.die(new Error('The renderer broke')),
  );

export const studioFake = Fake.make({
  name: 'studio',
  state: World,
  initial: { series: [], setup: 'works', render: 'works', rendered: 0 },
  controls: {
    LeftRendering: Fake.control(World, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, series: [left] })),
    ),
    SetupFails: set({ setup: 'fails' }),
    RenderHolds: set({ render: 'holds' }),
    RenderGoesOn: set({ render: 'works' }),
    RenderFails: set({ render: 'fails' }),
    RenderBreaks: set({ render: 'breaks' }),
  },
  layer: (state) =>
    Layer.succeed(Studio, {
      load: Effect.map(SubscriptionRef.get(state), ({ series }) => series),
      save: (row) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          series: [...now.series.filter(({ id }) => id !== row.id), row],
        })),
      setup: Effect.flatMap(SubscriptionRef.get(state), ({ setup }) =>
        setup === 'works'
          ? Effect.void
          : Effect.fail(new StudioFailed({ why: 'Kokoro would not start' })),
      ),
      produce: (job, told) =>
        Effect.gen(function* () {
          const lessons = LESSONS.map((title, i) => ({
            title,
            transcript: title,
            url: job.lessons[i]?.url ?? null,
          }));
          yield* told.planned(['https://example.com'], lessons);
          for (const [i, lesson] of lessons.entries()) {
            if (lesson.url) continue;
            yield* told.lesson(i, lessons.length);
            yield* told.progress(
              `Lesson ${i + 1} of ${lessons.length} · drawing the video, 45%`,
            );
            yield* rendering(state);
            yield* SubscriptionRef.update(state, (now) => ({
              ...now,
              rendered: now.rendered + 1,
            }));
            yield* told.rendered(
              i,
              '/files/lessons/' + job.id + '/' + i + '.mp4',
            );
          }
        }),
      said: () => Effect.void,
    }),
});
