import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, open, stat } from 'node:fs/promises';
import { Effect, Stream } from 'effect';
import { SpeechFailed } from '../contract/index.ts';

export const failed = (why: string) => new SpeechFailed({ why });

const reason = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const readSize = (file: string) =>
  Effect.promise(() =>
    stat(file).then(
      (found) => found.size,
      () => 0,
    ),
  );

export const exists = (path: string) =>
  Effect.promise(() =>
    access(path).then(
      () => true,
      () => false,
    ),
  );

export const download = (
  url: string,
  file: string,
  progress: (done: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const have = yield* readSize(file);
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch(url, {
          signal,
          headers: have > 0 ? { range: `bytes=${have}-` } : {},
        }),
      catch: (cause) =>
        failed(`Could not reach ${new URL(url).host}: ${reason(cause)}`),
    });
    if (response.status === 416) {
      yield* Effect.promise(() => response.body?.cancel() ?? Promise.resolve());
      return yield* progress(have);
    }
    const body = response.body;
    if (!response.ok || body === null)
      return yield* failed(`${new URL(url).host} answered ${response.status}`);
    const resumed = response.status === 206;
    const start = resumed ? have : 0;
    const length = Number(response.headers.get('content-length'));
    const total = length > 0 ? start + length : null;
    const handle = yield* Effect.acquireRelease(
      Effect.tryPromise({
        try: () => open(file, resumed ? 'a' : 'w'),
        catch: (cause) => failed(`Could not write ${file}: ${reason(cause)}`),
      }),
      (handle) => Effect.promise(() => handle.close()),
    );
    let done = start;
    yield* progress(done);
    yield* Stream.fromReadableStream({
      evaluate: () => body,
      onError: () => failed('The download broke off'),
    }).pipe(
      Stream.runForEach((chunk) =>
        Effect.tryPromise({
          try: () => handle.writeFile(chunk),
          catch: (cause) => failed(`Could not write ${file}: ${reason(cause)}`),
        }).pipe(
          Effect.andThen(() => {
            done += chunk.byteLength;
            return progress(done);
          }),
        ),
      ),
    );
    if (total !== null && done !== total)
      return yield* failed(`The download ended at ${done} of ${total} bytes`);
  }).pipe(Effect.scoped);

export const readHash = (
  file: string,
  algorithm: 'sha256' | 'sha512',
  encoding: 'hex' | 'base64',
) =>
  Effect.tryPromise({
    try: async () => {
      const hash = createHash(algorithm);
      for await (const chunk of createReadStream(file))
        hash.update(chunk as Buffer);
      return hash.digest(encoding);
    },
    catch: (cause) => failed(`Could not read ${file}: ${reason(cause)}`),
  });

export const untar = (tarball: string, into: string) =>
  Effect.callback<void, SpeechFailed>((resume) => {
    const child = execFile(
      'tar',
      ['-xzf', tarball, '-C', into, '--strip-components=1'],
      (error, _, said) =>
        resume(
          error === null
            ? Effect.void
            : Effect.fail(
                failed(`${tarball} did not unpack: ${said || error.message}`),
              ),
        ),
    );
    return Effect.sync(() => void child.kill());
  });
