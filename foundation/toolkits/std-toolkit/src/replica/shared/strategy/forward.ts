import { Duration, Effect, Option, Schedule, Stream } from 'effect';
import { RetryAfter } from './retry.js';
import { uTime, type Entity } from '../../../core/index.js';

export type Wire = Entity<unknown>;

export const samePosition = (left: Wire, right: Wire) =>
  left.meta._u === right.meta._u &&
  JSON.stringify(left) === JSON.stringify(right);

export type Fetch<K, R> = (input: {
  readonly key: K;
  readonly after: Wire | null;
}) => Effect.Effect<ReadonlyArray<Wire>, unknown, R>;

export type Subscribe<K, R> = (input: {
  readonly key: K;
  readonly after: Wire | null;
}) => Stream.Stream<ReadonlyArray<Wire>, unknown, R>;

export type ForwardOptions<K, R> = {
  readonly settleWindow?: Duration.Input;
} & (
  | {
      readonly fetch: Fetch<K, R>;
      readonly pollEvery?: Duration.Input;
      readonly subscribe?: never;
    }
  | {
      readonly fetch?: Fetch<K, R>;
      readonly subscribe: Subscribe<K, R>;
      readonly pollEvery?: never;
    }
);

type Batch = readonly [Wire, ...Wire[]];

const isBatch = (batch: ReadonlyArray<Wire>): batch is Batch =>
  batch.length > 0;

export const newestOf = (batch: ReadonlyArray<Wire>): Wire =>
  batch.reduce((newest, entity) =>
    entity.meta._u >= newest.meta._u ? entity : newest,
  );

export const oldestOf = (batch: ReadonlyArray<Wire>): Wire =>
  batch.reduce((oldest, entity) =>
    entity.meta._u < oldest.meta._u ? entity : oldest,
  );

export const settledOf = (window: Duration.Input | undefined) => {
  const millis =
    window === undefined
      ? 0
      : Duration.toMillis(Duration.fromInputUnsafe(window));
  let top = -Infinity;
  let pending: Wire[] = [];
  let settled: Wire | null = null;
  const keep = (entity: Wire) => {
    if (settled === null || entity.meta._u >= settled.meta._u) settled = entity;
  };
  return (batch: ReadonlyArray<Wire>): Wire | null => {
    if (batch.length === 0) return settled;
    if (millis <= 0) {
      keep(newestOf(batch));
      return settled;
    }
    for (const entity of batch) {
      const time = uTime(entity.meta._u);
      if (time === null) keep(entity);
      else {
        top = Math.max(top, time);
        pending.push(entity);
      }
    }
    pending = pending.filter((entity) => {
      if (uTime(entity.meta._u)! > top - millis) return true;
      keep(entity);
      return false;
    });
    return settled;
  };
};

export const readForward = <K, R>(
  options: ForwardOptions<K, R>,
  key: K,
  from: () => Wire | null,
): Stream.Stream<ReadonlyArray<Wire>, unknown, R> => {
  let reading: Wire | null = null;
  let answered = false;
  const advance = (batch: ReadonlyArray<Wire>) => {
    if (!isBatch(batch)) return batch;
    const newest = newestOf(batch);
    if (reading === null || newest.meta._u >= reading.meta._u) reading = newest;
    return batch;
  };
  const first = () => {
    const was = !answered;
    answered = true;
    return was;
  };

  const catchUp = (fetch: Fetch<K, R>) =>
    Stream.paginate(reading, (cursor) =>
      fetch({ key, after: cursor }).pipe(
        Effect.map((page) => {
          const firstAnswer = first();
          if (!isBatch(page))
            return [firstAnswer ? [page] : [], Option.none()] as const;
          const next = newestOf(page);
          const stuck =
            cursor !== null &&
            (next.meta._u < cursor.meta._u || samePosition(next, cursor));
          return [[page], stuck ? Option.none() : Option.some(next)] as const;
        }),
      ),
    ).pipe(Stream.map(advance));

  const live = (subscribe: Subscribe<K, R>) =>
    Stream.suspend(() => subscribe({ key, after: reading })).pipe(
      Stream.filter((batch) => first() || isBatch(batch)),
      Stream.map(advance),
    );

  const cycle = (body: () => Stream.Stream<ReadonlyArray<Wire>, unknown, R>) =>
    Stream.suspend(() => {
      reading = from();
      answered = false;
      return body();
    });

  const { fetch, subscribe } = options;
  if (subscribe) {
    const body = fetch
      ? () => Stream.concat(catchUp(fetch), live(subscribe))
      : () => live(subscribe);
    return Stream.unwrap(
      Effect.map(RetryAfter, (after) =>
        cycle(body).pipe(Stream.repeat(Schedule.spaced(after))),
      ),
    );
  }
  const once = cycle(() => catchUp(fetch));
  return options.pollEvery === undefined
    ? once
    : once.pipe(Stream.repeat(Schedule.spaced(options.pollEvery)));
};
