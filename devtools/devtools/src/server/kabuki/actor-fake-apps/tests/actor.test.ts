import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';

import { fakeBuilds } from '../../services/fake-builds/fake/index.js';
import { recentApps } from '../../services/recent-apps/fake/index.js';
import {
  Shots,
  ShotsRefused,
  type ShotEvent,
} from '../../services/shots/contract/index.js';
import { FakeApps, shotsOf } from '../index.js';

const HYBRID = '/code/kestack/apps/hybrid';
const OTHER = '/code/other/apps/hybrid';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const PLAYED = { steps: [], failure: null };
const STORIES = [
  { id: 'opens', name: 'Opens', depth: 0 },
  { id: 'signs-in', name: 'signs in', depth: 1 },
];

const opened = Effect.gen(function* () {
  const builds = fakeBuilds({
    [HYBRID]: '@kestack/hybrid',
    [OTHER]: '@kestack/hybrid',
  });
  const recent = recentApps([{ folder: OTHER, name: 'other' }]);
  const shot: Array<string> = [];
  const events: { next: Stream.Stream<ShotEvent, ShotsRefused> } = {
    next: Stream.make({ _tag: 'Listed', stories: [] }),
  };
  const shots = Layer.succeed(Shots)({
    stories: ({ url }) =>
      Effect.succeed([{ id: 'opens', name: `Opens ${url}`, depth: 0 }]),
    take: ({ url, folder, story, alone }) =>
      Stream.unwrap(
        Effect.sync(() => {
          shot.push(`${url} in ${folder}${alone ? `, ${story} alone` : ''}`);
          return events.next;
        }),
      ),
  });
  const runtime = yield* Runtime.scoped(FakeApps, {
    input: { origin: 'http://devtools' },
    layer: Layer.mergeAll(builds.layer, recent.layer, shots),
  });
  const { operations } = runtime.root;
  const start = (folder: string, how: { readonly again?: boolean } = {}) =>
    Effect.flatMap(operations.startFakeApp({ folder, ...how }), (all) =>
      Stream.runCollect(Stream.fromQueue(all)),
    ).pipe(Effect.scoped);
  const only = () =>
    runtime.root.child('apps', runtime.root.model.running[0]!.build)!;
  const ids = Effect.map(operations.getFakeApps({}), (all) =>
    all.map(({ id }) => id),
  );
  return {
    builds,
    recent,
    runtime,
    operations,
    start,
    only,
    ids,
    shot,
    events,
  };
});

