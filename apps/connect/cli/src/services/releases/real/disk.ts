import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Data, Effect } from 'effect';

export class CacheFailed extends Data.TaggedError('CacheFailed')<{
  readonly path: string;
  readonly message: string;
}> {}

const PARTIAL = '.partial-';

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const attempt = <A>(path: string, run: () => A) =>
  Effect.try({
    try: run,
    catch: (cause) => new CacheFailed({ path, message: messageOf(cause) }),
  });

export const readIfThere = (path: string) =>
  attempt(path, () =>
    existsSync(path) ? new Uint8Array(readFileSync(path)) : null,
  );

export const keepOnce = (
  target: string,
  files: ReadonlyMap<string, Uint8Array>,
) =>
  attempt(target, () => {
    if (existsSync(target)) return;
    mkdirSync(dirname(target), { recursive: true });
    const temp = mkdtempSync(
      join(dirname(target), `${PARTIAL}${basename(target)}-`),
    );
    try {
      for (const [file, bytes] of files) {
        mkdirSync(dirname(join(temp, file)), { recursive: true });
        writeFileSync(join(temp, file), bytes);
      }
      renameSync(temp, target);
    } catch (cause) {
      if (!existsSync(target)) throw cause;
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
