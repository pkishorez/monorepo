import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Console, Effect, Schema } from 'effect';
import { PluginName } from '@kestack/connect-protocol/package';
import { Store } from '../../services/store/contract/index.js';
import { confirmed, foldersOf, type Wiring } from '../shared.js';

const isName = Schema.is(PluginName);

export interface UpdateFlags {
  readonly name: string;
  readonly force: boolean;
  readonly yes: boolean;
}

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
      yield* Effect.flatMap(Store, (store) => store.force(plugin)).pipe(
        Effect.provide(wiring.store(own)),
        Effect.scoped,
      );
      yield* Console.log(
        `Forced: ${own.name} takes ${plugin}'s newest Release the next time it looks, within seconds while it runs`,
      );
    });
