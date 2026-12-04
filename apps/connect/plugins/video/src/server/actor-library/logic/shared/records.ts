import { Array as Arr, Clock, Effect, Stream } from 'effect';
import { type Entity, nextUlid } from '@kestack/std-toolkit/core';
import { DatabaseError, type QueryPage } from '@kestack/std-toolkit/db';
import {
  type Detail,
  type LogLine,
  type Step,
  type Video,
  VideoNotFound,
} from '../../../../contract/index.ts';
import { type VideoTable, videoTable } from '../../../db/index.ts';
import { isActive, settled, where, withStep } from './steps.ts';

export type VideoPatch = Partial<Omit<Video, 'id' | 'createdAt'>>;

export type DetailPatch = Partial<Omit<Detail, 'id' | 'updatedAt'>>;

type Read<T> = Effect.Effect<QueryPage<Entity<T>>, DatabaseError, VideoTable>;

const isLive = <T>({ meta }: Entity<T>) => meta._d !== true;

const RETRIES = 20;

const orDie = <A, E, R>(
  effect: Effect.Effect<A, E | DatabaseError, R>,
): Effect.Effect<A, Exclude<E, DatabaseError>, R> =>
  effect.pipe(
    Effect.catchIf(
      (error): error is DatabaseError => error instanceof DatabaseError,
      Effect.die,
    ),
  ) as Effect.Effect<A, Exclude<E, DatabaseError>, R>;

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

const following = <A, R>(
  changes: Stream.Stream<unknown>,
  next: Effect.Effect<ReadonlyArray<A>, never, R>,
): Stream.Stream<ReadonlyArray<A>, never, R> =>
  Stream.unwrap(
    Effect.map(Stream.toPull(changes), (pull) =>
      Stream.concat(
        Stream.fromEffect(next),
        Stream.fromPull(Effect.succeed(pull)).pipe(
          Stream.mapEffect(() => next),
          Stream.filter((items) => items.length > 0),
        ),
      ),
    ),
  );

const synced = <T>(
  changes: Stream.Stream<unknown>,
  read: (after: Entity<T> | null) => Read<T>,
  after: Entity<T> | null,
) => {
  let cursor = after;
  return following(
    changes,
    Effect.suspend(() =>
      Effect.map(orDie(everyAfter(read, cursor)), (items) => {
        cursor = items.at(-1) ?? cursor;
        return items;
      }),
    ),
  );
};

const videos = (after: Entity<Video> | null) =>
  synced(videoTable.videos.subscribe(), videosAfter, after);

const log = (id: string, after: Entity<LogLine> | null) =>
  synced(videoTable.logs.subscribe({ video: id }), logAfter(id), after);

const detailOf = (id: string) => orDie(videoTable.details.get({ id }));

const detail = (id: string, after: Entity<Detail> | null) => {
  let seen = after?.meta._u ?? '';
  return following(
    videoTable.details.subscribe({ id }),
    Effect.map(detailOf(id), (found) => {
      if (found === null || found.meta._u <= seen) return [];
      seen = found.meta._u;
      return [found];
    }),
  );
};

const detailNow = (id: string) =>
  Effect.map(detailOf(id), (found) =>
    found === null || !isLive(found) ? null : found.value,
  );

const all = orDie(everyAfter(videosAfter, null)).pipe(
  Effect.map((entities) =>
    entities
      .filter(isLive)
      .map(({ value }) => value)
      .sort((a, b) => b.createdAt - a.createdAt),
  ),
);

const activeIds = Effect.map(all, (videos) =>
  videos
    .filter(isActive)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(({ id }) => id),
);

const queue = following(
  videoTable.videos.subscribe(),
  Effect.map(activeIds, (ids) => [ids]),
).pipe(
  Stream.flattenIterable,
  Stream.changesWith(Arr.makeEquivalence((a: string, b: string) => a === b)),
);

