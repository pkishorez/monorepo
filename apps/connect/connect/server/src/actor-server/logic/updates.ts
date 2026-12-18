import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ServerShape } from './shared/index.ts';

export const init: InitOf<typeof ServerShape> = () => ({
  model: { cloud: null, launcher: null },
});

export const updates: UpdatesOf<typeof ServerShape> = {
  CloudReached: ({ part }) => ({ model: { cloud: part } }),
  LauncherReached: ({ part }) => ({ model: { launcher: part } }),
};
