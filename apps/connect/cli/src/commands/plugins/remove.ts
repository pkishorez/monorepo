import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Console, Effect, Option, Schema } from 'effect';
import { PluginName } from '@kestack/connect-plugin-contract/shared';
import { Hub } from '../../services/hub/contract/index.js';
import {
  type AccountFlags,
  confirmed,
  hubFailed,
  statusOf,
  type Wiring,
  withAccount,
} from '../shared.js';

const isName = Schema.is(PluginName);

const AGENT = 'agent';

export const deleteKeepingAgent = (folder: string) => {
  if (!existsSync(join(folder, AGENT))) {
    rmSync(folder, { recursive: true, force: true });
    return false;
  }
  for (const entry of readdirSync(folder))
    if (entry !== AGENT)
      rmSync(join(folder, entry), { recursive: true, force: true });
  return true;
};

export interface RemoveFlags extends AccountFlags {
  readonly deleteData: boolean;
  readonly yes: boolean;
}

export const remove =
  (wiring: Wiring) => (plugin: string, flags: RemoveFlags) =>
    Effect.gen(function* () {
      if (!isName(plugin))
        return yield* Effect.fail(new Error(`${plugin} is not a Plugin name`));
      const own = yield* withAccount(
        wiring,
        flags,
      )((own) =>
        Effect.flatMap(Hub, (hub) => hub.RemovePlugin({ name: plugin })).pipe(
          Effect.andThen(
            Console.log(
              `Removed ${plugin} from your list: every Computer stops it and keeps its data`,
            ),
          ),
          Effect.catchTags({
            PluginNotFound: () =>
              flags.deleteData
                ? Console.log(`${plugin} is not on your list`)
                : Effect.fail(new Error(`${plugin} is not on your list`)),
          }),
          Effect.mapError((error) =>
            error instanceof Error ? error : hubFailed(error),
          ),
          Effect.as(own),
        ),
      );
      if (!flags.deleteData) return;
      const folder = join(own.plugins, plugin);
      if (!existsSync(folder))
        return yield* Console.log(`${own.name} keeps no data of ${plugin}`);
      if (Option.isSome(yield* statusOf(own)))
        return yield* Effect.fail(
          new Error(
            `Kept ${folder}: ${own.name} is running. Stop it with \`ke-connect stop --name ${own.name}\`, then run this again`,
          ),
        );
      const sure = yield* confirmed(
        `Delete ${folder}? ${plugin}'s database and Files on ${own.name} are gone for good; its Chats and learnings in agent/ stay`,
        flags.yes,
      );
      if (!sure) return;
      const kept = yield* Effect.sync(() => deleteKeepingAgent(folder));
      yield* Console.log(
        kept
          ? `Deleted ${folder}, all but its agent folder`
          : `Deleted ${folder}`,
      );
    });
