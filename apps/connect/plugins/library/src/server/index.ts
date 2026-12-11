import { Clock, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import {
  type Check,
  type KitServices,
  Plugin,
} from '@kestack/connect-plugin/server';
import { type Item, NotALink } from '../actions.ts';
import { cleanLink, isVideoLink, sameLink, siteOf, titleOf } from '../links.ts';
import { LibraryPlugin } from '../plugin.ts';
import {
  cancelled,
  cutsFor,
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
import { pageSummaryOf, reading, readLater, unread } from './reader.ts';
import {
  type Downloader,
  type Ears,
  type Judge,
  type Pages,
  type Setup,
  TOOLS,
  type Workshop,
} from './services.ts';
import { claude } from './claude.ts';
import { ffmpeg } from './ffmpeg.ts';
import { pagesOver } from './pages.ts';
import { sherpa } from './sherpa.ts';
import { installLine, onPath, ytDlp } from './yt-dlp.ts';

const sameFolder = (one: string | null, other: string | null) =>
  one?.toLowerCase() === other?.toLowerCase();

const spelled = (folder: string | null) =>
  Effect.map(
    listed,
    (items) =>
      items.find((item) => folder !== null && sameFolder(item.folder, folder))
        ?.folder ?? folder,
  );

const matches = (item: Item, words: ReadonlyArray<string>) => {
  const text =
    `${item.title} ${item.source} ${item.folder ?? ''} ${item.about} ${item.url}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

const moved = (
  id: string,
  given: { readonly next?: boolean; readonly folder?: string | null },
) =>
  Effect.gen(function* () {
    const item = yield* found(id);
    const next = given.next ?? item.next;
    const folder =
      given.folder === undefined ? item.folder : yield* spelled(given.folder);
    return next === item.next && folder === item.folder
      ? item
      : yield* edited(id, {
          next,
          folder,
          placedAt: yield* Clock.currentTimeMillis,
        });
  });

export const libraryServer = <R extends KitServices<typeof LibraryPlugin>>(
  services: Layer.Layer<
    Downloader | Setup | Workshop | Ears | Judge | Pages,
    never,
    R
  >,
  checks: ReadonlyArray<Check> = [],
) =>
  Plugin.server(LibraryPlugin, {
    checks,
    layer: Layer.merge(editing, reading).pipe(
      Layer.provideMerge(opened),
      Layer.provideMerge(services),
    ),
    handlers: {
      save_item: ({ url, kind, next, folder, trim }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const key = sameLink(link);
          const already = (yield* listed).find(
            (item) => sameLink(item.url) === key,
          );
          if (already !== undefined) return already;
          const now = yield* Clock.currentTimeMillis;
          const item = yield* added({
            id: crypto.randomUUID(),
            kind: kind ?? (isVideoLink(link) ? 'video' : 'bookmark'),
            url: link,
            title: titleOf(link),
            source: siteOf(link),
            about: '',
            picture: null,
            next: next ?? true,
            folder: yield* spelled(folder ?? null),
            placedAt: now,
            watched: 0,
            savedAt: now,
            readyAt: null,
            state: 'queued',
            progress: 0,
            error: null,
            duration: null,
            language: null,
            file: null,
            size: null,
            edit: null,
          });
          if (item.kind === 'bookmark') {
            yield* readLater(item.id);
            return item;
          }
          return trim === 'none'
            ? item
            : yield* Effect.orDie(trimAsked(item.id, trim ?? 'normal'));
        }),
      list_items: ({ next, folder, text }) =>
        Effect.map(listed, (items) => {
          const words = (text ?? '').toLowerCase().split(/\s+/);
          return {
            items: items.filter(
              (item) =>
                (next === undefined || item.next === next) &&
                (folder === undefined || sameFolder(item.folder, folder)) &&
                matches(item, words),
            ),
          };
        }),
      item_info: ({ id }) => found(id),
      move_item: ({ id, ...given }) => moved(id, given),
      rename_folder: ({ from, to }) =>
        Effect.gen(function* () {
          const name = sameFolder(from, to) ? to : yield* spelled(to);
          const inside = (yield* listed).filter((item) =>
            sameFolder(item.folder, from),
          );
          return {
            items: yield* Effect.forEach(inside, ({ id }) =>
              edited(id, { folder: name }),
            ),
          };
        }),
      watched_item: ({ id, watched }) =>
        Effect.andThen(found(id), edited(id, { watched })),
      retry_item: ({ id }) =>
        Effect.gen(function* () {
          const item = yield* found(id);
          if (item.kind === 'bookmark') {
            const again = yield* edited(id, {
              state: 'queued',
              progress: 0,
              error: null,
            });
            yield* readLater(id);
            return again;
          }
          if (item.state !== 'failed') return item;
          const queued = yield* edited(id, {
            state: 'queued',
            progress: 0,
            error: null,
            edit:
              item.edit?.state === 'failed'
                ? {
                    ...item.edit,
                    state: 'queued',
                    step: 'waiting',
                    error: null,
                  }
                : item.edit,
          });
          yield* kicked;
          return queued;
        }),
      remove_item: ({ id }) =>
        Effect.andThen(
          Effect.andThen(stopped(id), unread(id)),
          Effect.as(removed(id), { removed: id }),
        ),
      trim_item: ({ id, choice }) => trimAsked(id, choice),
      cancel_trim: ({ id }) => cancelled(id),
      item_transcript: ({ id, version }) =>
        Effect.andThen(found(id), transcriptOf(id, version)),
      item_summary: ({ id }) =>
        Effect.flatMap(found(id), (item) =>
          item.kind === 'bookmark' ? pageSummaryOf(item) : summaryOf(id),
        ),
      item_cuts: ({ id }) => Effect.andThen(found(id), cutsFor(id)),
      watch: () =>
        Stream.unwrap(
          Effect.map(Library, ({ list }) => SubscriptionRef.changes(list)),
        ),
    },
  });

export default libraryServer(
  Layer.mergeAll(
    ytDlp,
    onPath,
    ffmpeg,
    sherpa(),
    claude,
    pagesOver((url, init) => globalThis.fetch(url, init)),
  ),
  TOOLS.map((tool) =>
    Plugin.hasProgram(
      tool,
      `${tool} is not installed. Run: ${installLine(process.platform, [tool])}`,
    ),
  ),
);
