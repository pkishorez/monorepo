import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Data, Effect } from 'effect';

export class RegistryFailed extends Data.TaggedError('RegistryFailed')<{
  readonly path: string;
  readonly message: string;
}> {}

export const PARTIAL = '.partial-';

export const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export const attempt = <A>(path: string, run: () => A) =>
  Effect.try({
    try: run,
    catch: (cause) => new RegistryFailed({ path, message: messageOf(cause) }),
  });

export const readIfThere = (path: string) =>
  attempt(path, () =>
    existsSync(path) ? new Uint8Array(readFileSync(path)) : null,
  );

export const touch = (path: string) =>
  Effect.sync(() => {
    const now = new Date();
    try {
      utimesSync(path, now, now);
    } catch {
      return;
    }
  });

const aside = (target: string) =>
  join(
    dirname(target),
    `${PARTIAL}${basename(target)}-${randomBytes(6).toString('hex')}`,
  );

const written = (target: string, files: ReadonlyMap<string, Uint8Array>) => {
  mkdirSync(dirname(target), { recursive: true });
  const temp = mkdtempSync(
    join(dirname(target), `${PARTIAL}${basename(target)}-`),
  );
  for (const [file, bytes] of files) writeFileSync(join(temp, file), bytes);
  return temp;
};

export const replaceWith = (
  target: string,
  files: ReadonlyMap<string, Uint8Array>,
) =>
  attempt(target, () => {
    const temp = written(target, files);
    const old = existsSync(target) ? aside(target) : null;
    try {
      if (old !== null) renameSync(target, old);
      try {
        renameSync(temp, target);
      } catch (cause) {
        if (old !== null) renameSync(old, target);
        throw cause;
      }
    } finally {
      rmSync(temp, { recursive: true, force: true });
      if (old !== null) rmSync(old, { recursive: true, force: true });
    }
  });

export const keepOnce = (
  target: string,
  files: ReadonlyMap<string, Uint8Array>,
) =>
  attempt(target, () => {
    if (existsSync(target)) return;
    const temp = written(target, files);
    try {
      renameSync(temp, target);
    } catch (cause) {
      if (!existsSync(target)) throw cause;
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
