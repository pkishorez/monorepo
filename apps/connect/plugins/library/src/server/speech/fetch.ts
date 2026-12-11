import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, open, stat } from 'node:fs/promises';
import { Data, Effect, Stream } from 'effect';

export class SpeechError extends Data.TaggedError('SpeechError')<{
  readonly why: string;
}> {}

export const failed = (why: string) => new SpeechError({ why });

const reason = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const sizeOf = (file: string) =>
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
    const have = yield* sizeOf(file);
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
      onError: (cause) => failed(`The download broke off: ${reason(cause)}`),
    }).pipe(
      Stream.runForEach((chunk) =>
        Effect.tryPromise({
          try: () => handle.write(chunk),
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

export const hashOf = (
  file: string,
  algorithm: 'sha256' | 'sha512' | 'sha1',
  prefix?: string,
) =>
  Effect.promise(
    () =>
      new Promise<{ readonly hex: string; readonly base64: string } | null>(
        (resolve) => {
          const hash = createHash(algorithm);
          if (prefix !== undefined) hash.update(prefix);
          createReadStream(file)
            .on('data', (chunk) => hash.update(chunk))
            .on('error', () => resolve(null))
            .on('end', () => {
              const digest = hash.digest();
              resolve({
                hex: digest.toString('hex'),
                base64: digest.toString('base64'),
              });
            });
        },
      ),
  );

export const untar = (tarball: string, into: string) =>
  Effect.callback<string | null>((resume) => {
    const child = execFile(
      'tar',
      ['-xzf', tarball, '-C', into, '--strip-components=1'],
      (error, _stdout, stderr) =>
        resume(
          Effect.succeed(
            error === null ? null : stderr.trim() || error.message,
          ),
        ),
    );
    return Effect.sync(() => void child.kill());
  });
