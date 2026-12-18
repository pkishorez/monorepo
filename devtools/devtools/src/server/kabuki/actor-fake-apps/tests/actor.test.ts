import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';

import { fakeBuilds } from '../../services/fake-builds/fake/index.js';
import { Shots } from '../../services/shots/contract/index.js';
import { FakeApps } from '../index.js';

const HYBRID = '/code/kestack/apps/hybrid';
const OTHER = '/code/other/apps/hybrid';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const opened = Effect.gen(function* () {
  const builds = fakeBuilds({
    [HYBRID]: '@kestack/hybrid',
    [OTHER]: '@kestack/hybrid',
  });
  const shot: Array<string> = [];
  const shots = Layer.succeed(Shots)({
    stories: ({ url }) =>
      Effect.succeed([{ id: 'opens', name: `Opens ${url}`, depth: 0 }]),
    take: ({ url, folder }) =>
      Stream.sync(() => {
        shot.push(`${url} in ${folder}`);
        return { _tag: 'Listed', stories: [] };
      }),
  });
  const runtime = yield* Runtime.scoped(FakeApps, {
    input: { origin: 'http://devtools' },
    layer: Layer.merge(builds.layer, shots),
  });
  const { operations } = runtime.root;
  const start = (folder: string) =>
    Effect.flatMap(operations.startFakeApp({ folder }), (events) =>
      Stream.runCollect(Stream.fromQueue(events)),
    ).pipe(Effect.scoped);
  const ids = Effect.map(operations.getFakeApps({}), (all) =>
    all.map(({ id }) => id),
  );
  return { builds, runtime, operations, start, ids, shot };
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
        const { runtime, start, shot } = yield* opened;
        yield* start(HYBRID);
        const app = runtime.root.child('apps', 'kestack-hybrid')!;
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
});
