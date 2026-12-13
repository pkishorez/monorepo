import {
  Clock,
  Context,
  Effect,
  Fiber,
  Layer,
  Queue,
  Ref,
  Semaphore,
  SubscriptionRef,
} from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import {
  type FilesService,
  Plugin,
  type Status,
} from '@kestack/connect-plugin/server';
import { type Item, ItemNotFound } from '../../actions.ts';
import { libraryTable } from '../../tables.ts';
import { Downloader, Setup } from './services.ts';

const LIST = 'items';

const SETUP_AGAIN = '1 minute';

export type Row = Omit<Item, 'fileUrl' | 'trimmedUrl'>;

type Stored = Entity<Row & { readonly list: string }>;

type Change = Partial<Omit<Row, 'id'>>;

interface Running {
  readonly id: string;
  readonly fiber: Fiber.Fiber<void>;
}

export class Library extends Context.Service<
  Library,
  {
    readonly list: SubscriptionRef.SubscriptionRef<ReadonlyArray<Item>>;
    readonly kick: Queue.Queue<void>;
    readonly running: Ref.Ref<Running | null>;
    readonly finished: Ref.Ref<number>;
    readonly at: Ref.Ref<number | null>;
    readonly turn: Semaphore.Semaphore;
    readonly files: FilesService;
  }
>()('Library/server/Library') {}

export const inTurn = <A, E, R>(change: Effect.Effect<A, E, R>) =>
  Effect.flatMap(Library, ({ turn }) => turn.withPermits(1)(change));

export const folderOf = (id: string) => `items/${id}`;

export const fileOf = (id: string) => `${folderOf(id)}/video.mp4`;

export const soundOf = (id: string) => `${folderOf(id)}/sound.m4a`;

export const sharedOf = (id: string) => `${folderOf(id)}/notes.json`;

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

const itemOf =
  (files: FilesService) =>
  (row: Row): Item => ({
    ...row,
    fileUrl:
      row.file === null || row.want === 'summary' ? null : files.url(row.file),
    trimmedUrl:
      row.edit?.state === 'ready' && row.edit.file !== null
        ? files.url(row.edit.file)
        : null,
  });

const lastPlacedFirst = (items: ReadonlyArray<Item>) =>
  [...items].sort((a, b) => b.placedAt - a.placedAt);

