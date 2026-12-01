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
import { fakeServer, fakeServerWith } from '../../../../../fake.ts';
import { Video } from '../../../index.ts';

const ADA: PluginInstance = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' },
  reachable: true,
};

const worldOf = (server: unknown) =>
  Effect.gen(function* () {
    const lists = yield* SubscriptionRef.make({
      instances: [ADA],
      origins: {},
      savedAt: 1_000,
      live: false,
    });
    const protocol = yield* inTab(server as AnyPluginServer, {
      database: 'video-list-test',
      table: (source) => Memory.make(source).layer,
    }).pipe(Effect.orDie);
    return Layer.mergeAll(
      Layer.succeed(
        PluginLinks,
        PluginLinks.of({
          instances: () => SubscriptionRef.changes(lists),
          protocol: () => protocol,
        }),
      ),
      MemoryStore.make(),
    );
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
        StatusOpened: () => ({ _tag: 'Heard', what: 'Status' }),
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

const openOn = (server: unknown) =>
  Effect.gen(function* () {
    const layer = yield* worldOf(server);
    const app = yield* Runtime.scoped(HostLive, { layer });
    const video = app.root.children.video;
    yield* video.until(({ model }) => model.heard);
    const list = video.children.list;
    const setup = list.children.setup[0]!;
    return { video, list, setup };
  });

const readyOf = (
  rows: ReadonlyArray<{ id: string; status: { _tag: string } }>,
) => rows.some(({ id, status }) => id === 'ready' && status._tag === 'Done');

describe('VideoList', () => {
  it(
    'adds a video from a link and opens it on top of the list',
    () =>
      run(
        Effect.gen(function* () {
          const { video, list } = yield* openOn(fakeServer);
          yield* list.until(({ data }) => readyOf(rowsOf(data.setups.value)));
          list.send({ _tag: 'NewVideoOpened' });
          const adding = yield* list.until(({ model }) => model.adding);
          const sheet = adding.children.newVideo!;
          sheet.send({ _tag: 'LinkChanged', link: 'not a link' });
          sheet.send({ _tag: 'CreateAsked' });
          const wrong = yield* sheet.until(
            ({ model }) => model.problem !== null,
          );
          expect(wrong.model.problem).toBe('That isn’t a YouTube link.');

          sheet.send({
            _tag: 'LinkChanged',
            link: 'https://youtu.be/dQw4w9WgXcQ',
          });
          sheet.send({ _tag: 'StrengthPicked', strength: 'heavy' });
          sheet.send({ _tag: 'CreateAsked' });
          const opened = yield* video.until((now) => now._tag === 'Watching');
          expect(opened.state).toMatchObject({
            key: 'ada/default',
            id: 'dQw4w9WgXcQ',
          });
          const listed = yield* list.until(({ data }) =>
            rowsOf(data.videos.value).some(({ id }) => id === 'dQw4w9WgXcQ'),
          );
          expect(
            rowsOf(listed.data.videos.value).find(
              ({ id }) => id === 'dQw4w9WgXcQ',
            )?.strength,
          ).toBe('heavy');
          expect(listed.model.adding).toBe(false);
        }),
      ),
    30_000,
  );

  it(
    'says a link is already on the Computer, and opens that video',
    () =>
      run(
        Effect.gen(function* () {
          const { video, list } = yield* openOn(fakeServer);
          yield* list.until(({ data }) => readyOf(rowsOf(data.setups.value)));
          list.send({ _tag: 'NewVideoOpened' });
          const adding = yield* list.until(({ model }) => model.adding);
          const sheet = adding.children.newVideo!;
          sheet.send({
            _tag: 'LinkChanged',
            link: 'https://www.youtube.com/watch?v=seedDone001',
          });
          sheet.send({ _tag: 'CreateAsked' });
          const exists = yield* sheet.until(
            ({ model }) => model.existing !== null,
          );
          expect(exists.model.problem).toBe(
            'This video is already on Ada-MacBook.',
          );
          sheet.send({ _tag: 'ExistingOpened' });
          const opened = yield* video.until((now) => now._tag === 'Watching');
          expect(opened.state).toMatchObject({ id: 'seedDone001' });
        }),
      ),
    30_000,
  );

  it(
    'lets yt-dlp use a browser’s sign-in, then drops the warning',
    () =>
      run(
        Effect.gen(function* () {
          const { setup } = yield* openOn(fakeServer);
          const warned = yield* setup.until(({ data }) =>
            rowsOf(data.steps.value).some(
              ({ id, status }) => id === 'cookies' && status._tag === 'Warning',
            ),
          );
          const cookies = rowsOf(warned.data.steps.value).find(
            ({ id }) => id === 'cookies',
          )!.status;
          if (cookies._tag !== 'Warning') throw new Error('not warned');
          const browser = cookies.browsers[0]!;
          setup.send({ _tag: 'SheetOpened' });
          setup.send({ _tag: 'BrowserPicked', browser });
          setup.send({ _tag: 'CookiesAsked' });
          const ended = yield* setup.until(
            ({ model }) => model.busy === null && !model.sheet,
          );
          expect(ended.model.problem).toBeNull();
          yield* setup.until(({ data }) =>
            rowsOf(data.steps.value).some(
              ({ id, status }) => id === 'cookies' && status._tag === 'Done',
            ),
          );
        }),
      ),
    30_000,
  );

  it(
    'shows what blocks Setup, and checks again',
    () =>
      run(
        Effect.gen(function* () {
          const { setup } = yield* openOn(
            fakeServerWith({ missing: ['ffmpeg'] }),
          );
          const blocked = yield* setup.until(({ data }) =>
            rowsOf(data.steps.value).some(
              ({ id, status }) => id === 'ffmpeg' && status._tag === 'Blocked',
            ),
          );
          expect(
            rowsOf(blocked.data.steps.value).find(({ id }) => id === 'ffmpeg')
              ?.status,
          ).toMatchObject({ command: 'brew install ffmpeg' });
          expect(setup.send({ _tag: 'RetryAsked' })).not.toBe('refused');
          const ended = yield* setup.until(({ model }) => model.busy === null);
          expect(ended.model.problem).toBeNull();
        }),
      ),
    30_000,
  );
});
