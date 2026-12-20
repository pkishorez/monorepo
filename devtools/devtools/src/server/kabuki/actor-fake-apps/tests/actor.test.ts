import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';

import { fakeBuilds } from '../../../services/fake-builds/fake/index.js';
import { keptApps } from '../../../services/kept-apps/fake/index.js';
import { repositories } from '../../../services/repositories/fake/index.js';
import type { ShotsRefused } from '../../../services/shots/contract/index.js';
import {
  Shots,
  type ShotEvent,
} from '../../../services/shots/contract/index.js';
import { FakeApps } from '../index.js';

const HYBRID = '/code/kestack/apps/hybrid';
const OTHER = '/code/other/apps/hybrid';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const world = () => ({
  builds: fakeBuilds({
    [HYBRID]: '@kestack/hybrid',
    [OTHER]: '@kestack/hybrid',
  }),
  kept: keptApps(),
  repositories: repositories(['/code/kestack', '/code/other']),
});

const opened = (
  { builds, kept, repositories }: ReturnType<typeof world> = world(),
) =>
  Effect.gen(function* () {
    const shot: Array<string> = [];
    const events: { next: Stream.Stream<ShotEvent, ShotsRefused> } = {
      next: Stream.make({ _tag: 'Listed', scenes: [] }),
    };
    const shots = Layer.succeed(Shots)({
      scenes: ({ url }) =>
        Effect.succeed([{ id: 'opens', name: `Opens ${url}`, depth: 0 }]),
      take: ({ url, folder, scene, alone }) =>
        Stream.unwrap(
          Effect.sync(() => {
            shot.push(`${url} in ${folder}${alone ? `, ${scene} alone` : ''}`);
            return events.next;
          }),
        ),
    });
    const runtime = yield* Runtime.scoped(FakeApps, {
      input: { origin: 'http://devtools' },
      layer: Layer.mergeAll(
        builds.layer,
        kept.layer,
        repositories.layer,
        shots,
      ),
    });
    yield* runtime.root.until(({ model }) => model.recalled);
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
      kept,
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
        const { builds, operations, start } = yield* opened();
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
        const { builds, start, ids } = yield* opened();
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

  it('keeps each folder as its own app, with an id that never changes, and builds of its own', () =>
    run(
      Effect.gen(function* () {
        const { builds, runtime, start, operations } = yield* opened();
        yield* start(OTHER);
        yield* start(HYBRID);
        expect(
          runtime.root.model.kept.map(({ id, folder }) => [id, folder]),
        ).toEqual([
          ['kestack-hybrid-2', HYBRID],
          ['kestack-hybrid', OTHER],
        ]);
        yield* start(HYBRID, { again: true });
        expect(builds.bases).toEqual([
          '/fakes/kestack-hybrid/',
          '/fakes/kestack-hybrid-2/',
          '/fakes/kestack-hybrid-2/',
        ]);
        expect(builds.kept['kestack-hybrid']).toEqual({
          files: '/builds/kestack-hybrid',
          builtAt: 1,
        });
        expect(
          (yield* operations.addFakeApp({ folder: `${OTHER}/src` })).id,
        ).toBe('kestack-hybrid');
      }),
    ));

  it('serves every kept build again when DevTools starts again', () =>
    run(
      Effect.gen(function* () {
        const before = world();
        yield* Effect.scoped(
          Effect.flatMap(opened(before), ({ start }) =>
            Effect.andThen(start(HYBRID), start(OTHER)),
          ),
        );
        before.repositories.gone.push(OTHER);
        const { ids, runtime } = yield* opened(before);
        expect(yield* ids).toEqual(['kestack-hybrid-2', 'kestack-hybrid']);
        expect(runtime.root.model.kept).toMatchObject([
          { id: 'kestack-hybrid-2', where: { found: false } },
          { id: 'kestack-hybrid', where: { found: true } },
        ]);
      }),
    ));

  it('takes the list of the DevTools before once, giving each app an id', () =>
    run(
      Effect.gen(function* () {
        const before = {
          ...world(),
          kept: keptApps([
            { folder: HYBRID, name: '@kestack/hybrid' },
            { folder: OTHER, name: '@kestack/hybrid' },
          ]),
        };
        const { runtime } = yield* opened(before);
        const ids = [
          { id: 'kestack-hybrid', folder: HYBRID, name: '@kestack/hybrid' },
          { id: 'kestack-hybrid-2', folder: OTHER, name: '@kestack/hybrid' },
        ];
        expect(runtime.root.model.kept).toMatchObject(ids);
        expect(before.kept.disk.kept).toEqual(ids);
      }),
    ));

  it('makes a Project of the repository of each app on its first start, and never again', () =>
    run(
      Effect.gen(function* () {
        const before = {
          ...world(),
          kept: keptApps([
            { folder: HYBRID, name: '@kestack/hybrid' },
            { folder: OTHER, name: '@kestack/hybrid' },
          ]),
        };
        yield* Effect.scoped(opened(before));
        expect(before.kept.disk.projects).toEqual([
          {
            id: 'kestack',
            folder: '/code/kestack',
            path: '/code/kestack',
            name: 'kestack',
          },
          {
            id: 'other',
            folder: '/code/other',
            path: '/code/other',
            name: 'other',
          },
        ]);
        const { operations, runtime } = yield* opened(before);
        yield* operations.removeProject({ id: 'other' });
        expect(runtime.root.model.projects.map(({ id }) => id)).toEqual([
          'kestack',
        ]);
        expect(runtime.root.model.kept).toHaveLength(2);
      }),
    ));

  it('adds a Project once, by its top folder, and refuses any other folder', () =>
    run(
      Effect.gen(function* () {
        const { operations, runtime, kept } = yield* opened();
        const added = yield* operations.addProject({ folder: '/code/kestack' });
        expect(added).toEqual({
          id: 'kestack',
          folder: '/code/kestack',
          path: '/code/kestack',
          name: 'kestack',
          found: true,
          worktrees: 1,
        });
        expect(
          yield* operations.addProject({ folder: '/code/kestack' }),
        ).toEqual(added);
        expect(runtime.root.model.projects).toHaveLength(1);
        expect(kept.disk.projects).toHaveLength(1);
        const refused = yield* Effect.flip(
          operations.addProject({ folder: HYBRID }),
        );
        expect(refused.message).toContain('not the top folder');
      }),
    ));

  it('says when the folder of a Project is gone', () =>
    run(
      Effect.gen(function* () {
        const before = world();
        const { operations, runtime } = yield* opened(before);
        yield* operations.addProject({ folder: '/code/other' });
        before.repositories.gone.push('/code/other');
        yield* operations.locate({});
        expect(runtime.root.model.projects).toMatchObject([
          { id: 'other', found: false },
        ]);
      }),
    ));

  it('forgets an app it is told to Remove, and deletes its build', () =>
    run(
      Effect.gen(function* () {
        const { builds, kept, operations, runtime, start, ids } =
          yield* opened();
        yield* start(HYBRID);
        yield* start(OTHER);
        yield* operations.removeFakeApp({ id: 'kestack-hybrid' });
        expect(yield* ids).toEqual(['kestack-hybrid-2']);
        yield* runtime.root.until(() => builds.discarded.length === 1);
        expect(builds.discarded).toEqual(['kestack-hybrid']);
        expect(kept.disk.kept).toEqual([
          { id: 'kestack-hybrid-2', folder: OTHER, name: '@kestack/hybrid' },
        ]);
        expect(builds.kept['kestack-hybrid-2']).toBeDefined();
      }),
    ));

  it('keeps an app whose first build failed, to try again', () =>
    run(
      Effect.gen(function* () {
        const { builds, runtime, start, ids } = yield* opened();
        builds.world.fails = 'The build failed.';
        expect((yield* Effect.flip(start(HYBRID))).message).toBe(
          'The build failed.',
        );
        expect(runtime.root.model).toMatchObject({
          building: [],
          running: [],
          kept: [{ id: 'kestack-hybrid', folder: HYBRID }],
        });
        builds.world.fails = null;
        yield* start(HYBRID);
        expect(yield* ids).toEqual(['kestack-hybrid']);
      }),
    ));

  it('refuses a folder already being built, and forgets a build its asker left', () =>
    run(
      Effect.gen(function* () {
        const { builds, runtime, start } = yield* opened();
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

  it('lists the Scenes of an app and takes its pictures, beside it unless told', () =>
    run(
      Effect.gen(function* () {
        const { only, start, shot } = yield* opened();
        yield* start(HYBRID);
        const app = only();
        expect(yield* app.operations.getScenes({})).toEqual([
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

  it('builds a running app again at the same address, serving the old build until the new one is done', () =>
    run(
      Effect.gen(function* () {
        const { builds, only, runtime, start, ids } = yield* opened();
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
        expect(builds.discarded).toEqual([]);
        expect(only()).not.toBe(before);
        expect(yield* ids).toEqual(['kestack-hybrid']);
      }),
    ));

  it('leaves the old build running when building again fails', () =>
    run(
      Effect.gen(function* () {
        const { builds, start, ids } = yield* opened();
        yield* start(HYBRID);
        builds.world.fails = 'The build failed.';
        yield* Effect.flip(start(HYBRID, { again: true }));
        expect(yield* ids).toEqual(['kestack-hybrid']);
        expect(builds.discarded).toEqual([]);
      }),
    ));
});
