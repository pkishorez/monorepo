import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Console, Effect, Schema } from 'effect';
import { PluginName } from '@kestack/connect-plugin-contract/shared';
import type { ComputerFolders } from '../../folders/index.js';
import { hold } from '../../services/control/real/index.js';
import { layer as locksLayer } from '../../services/locks/real/index.js';
import { Store } from '../../services/store/contract/index.js';
import { confirmed, foldersOf, type Wiring } from '../shared.js';

const isName = Schema.is(PluginName);

export interface UpdateFlags {
  readonly name: string;
  readonly force: boolean;
  readonly yes: boolean;
}

const forced = (wiring: Wiring, own: ComputerFolders, plugin: string) =>
  Effect.gen(function* () {
    const held = yield* hold(own.sockets.control, own.name).pipe(
      Effect.provide(locksLayer),
      Effect.mapError((error) => new Error(error.message)),
    );
    if (held._tag === 'AlreadyRunning') {
      yield* held.client.force({ plugin }).pipe(
        Effect.catchTags({
          ForceRefused: ({ why }) => Effect.fail(new Error(why)),
          RpcClientError: (error) =>
            Effect.fail(
              new Error(
                `${own.name} is running but did not answer: ${error.message}. Restart it with this CLI, then run this again`,
              ),
            ),
        }),
      );
      return `Forced: ${own.name} takes ${plugin}'s newest Release within seconds`;
    }
    yield* Effect.flatMap(Store, (store) => store.force(plugin)).pipe(
      Effect.provide(wiring.store(own)),
    );
    return `Forced: ${own.name} takes ${plugin}'s newest Release the next time it runs`;
  }).pipe(Effect.scoped);

export const update =
  (wiring: Wiring) => (plugin: string, flags: UpdateFlags) =>
    Effect.gen(function* () {
      if (!isName(plugin))
        return yield* Effect.fail(new Error(`${plugin} is not a Plugin name`));
      if (!flags.force)
        return yield* Console.log(
          `${plugin} takes each newer Release on its own when its tables can read the data kept here. Add --force to take one that cannot.`,
        );
      const own = yield* foldersOf(flags.name);
      if (!existsSync(own.home))
        return yield* Effect.fail(
          new Error(`There is no Computer ${own.name} on this machine`),
        );
      const data = join(own.plugins, plugin, 'data');
      yield* Console.log(
        [
          `${own.name} takes ${plugin}'s newest Release even though its tables cannot read the data kept here.`,
          `Before it starts, ${join(data, 'plugin.db')} and its -wal, -shm and -journal are renamed beside it, named for the Release before. Nothing is deleted, and its Files stay.`,
          `${plugin} then starts with empty tables.`,
        ].join('\n'),
      );
      const sure = yield* confirmed(`Force ${plugin}'s update?`, flags.yes);
      if (!sure) return;
      yield* Console.log(yield* forced(wiring, own, plugin));
    });
