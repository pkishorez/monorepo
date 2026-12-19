import { Actor } from '@kestack/kabuki';
import { Connect } from './children/actor-connect/index.ts';
import {
  init,
  LauncherShape,
  operations,
  recoveringUpdates,
  recoveringWorkers,
  signedInUpdates,
  signedOutUpdates,
  signingOutUpdates,
  signingOutWorkers,
  startableOf,
  workers,
} from './logic/index.ts';

export const Launcher = LauncherShape.build({
  init,
  workers,
  operations,
  children: {
    connect: Actor.child(Connect, {
      each: startableOf,
      key: ({ sha256 }) => sha256,
      input: ({ model, row }) => ({
        cloud: model.cloud,
        launcher: model.launcher,
        environment: model.environment,
        restartAfter: model.pace.restart,
        version: row.version,
        file: row.file,
      }),
      emits: {
        Changed: ({ status }) => ({ _tag: 'ConnectChanged', status }),
      },
    }),
  },
  states: {
    Recovering: { on: recoveringUpdates, workers: recoveringWorkers },
    SignedOut: { on: signedOutUpdates },
    SignedIn: { on: signedInUpdates },
    Outdated: { on: signedInUpdates },
    SigningOut: { on: signingOutUpdates, workers: signingOutWorkers },
  },
});
