import { Clock, Context, Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { FilesService } from '@kestack/connect-plugin/server';
import type { Item, Notes } from '../../../../actions.ts';
import { libraryTable } from '../../../../tables.ts';
import { writeJson } from './json.ts';
import { Downloader } from '../../downloader/contract/index.ts';
import { Pages } from '../../pages/contract/index.ts';
import { type Fetching, type Row, ShelfFailed } from '../contract/index.ts';

const LIST = 'items';

type Stored = Entity<Row & { readonly list: string }>;

export class Library extends Context.Service<
  Library,
  { readonly files: FilesService }
>()('Library/server/Library') {}

export const folderOf = (id: string) => `items/${id}`;

export const fileOf = (id: string) => `${folderOf(id)}/video.mp4`;

export const soundOf = (id: string) => `${folderOf(id)}/sound.m4a`;

export const sharedOf = (id: string) => `${folderOf(id)}/notes.json`;

export const pictureOf = (id: string) => `${folderOf(id)}/picture`;

export const filesOf = Effect.map(Library, ({ files }) => files);

const rowOf = ({ value }: Stored): Row => ({
  id: value.id,
  kind: value.kind,
  want: value.want,
  url: value.url,
  title: value.title,
  source: value.source,
  about: value.about,
  picture: value.picture,
  framed: value.framed,
  next: value.next,
  folder: value.folder,
  placedAt: value.placedAt,
  watched: value.watched,
  savedAt: value.savedAt,
  readyAt: value.readyAt,
  state: value.state,
  progress: value.progress,
  error: value.error,
  duration: value.duration,
  language: value.language,
  file: value.file,
  size: value.size,
  edit: value.edit,
});

export const itemOf =
  (files: FilesService) =>
  (row: Row): Item => ({
    ...row,
    fileUrl:
      row.file === null || row.want === 'summary' ? null : files.url(row.file),
    trimmedUrl:
      row.edit?.state === 'ready' && row.edit.file !== null
        ? files.url(row.edit.file)
        : null,
    pictureUrl: row.picture === null ? null : files.url(pictureOf(row.id)),
  });

export const pictureKept = (id: string, url: string | null) =>
  url === null
    ? Effect.void
    : Effect.gen(function* () {
        const files = yield* filesOf;
        const { bytes } = yield* Effect.flatMap(Pages, (pages) =>
          pages.picture(url),
        );
        yield* files.write(pictureOf(id), bytes);
      }).pipe(Effect.ignore);

export const everyRow = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* libraryTable.entities.items.query(
      'primary',
      { pk: { list: LIST }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return found.filter(({ meta }) => meta._d !== true).map(rowOf);
});

const failedAs =
  (what: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.mapError(
      effect,
      (error) =>
        new ShelfFailed({
          why: `${what}: ${error instanceof Error ? error.message : String(error)}`,
        }),
    );

const isReason =
  (tag: string) =>
  (error: unknown): boolean =>
    typeof error === 'object' &&
    error !== null &&
    'reason' in error &&
    typeof error.reason === 'object' &&
    error.reason !== null &&
    '_tag' in error.reason &&
    error.reason._tag === tag;

export const rowKept = (row: Row, write: 'insert' | 'update') => {
  const { id, ...change } = row;
  const updated = Effect.asVoid(
    libraryTable.entities.items.getAndUpdate({ list: LIST, id }, change),
  );
  return (
    write === 'insert'
      ? Effect.asVoid(
          libraryTable.entities.items.insert({ ...row, list: LIST }),
        ).pipe(Effect.catchIf(isReason('ItemAlreadyExists'), () => updated))
      : updated
  ).pipe(failedAs('Its row could not be kept'));
};

export const forgotten = (id: string) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    const kept = yield* Effect.orElseSucceed(
      files.list(folderOf(id)),
      () => [],
    );
    yield* Effect.forEach(
      [...kept, `${fileOf(id)}.writing`, `${soundOf(id)}.writing`],
      (path) => Effect.ignore(files.remove(path)),
      { discard: true },
    );
    yield* libraryTable.entities.items.delete({ list: LIST, id }).pipe(
      Effect.asVoid,
      Effect.catchIf(isReason('NoItemToUpdate'), () => Effect.void),
      failedAs('Its row could not be removed'),
    );
  });

export const shared = (id: string, notes: Notes) =>
  Effect.flatMap(filesOf, (files) =>
    writeJson(files, sharedOf(id), notes).pipe(
      failedAs('Its notes could not be kept'),
    ),
  );

export const mediaDropped = (id: string) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    yield* Effect.forEach(
      [fileOf(id), soundOf(id)],
      (path) => Effect.ignore(files.remove(path)),
      { discard: true },
    );
  });

export const fetched = (row: Row, told: Fetching) =>
  Effect.gen(function* () {
    const files = yield* filesOf;
    const downloader = yield* Downloader;
    yield* told.started;
    const info = yield* downloader.info(row.url);
    yield* told.described({
      title: info.title ?? row.title,
      source: info.channel ?? row.source,
      duration: info.duration,
      picture: info.thumbnail,
      language: info.language ?? null,
    });
    yield* pictureKept(row.id, info.thumbnail);
    let shownPercent = -1;
    const progress = (fraction: number) => {
      const percent = Math.floor(fraction * 100);
      if (percent === shownPercent) return Effect.void;
      shownPercent = percent;
      return told.progressed(fraction);
    };
    const soundOnly = row.want === 'summary';
    const path = soundOnly ? soundOf(row.id) : fileOf(row.id);
    const size = yield* Effect.scoped(
      Effect.gen(function* () {
        const downloaded = yield* downloader.download(
          row.url,
          { parts: info.parts, soundOnly },
          progress,
        );
        yield* files.write(path, downloaded.bytes);
        return downloaded.size;
      }),
    );
    yield* told.downloaded({
      file: path,
      size,
      readyAt: yield* Clock.currentTimeMillis,
    });
  }).pipe(
    Effect.catchTags({
      DownloadFailed: ({ why }) => told.failed(why),
      FileFailed: ({ why }) =>
        told.failed(`Its file could not be kept: ${why}`),
    }),
  );
