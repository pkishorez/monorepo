import { Clock, Effect, Layer } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect-plugin';
import type { Edges } from '../edges/index.ts';
import {
  type Detail,
  NotReady,
  NotYouTube,
  type Strength,
  type Video,
  VideoApi,
  VideoExists,
  videoIdOf,
  type VideoListing,
  type VideoState,
  VideoTools,
} from '../plugin.ts';
import { openJobs } from './jobs.ts';
import { freshVideo, openLibrary, videoTable } from './library.ts';
import { openSetup } from './setup.ts';

const listingOf = (video: Video): VideoListing => {
  const at = video.steps.find(
    ({ state }) => state === 'running' || state === 'waiting',
  );
  const failedAt = video.error?.step ?? null;
  return {
    id: video.id,
    url: video.url,
    title: video.title,
    state: video.state,
    step: at?.step ?? failedAt,
    progress: at?.progress ?? null,
    duration: video.duration,
    shortDuration: video.result?.duration ?? null,
    error: video.error?.message ?? null,
    video: video.assets.video,
  };
};

export const serveVideos = <E>(
  edges: Layer.Layer<Edges, E, PluginHost>,
  options: ServeOptions = {},
) =>
  Effect.gen(function* () {
    yield* Plugin.starting('opening its videos');
    const table = yield* Plugin.table(videoTable);
    const assets = yield* Plugin.assets;
    const context = yield* Layer.build(edges);
    const library = yield* openLibrary.pipe(Effect.provideContext(table));
    const setup = yield* openSetup.pipe(Effect.provideContext(context));
    const jobs = yield* openJobs(library, setup, assets.ref).pipe(
      Effect.provideContext(context),
    );
    yield* setup.retry;

    const create = (url: string, strength: Strength) =>
      Effect.gen(function* () {
        const id = videoIdOf(url);
        if (id === null) return yield* new NotYouTube({ url });
        if ((yield* library.found(id)) !== null)
          return yield* new VideoExists({ id });
        const now = yield* Clock.currentTimeMillis;
        const made = yield* library.create(freshVideo(id, url, strength, now));
        yield* library.say(id, 'create', `${url} at strength ${strength}`);
        return { id, made };
      });

    if ((yield* library.all).length === 0)
      for (const seed of options.seeds ?? []) {
        const { id } = yield* create(seed.url, seed.strength);
        yield* jobs.seed({
          id,
          state: seed.state,
          ...(seed.failure === undefined ? {} : { failure: seed.failure }),
        });
      }

    const start = (url: string, strength: Strength) =>
      Effect.gen(function* () {
        const { id, made } = yield* create(url, strength);
        yield* jobs.start(id);
        return made;
      });

    const ready = <A>(
      id: string,
      what: string,
      read: (found: Detail) => A | null,
    ) =>
      Effect.gen(function* () {
        const video = yield* library.get(id);
        const now = yield* library.detailNow(id);
        const found = now === null ? null : read(now);
        if (found === null)
          return yield* new NotReady({
            id,
            message: `${id} has no ${what} yet: it is ${video.state}.`,
          });
        return { video, found };
      });

    return {
      api: VideoApi.of({
        Videos: ({ '>': after }) => library.videos(after),
        Detail: ({ id, '>': after }) => library.detail(id, after),
        Log: ({ id, '>': after }) => library.log(id, after),
        Create: ({ url, strength }) => start(url, strength),
        Stop: ({ id }) => jobs.stop(id),
        Resume: ({ id }) => jobs.resume(id),
        Delete: ({ id }) => jobs.remove(id),
        MakeClip: ({ id, n }) => jobs.clip(id, n),
        Setup: () => setup.changes,
        RetrySetup: () => setup.retry,
        SetCookies: ({ browser }) => setup.setCookies(browser),
      }),
      tools: VideoTools.of({
        list_videos: () =>
          Effect.map(library.all, (all) => ({ videos: all.map(listingOf) })),
        create_video: ({ url, strength }) =>
          Effect.map(start(url, strength ?? 'normal'), ({ value }) =>
            listingOf(value),
          ),
        get_summary: ({ id }) =>
          Effect.map(
            ready(id, 'summary', ({ summary }) => summary),
            ({ video, found }) => ({ id, title: video.title, summary: found }),
          ),
        get_transcript: ({ id, which }) =>
          Effect.map(
            ready(id, 'transcript', ({ transcript }) =>
              transcript === null ? null : transcript[which ?? 'trimmed'],
            ),
            ({ video, found }) => ({ id, title: video.title, lines: found }),
          ),
      }),
    };
  });

export interface SeedVideo {
  readonly url: string;
  readonly strength: Strength;
  readonly state: VideoState;
  readonly failure?: string;
}

export interface ServeOptions {
  readonly seeds?: ReadonlyArray<SeedVideo>;
}
