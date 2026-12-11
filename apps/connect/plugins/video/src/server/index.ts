import { Clock, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import {
  type Check,
  type KitServices,
  Plugin,
} from '@kestack/connect-plugin/server';
import { NotALink } from '../actions.ts';
import { VideoPlugin } from '../plugin.ts';
import {
  cancelled,
  editing,
  stopped,
  summaryOf,
  transcriptOf,
  trimAsked,
} from './editor.ts';
import {
  added,
  edited,
  found,
  kicked,
  Library,
  listed,
  opened,
  removed,
} from './library.ts';
import { cleanLink, sameVideo } from './links.ts';
import {
  type Downloader,
  type Ears,
  type Judge,
  type Setup,
  TOOLS,
  type Workshop,
} from './services.ts';
import { claude } from './claude.ts';
import { ffmpeg } from './ffmpeg.ts';
import { sherpa } from './sherpa.ts';
import { installLine, onPath, ytDlp } from './yt-dlp.ts';

const titleOf = (link: string) => {
  const url = new URL(link);
  return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`;
};

export const videoServer = <R extends KitServices<typeof VideoPlugin>>(
  services: Layer.Layer<Downloader | Setup | Workshop | Ears | Judge, never, R>,
  checks: ReadonlyArray<Check> = [],
) =>
  Plugin.server(VideoPlugin, {
    checks,
    layer: editing.pipe(
      Layer.provideMerge(opened),
      Layer.provideMerge(services),
    ),
    handlers: {
      save_video: ({ url, trim }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const key = sameVideo(link);
          const already = (yield* listed).find(
            (video) => sameVideo(video.url) === key,
          );
          if (already !== undefined)
            return trim === undefined ||
              (already.edit !== null && already.edit !== undefined)
              ? already
              : yield* Effect.orDie(trimAsked(already.id, trim));
          const saved = yield* added({
            id: crypto.randomUUID(),
            url: link,
            title: titleOf(link),
            channel: null,
            duration: null,
            thumbnail: null,
            state: 'queued',
            progress: 0,
            error: null,
            file: null,
            size: null,
            savedAt: yield* Clock.currentTimeMillis,
            readyAt: null,
            edit: null,
            language: null,
          });
          return trim === undefined
            ? saved
            : yield* Effect.orDie(trimAsked(saved.id, trim));
        }),
      list_videos: () => Effect.map(listed, (videos) => ({ videos })),
      video_info: ({ id }) => found(id),
      retry_video: ({ id }) =>
        Effect.gen(function* () {
          const video = yield* found(id);
          if (video.state !== 'failed') return video;
          const queued = yield* edited(id, {
            state: 'queued',
            progress: 0,
            error: null,
          });
          yield* kicked;
          return queued;
        }),
      remove_video: ({ id }) =>
        Effect.andThen(stopped(id), Effect.as(removed(id), { removed: id })),
      trim_video: ({ id, choice }) => trimAsked(id, choice),
      cancel_trim: ({ id }) => cancelled(id),
      video_transcript: ({ id, version }) =>
        Effect.andThen(found(id), transcriptOf(id, version)),
      video_summary: ({ id }) => Effect.andThen(found(id), summaryOf(id)),
      watch: () =>
        Stream.unwrap(
          Effect.map(Library, ({ list }) => SubscriptionRef.changes(list)),
        ),
    },
  });

export default videoServer(
  Layer.mergeAll(ytDlp, onPath, ffmpeg, sherpa(), claude),
  TOOLS.map((tool) =>
    Plugin.hasProgram(
      tool,
      `${tool} is not installed. Run: ${installLine(process.platform, [tool])}`,
    ),
  ),
);
