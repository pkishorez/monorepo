import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { CopyShape } from './shared/index.js';

export const init: InitOf<typeof CopyShape> = ({ key, begun }) => {
  switch (begun._tag) {
    case 'Asked':
      return { model: { key, asks: 0 }, state: { _tag: 'Idle' } };
    case 'Found':
      return {
        model: { key, asks: 0 },
        state: { _tag: 'Kept', title: begun.title, size: begun.size },
      };
    case 'Left':
      return {
        model: { key, asks: 0 },
        state: begun.resume
          ? { _tag: 'Keeping', record: begun.record, progress: null }
          : { _tag: 'Waiting', record: begun.record },
      };
  }
};

export const asked: UpdatesOf<typeof CopyShape> = {
  KeepAsked: ({ title, path }, { model }) => ({
    model: { asks: model.asks + 1 },
    state: { _tag: 'Preparing', title, path },
  }),
};

export const preparing: UpdatesOf<typeof CopyShape, 'Preparing'> = {
  Prepared: ({ record }) => ({
    state: { _tag: 'Keeping', record, progress: null },
  }),
  PrepareFailed: ({ why }) => ({ state: { _tag: 'Refused', why } }),
};

export const waiting: UpdatesOf<typeof CopyShape, 'Waiting'> = {
  Reached: (_, { state }) => ({
    state: { _tag: 'Keeping', record: state.record, progress: null },
  }),
};

export const keeping: UpdatesOf<typeof CopyShape, 'Keeping'> = {
  Progressed: ({ progress }, { state }) => ({
    state: { ...state, progress },
  }),
  Landed: ({ title, size }) => ({ state: { _tag: 'Kept', title, size } }),
  Vanished: () => ({ state: { _tag: 'Idle' } }),
  TransferFailed: ({ why }, { state }) => ({
    state: { _tag: 'Failed', title: state.record.title, why },
  }),
};
