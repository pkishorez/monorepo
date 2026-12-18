import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { send } from './commands.ts';
import { placeOf } from './shared/index.ts';
import type { OutlineShape } from './shared/index.ts';

type Updates = UpdatesOf<typeof OutlineShape>;

export const init: InitOf<typeof OutlineShape> = () => ({
  model: {
    root: null,
    at: null,
    acting: false,
    marked: null,
    turned: [],
    actions: null,
    problem: null,
  },
});

export const updates: Updates = {
  Heard: ({ root }, { model }) => ({
    model: {
      root,
      marked: placeOf(root, model.marked) ? model.marked : null,
      acting: model.acting && placeOf(root, model.at) !== undefined,
    },
  }),
  Listed: ({ actions }) => ({ model: { actions } }),
  Opened: ({ address }) => ({
    model: { at: address, acting: true, actions: null, problem: null },
  }),
  Closed: () => ({ model: { acting: false } }),
  Located: ({ address }) => ({
    model: { marked: address },
    emit: { _tag: 'Located' },
  }),
  Cleared: () => ({ model: { marked: null } }),
  Turned: ({ id }, { model }) => ({
    model: {
      turned: model.turned.includes(id)
        ? model.turned.filter((each) => each !== id)
        : [...model.turned, id],
    },
  }),
  Ran: ({ message }, { model }) =>
    model.at === null
      ? {}
      : { model: { problem: null }, command: send({ to: model.at, message }) },
  Refused: ({ problem }) => ({ model: { problem } }),
};
