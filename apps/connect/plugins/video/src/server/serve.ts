import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { ConnectServerHost, Plugin } from '@kestack/connect-plugin';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { VideoApi, VideoTools } from '../contract/index.ts';
import { Library } from './actor-library/index.ts';
import { type VideoTable, videoTable } from './db/index.ts';
import type { Claude } from './services/claude/contract/index.ts';
import type { Disk } from './services/disk/contract/index.ts';
import type { Media } from './services/media/contract/index.ts';
import type { Speech } from './services/speech/contract/index.ts';
import type { YouTube } from './services/youtube/contract/index.ts';

export type Services = Disk | YouTube | Media | Claude | Speech;

export const serveVideos = <E>(
  services: Layer.Layer<Services, E, ConnectServerHost>,
  seed: Effect.Effect<
    void,
    never,
    VideoTable | Disk | ConnectServerHost
  > = Effect.void,
) =>
  Effect.gen(function* () {
    yield* Plugin.status('Opening its videos');
    const table = yield* Plugin.table(videoTable);
    const host = yield* ConnectServerHost;
    const outside = yield* Layer.build(
      Layer.mergeAll(
        services,
        defaultBroadcaster,
        Layer.succeedContext(table),
        Layer.succeed(ConnectServerHost, host),
      ),
    );
    yield* Effect.provideContext(seed, outside);
    const runtime = yield* Runtime.scoped(Library, {
      layer: Layer.succeedContext(outside),
    });
    const { state } = yield* Plugin.answer(
      runtime.root.until(({ state }) => state._tag !== 'Opening'),
    );
    if (state._tag === 'Failed') return yield* Plugin.cannotRun(state.why);
    const library = runtime.root.operations;
    return {
      api: VideoApi.of({
        Videos: (args) => Plugin.answer(library.videos(args)),
        Detail: (args) => Plugin.answer(library.detail(args)),
        Log: (args) => Plugin.answer(library.log(args)),
        Create: (args) => Plugin.answer(library.create(args)),
        Stop: (args) => Plugin.answer(library.stop(args)),
        Resume: (args) => Plugin.answer(library.resume(args)),
        Delete: (args) => Plugin.answer(library.delete(args)),
        MakeClip: (args) => Plugin.answer(library.makeClip(args)),
        Setup: () => Plugin.answer(library.setup()),
        RetrySetup: () => Plugin.answer(library.retrySetup()),
        SetCookies: (args) => Plugin.answer(library.setCookies(args)),
      }),
      tools: VideoTools.of({
        list_videos: () => Plugin.answer(library.listVideos()),
        create_video: ({ url, strength }) =>
          Plugin.answer(
            library.createVideo({ url, strength: strength ?? 'normal' }),
          ),
        get_summary: (args) => Plugin.answer(library.summary(args)),
        get_transcript: ({ id, which }) =>
          Plugin.answer(library.transcript({ id, which: which ?? 'trimmed' })),
      }),
    };
  });
