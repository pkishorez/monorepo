import {
  Clock,
  Context,
  Effect,
  Fiber,
  Layer,
  Queue,
  Ref,
  SubscriptionRef,
} from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import {
  type FilesService,
  Plugin,
  type Status,
} from '@kestack/connect-plugin/server';
import { type Video, VideoNotFound } from '../actions.ts';
import { type Edit, videosTable } from '../tables.ts';
import { Downloader, Setup } from './services.ts';

const LIST = 'videos';

const SETUP_AGAIN = '1 minute';

export type Row = Omit<
  Video,
  'fileUrl' | 'trimmedUrl' | 'edit' | 'language'
> & {
  readonly edit: Edit | null;
  readonly language: string | null;
};

type Stored = Entity<Row & { readonly list: string }>;

type Change = Partial<Omit<Row, 'id'>>;

interface Running {
  readonly id: string;
  readonly fiber: Fiber.Fiber<void>;
}

export class Library extends Context.Service<
  Library,
  {
    readonly list: SubscriptionRef.SubscriptionRef<ReadonlyArray<Video>>;
    readonly kick: Queue.Queue<void>;
    readonly running: Ref.Ref<Running | null>;
    readonly finished: Ref.Ref<number>;
    readonly at: Ref.Ref<number | null>;
    readonly files: FilesService;
  }
>()('Video/server/Library') {}

export const fileOf = (id: string) => `videos/${id}/video.mp4`;

const rowOf = ({ value }: Stored): Row => ({
  id: value.id,
  url: value.url,
  title: value.title,
  channel: value.channel,
  duration: value.duration,
  thumbnail: value.thumbnail,
  state: value.state,
  progress: value.progress,
  error: value.error,
  file: value.file,
  size: value.size,
  savedAt: value.savedAt,
  readyAt: value.readyAt,
  edit: value.edit,
  language: value.language,
});

const videoOf =
  (files: FilesService) =>
  (row: Row): Video => ({
    ...row,
    fileUrl: row.file === null ? null : files.url(row.file),
    trimmedUrl:
      row.edit?.state === 'ready' && row.edit.file !== null
        ? files.url(row.edit.file)
        : null,
  });

const newestFirst = (videos: ReadonlyArray<Video>) =>
  [...videos].sort((a, b) => b.savedAt - a.savedAt);

const everyRow = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* videosTable.entities.videos.query(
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
      ? Effect.fail(new VideoNotFound({ id }))
      : Effect.succeed(video);
  });

const shown = (video: Video) =>
  Effect.flatMap(Library, ({ list }) =>
    SubscriptionRef.update(list, (videos) =>
      videos.map((each) => (each.id === video.id ? video : each)),
    ),
  );

export const edited = (id: string, edit: Change) =>
  Effect.gen(function* () {
    const { files } = yield* Library;
    const row = rowOf(
      yield* Effect.orDie(
        videosTable.entities.videos.getAndUpdate({ list: LIST, id }, edit),
      ),
    );
    const video = videoOf(files)(row);
    yield* shown(video);
    return video;
  });

const told = Effect.gen(function* () {
  const { list, finished, at } = yield* Library;
  const fraction = yield* Ref.get(at);
  if (fraction === null) return;
  const done = yield* Ref.get(finished);
  const waiting = (yield* SubscriptionRef.get(list)).filter(
    ({ state }) => state === 'queued' || state === 'downloading',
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
      videosTable.entities.videos.insert({ ...row, list: LIST }),
    );
    const video = videoOf(files)(row);
    yield* SubscriptionRef.update(list, (videos) =>
      newestFirst([video, ...videos]),
    );
    yield* told;
    yield* kicked;
    return video;
  });

const filesOf = (id: string) =>
  Effect.gen(function* () {
    const { files } = yield* Library;
    const kept = yield* Effect.orElseSucceed(
      files.list(`videos/${id}`),
      () => [],
    );
    yield* Effect.forEach(
      [...kept, `${fileOf(id)}.writing`],
      (path) => Effect.ignore(files.remove(path)),
      { discard: true },
    );
  });

export const removed = (id: string) =>
  Effect.gen(function* () {
    const { list, running } = yield* Library;
    yield* found(id);
    const now = yield* Ref.get(running);
    if (now !== null && now.id === id) yield* Fiber.interrupt(now.fiber);
    yield* Effect.orDie(videosTable.entities.videos.delete({ list: LIST, id }));
    yield* SubscriptionRef.update(list, (videos) =>
      videos.filter((video) => video.id !== id),
    );
    yield* filesOf(id);
    yield* told;
    yield* kicked;
  });

const fetched = (video: Video) =>
  Effect.gen(function* () {
    const { list, files } = yield* Library;
    const downloader = yield* Downloader;
    yield* edited(video.id, { state: 'downloading', progress: 0, error: null });
    yield* downloading(0);
    const info = yield* downloader.info(video.url);
    yield* edited(video.id, {
      title: info.title ?? video.title,
      channel: info.channel,
      duration: info.duration,
      thumbnail: info.thumbnail,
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
    const path = fileOf(video.id);
    const size = yield* Effect.scoped(
      Effect.gen(function* () {
        const downloaded = yield* downloader.download(
          video.url,
          info.parts,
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

const next = (videos: ReadonlyArray<Video>) =>
  [...videos]
    .filter(({ state }) => state === 'queued')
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
  const video = next(yield* listed);
  if (video === null) {
    yield* Ref.set(finished, 0);
    yield* Plugin.status('Ready');
    yield* Queue.take(kick);
    return;
  }
  const fiber = yield* Effect.forkChild(fetched(video));
  yield* Ref.set(running, { id: video.id, fiber });
  yield* Fiber.await(fiber);
  yield* Ref.set(running, null);
  yield* Ref.set(at, null);
  yield* Ref.update(finished, (done) => done + 1);
});

export const opened = Layer.effect(
  Library,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its videos');
    const files = yield* Plugin.files;
    const rows = yield* Effect.orDie(everyRow);
    const resumed = yield* Effect.forEach(rows, (row) =>
      row.state === 'downloading' || row.edit?.state === 'working'
        ? Effect.map(
            Effect.orDie(
              videosTable.entities.videos.getAndUpdate(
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
      list: yield* SubscriptionRef.make<ReadonlyArray<Video>>(
        newestFirst(resumed.map(videoOf(files))),
      ),
      kick: yield* Queue.unbounded<void>(),
      running: yield* Ref.make<Running | null>(null),
      finished: yield* Ref.make(0),
      at: yield* Ref.make<number | null>(null),
      files,
    };
    yield* Effect.forkScoped(
      Effect.forever(once).pipe(Effect.provideService(Library, library)),
    );
    return library;
  }),
);
