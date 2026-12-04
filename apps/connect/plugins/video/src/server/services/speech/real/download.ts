import { execFile } from 'node:child_process';
import { access, open, stat } from 'node:fs/promises';
import { Effect, Stream } from 'effect';
import { EdgeFailed } from '../../programs/contract/index.ts';

const failed = (message: string) => (cause?: unknown) =>
  new EdgeFailed({
    message:
      cause === undefined ? message : `${message}: ${EdgeFailed.whyOf(cause)}`,
  });

export const sizeOf = (file: string) =>
  Effect.promise(() =>
    stat(file).then(
      (found) => found.size,
      () => 0,
    ),
  );

export const sizeAt = (url: string) =>
  Effect.promise(() =>
    fetch(url, { method: 'HEAD' }).then(
      (response) =>
        response.ok ? Number(response.headers.get('content-length')) || 0 : 0,
      () => 0,
    ),
  );

export const download = (
  url: string,
  file: string,
  progress: (done: number, total: number | null) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const have = yield* sizeOf(file);
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch(url, {
          signal,
          headers: have > 0 ? { range: `bytes=${have}-` } : {},
        }),
      catch: failed(`Could not reach ${url}`),
    });
    if (response.status === 416) {
      yield* Effect.promise(() => response.body?.cancel() ?? Promise.resolve());
      return yield* progress(have, have);
    }
    const body = response.body;
    if (!response.ok || body === null)
      return yield* failed(`${url} answered ${response.status}`)();
    const resumed = response.status === 206;
    const start = resumed ? have : 0;
    const length = Number(response.headers.get('content-length'));
    const total = length > 0 ? start + length : null;
    const handle = yield* Effect.acquireRelease(
      Effect.tryPromise({
        try: () => open(file, resumed ? 'a' : 'w'),
        catch: failed(`Could not write ${file}`),
      }),
      (handle) => Effect.promise(() => handle.close()),
    );
    let done = start;
    yield* progress(done, total);
    yield* Stream.fromReadableStream({
      evaluate: () => body,
      onError: failed(`The download from ${url} broke off`),
    }).pipe(
      Stream.runForEach((chunk) =>
        Effect.tryPromise({
          try: () => handle.write(chunk),
          catch: failed(`Could not write ${file}`),
        }).pipe(
          Effect.andThen(() => {
            done += chunk.byteLength;
            return progress(done, total);
          }),
        ),
      ),
    );
    if (total !== null && done !== total)
      return yield* failed(
        `The download from ${url} ended at ${done} of ${total} bytes`,
      )();
  }).pipe(Effect.scoped);

export const exists = (path: string) =>
  Effect.promise(() =>
    access(path).then(
      () => true,
      () => false,
    ),
  );

export const untar = (
  tarball: string,
  into: string,
  compression: 'gzip' | 'bzip2',
) =>
  Effect.callback<string | null>((resume) => {
    const child = execFile(
      'tar',
      [
        compression === 'gzip' ? '-xzf' : '-xjf',
        tarball,
        '-C',
        into,
        '--strip-components=1',
      ],
      (error, _stdout, stderr) =>
        resume(
          Effect.succeed(
            error === null ? null : stderr.trim() || error.message,
          ),
        ),
    );
    return Effect.sync(() => void child.kill());
  });
