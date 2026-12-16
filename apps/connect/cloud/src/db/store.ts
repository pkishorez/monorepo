import { Effect, Layer } from 'effect';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { Report } from '@kestack/connect-cloud-contract/heartbeat';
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
  type Placing,
  remove as removePlugin,
  turnOff,
  turnOn,
} from './plugins.js';
import type { Runner } from '@kestack/connect-plugin-contract/shared';

export type CloudTable = StdTableService<'connections'>;

export const storeOver = <E>(table: Layer.Layer<CloudTable, E>) => {
  const kept = Layer.orDie(table);
  const over = <A, F>(effect: Effect.Effect<A, F, CloudTable>) =>
    Effect.provide(effect, kept);
  return {
    computers: {
      report: (
        signer: Signer,
        report: Report,
        contracts: Readonly<Record<string, number>> | null,
      ) => over(reported(signer, report, contracts)),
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
        others: ReadonlyArray<string>,
        placing: Placing | null,
      ) => over(install(userId, name, others, placing)),
      remove: (userId: string, name: string) =>
        over(removePlugin(userId, name)),
      turnOn: (
        userId: string,
        name: string,
        computer: string,
        runner: Runner | null,
      ) => over(turnOn(userId, name, computer, runner)),
      turnOff: (
        userId: string,
        name: string,
        computer: string,
        every: ReadonlyArray<string>,
      ) => over(turnOff(userId, name, computer, every)),
    },
  };
};

export type Store = ReturnType<typeof storeOver>;
