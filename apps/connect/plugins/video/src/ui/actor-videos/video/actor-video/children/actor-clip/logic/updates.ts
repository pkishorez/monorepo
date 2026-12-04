import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { ClipShape } from './shared/index.ts';

export const init: InitOf<typeof ClipShape> = ({ key, id, n }) => ({
  model: { key, id, n, clip: null, making: true, problem: null },
});

export const updates: UpdatesOf<typeof ClipShape> = {
  ClipMade: ({ clip }) => ({ model: { clip, making: false, problem: null } }),
  ClipFailed: ({ problem }) => ({ model: { problem, making: false } }),
  RetryAsked: (_, { model, props }) =>
    model.making || props.block !== null
      ? {}
      : { model: { making: true, problem: null } },
  MoveAsked: ({ n }) => ({ emit: { _tag: 'Moved', n } }),
  Dismissed: () => ({ emit: { _tag: 'Closed' } }),
};
