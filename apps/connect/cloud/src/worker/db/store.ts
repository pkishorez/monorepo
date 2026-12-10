import { Effect, Layer } from 'effect';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { Report } from '@kestack/connect-protocol/heartbeat';
import {
  find,
  list,
  remove as removeComputer,
  rename,
  report as reported,
  type Run,
  setRun,
  type Signer,
} from './computers.js';
import {
  add,
  listOf,
  type Official,
  remove as removePlugin,
  turn,
} from './plugins.js';
import {
  create as createToken,
  list as listTokens,
  revoke as revokeToken,
  userOf,
} from './tokens.js';

export type CloudTable = StdTableService<'connections'>;

export const storeOver = <E>(
  table: Layer.Layer<CloudTable, E>,
  official: Official,
) => {
  const kept = Layer.orDie(table);
  const over = <A, F>(effect: Effect.Effect<A, F, CloudTable>) =>
    Effect.provide(effect, kept);
  return {
    computers: {
      report: (signer: Signer, report: Report) =>
        over(reported(signer, report)),
      list: (userId: string) => over(list(userId)),
      find: (userId: string, id: string) => over(find(userId, id)),
      rename: (userId: string, id: string, displayName: string | null) =>
        over(rename(userId, id, displayName)),
      remove: (userId: string, id: string) => over(removeComputer(userId, id)),
      setRun: (
        userId: string,
        id: string,
        plugin: string,
        change: Partial<Omit<Run, 'plugin'>>,
      ) => over(setRun(userId, id, plugin, change)),
    },
    plugins: {
      list: (userId: string) => over(listOf(official, userId)),
      add: (userId: string, source: string) =>
        over(add(official, userId, source)),
      remove: (userId: string, name: string) =>
        over(removePlugin(official, userId, name)),
      turn: (userId: string, name: string, computer: string, on: boolean) =>
        over(turn(official, userId, name, computer, on)),
    },
    tokens: {
      list: (userId: string) => over(listTokens(userId)),
      create: (userId: string, name: string) => over(createToken(userId, name)),
      revoke: (userId: string, id: string) => over(revokeToken(userId, id)),
      userOf: (token: string) => over(userOf(token)),
    },
  };
};

export type Store = ReturnType<typeof storeOver>;
