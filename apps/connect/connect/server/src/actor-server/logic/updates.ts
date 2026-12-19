import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ServerShape } from './shared/index.ts';

export const init: InitOf<typeof ServerShape> = () => ({
  model: {
    cloud: null,
    launcher: null,
    launcherKnowsReady: false,
    tries: { cloud: 0, launcher: 0, ready: 0 },
  },
});

export const updates: UpdatesOf<typeof ServerShape> = {
  CloudReached: ({ part }) => ({ model: { cloud: part } }),
  CloudNotReached: (_, { model: { tries } }) => ({
    model: { tries: { ...tries, cloud: tries.cloud + 1 } },
  }),
  LauncherReached: ({ part }) => ({ model: { launcher: part } }),
  LauncherNotReached: (_, { model: { tries } }) => ({
    model: { tries: { ...tries, launcher: tries.launcher + 1 } },
  }),
  ReadyReported: () => ({ model: { launcherKnowsReady: true } }),
  ReadyNotReported: (_, { model: { tries } }) => ({
    model: { tries: { ...tries, ready: tries.ready + 1 } },
  }),
};