const everyRow = Effect.gen(function* () {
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

export const listed = Effect.flatMap(Library, ({ list }) =>
  SubscriptionRef.get(list),
);

export const found = (id: string) =>
  Effect.flatMap(listed, (videos) => {
    const video = videos.find((each) => each.id === id);
    return video === undefined
      ? Effect.fail(new ItemNotFound({ id }))
      : Effect.succeed(video);
  });

const shown = (video: Item) =>
  Effect.flatMap(Library, ({ list }) =>
    SubscriptionRef.update(list, (videos) =>
      lastPlacedFirst(
        videos.map((each) => (each.id === video.id ? video : each)),
      ),
    ),
  );

export const edited = (id: string, edit: Change) =>
  Effect.gen(function* () {
    const { files } = yield* Library;
    const row = rowOf(
      yield* Effect.orDie(
        libraryTable.entities.items.getAndUpdate({ list: LIST, id }, edit),
      ),
    );
    const video = itemOf(files)(row);
    yield* shown(video);
    return video;
  });

const told = Effect.gen(function* () {
  const { list, finished, at } = yield* Library;
  const fraction = yield* Ref.get(at);
  if (fraction === null) return;
  const done = yield* Ref.get(finished);
  const waiting = (yield* SubscriptionRef.get(list)).filter(
    ({ kind, state }) =>
      kind === 'video' && (state === 'queued' || state === 'downloading'),
  ).length;
  yield* Plugin.status(
    `Downloading ${done + 1} of ${done + Math.max(waiting, 1)} — ${Math.round(fraction * 100)}%`,
  );
});

const downloading = (fraction: number) =>
  Effect.andThen(
    Effect.flatMap(Library, ({ at }) => Ref.set(at, fraction)),
    told,
  );

export const kicked = Effect.flatMap(Library, ({ kick }) =>
  Queue.offer(kick, undefined),
);

export const added = (row: Row) =>
  Effect.gen(function* () {
    const { list, files } = yield* Library;
    yield* Effect.orDie(
      libraryTable.entities.items.insert({ ...row, list: LIST }),
    );
    const video = itemOf(files)(row);
    yield* SubscriptionRef.update(list, (videos) =>
      lastPlacedFirst([video, ...videos]),
    );
    yield* told;
    yield* kicked;
    return video;
  });

const filesOf = (id: string) =>
  Effect.gen(function* () {
    const { files } = yield* Library;
    const kept = yield* Effect.orElseSucceed(
      files.list(folderOf(id)),
      () => [],
    );
    yield* Effect.forEach(
      [...kept, `${fileOf(id)}.writing`, `${soundOf(id)}.writing`],
      (path) => Effect.ignore(files.remove(path)),
      { discard: true },
    );
  });

const halted = (id: string) =>
  Effect.gen(function* () {
    const { running } = yield* Library;
    const now = yield* Ref.get(running);
    if (now !== null && now.id === id) yield* Fiber.interrupt(now.fiber);
  });

export const mediaDropped = (id: string) =>
  Effect.gen(function* () {
    const { files } = yield* Library;
    yield* halted(id);
    yield* Effect.forEach(
      [fileOf(id), soundOf(id)],
      (path) => Effect.ignore(files.remove(path)),
      { discard: true },
    );
  });

export const fetchAgain = (id: string, change: Change) =>
  Effect.gen(function* () {
    yield* mediaDropped(id);
    const video = yield* edited(id, {
      ...change,
      state: 'queued',
      progress: 0,
      error: null,
      file: null,
      size: null,
    });
    yield* kicked;
    return video;
  });

export const removed = (id: string) =>
  Effect.gen(function* () {
    const { list } = yield* Library;
    yield* found(id);
    yield* halted(id);
    yield* Effect.orDie(libraryTable.entities.items.delete({ list: LIST, id }));
    yield* SubscriptionRef.update(list, (videos) =>
      videos.filter((video) => video.id !== id),
    );
    yield* filesOf(id);
    yield* told;
    yield* kicked;
  });

const fetched = (video: Item) =>
  Effect.gen(function* () {
    const { list, files } = yield* Library;
    const downloader = yield* Downloader;
    yield* edited(video.id, { state: 'downloading', progress: 0, error: null });
    yield* downloading(0);
    const info = yield* downloader.info(video.url);
    yield* edited(video.id, {
      title: info.title ?? video.title,
      source: info.channel ?? video.source,
      duration: info.duration,
      picture: info.thumbnail,
      language: info.language ?? null,
    });
    const context = yield* Effect.context<Library | Status>();
    let shownPercent = 0;
    const progress = (fraction: number) => {
      const percent = Math.floor(fraction * 100);
      if (percent === shownPercent) return Effect.void;
      shownPercent = percent;
      return Effect.andThen(
        SubscriptionRef.update(list, (videos) =>
          videos.map((each) =>
            each.id === video.id ? { ...each, progress: percent / 100 } : each,
          ),
        ),
        downloading(fraction),
      ).pipe(Effect.provideContext(context));
    };
    const soundOnly = video.want === 'summary';
    const path = soundOnly ? soundOf(video.id) : fileOf(video.id);
    const size = yield* Effect.scoped(
      Effect.gen(function* () {
        const downloaded = yield* downloader.download(
          video.url,
          { parts: info.parts, soundOnly },
          progress,
        );
        yield* files.write(path, downloaded.bytes);
        return downloaded.size;
      }),
    );
    yield* edited(video.id, {
      state: 'ready',
      progress: 1,
      file: path,
      size,
      readyAt: yield* Clock.currentTimeMillis,
    });
  }).pipe(
    Effect.catchTags({
      DownloadFailed: ({ why }) =>
        edited(video.id, { state: 'failed', progress: 0, error: why }),
      FileFailed: ({ why }) =>
        edited(video.id, {
          state: 'failed',
          progress: 0,
          error: `Its file could not be kept: ${why}`,
        }),
    }),
    Effect.asVoid,
  );

const next = (videos: ReadonlyArray<Item>) =>
  [...videos]
    .filter(({ kind, state }) => kind === 'video' && state === 'queued')
    .sort((a, b) => a.savedAt - b.savedAt)[0] ?? null;

const once = Effect.gen(function* () {
  const { kick, running, finished, at } = yield* Library;
  const setup = yield* Setup;
  const missing = yield* setup.missing;
  if (missing.length > 0) {
    yield* Plugin.status(
      `Needs ${missing.join(' and ')}: ${setup.install(missing)}`,
      'warning',
    );
    yield* Effect.race(Queue.take(kick), Effect.sleep(SETUP_AGAIN));
    return;
  }
  const fiber = yield* inTurn(
    Effect.gen(function* () {
      const video = next(yield* listed);
      if (video === null) return null;
      const started = yield* Effect.forkChild(fetched(video));
      yield* Ref.set(running, { id: video.id, fiber: started });
      return started;
    }),
  );
  if (fiber === null) {
    yield* Ref.set(finished, 0);
    yield* Plugin.status('Ready');
    yield* Queue.take(kick);
    return;
  }
  yield* Fiber.await(fiber);
  yield* Ref.set(running, null);
  yield* Ref.set(at, null);
  yield* Ref.update(finished, (done) => done + 1);
});

export const opened = Layer.effect(
  Library,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its library');
    const files = yield* Plugin.files;
    const rows = yield* Effect.orDie(everyRow);
    const resumed = yield* Effect.forEach(rows, (row) =>
      row.state === 'downloading' || row.edit?.state === 'working'
        ? Effect.map(
            Effect.orDie(
              libraryTable.entities.items.getAndUpdate(
                { list: LIST, id: row.id },
                {
                  ...(row.state === 'downloading'
                    ? { state: 'queued' as const, progress: 0 }
                    : {}),
                  ...(row.edit?.state === 'working'
                    ? { edit: { ...row.edit, state: 'queued' as const } }
                    : {}),
                },
              ),
            ),
            rowOf,
          )
        : Effect.succeed(row),
    );
    const library = {
      list: yield* SubscriptionRef.make<ReadonlyArray<Item>>(
        lastPlacedFirst(resumed.map(itemOf(files))),
      ),
      kick: yield* Queue.unbounded<void>(),
      running: yield* Ref.make<Running | null>(null),
      finished: yield* Ref.make(0),
      at: yield* Ref.make<number | null>(null),
      turn: yield* Semaphore.make(1),
      files,
    };
    yield* Effect.forkScoped(
      Effect.forever(once).pipe(Effect.provideService(Library, library)),
    );
    return library;
  }),
);
