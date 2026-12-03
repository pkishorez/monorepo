import { Clock, Effect, PubSub, Semaphore, Stream } from 'effect';
import { type Entity, nextUlid } from '@kestack/std-toolkit/core';
import {
  DatabaseError,
  type QueryPage,
  StdTable,
  type StdTableService,
} from '@kestack/std-toolkit/db';
import {
  Detail,
  LogLine,
  STEPS,
  type Strength,
  Video,
  VideoNotFound,
} from '../plugin.ts';

const definition = StdTable.define('video')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const videos = definition
  .entity(Video)
  .primary()
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

const details = definition.entity(Detail).primary().build();

const logs = definition
  .entity(LogLine)
  .primary({ pk: ['video'] })
  .index('LSI1', 'byUpdate', { sk: ['_u'] })
  .build();

export const videoTable = StdTable.make(definition, { videos, details, logs });

type Table = StdTableService<'video'>;
type Read<T> = Effect.Effect<QueryPage<Entity<T>>, DatabaseError, Table>;

export type VideoPatch = Partial<Omit<Video, 'id' | 'createdAt'>>;

export type DetailPatch = Partial<Omit<Detail, 'id' | 'updatedAt'>>;

const isLive = <T>({ meta }: Entity<T>) => meta._d !== true;

const everyAfter = <T>(
  read: (after: Entity<T> | null) => Read<T>,
  after: Entity<T> | null,
) =>
  Effect.gen(function* () {
    const found: Array<Entity<T>> = [];
    let cursor = after;
    while (true) {
      const { items, hasMore } = yield* read(cursor);
      found.push(...items);
      cursor = items.at(-1) ?? cursor;
      if (!hasMore || items.length === 0) return found;
    }
  });

const pageAfter = <T>(after: Entity<T> | null) =>
  after === null ? {} : { after };

const videosAfter = (after: Entity<Video> | null) =>
  videoTable.videos.query('byUpdate', { pk: {}, '>=': null }, pageAfter(after));

const logAfter = (video: string) => (after: Entity<LogLine> | null) =>
  videoTable.logs.query(
    'byUpdate',
    { pk: { video }, '>=': null },
    pageAfter(after),
  );

export const freshVideo = (
  id: string,
  url: string,
  strength: Strength,
  now: number,
): Video => ({
  id,
  url,
  title: null,
  channel: null,
  duration: null,
  strength,
  state: 'queued',
  waiting: null,
  steps: STEPS.map((step) => ({ step, state: 'pending', progress: null })),
  latest: null,
  error: null,
  result: null,
  assets: {
    thumbnail: null,
    video: null,
    original: null,
    transcript: null,
    transcriptFull: null,
    summary: null,
  },
  bytes: 0,
  createdAt: now,
  updatedAt: now,
});

