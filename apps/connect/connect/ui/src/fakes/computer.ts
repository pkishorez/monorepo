import type { Context } from 'effect';
import { Effect, Layer } from 'effect';
import {
  fakeDeviceSigning,
  signIn as signInFake,
} from '@kestack/auth-toolkit/fake';
import { Downloads, Folder, Processes } from '@kestack/cli-platform';
import { cliPlatform, processes } from '@kestack/cli-platform/fake';
import { cloudLayer, connectProcess, runLauncher } from '@kestack/connect';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import {
  AssistantData,
  assistantData,
  CodingAgents,
  codingAgents,
  Folders,
  folders,
  LocalApps,
  localApps,
  relayForwardingLayer,
} from '@kestack/connect-server/fake';
import { netHttpServerLayer, netServices } from '@kestack/rpc-toolkit/rpc/fake';
import { ada } from './people.ts';
import { Power } from './power.ts';
import type { power as switchedPower } from './power.ts';
import { runPretendApp } from './pretend-app.ts';

export const signIn = signInFake({ startsAs: ada });

type Machine =
  | AssistantData
  | CodingAgents
  | Folder
  | Folders
  | LocalApps
  | Downloads
  | Processes
  | Context.Service.Identifier<(typeof netServices)[number]>;

export const computer = ({
  address,
  power,
}: {
  readonly address: string;
  readonly power: ReturnType<typeof switchedPower>;
}) => [
  power,
  ...cliPlatform,
  signIn,
  folders,
  localApps,
  assistantData,
  codingAgents,
  processes({
    host: address,
    gives: netServices,
    programs: {},
    otherwise: runPretendApp(address),
  }),
  connectProcess({
    gives: [
      ...netServices,
      Folders,
      LocalApps,
      AssistantData,
      CodingAgents,
      Folder,
      Downloads,
      Processes,
    ],
    run: ({ env }) =>
      Effect.flatMap(Effect.context<Machine>(), (machine) =>
        runServer({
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
        }),
      ).pipe(Effect.provide(netHttpServerLayer(address))),
  }),
];

export const launcherLayer = ({
  name,
  launcher,
  cloud,
}: {
  readonly name: string;
  readonly launcher: string;
  readonly cloud: string;
}) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const { whileOn } = yield* Power;
      yield* Effect.forkScoped(
        whileOn(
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
    }),
  );
