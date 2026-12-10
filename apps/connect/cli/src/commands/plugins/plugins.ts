import { Console, Effect } from 'effect';
import { statusLine } from '@kestack/connect-protocol/heartbeat';
import type {
  ComputerPlugin,
  PluginEntry,
} from '@kestack/connect-protocol/hub';
import { sourceText } from '@kestack/connect-protocol/package';
import { Hub } from '../../services/hub/contract/index.js';
import { Store } from '../../services/store/contract/index.js';
import {
  type AccountFlags,
  hubFailed,
  type Wiring,
  withAccount,
} from '../shared.js';

const hereOf = (
  name: string,
  here: ComputerPlugin | undefined,
  forced: boolean,
) => {
  if (here === undefined) return [`  ${name} has not reported yet`];
  if (!here.on) return ['  here: off'];
  return [
    `  here: ${here.running ? statusLine(here.status) : 'stopped'}${here.version === null ? '' : ` · ${here.version}`}`,
    ...(here.update === null ? [] : [`  update: ${here.update}`]),
    ...(forced
      ? ['  forced: the next Release is taken, setting its data aside']
      : []),
  ];
};

const linesOf = (
  entry: PluginEntry,
  computer: string,
  here: ComputerPlugin | undefined,
  forced: boolean,
) => [
  `${entry.name}${entry.official ? ' (official)' : ''}  ${sourceText(entry.source)}`,
  ...hereOf(computer, here, forced),
];

export const plugins = (wiring: Wiring) => (flags: AccountFlags) =>
  withAccount(
    wiring,
    flags,
  )((own) =>
    Effect.gen(function* () {
      const hub = yield* Hub;
      const store = yield* Store;
      const list = yield* hub.PluginList().pipe(Effect.mapError(hubFailed));
      const computers = yield* hub.List().pipe(Effect.mapError(hubFailed));
      const kept = yield* store.connection;
      const forced = yield* store.forced;
      const computer = computers.find(({ id }) => id === kept?.id);
      if (list.length === 0)
        return yield* Console.log(
          'Your list is empty; add a Plugin with `ke-connect add <source>`',
        );
      for (const entry of list)
        yield* Console.log(
          linesOf(
            entry,
            own.name,
            computer?.plugins.find(({ plugin }) => plugin === entry.name),
            forced.includes(entry.name),
          ).join('\n'),
        );
    }),
  );
