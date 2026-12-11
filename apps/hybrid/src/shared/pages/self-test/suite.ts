import type { Duration } from 'effect';
import { Effect, Option } from 'effect';
import { BackgroundDownload } from '@kestack/plugin-background-download';
import { BackgroundSync } from '@kestack/plugin-background-sync';
import { Api } from '../../../apis/api/index.ts';
import { digest } from '../records/index.ts';

/*
 * The self-test's cases, each against the real services and the real API
 * Worker, its ids made from the run's so runs never meet. A case passes
 * with what it saw, or fails with why. Waiting on a service is polling
 * its `get`, so a case sees the state it needs whoever moved it there.
 */

const MB = 1024 * 1024;

type Needs = BackgroundDownload | BackgroundSync | Api;

export interface Case {
  readonly name: string;
  readonly run: (runId: string) => Effect.Effect<string, string, Needs>;
}

const fail = (reason: string) => Effect.fail(reason);

const message = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error
    ? String((error as { message: unknown }).message)
    : String(error);

/** `read` again every 300 ms until `done` says so, failing with `what` after `within`. */
const until = <A, R>(
  read: Effect.Effect<Option.Option<A>, never, R>,
  done: (value: A) => boolean,
  what: string,
  within: Duration.Input,
) =>
  Effect.gen(function* () {
    for (;;) {
      const value = yield* read;
      if (Option.isSome(value) && done(value.value)) return value.value;
      yield* Effect.sleep('300 millis');
    }
  }).pipe(
    Effect.timeoutOrElse({
      duration: within,
      orElse: () => fail(`Timed out waiting for ${what}`),
    }),
  );

/** What a call failed with, its `reason`, or `null` when it succeeded. */
const reasonOf = <A, E extends { readonly reason: string }, R>(
  effect: Effect.Effect<A, E, R>,
) =>
  effect.pipe(
    Effect.map(() => null),
    Effect.catch((error) => Effect.succeed(error.reason)),
  );

const download = (id: string) =>
  BackgroundDownload.use((service) => service.get(id));
const job = (id: string) => BackgroundSync.use((service) => service.get(id));

/** Enqueues a POST to the sync endpoint as `id`, then asks for a flush. */
const send = (id: string, fail: number, status: 503 | 400) =>
  Effect.gen(function* () {
    const service = yield* BackgroundSync;
    yield* service
      .enqueue({
        id,
        url: (yield* Api).sync(fail, status),
        body: JSON.stringify({ id }),
      })
      .pipe(Effect.mapError(message));
    yield* service.flush;
  });

/** What the API Worker received as `key`. */
const receipt = (key: string) =>
  Effect.gen(function* () {
    const received = yield* (yield* Api).received.pipe(
      Effect.mapError(message),
    );
    const found = received.find((each) => each.key === key);
    return found ?? (yield* fail(`The server never received ${key}`));
  });

/** Keeps flushing while waiting, so a backoff never makes a case slow. */
const flushing = <A, E, R>(wait: Effect.Effect<A, E, R>) =>
  Effect.raceFirst(
    wait,
    BackgroundSync.use((service) => service.flush).pipe(
      Effect.andThen(Effect.sleep('1 second')),
      Effect.forever,
    ),
  );

