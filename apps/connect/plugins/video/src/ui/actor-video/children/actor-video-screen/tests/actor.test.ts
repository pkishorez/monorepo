import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import {
  type AnyPluginServer,
  PluginLinks,
  type PluginInstance,
} from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeServer } from '../../../../../fake.ts';
import { Video } from '../../../index.ts';

const KEY = 'ada/default';

const ADA: PluginInstance = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' },
  reachable: true,
};

let database = 0;

const world = Effect.gen(function* () {
  const lists = yield* SubscriptionRef.make({
    instances: [ADA],
    origins: {},
    savedAt: 1_000,
    live: false,
  });
  database += 1;
  const protocol = yield* inTab(fakeServer as unknown as AnyPluginServer, {
    database: `video-screen-test-${database}`,
    table: (source) => Memory.make(source).layer,
  }).pipe(Effect.orDie);
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => SubscriptionRef.changes(lists),
      protocol: () => protocol,
    }),
  );
  return Layer.mergeAll(links, MemoryStore.make());
});

const Host = Actor.define('Host', {
  model: { heard: Schema.Array(Schema.String) },
  message: { Heard: { what: Schema.String } },
});

const HostLive = Host.build({
  init: () => ({ model: { heard: [] } }),
  on: {
    Heard: ({ what }, { model }) => ({
      model: { heard: [...model.heard, what] },
    }),
  },
  children: {
    video: Actor.child(Video, {
      props: () => ({ pick: null }),
      emits: {
        Upped: () => ({ _tag: 'Heard', what: 'Upped' }),
        StatusOpened: ({ computer, instance }) => ({
          _tag: 'Heard',
          what: `Status ${computer}/${instance}`,
        }),
      },
    }),
  },
});

const run = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const rowsOf = <R>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<R> | null;
}) => (result._tag === 'Pending' ? [] : (result.value ?? []));

const opened = (id: string) =>
  Effect.gen(function* () {
    const layer = yield* world;
    const app = yield* Runtime.scoped(HostLive, { layer });
    const video = app.root.children.video;
    yield* video.until(({ model }) => model.heard);
    video.send({ _tag: 'VideoOpened', key: KEY, id });
    const watching = yield* video.until((now) => now._tag === 'Watching');
    if (watching._tag !== 'Watching') throw new Error('not watching');
    const screen = watching.children.screen;
    yield* screen.until(({ data }) => rowsOf(data.video.value).length === 1);
    return { app, video, screen };
  });

describe('VideoScreen', () => {
  it(
    'resumes a stopped video, keeping what its Computer answers',
    () =>
      run(
        Effect.gen(function* () {
          const { screen } = yield* opened('seedStop001');
          screen.send({ _tag: 'ResumeAsked' });
          const resumed = yield* screen.until(
            ({ model, data }) =>
              model.busy === null &&
              rowsOf(data.video.value)[0]?.state !== 'stopped',
          );
          expect(resumed.model.problem).toBeNull();
          expect(['queued', 'running', 'done']).toContain(
            rowsOf(resumed.data.video.value)[0]?.state,
          );
        }),
      ),
    20_000,
  );

  it(
    'stops a video while it is made',
    () =>
      run(
        Effect.gen(function* () {
          const { screen } = yield* opened('riverValley');
          screen.send({ _tag: 'StopAsked' });
          const stopped = yield* screen.until(
            ({ model, data }) =>
              model.busy === null &&
              rowsOf(data.video.value)[0]?.state === 'stopped',
          );
          expect(stopped.model.problem).toBeNull();
        }),
      ),
    20_000,
  );

  it(
    'deletes a video once confirmed, then goes back to the list',
    () =>
      run(
        Effect.gen(function* () {
          const { video, screen } = yield* opened('seedDone001');
          screen.send({ _tag: 'DeleteAsked' });
          screen.send({ _tag: 'DeleteConfirmed' });
          const back = yield* video.until((now) => now._tag === 'Listing');
          expect(back.model.move).toBe('back');

          video.send({ _tag: 'VideoOpened', key: KEY, id: 'seedDone001' });
          const again = yield* video.until((now) => now._tag === 'Watching');
          if (again._tag !== 'Watching') throw new Error('not watching');
          const gone = yield* again.children.screen.until(
            ({ data }) =>
              data.video.value._tag !== 'Pending' &&
              rowsOf(data.video.value).length === 0,
          );
          expect(rowsOf(gone.data.video.value)).toEqual([]);
        }),
      ),
    20_000,
  );

  it(
    'keeps the place, the tab and the layout on this device',
    () =>
      run(
        Effect.gen(function* () {
          const { screen } = yield* opened('seedDone001');
          screen.send({
            _tag: 'PlaceKept',
            time: 30,
            following: false,
            transcriptRow: 3,
            cutsRow: 0,
          });
          const kept = yield* screen.until(
            ({ data }) => rowsOf(data.watched.value)[0]?.time === 30,
          );
          expect(rowsOf(kept.data.watched.value)[0]).toMatchObject({
            id: `${KEY}/seedDone001`,
            following: false,
            transcriptRow: 3,
            tab: 'summary',
          });

          screen.send({ _tag: 'TabChanged', tab: 'cuts' });
          const tabbed = yield* screen.until(
            ({ data }) => rowsOf(data.watched.value)[0]?.tab === 'cuts',
          );
          expect(rowsOf(tabbed.data.watched.value)[0]?.time).toBe(30);

          screen.send({ _tag: 'LayoutChanged', layout: 'theater' });
          const laid = yield* screen.until(
            ({ data }) => rowsOf(data.prefs.value)[0]?.layout === 'theater',
          );
          expect(rowsOf(laid.data.prefs.value)[0]?.layout).toBe('theater');
        }),
      ),
    20_000,
  );

  it(
    'opens the Status Page of its Instance',
    () =>
      run(
        Effect.gen(function* () {
          const { app, screen } = yield* opened('seedFail001');
          screen.send({ _tag: 'StatusAsked' });
          const host = yield* app.root.until(
            ({ model }) => model.heard.length === 1,
          );
          expect(host.model.heard).toEqual(['Status ada/default']);
        }),
      ),
    20_000,
  );
});
