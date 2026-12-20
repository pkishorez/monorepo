import { View } from '@kestack/kabuki/react';
import { hearActions, hearOutline, mark, send } from './effects.ts';
import { OutlineShape } from './shape.ts';
import { placeOf } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Outline = OutlineShape.build({
  init: () => ({
    model: {
      root: null,
      at: null,
      acting: false,
      marked: null,
      turned: [],
      actions: null,
      problem: null,
    },
  }),
  on: {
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
        : {
            model: { problem: null },
            command: send({ to: model.at, message }),
          },
    Refused: ({ problem }) => ({ model: { problem } }),
  },
  workers: {
    outline: {
      while: ({ model, props }) => props.awake || model.marked !== null,
      run: hearOutline,
    },
    actions: {
      each: ({ model, props }) =>
        props.awake && model.acting && model.at !== null ? [model.at] : [],
      run: hearActions,
    },
    mark: {
      each: ({ model }) => (model.marked === null ? [] : [model.marked]),
      run: mark,
    },
  },
});

export const OutlineView = View.make(Outline, (self) => <Body {...self} />);
