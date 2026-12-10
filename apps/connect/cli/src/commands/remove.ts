import { existsSync, readdirSync, rmSync } from 'node:fs';
import { Console, Effect, Option } from 'effect';
import type { ComputerFolders } from '../folders/index.js';
import { Heartbeat } from '../services/heartbeat/contract/index.js';
import { SignIn } from '../services/sign-in/contract/index.js';
import { Store } from '../services/store/contract/index.js';
import { readConnection } from '../services/store/real/index.js';
import { foldersOf, statusOf, stopRunning, type Wiring } from './shared.js';

const forgetEverywhere = (
  wiring: Wiring,
  own: ComputerFolders,
  cloud: string,
) =>
  Effect.gen(function* () {
    const store = yield* Store;
    const kept = yield* store.connection;
    if (kept !== null)
      yield* Effect.flatMap(Heartbeat, (each) => each.remove(kept.id)).pipe(
        Effect.catch((error) =>
          Effect.logWarning(
            `Could not tell ${cloud} to remove ${own.name}; remove it from the app`,
            error,
          ),
        ),
      );
    yield* Effect.flatMap(SignIn, (signIn) => signIn.signOut);
    yield* store.forget;
  }).pipe(Effect.provide(wiring.account(own, cloud)), Effect.scoped);

export const remove = (wiring: Wiring) => (name: string, deleteData: boolean) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(name);
    if (!existsSync(own.home))
      return yield* Effect.fail(new Error(`There is no Computer ${name}`));
    if (Option.isSome(yield* statusOf(own))) {
      yield* Console.log(`Stopping ${name}`);
      yield* stopRunning(own);
    }
    const kept = yield* readConnection(own.db).pipe(
      Effect.orElseSucceed(() => null),
    );
    if (kept !== null)
      yield* forgetEverywhere(wiring, own, kept.cloud).pipe(
        Effect.catch((error) =>
          Effect.logWarning(`Could not sign ${name} out`, error),
        ),
      );
    const deleted = deleteData
      ? [own.home, own.sockets.folder]
      : [
          own.db,
          `${own.db}-journal`,
          `${own.db}-wal`,
          `${own.db}-shm`,
          own.backups,
          own.log,
          own.sockets.folder,
        ];
    for (const path of deleted)
      if (path !== null) rmSync(path, { recursive: true, force: true });
    if (existsSync(own.home) && readdirSync(own.home).length === 0)
      rmSync(own.home, { recursive: true, force: true });
    yield* Console.log(
      deleteData || !existsSync(own.plugins)
        ? `Removed ${name}`
        : `Removed ${name}; its Plugins' data is kept in ${own.plugins}`,
    );
  });
