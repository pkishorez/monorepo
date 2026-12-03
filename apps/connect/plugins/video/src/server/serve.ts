import { Context, Effect, Layer, Stream } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect-plugin';
import { VideoApi, VideoTools } from '../plugin.ts';
import { videoTable } from './db/index.ts';
import { type Edges, Jobs } from './services/jobs/contract/index.ts';
import { JobsReal } from './services/jobs/real/index.ts';
import { Library } from './services/library/contract/index.ts';
import { LibraryReal } from './services/library/real/index.ts';
import { Setup } from './services/setup/contract/index.ts';
import { SetupReal } from './services/setup/real/index.ts';
import { type SeedVideo, Videos } from './services/videos/contract/index.ts';
import { VideosReal } from './services/videos/real/index.ts';

export const serveVideos = <E>(
  edges: Layer.Layer<Edges, E, PluginHost>,
  options: ServeOptions = {},
) =>
  Effect.gen(function* () {
    yield* Plugin.status('Opening its videos');
    const table = yield* Plugin.table(videoTable);
    const services = yield* Layer.build(
      VideosReal.pipe(
        Layer.provideMerge(JobsReal),
        Layer.provideMerge(Layer.mergeAll(LibraryReal, SetupReal)),
        Layer.provide(edges),
        Layer.provide(Layer.succeedContext(table)),
      ),
    );
    const library = Context.get(services, Library);
    const setup = Context.get(services, Setup);
    const jobs = Context.get(services, Jobs);
    const videos = Context.get(services, Videos);
    yield* Effect.forkScoped(
      Stream.runForEach(setup.lines, ({ text, kind }) =>
        Plugin.status(text, kind),
      ),
    );
    yield* setup.retry;
    yield* videos.seed(options.seeds ?? []);
    return {
      api: VideoApi.of({
        Videos: ({ '>': after }) => library.videos(after),
        Detail: ({ id, '>': after }) => library.detail(id, after),
        Log: ({ id, '>': after }) => library.log(id, after),
        Create: ({ url, strength }) => videos.create(url, strength),
        Stop: ({ id }) => jobs.stop(id),
        Resume: ({ id }) => jobs.resume(id),
        Delete: ({ id }) => jobs.remove(id),
        MakeClip: ({ id, n }) => jobs.clip(id, n),
        Setup: () => setup.changes,
        RetrySetup: () => setup.retry,
        SetCookies: ({ browser }) => setup.setCookies(browser),
      }),
      tools: VideoTools.of({
        list_videos: () => Effect.map(videos.list, (all) => ({ videos: all })),
        create_video: ({ url, strength }) =>
          videos.createListed(url, strength ?? 'normal'),
        get_summary: ({ id }) => videos.summary(id),
        get_transcript: ({ id, which }) =>
          videos.transcript(id, which ?? 'trimmed'),
      }),
    };
  });

export interface ServeOptions {
  readonly seeds?: ReadonlyArray<SeedVideo>;
}
