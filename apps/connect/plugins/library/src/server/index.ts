import { Clock, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import {
  type Check,
  type KitServices,
  Plugin,
} from '@kestack/connect-plugin/server';
import { type Item, NotALink, type Notes } from '../actions.ts';
import { cleanLink, isVideoLink, sameLink, siteOf, titleOf } from '../links.ts';
import { LibraryPlugin } from '../plugin.ts';
import type { Kind, Want } from '../tables.ts';
import {
  arranged,
  cancelled,
  cutsFor,
  editing,
  firstEdit,
  stopped,
  summaryOf,
  transcriptOf,
} from './editor.ts';
import {
  added,
  edited,
  inTurn,
  found,
  Library,
  listed,
  opened,
  removed,
  sharedOf,
} from './library.ts';
import {
  pageSummaryOf,
  reading,
  readLater,
  textDropped,
  textOf,
  unread,
} from './reader.ts';
import { writeJson } from './json.ts';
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

const wantFor = (kind: Kind, want: Want): Want =>
  kind === 'bookmark' && want === 'download' ? 'ready' : want;

const summaryIn = (item: Item) =>
  item.kind === 'bookmark' ? pageSummaryOf(item) : summaryOf(item.id);

const readAgain = (id: string, change: { readonly want?: Want }) =>
  Effect.gen(function* () {
    const item = yield* edited(id, {
      ...change,
      state: 'queued',
      progress: 0,
      error: null,
    });
    yield* readLater(id);
    return item;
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
      save_item: ({ url, kind, next, folder, want, trim }) =>
        Effect.gen(function* () {
          const link = cleanLink(url);
          if (link === null) return yield* new NotALink({ url });
          const key = sameLink(link);
          const already = (yield* listed).find(
            (item) => sameLink(item.url) === key,
          );
          if (already !== undefined) return already;
          const now = yield* Clock.currentTimeMillis;
          const is = kind ?? (isVideoLink(link) ? 'video' : 'bookmark');
          const keeps = wantFor(is, want ?? 'ready');
          const item = yield* added({
            id: crypto.randomUUID(),
            kind: is,
            want: keeps,
            url: link,
            title: titleOf(link),
            source: siteOf(link),
            about: '',
            picture: null,
            framed: false,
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
            edit:
              is === 'video' ? firstEdit(keeps, trim ?? 'light', now) : null,
          });
          if (is === 'bookmark') yield* readLater(item.id);
          return item;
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
            return yield* readAgain(id, {});
          }
          const { edit } = item;
          return item.state === 'failed' ||
            edit?.state === 'failed' ||
            (edit?.state === 'ready' &&
              (edit.error !== null || edit.missing !== null))
            ? yield* arranged(id, item.want, edit?.choice ?? 'light')
            : item;
        }).pipe(inTurn),
      remove_item: ({ id }) =>
        Effect.andThen(
          Effect.andThen(stopped(id), unread(id)),
          Effect.as(removed(id), { removed: id }),
        ).pipe(inTurn),
      want_item: ({ id, want }) =>
        Effect.gen(function* () {
          const item = yield* found(id);
          const keeps = wantFor(item.kind, want);
          if (keeps === item.want) return item;
          const { files } = yield* Library;
          yield* Effect.ignore(files.remove(sharedOf(id)));
          if (item.kind === 'video')
            return yield* arranged(id, keeps, item.edit?.choice ?? 'light');
          if (keeps === 'ready') return yield* readAgain(id, { want: keeps });
          yield* unread(id);
          yield* textDropped(id);
          return yield* item.state === 'ready'
            ? edited(id, { want: keeps, error: null })
            : readAgain(id, { want: keeps });
        }).pipe(inTurn),
      trim_item: ({ id, choice }) =>
        Effect.flatMap(found(id), (item) =>
          item.kind === 'video'
            ? arranged(id, 'ready', choice)
            : Effect.succeed(item),
        ).pipe(inTurn),
      cancel_trim: ({ id }) => inTurn(cancelled(id)),
      item_transcript: ({ id, version }) =>
        Effect.andThen(found(id), transcriptOf(id, version)),
      item_summary: ({ id }) => Effect.flatMap(found(id), summaryIn),
      item_cuts: ({ id }) => Effect.andThen(found(id), cutsFor(id)),
      item_text: ({ id }) => Effect.flatMap(found(id), textOf),
      item_notes: ({ id, file }) =>
        Effect.gen(function* () {
          const item = yield* found(id);
          const notes: Notes = {
            summary: yield* summaryIn(item),
            original: yield* transcriptOf(id, 'original'),
            trimmed: yield* transcriptOf(id, 'trimmed'),
            cuts: yield* cutsFor(id),
            text: yield* textOf(item),
          };
          if (!file) return { ...notes, url: null };
          const { files } = yield* Library;
          const path = sharedOf(id);
          yield* Effect.orDie(writeJson(files, path, notes));
          return { ...notes, url: files.url(path) };
        }),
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