describe('FakeApps', () => {
  it('builds an app for the path it is served at, from any folder inside it', () =>
    run(
      Effect.gen(function* () {
        const { builds, operations, start } = yield* opened;
        const events = yield* start(`${HYBRID}/src`);
        expect(events.map(({ _tag }) => _tag)).toEqual(['Output', 'Started']);
        expect(builds.bases).toEqual(['/fakes/kestack-hybrid/']);
        expect(yield* operations.getFakeApps({})).toMatchObject([
          {
            id: 'kestack-hybrid',
            name: '@kestack/hybrid',
            folder: HYBRID,
            url: 'http://devtools/fakes/kestack-hybrid/',
          },
        ]);
      }),
    ));

  it('leaves a running app as it was built, and gives a second of its name its own path', () =>
    run(
      Effect.gen(function* () {
        const { builds, start, ids } = yield* opened;
        yield* start(HYBRID);
        expect(yield* start(HYBRID)).toMatchObject([
          { _tag: 'Started', built: false },
        ]);
        yield* start(OTHER);
        expect(builds.bases).toEqual([
          '/fakes/kestack-hybrid/',
          '/fakes/kestack-hybrid-2/',
        ]);
        expect(yield* ids).toEqual(['kestack-hybrid', 'kestack-hybrid-2']);
      }),
    ));

  it('deletes the build of an app that stops, and can start it again', () =>
    run(
      Effect.gen(function* () {
        const { builds, operations, start, ids } = yield* opened;
        yield* start(HYBRID);
        yield* operations.stopFakeApp({ folder: `${HYBRID}/src` });
        expect(yield* ids).toEqual([]);
        yield* Effect.sleep('20 millis');
        expect(builds.discarded).toEqual(['/built/fakes/kestack-hybrid/']);
        expect(
          (yield* Effect.flip(operations.stopFakeApp({ folder: HYBRID })))
            .message,
        ).toBe(`No Fake App runs from ${HYBRID}.`);
        yield* start(HYBRID);
        expect(yield* ids).toEqual(['kestack-hybrid']);
      }),
    ));

  it('leaves nothing behind when a build fails, so starting tries again', () =>
    run(
      Effect.gen(function* () {
        const { builds, runtime, start, ids } = yield* opened;
        builds.world.fails = 'The build failed.';
        expect((yield* Effect.flip(start(HYBRID))).message).toBe(
          'The build failed.',
        );
        expect(runtime.root.model).toMatchObject({ building: [], running: [] });
        builds.world.fails = null;
        yield* start(HYBRID);
        expect(yield* ids).toEqual(['kestack-hybrid']);
      }),
    ));

  it('refuses a folder already being built, and forgets a build its asker left', () =>
    run(
      Effect.gen(function* () {
        const { builds, runtime, start } = yield* opened;
        builds.world.held = yield* Deferred.make<void>();
        const building = yield* Effect.forkChild(start(HYBRID));
        yield* runtime.root.until(({ model }) => model.building.length === 1);
        expect((yield* Effect.flip(start(HYBRID))).message).toBe(
          '@kestack/hybrid is already being built.',
        );
        expect(runtime.root.model.building).toHaveLength(1);
        yield* Fiber.interrupt(building);
        expect(runtime.root.model).toMatchObject({ building: [], running: [] });
      }),
    ));

  it('lists the Stories of an app and takes its pictures, beside it unless told', () =>
    run(
      Effect.gen(function* () {
        const { only, start, shot } = yield* opened;
        yield* start(HYBRID);
        const app = only();
        expect(yield* app.operations.getStories({})).toEqual([
          {
            id: 'opens',
            name: 'Opens http://devtools/fakes/kestack-hybrid/',
            depth: 0,
          },
        ]);
        for (const asked of [{}, { saveTo: '/tmp/shots' }])
          yield* Effect.flatMap(app.operations.takeShots(asked), (events) =>
            Stream.runDrain(Stream.fromQueue(events)),
          ).pipe(Effect.scoped);
        expect(shot).toEqual([
          `http://devtools/fakes/kestack-hybrid/ in ${HYBRID}/.shots`,
          'http://devtools/fakes/kestack-hybrid/ in /tmp/shots',
        ]);
      }),
    ));

  it('builds a running app again at the same address, and deletes the old build once the new one serves', () =>
    run(
      Effect.gen(function* () {
        const { builds, only, runtime, start, ids } = yield* opened;
        yield* start(HYBRID);
        const before = only();
        builds.world.held = yield* Deferred.make<void>();
        const building = yield* Effect.forkChild(
          start(HYBRID, { again: true }),
        );
        yield* runtime.root.until(({ model }) => model.building.length === 1);
        expect(only()).toBe(before);
        expect(builds.discarded).toEqual([]);
        yield* Deferred.succeed(builds.world.held, undefined);
        expect((yield* Fiber.join(building)).at(-1)).toMatchObject({
          _tag: 'Started',
          built: true,
          app: { id: 'kestack-hybrid' },
        });
        yield* Effect.sleep('20 millis');
        expect(builds.discarded).toEqual(['/built/fakes/kestack-hybrid/']);
        expect(only()).not.toBe(before);
        expect(yield* ids).toEqual(['kestack-hybrid']);
      }),
    ));

  it('leaves the old build running when building again fails', () =>
    run(
      Effect.gen(function* () {
        const { builds, start, ids } = yield* opened;
        yield* start(HYBRID);
        builds.world.fails = 'The build failed.';
        yield* Effect.flip(start(HYBRID, { again: true }));
        expect(yield* ids).toEqual(['kestack-hybrid']);
        expect(builds.discarded).toEqual([]);
      }),
    ));

  it('remembers what ran, the latest first, and forgets one when asked', () =>
    run(
      Effect.gen(function* () {
        const { operations, recent, runtime, start } = yield* opened;
        yield* runtime.root.until(({ model }) => model.recent.length === 1);
        yield* start(HYBRID);
        yield* operations.stopFakeApp({ folder: HYBRID });
        expect(runtime.root.model.recent.map(({ folder }) => folder)).toEqual([
          HYBRID,
          OTHER,
        ]);
        yield* operations.forgetRecent({ folder: OTHER });
        yield* Effect.sleep('20 millis');
        expect(recent.disk.recent).toEqual([
          { folder: HYBRID, name: '@kestack/hybrid' },
        ]);
      }),
    ));

  it('keeps each picture as it is taken, and says why one is missing', () =>
    run(
      Effect.gen(function* () {
        const { events, only, start } = yield* opened;
        yield* start(HYBRID);
        const app = only();
        events.next = Stream.make(
          { _tag: 'Listed', stories: STORIES },
          {
            _tag: 'Taken',
            story: 'opens',
            size: 'mobile',
            picture: '/pictures/opens.png',
            run: PLAYED,
          },
          {
            _tag: 'Missed',
            story: 'opens',
            size: 'desktop',
            run: { steps: [], failure: 'It stopped early.' },
          },
        );
        yield* app.operations.beginShots({ story: null, alone: false });
        yield* app.until(
          ({ state, model }) =>
            state._tag === 'Resting' && model.stories.length === 2,
        );
        expect(shotsOf(app)).toMatchObject({
          taking: false,
          refused: null,
          stories: [
            {
              id: 'opens',
              mobile: {
                _tag: 'Taken',
                url: expect.stringMatching(
                  /^\/shots\/kestack-hybrid\/mobile\/opens\.png\?at=\d+$/,
                ),
              },
              desktop: { _tag: 'Missed', reason: 'It stopped early.' },
            },
            {
              id: 'signs-in',
              mobile: { _tag: 'Absent' },
              desktop: { _tag: 'Absent' },
            },
          ],
        });
      }),
    ));

  it('knows its Stories before any picture, and takes one alone', () =>
    run(
      Effect.gen(function* () {
        const { events, only, shot, start } = yield* opened;
        yield* start(HYBRID);
        const app = only();
        yield* app.until(({ model }) => model.stories.length === 1);
        expect(shotsOf(app)).toMatchObject({
          taking: false,
          stories: [{ id: 'opens', mobile: { _tag: 'Absent' } }],
        });
        events.next = Stream.make({ _tag: 'Listed', stories: STORIES });
        yield* app.operations.beginShots({ story: 'signs-in', alone: true });
        yield* app.until(({ model }) => model.stories.length === 2);
        expect(shot.at(-1)).toContain(', signs-in alone');
      }),
    ));

  it('stops taking pictures when asked, and keeps those it has', () =>
    run(
      Effect.gen(function* () {
        const { events, only, start } = yield* opened;
        yield* start(HYBRID);
        const app = only();
        events.next = Stream.concat(
          Stream.make({ _tag: 'Listed', stories: STORIES }),
          Stream.never,
        );
        yield* app.operations.beginShots({ story: null, alone: false });
        yield* app.until(({ model }) => model.stories.length === 2);
        expect(shotsOf(app).taking).toBe(true);
        yield* app.operations.endShots({});
        expect(shotsOf(app)).toMatchObject({
          taking: false,
          stories: [{ mobile: { _tag: 'Absent' } }, {}],
        });
      }),
    ));

  it('keeps showing a picture while it is taken again, and after it is stopped', () =>
    run(
      Effect.gen(function* () {
        const { events, only, start } = yield* opened;
        yield* start(HYBRID);
        const app = only();
        const taken = Stream.make(
          { _tag: 'Listed' as const, stories: STORIES },
          {
            _tag: 'Taken' as const,
            story: 'opens',
            size: 'mobile' as const,
            picture: '/pictures/opens.png',
            run: PLAYED,
          },
        );
        events.next = taken;
        yield* app.operations.beginShots({ story: null, alone: false });
        yield* app.until(
          ({ state, model }) =>
            state._tag === 'Resting' && model.stories.length === 2,
        );
        events.next = Stream.concat(
          Stream.make({ _tag: 'Listed', stories: STORIES }),
          Stream.never,
        );
        yield* app.operations.beginShots({ story: null, alone: false });
        yield* app.until(({ model }) =>
          model.stories.some(({ mobile }) => mobile._tag === 'Waiting'),
        );
        expect(shotsOf(app).stories[0]?.mobile).toMatchObject({
          _tag: 'Waiting',
          before: expect.stringContaining('/mobile/opens.png'),
        });
        yield* app.operations.endShots({});
        expect(shotsOf(app).stories[0]?.mobile._tag).toBe('Taken');
      }),
    ));

  it('says why no picture could be taken', () =>
    run(
      Effect.gen(function* () {
        const { events, only, start } = yield* opened;
        yield* start(HYBRID);
        const app = only();
        events.next = Stream.fail(
          new ShotsRefused({ message: 'Chrome is missing.' }),
        );
        yield* app.operations.beginShots({ story: null, alone: false });
        yield* app.until(({ model }) => model.refused !== null);
        expect(shotsOf(app)).toMatchObject({
          taking: false,
          refused: 'Chrome is missing.',
        });
      }),
    ));
});