export const openLibrary = Effect.gen(function* () {
  const table = yield* Effect.context<Table>();
  const videosChanged = yield* PubSub.unbounded<void>();
  const logChanged = yield* PubSub.unbounded<string>();
  const detailChanged = yield* PubSub.unbounded<string>();
  const lock = yield* Semaphore.make(1);

  const over = <A, E>(
    effect: Effect.Effect<A, E | DatabaseError, Table>,
  ): Effect.Effect<A, Exclude<E, DatabaseError>> =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as Effect.Effect<A, Exclude<E, DatabaseError>>;

  const synced =
    <T, K>(
      changes: PubSub.PubSub<K>,
      mine: (key: K) => boolean,
      read: (after: Entity<T> | null) => Read<T>,
    ) =>
    (after: Entity<T> | null): Stream.Stream<ReadonlyArray<Entity<T>>> =>
      Stream.unwrap(
        Effect.map(PubSub.subscribe(changes), (subscription) => {
          let cursor = after;
          const next = Effect.suspend(() =>
            Effect.map(over(everyAfter(read, cursor)), (items) => {
              cursor = items.at(-1) ?? cursor;
              return items;
            }),
          );
          return Stream.concat(
            Stream.fromEffect(next),
            Stream.fromSubscription(subscription).pipe(
              Stream.filter(mine),
              Stream.mapEffect(() => next),
              Stream.filter((items) => items.length > 0),
            ),
          );
        }),
      );

  const found = (id: string) =>
    over(videoTable.videos.get({ id })).pipe(
      Effect.map((entity) =>
        entity === null || !isLive(entity) ? null : entity.value,
      ),
    );

  const get = (id: string) =>
    Effect.flatMap(found(id), (video) =>
      video === null
        ? Effect.fail(new VideoNotFound({ id }))
        : Effect.succeed(video),
    );

  const told = Effect.asVoid(PubSub.publish(videosChanged, undefined));

  const update = (id: string, change: (video: Video) => VideoPatch) =>
    lock.withPermits(1)(
      Effect.gen(function* () {
        const video = yield* get(id);
        const now = yield* Clock.currentTimeMillis;
        const written = yield* over(
          videoTable.videos.getAndUpdate(
            { id },
            { ...change(video), updatedAt: now },
          ),
        );
        yield* told;
        return written;
      }),
    );

  const say = (
    id: string,
    step: string,
    text: string,
    label: string | null = null,
  ) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      yield* over(
        videoTable.logs.insert({
          id: yield* nextUlid,
          video: id,
          at: now,
          step,
          label,
          text,
        }),
      );
      yield* PubSub.publish(logChanged, id);
    });

  const detailOf = (id: string) => over(videoTable.details.get({ id }));

  const detail = (
    id: string,
    after: Entity<Detail> | null,
  ): Stream.Stream<ReadonlyArray<Entity<Detail>>> =>
    Stream.unwrap(
      Effect.map(PubSub.subscribe(detailChanged), (subscription) => {
        let seen = after?.meta._u ?? '';
        const next = Effect.map(detailOf(id), (found) => {
          if (found === null || found.meta._u <= seen) return [];
          seen = found.meta._u;
          return [found];
        });
        return Stream.concat(
          Stream.fromEffect(next),
          Stream.fromSubscription(subscription).pipe(
            Stream.filter((changed) => changed === id),
            Stream.mapEffect(() => next),
            Stream.filter((items) => items.length > 0),
          ),
        );
      }),
    );

  const setDetail = (id: string, patch: DetailPatch) =>
    lock.withPermits(1)(
      Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;
        const existing = yield* detailOf(id);
        if (existing === null)
          yield* over(
            videoTable.details.insert({
              id,
              transcript: null,
              summary: null,
              cuts: null,
              ...patch,
              updatedAt: now,
            }),
          );
        else {
          const gone = existing.meta._d === true;
          if (gone) yield* over(videoTable.details.restore({ id }));
          const fresh = gone
            ? { transcript: null, summary: null, cuts: null }
            : {};
          yield* over(
            videoTable.details.getAndUpdate(
              { id },
              { ...fresh, ...patch, updatedAt: now },
            ),
          );
        }
        yield* PubSub.publish(detailChanged, id);
      }),
    );

  return {
    videos: synced(videosChanged, () => true, videosAfter),
    detail,
    detailNow: (id: string) =>
      Effect.map(detailOf(id), (found) =>
        found === null || !isLive(found) ? null : found.value,
      ),
    setDetail,
    log: (id: string, after: Entity<LogLine> | null) =>
      synced(logChanged, (changed) => changed === id, logAfter(id))(after),
    all: over(everyAfter(videosAfter, null)).pipe(
      Effect.map((entities) =>
        entities
          .filter(isLive)
          .map(({ value }) => value)
          .sort((a, b) => b.createdAt - a.createdAt),
      ),
    ),
    found,
    get,
    entity: (id: string) =>
      over(videoTable.videos.get({ id })).pipe(
        Effect.flatMap((entity) =>
          entity === null || !isLive(entity)
            ? Effect.fail(new VideoNotFound({ id }))
            : Effect.succeed(entity),
        ),
      ),
    create: (video: Video) =>
      lock.withPermits(1)(
        Effect.gen(function* () {
          const existing = yield* over(videoTable.videos.get({ id: video.id }));
          if (existing === null) {
            const written = yield* over(videoTable.videos.insert(video));
            yield* told;
            return written;
          }
          yield* over(videoTable.videos.restore({ id: video.id }));
          const { id: _, ...rest } = video;
          const written = yield* over(
            videoTable.videos.getAndUpdate({ id: video.id }, rest),
          );
          yield* told;
          return written;
        }),
      ),
    update,
    say,
    remove: (id: string) =>
      lock.withPermits(1)(
        Effect.gen(function* () {
          const lines = yield* over(everyAfter(logAfter(id), null));
          yield* Effect.forEach(lines.filter(isLive), ({ value }) =>
            over(videoTable.logs.delete({ video: id, id: value.id })),
          );
          const known = yield* detailOf(id);
          if (known !== null && isLive(known))
            yield* over(videoTable.details.delete({ id }));
          yield* over(videoTable.videos.delete({ id }));
          yield* told;
          yield* PubSub.publish(logChanged, id);
          yield* PubSub.publish(detailChanged, id);
        }),
      ),
  };
});

export type Library = Effect.Success<typeof openLibrary>;
