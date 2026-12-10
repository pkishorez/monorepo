import { Clock, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { type KitServices, Plugin } from '@kestack/connect-plugin/server';
import { NotALink } from '../actions.ts';
import { VideoPlugin } from '../plugin.ts';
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
import type { Downloader, Setup } from './services.ts';
import { onPath, ytDlp } from './yt-dlp.ts';

const titleOf = (link: string) => {
  const url = new URL(link);
  return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`;
};

export const videoServer = <R extends KitServices<typeof VideoPlugin>>(
  services: Layer.Layer<Downloader | Setup, never, R>,
) =>
  Plugin.server(VideoPlugin, {
    layer: opened.pipe(Layer.provideMerge(services)),
    handlers: {
      save_video: ({ url }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const key = sameVideo(link);
          const already = (yield* listed).find(
            (video) => sameVideo(video.url) === key,
          );
          if (already !== undefined) return already;
          return yield* added({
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
          });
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
      remove_video: ({ id }) => Effect.as(removed(id), { removed: id }),
      watch: () =>
        Stream.unwrap(
          Effect.map(Library, ({ list }) => SubscriptionRef.changes(list)),
        ),
    },
  });

export default videoServer(Layer.merge(ytDlp, onPath));
