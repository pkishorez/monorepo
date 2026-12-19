import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { outdatedWhy } from './shared/index.ts';
import type { ServerShape } from './shared/index.ts';

type Model = InstanceOf<typeof ServerShape>['model'];

export const init: InitOf<typeof ServerShape> = (input) => ({
  model: {
    ...input,
    cloud: null,
    launcher: null,
    tunnel: 0,
    told: null,
    tries: { cloud: 0, launcher: 0, tell: 0, check: 0 },
  },
  state: { _tag: 'Starting' },
});

const afterMeeting = (model: Model) => {
  if (model.cloud === null || model.launcher === null)
    return { model } as const;
  const why = outdatedWhy(model);
  return {
    model,
    state:
      why === null
        ? ({ _tag: 'Connecting', tries: 0, why: null } as const)
        : ({ _tag: 'Outdated', why } as const),
  };
};

export const startingUpdates: UpdatesOf<typeof ServerShape, 'Starting'> = {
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
};

const toldCloud: UpdatesOf<
  typeof ServerShape,
  'Outdated' | 'Connecting' | 'Online'
> = {
  Told: ({ told }, { model: { tries } }) => ({
    model: { told, tries: { ...tries, tell: 0 } },
  }),
  TellFailed: (_, { model: { tries } }) => ({
    model: { tries: { ...tries, tell: tries.tell + 1 } },
  }),
  StopAsked: ({ why }) => ({ state: { _tag: 'Stopping', why } }),
};

export const connectingUpdates: UpdatesOf<typeof ServerShape, 'Connecting'> = {
  ...toldCloud,
  TunnelOpened: ({ address }) => ({ state: { _tag: 'Online', address } }),
  TunnelFailed: ({ why }, { model, state }) => ({
    model: { tunnel: model.tunnel + 1 },
    state: { _tag: 'Connecting', tries: state.tries + 1, why },
  }),
};

export const onlineUpdates: UpdatesOf<typeof ServerShape, 'Online'> = {
  ...toldCloud,
  TunnelClosed: ({ why }, { model }) => ({
    model: { tunnel: model.tunnel + 1 },
    state: { _tag: 'Connecting', tries: 1, why },
  }),
};

const checkedWithCloud: UpdatesOf<typeof ServerShape, 'Outdated' | 'Stopping'> =
  {
    CheckedWithCloud: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, check: 0 } },
    }),
    CheckFailed: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, check: tries.check + 1 } },
    }),
  };

export const outdatedUpdates: UpdatesOf<typeof ServerShape, 'Outdated'> = {
  ...toldCloud,
  ...checkedWithCloud,
};

export const stoppingUpdates: UpdatesOf<typeof ServerShape, 'Stopping'> =
  checkedWithCloud;