const found = (id: string) =>
  orDie(videoTable.videos.get({ id })).pipe(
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

const entity = (id: string) =>
  orDie(videoTable.videos.get({ id })).pipe(
    Effect.flatMap((found) =>
      found === null || !isLive(found)
        ? Effect.fail(new VideoNotFound({ id }))
        : Effect.succeed(found),
    ),
  );

const create = (video: Video) =>
  Effect.gen(function* () {
    const existing = yield* orDie(videoTable.videos.get({ id: video.id }));
    if (existing === null) return yield* orDie(videoTable.videos.insert(video));
    yield* orDie(videoTable.videos.restore({ id: video.id }));
    const { id: _, ...rest } = video;
    return yield* orDie(
      videoTable.videos.getAndUpdate({ id: video.id }, rest, {
        retries: RETRIES,
      }),
    );
  });

const update = (
  id: string,
  change: (video: Video) => VideoPatch | null,
  only: (video: Video) => boolean = () => true,
) =>
  Effect.gen(function* () {
    const video = yield* get(id);
    if (!only(video) || change(video) === null) return null;
    const now = yield* Clock.currentTimeMillis;
    return yield* videoTable.videos
      .getAndUpdate(
        { id },
        (current) => ({ ...change(current), updatedAt: now }),
        { check: only, retries: RETRIES },
      )
      .pipe(
        Effect.catchIf(
          (error) =>
            error.reason._tag === 'CheckRefused' ||
            error.reason._tag === 'NoItemToUpdate',
          () => Effect.succeed(null),
        ),
        orDie,
      );
  });

const whileActive = (id: string, change: (video: Video) => VideoPatch | null) =>
  update(id, change, isActive).pipe(
    Effect.catchTag('VideoNotFound', () => Effect.succeed(null)),
  );

const say = (
  id: string,
  step: string,
  text: string,
  label: string | null = null,
) =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    yield* orDie(
      videoTable.logs.insert({
        id: yield* nextUlid,
        video: id,
        at: now,
        step,
        label,
        text,
      }),
    );
  });

const setDetail = (id: string, patch: DetailPatch) =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    const existing = yield* detailOf(id);
    if (existing === null)
      return yield* orDie(
        videoTable.details.insert({
          id,
          transcript: null,
          summary: null,
          cuts: null,
          ...patch,
          updatedAt: now,
        }),
      );
    const gone = existing.meta._d === true;
    if (gone) yield* orDie(videoTable.details.restore({ id }));
    const fresh = gone ? { transcript: null, summary: null, cuts: null } : {};
    yield* orDie(
      videoTable.details.getAndUpdate(
        { id },
        { ...fresh, ...patch, updatedAt: now },
        { retries: RETRIES },
      ),
    );
  });

const remove = (id: string) =>
  Effect.gen(function* () {
    const lines = yield* orDie(everyAfter(logAfter(id), null));
    yield* Effect.forEach(lines.filter(isLive), ({ value }) =>
      orDie(videoTable.logs.delete({ video: id, id: value.id })),
    );
    const known = yield* detailOf(id);
    if (known !== null && isLive(known))
      yield* orDie(videoTable.details.delete({ id }));
    yield* orDie(videoTable.videos.delete({ id }));
  });

const finished = (id: string) =>
  Effect.andThen(
    say(
      id,
      'done',
      'The short video, its transcripts and its summary are ready',
    ),
    whileActive(id, () => ({
      state: 'done',
      waiting: null,
      error: null,
      latest: 'Done',
    })),
  );

const failed = (id: string, step: Step, message: string) =>
  Effect.andThen(
    say(id, 'fail', message),
    whileActive(id, (now) => ({
      state: 'failed',
      waiting: null,
      steps: withStep(now.steps, step, { state: 'failed' }),
      error: { step, message },
      latest: message,
    })),
  );

const stopped = (id: string, video: Video) => {
  const during = where(video);
  const line = during === null ? 'stopped' : `stopped during ${during}`;
  return Effect.andThen(
    say(id, 'stop', line),
    update(id, (now) => ({
      state: 'stopped',
      waiting: null,
      steps: settled(now.steps),
      latest: line,
    })),
  );
};

export const records = {
  videos,
  log,
  detail,
  detailNow,
  all,
  queue,
  found,
  get,
  entity,
  create,
  update,
  whileActive,
  say,
  setDetail,
  remove,
  finished,
  failed,
  stopped,
};