export const CASES: ReadonlyArray<Case> = [
  {
    name: 'Downloads 5 MB whole: its length and SHA-256 match the server',
    run: (runId) =>
      Effect.gen(function* () {
        const api = yield* Api;
        const service = yield* BackgroundDownload;
        const id = `${runId}-file`;
        yield* service
          .start({ id, url: api.file(5 * MB), title: 'Self-test, 5 MB' })
          .pipe(Effect.mapError(message));
        const done = yield* until(
          download(id),
          (each) => ['done', 'failed', 'cancelled'].includes(each.state),
          'the download',
          '3 minutes',
        );
        if (done.state !== 'done')
          return yield* fail(
            `It ended ${done.state}: ${done.error ?? 'no error'}`,
          );
        const src = yield* service.src(id).pipe(Effect.mapError(message));
        const read = yield* digest(src);
        const expected = yield* api
          .sha256(5 * MB)
          .pipe(Effect.mapError(message));
        if (read.bytes !== 5 * MB)
          return yield* fail(`${read.bytes} bytes arrived, not ${5 * MB}`);
        if (read.sha256 !== expected)
          return yield* fail(`SHA-256 ${read.sha256}, not ${expected}`);
        return `${read.bytes} bytes, SHA-256 ${expected.slice(0, 16)}…`;
      }),
  },
  {
    name: 'Starting the same id again is refused with Exists',
    run: (runId) =>
      Effect.gen(function* () {
        const api = yield* Api;
        const reason = yield* reasonOf(
          BackgroundDownload.use((service) =>
            service.start({
              id: `${runId}-file`,
              url: api.file(5 * MB),
              title: 'Self-test, again',
            }),
          ),
        );
        if (reason !== 'Exists')
          return yield* fail(`Refused with ${reason ?? 'nothing: it started'}`);
        yield* BackgroundDownload.use((service) =>
          service.remove(`${runId}-file`),
        );
        return 'Refused: Exists';
      }),
  },
  {
    name: 'A slow download, cancelled, ends cancelled',
    run: (runId) =>
      Effect.gen(function* () {
        const api = yield* Api;
        const service = yield* BackgroundDownload;
        const id = `${runId}-cancel`;
        yield* service
          .start({
            id,
            url: api.file(5 * MB, 400),
            title: 'Self-test, cancelled',
          })
          .pipe(Effect.mapError(message));
        yield* until(
          download(id),
          (each) => each.state === 'running' || each.received > 0,
          'the download to run',
          '1 minute',
        );
        yield* service.cancel(id).pipe(Effect.mapError(message));
        const ended = yield* until(
          download(id),
          (each) => ['done', 'failed', 'cancelled'].includes(each.state),
          'the download to end',
          '30 seconds',
        );
        yield* service.remove(id);
        if (ended.state !== 'cancelled')
          return yield* fail(`It ended ${ended.state}`);
        return `Cancelled after ${ended.received} bytes`;
      }),
  },
  {
    name: 'A sync job is sent, and received exactly once',
    run: (runId) =>
      Effect.gen(function* () {
        const id = `${runId}-once`;
        yield* send(id, 0, 503);
        const sent = yield* flushing(
          until(
            job(id),
            (each) => each.state === 'sent' || each.state === 'failed',
            'the job to be sent',
            '1 minute',
          ),
        );
        if (sent.state !== 'sent')
          return yield* fail(
            `It ended ${sent.state}: ${sent.error ?? sent.status}`,
          );
        const received = yield* receipt(id);
        if (received.deliveries !== 1)
          return yield* fail(`Delivered ${received.deliveries} times`);
        return `Sent in ${sent.attempts} attempt(s), delivered once`;
      }),
  },
  {
    name: 'Refused 503 twice, then accepted: 3 attempts',
    run: (runId) =>
      Effect.gen(function* () {
        const id = `${runId}-retry`;
        yield* send(id, 2, 503);
        const sent = yield* flushing(
          until(
            job(id),
            (each) => each.state === 'sent' || each.state === 'failed',
            'the job to be sent',
            '2 minutes',
          ),
        );
        yield* BackgroundSync.use((service) => service.remove(id));
        if (sent.state !== 'sent')
          return yield* fail(
            `It ended ${sent.state}: ${sent.error ?? sent.status}`,
          );
        if (sent.attempts !== 3)
          return yield* fail(`Sent in ${sent.attempts} attempts, not 3`);
        const received = yield* receipt(id);
        if (received.attempts !== 3 || received.deliveries !== 1)
          return yield* fail(
            `The server saw ${received.attempts} attempts and ${received.deliveries} deliveries`,
          );
        return 'Sent on attempt 3, delivered once';
      }),
  },
  {
    name: 'Refused 400: the job fails at once',
    run: (runId) =>
      Effect.gen(function* () {
        const id = `${runId}-refused`;
        yield* send(id, 1, 400);
        const ended = yield* flushing(
          until(
            job(id),
            (each) => each.state === 'sent' || each.state === 'failed',
            'the job to end',
            '1 minute',
          ),
        );
        yield* BackgroundSync.use((service) => service.remove(id));
        if (ended.state !== 'failed')
          return yield* fail(`It ended ${ended.state}`);
        if (ended.status !== 400 || ended.attempts !== 1)
          return yield* fail(
            `Failed with ${ended.status} after ${ended.attempts} attempts`,
          );
        return 'Failed with 400 after 1 attempt';
      }),
  },
  {
    name: 'Enqueuing the same id again is refused with Exists',
    run: (runId) =>
      Effect.gen(function* () {
        const id = `${runId}-once`;
        const url = (yield* Api).sync(0, 503);
        const reason = yield* reasonOf(
          BackgroundSync.use((service) =>
            service.enqueue({ id, url, body: '{}' }),
          ),
        );
        yield* BackgroundSync.use((service) => service.remove(id));
        if (reason !== 'Exists')
          return yield* fail(
            `Refused with ${reason ?? 'nothing: it was enqueued'}`,
          );
        return 'Refused: Exists';
      }),
  },
];
