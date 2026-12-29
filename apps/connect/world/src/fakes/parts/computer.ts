import type { Context } from 'effect';
import { Clock, Effect, Layer } from 'effect';
import { fakeDeviceSigning, signIn } from '@kestack/auth-toolkit/fake';
import { Downloads, Folder, Processes } from '@kestack/cli-platform';
import { cliPlatform, processes } from '@kestack/cli-platform/fake';
import { cloudLayer, connectProcess, runLauncher } from '@kestack/connect';
import * as todos from '@kestack/connect-app-todos';
import { fakeDisk } from '@kestack/connect-sdk/fake';
import { runAppServer } from '@kestack/connect-sdk/server';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import {
  AppFolders,
  appFolders,
  AssistantData,
  assistantData,
  CodingAgents,
  codingAgents,
  relayForwardingLayer,
} from '@kestack/connect-server/fake';
import type { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { netHttpServerLayer, netServices } from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { clock, ComputerClock } from './clock.ts';

const runApp =
  (address: string) =>
  ({ env }: { readonly env: Readonly<Record<string, string>> }) =>
    Effect.flatMap(Effect.context<Net>(), (onNet) =>
      runAppServer(todos.server, {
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

export const computer = (address: string) => [
  ...cliPlatform,
  signIn(),
  appFolders,
  assistantData,
  codingAgents,
  clock,
  processes({
    host: address,
    gives: netServices,
    programs: {},
    otherwise: runApp(address),
  }),
  connectProcess({
    gives: [
      ...netServices,
      AppFolders,
      AssistantData,
      CodingAgents,
      ComputerClock,
      Folder,
      Downloads,
      Processes,
    ],
    run: ({ env }) =>
      Effect.gen(function* () {
        const machine = yield* Effect.context<
          | AppFolders
          | AssistantData
          | CodingAgents
          | ComputerClock
          | Folder
          | Downloads
          | Processes
          | Context.Service.Identifier<(typeof netServices)[number]>
        >();
        return yield* runServer({
          launcher: {
            url: env['LAUNCHER_URL'] ?? '',
            key: env['LAUNCHER_KEY'] ?? '',
          },
          tunnel: (local) => localTunnelLayer(local),
          computer: () =>
            Layer.provideMerge(
              relayForwardingLayer,
              Layer.succeedContext(machine),
            ),
        }).pipe(Effect.provideServiceEffect(Clock.Clock, ComputerClock));
      }).pipe(Effect.provide(netHttpServerLayer(address))),
  }),
];

export const launcherOn = ({
  name,
  launcher,
  cloud,
}: {
  readonly name: string;
  readonly launcher: string;
  readonly cloud: string;
}) =>
  Layer.effectDiscard(
    Effect.forkScoped(
      Effect.scoped(
        runLauncher({
          environment: { name: 'local', cloud },
          name,
          pace: { check: 3_600_000, again: 500, restart: 500 },
        }),
      ).pipe(
        Effect.provide([
          cloudLayer(cloud).pipe(Layer.provide(fakeDeviceSigning)),
          netHttpServerLayer(launcher),
        ]),
      ),
    ),
  );
