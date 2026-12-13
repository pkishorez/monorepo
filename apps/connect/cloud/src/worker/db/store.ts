import { Effect, Layer } from 'effect';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { Report } from '@kestack/connect-protocol/heartbeat';
import {
  find,
  list,
  remove as removeComputer,
  rename,
  reorder,
  report as reported,
  type Run,
  setRun,
  type Signer,
} from './computers.js';
import {
  add,
  type Adding,
  install,
  listOf,
  remove as removePlugin,
  turn,
} from './plugins.js';

export type CloudTable = StdTableService<'connections'>;

export const storeOver = <E>(table: Layer.Layer<CloudTable, E>) => {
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
      reorder: (userId: string, ids: ReadonlyArray<string>) =>
        over(reorder(userId, ids)),
      setRun: (
        userId: string,
        id: string,
        plugin: string,
        change: Partial<Omit<Run, 'plugin'>>,
      ) => over(setRun(userId, id, plugin, change)),
    },
    plugins: {
      list: (userId: string) => over(listOf(userId)),
      add: (userId: string, source: string, adding: Adding) =>
        over(add(userId, source, adding)),
      install: (
        userId: string,
        name: string,
        computer: string,
        others: ReadonlyArray<string>,
      ) => over(install(userId, name, computer, others)),
      remove: (userId: string, name: string) =>
        over(removePlugin(userId, name)),
      turn: (userId: string, name: string, computer: string, on: boolean) =>
        over(turn(userId, name, computer, on)),
    },
  };
};

export type Store = ReturnType<typeof storeOver>;
