import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Apps } from './children/actor-apps/index.ts';
import {
  checkWithCloud,
  meetCloud,
  meetLauncher,
  openTunnel,
  tellCloud,
} from './effects.ts';
import { ServerShape } from './shape.ts';
import { metParts, statusReport } from './shared/index.ts';

const afterMeeting = (model: InstanceOf<typeof ServerShape>['model']) => {
  if (model.cloud === null || model.launcher === null)
    return { model } as const;
  const tooOld = metParts(model).find(
    ({ compatibility }) => compatibility !== 'compatible',
  );
  return {
    model,
    state:
      tooOld === undefined
        ? ({ _tag: 'Connecting', tries: 0, why: null } as const)
        : ({
            _tag: 'Outdated',
            why: compatibilityMessage(`Connect ${model.version}`, tooOld),
          } as const),
  };
};

export const Server = ServerShape.build({
  init: (input) => ({
    model: {
      ...input,
      cloud: null,
      launcher: null,
      tunnel: 0,
      told: null,
      tries: { cloud: 0, launcher: 0, tell: 0, check: 0 },
    },
    state: { _tag: 'Starting' },
  }),
  on: {
    Told: ({ told }, { model: { tries } }) => ({
      model: { told, tries: { ...tries, tell: 0 } },
    }),
    TellFailed: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, tell: tries.tell + 1 } },
    }),
    CheckedWithCloud: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, check: 0 } },
    }),
    CheckFailed: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, check: tries.check + 1 } },
    }),
  },
  children: {
    apps: Actor.child(Apps, {
      while: ({ state }) =>
        state._tag === 'Connecting' || state._tag === 'Online',
      input: ({ model }) => ({
        computerId: model.computerId,
        connect: model.connect,
        pace: model.pace,
      }),
    }),
  },
  workers: {
    tunnel: {
      each: ({ model, state }) =>
        state._tag === 'Connecting' || state._tag === 'Online'
          ? [`${model.tunnel}`]
          : [],
      run: openTunnel,
    },
    tell: {
      each: (server) => {
        const report = statusReport(server);
        const told = JSON.stringify(report);
        return report === null || told === server.model.told
          ? []
          : [`${told}#${server.model.tries.tell}`];
      },
      run: tellCloud,
    },
    check: {
      each: ({ model, state }) =>
        state._tag === 'Outdated' || state._tag === 'Stopping'
          ? [`${state._tag}#${model.tries.check}`]
          : [],
      run: checkWithCloud,
    },
  },
  states: {
    Starting: {
      on: {
        CloudReached: ({ part }, { model }) =>
          afterMeeting({ ...model, cloud: part }),
        CloudNotReached: (_, { model: { tries } }) => ({
          model: { tries: { ...tries, cloud: tries.cloud + 1 } },
        }),
        LauncherReached: ({ part }, { model }) =>
          afterMeeting({ ...model, launcher: part }),
        LauncherNotReached: (_, { model: { tries } }) => ({
          model: { tries: { ...tries, launcher: tries.launcher + 1 } },
        }),
      },
      workers: {
        cloud: {
          each: ({ model }) =>
            model.cloud === null ? [`${model.tries.cloud}`] : [],
          run: meetCloud,
        },
        launcher: {
          each: ({ model }) =>
            model.launcher === null ? [`${model.tries.launcher}`] : [],
          run: meetLauncher,
        },
      },
    },
    Outdated: {
      on: {
        StopAsked: ({ why }) => ({ state: { _tag: 'Stopping', why } }),
      },
    },
    Connecting: {
      on: {
        StopAsked: ({ why }) => ({ state: { _tag: 'Stopping', why } }),
        TunnelOpened: ({ address }) => ({ state: { _tag: 'Online', address } }),
        TunnelFailed: ({ why }, { model, state }) => ({
          model: { tunnel: model.tunnel + 1 },
          state: { _tag: 'Connecting', tries: state.tries + 1, why },
        }),
      },
    },
    Online: {
      on: {
        StopAsked: ({ why }) => ({ state: { _tag: 'Stopping', why } }),
        TunnelClosed: ({ why }, { model }) => ({
          model: { tunnel: model.tunnel + 1 },
          state: { _tag: 'Connecting', tries: 1, why },
        }),
      },
    },
    Stopping: {},
  },
});
