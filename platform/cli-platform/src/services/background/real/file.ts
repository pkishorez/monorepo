import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Effect } from 'effect';
import { messageOf } from '../../../shared/index.ts';
import { run } from '../../../system/index.ts';
import { BackgroundFailed } from '../contract/index.ts';

export const failed = (doing: string) => (cause: unknown) =>
  new BackgroundFailed({ message: `Could not ${doing}: ${messageOf(cause)}` });

export const onDisk = <A>(doing: string, work: () => Promise<A>) =>
  Effect.tryPromise({ try: work, catch: failed(doing) });

export const write = (path: string, text: string) =>
  onDisk(`write ${path}`, async () => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text, { mode: 0o600 });
  });

export const remove = (path: string) =>
  onDisk(`delete ${path}`, () => rm(path, { force: true }));

export const exists = (path: string) => Effect.sync(() => existsSync(path));

export const must = (
  doing: string,
  command: string,
  args: ReadonlyArray<string>,
) =>
  Effect.flatMap(run(command, args), (ran) =>
    ran.ok ? Effect.void : Effect.fail(failed(doing)(ran.why)),
  );
