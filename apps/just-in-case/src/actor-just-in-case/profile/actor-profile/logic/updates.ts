import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ProfileShape } from './shared/index.ts';

export const init: InitOf<typeof ProfileShape> = ({ handle }) => ({
  model: { handle },
  state: { _tag: 'Loading' },
});

export const loadingUpdates: UpdatesOf<typeof ProfileShape, 'Loading'> = {
  Found: ({ profile }) => ({ state: { _tag: 'Shown', profile } }),
  Missed: () => ({ state: { _tag: 'Missing' } }),
  Refused: ({ reason }) => ({ state: { _tag: 'Unreachable', reason } }),
};

export const shownUpdates: UpdatesOf<typeof ProfileShape, 'Shown'> = {
  Found: ({ profile }) => ({ state: { _tag: 'Shown', profile } }),
  Missed: () => ({ state: { _tag: 'Missing' } }),
};

export const unreachableUpdates: UpdatesOf<typeof ProfileShape, 'Unreachable'> =
  {
    RetryChosen: () => ({ state: { _tag: 'Loading' } }),
  };
