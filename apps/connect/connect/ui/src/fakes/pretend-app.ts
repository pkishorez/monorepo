import { Effect, Layer } from 'effect';
import { CONNECT, defineAppContract } from '@kestack/connect-sdk/contract';
import { fakeDisk } from '@kestack/connect-sdk/fake';
import {
  appHandlersLayer,
  defineAppServer,
  runAppServer,
} from '@kestack/connect-sdk/server';
import { netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import type { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';

const pretendApp = (id: string, name: string, icon: string) => ({
  id,
  name,
  icon,
  description: `Stands in for ${name}`,
  connect: CONNECT,
});

export const apps = [
  pretendApp('todos', 'Todos', 'check'),
  pretendApp('library', 'Library', 'book-open'),
];

const contract = defineAppContract({});

const server = defineAppServer({
  contract,
  table: StdTable.make(
    StdTable.define('pretend-app').primary('pk', 'sk').build(),
    {},
  ),
  handlers: appHandlersLayer(contract, {}),
});

export const runPretendApp =
  (address: string) =>
  ({ env }: { readonly env: Readonly<Record<string, string>> }) =>
    Effect.flatMap(Effect.context<Net>(), (onNet) =>
      runAppServer(server, {
        connect: {
          url: env['CONNECT_URL'] ?? '',
          pass: env['APP_PASS'] ?? '',
        },
        listen: (port) =>
          netHttpServerLayer(address, port).pipe(
            Layer.provide(Layer.succeedContext(onNet)),
          ),
        disk: fakeDisk(),
        bindTable: (table) => Memory.bind(table),
      }),
    );
