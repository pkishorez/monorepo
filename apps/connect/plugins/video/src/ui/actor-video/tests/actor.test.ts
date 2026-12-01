import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import {
  type AnyPluginServer,
  PluginLinks,
  type PluginInstance,
  type PluginInstances,
} from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeServer } from '../../../fake.ts';
import { Video } from '../index.ts';

const ADA: PluginInstance = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' },
  reachable: true,
};

const listed = (
  instances: ReadonlyArray<PluginInstance>,
  live: boolean,
): PluginInstances => ({ instances, origins: {}, savedAt: 1_000, live });

const world = Effect.gen(function* () {
  const lists = yield* SubscriptionRef.make(listed([ADA], false));
  const protocol = yield* inTab(fakeServer as unknown as AnyPluginServer, {
    database: 'video-ui-test',
    table: (source) => Memory.make(source).layer,
  }).pipe(Effect.orDie);
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => SubscriptionRef.changes(lists),
      protocol: () => protocol,
    }),
  );
  return { lists, layer: Layer.mergeAll(links, MemoryStore.make()) };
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

const idsOf = (result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<{ readonly id: string }> | null;
}) => (result._tag === 'Pending' ? [] : (result.value ?? []).map((v) => v.id));

const open = Effect.gen(function* () {
  const { lists, layer } = yield* world;
  const app = yield* Runtime.scoped(HostLive, { layer });
  const video = app.root.children.video;
  yield* video.until(({ model }) => model.heard);
  return { app, lists, video, list: video.children.list };
});

describe('Video', () => {
  it(
    'lists every video the Instance has, and its Setup, saved on this device',
    () =>
      run(
        Effect.gen(function* () {
          const { list } = yield* open;
          const listed = yield* list.until(
            ({ data }) => idsOf(data.videos.value).length === 5,
          );
          expect(idsOf(listed.data.videos.value)).toContain('seedDone001');
          const setup = yield* list.until(({ data }) =>
            idsOf(data.setups.value).includes('ready'),
          );
          expect(idsOf(setup.data.setups.value).toSorted()).toEqual([
            'claude',
            'cookies',
            'ffmpeg',
            'ffprobe',
            'ready',
            'speech-model',
            'speech-runtime',
            'yt-dlp',
          ]);
        }),
      ),
    20_000,
  );

  it(
    'opens a video on top of the list, and goes back to the list',
    () =>
      run(
        Effect.gen(function* () {
          const { video, list } = yield* open;
          list.send({ _tag: 'Picked', key: 'ada/default', id: 'seedDone001' });
          const watching = yield* video.until((now) => now._tag === 'Watching');
          expect(watching.model.move).toBe('push');
          if (watching._tag !== 'Watching') throw new Error('not watching');
          const screen = watching.children.screen;
          expect(screen.model).toMatchObject({
            key: 'ada/default',
            id: 'seedDone001',
          });
          const shown = yield* screen.until(
            ({ data }) => idsOf(data.video.value).length === 1,
          );
          expect(idsOf(shown.data.video.value)).toEqual(['seedDone001']);

          video.send({ _tag: 'BackAsked' });
          const back = yield* video.until((now) => now._tag === 'Listing');
          expect(back.model.move).toBe('back');
        }),
      ),
    20_000,
  );

  it(
    'leaves the Plugin from the list, and opens an Instance’s Status Page',
    () =>
      run(
        Effect.gen(function* () {
          const { app, list } = yield* open;
          list.send({ _tag: 'UpAsked' });
          list.send({
            _tag: 'StatusAsked',
            computer: 'ada',
            instance: 'default',
          });
          const host = yield* app.root.until(
            ({ model }) => model.heard.length === 2,
          );
          expect(host.model.heard).toEqual(['Upped', 'Status ada/default']);
        }),
      ),
    20_000,
  );
});
